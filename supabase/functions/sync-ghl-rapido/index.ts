import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// Sincronización rápida de leads de GoHighLevel (cada minuto).
// Solo trae los contactos creados HOY (hora Colombia) y actualiza:
//  - clientes_lead (datos básicos del lead; el registro/FTD los sigue llenando sync-ghl completo cada 15 min)
//  - metricas_diarias.leads_ghl de hoy por agente (leads = leads_ghl + leads_px por trigger; no toca registros ni FTD)
// Así las notificaciones de lead nuevo y el total de leads de las 11:59 p. m. quedan al día.

const GHL = "https://services.leadconnectorhq.com";
const RENAME: Record<string, string> = { "Agente Santiago Viveros": "Santiago Viveros" };
const fixName = (n: string) => RENAME[n] || n;
const EXCLUIR = new Set(["alejandro facundo", "alejandro facundo junior", "dannia cordoba", "isabel ramirez", "juan carlos", "valentina gutierrez", "juan miguel pacheco"]);
const norm = (s: string) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
const dloc = (iso: string) => new Date(new Date(iso).getTime() - 5 * 3600 * 1000).toISOString().slice(0, 10);
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: cfgRows } = await sb.from("app_config").select("key,value");
  const cfg: Record<string, string> = {};
  (cfgRows || []).forEach((r: any) => (cfg[r.key] = r.value));
  const url = new URL(req.url);
  const secret = req.headers.get("x-sync-secret") || url.searchParams.get("secret");
  if (!cfg.sync_secret || secret !== cfg.sync_secret) return json({ error: "no autorizado" }, 401);

  try {
    const loc = cfg.ghl_location_id;
    const H: Record<string, string> = { Authorization: `Bearer ${cfg.ghl_token}`, Version: "2021-07-28", Accept: "application/json", "Content-Type": "application/json" };
    const hoy = new Date(Date.now() - 5 * 3600 * 1000).toISOString().slice(0, 10);

    const uRes = await fetch(`${GHL}/users/?locationId=${loc}`, { headers: H });
    if (!uRes.ok) throw new Error("users " + uRes.status);
    const id2name: Record<string, string> = {};
    ((await uRes.json()).users || []).forEach((u: any) => { id2name[u.id] = fixName((u.name || "").replace(/\s+/g, " ").trim()); });

    const leadsHoy: Record<string, number> = {};
    const clientes: any[] = [];
    let completo = false;
    for (let page = 1; page < 20; page++) {
      const body = { locationId: loc, pageLimit: 100, page, filters: [{ field: "dateAdded", operator: "range", value: { gte: `${hoy}T00:00:00-05:00`, lte: `${hoy}T23:59:59-05:00` } }] };
      const cr = await fetch(`${GHL}/contacts/search`, { method: "POST", headers: H, body: JSON.stringify(body) });
      if (!cr.ok) throw new Error("contacts " + cr.status + " " + (await cr.text()).slice(0, 150));
      const cs = (await cr.json()).contacts || [];
      for (const c of cs) {
        if (dloc(c.dateAdded) !== hoy) continue;
        const nm = id2name[c.assignedTo] || "sin asignar";
        leadsHoy[nm] = (leadsHoy[nm] || 0) + 1;
        if (nm !== "sin asignar" && !EXCLUIR.has(norm(nm))) {
          const att = c.attributionSource || c.lastAttributionSource || {};
          clientes.push({
            contact_id: c.id, agente: nm,
            nombre: ((c.contactName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Sin nombre").trim()),
            telefono: c.phone || null, email: c.email || null,
            origen: (att.medium || att.sessionSource || "").toString().toLowerCase() || null,
            llegada_at: new Date(Date.parse(c.dateAdded)).toISOString(), updated_at: new Date().toISOString(),
          });
        }
      }
      if (cs.length < 100) { completo = true; break; }
    }

    if (clientes.length) {
      const { error } = await sb.from("clientes_lead").upsert(clientes, { onConflict: "contact_id" });
      if (error) throw new Error("clientes_lead: " + error.message);
    }
    // Solo se actualiza el conteo de leads de hoy cuando se leyó la lista completa
    let metricas = 0;
    if (completo) {
      const filas = Object.entries(leadsHoy).map(([agente, leads]) => ({ fecha: hoy, agente, leads_ghl: leads, updated_at: new Date().toISOString() }));
      if (filas.length) {
        const { error } = await sb.from("metricas_diarias").upsert(filas, { onConflict: "fecha,agente" });
        if (error) throw new Error("metricas: " + error.message);
        metricas = filas.length;
      }
    }
    return json({ ok: true, hoy, leads_hoy: Object.values(leadsHoy).reduce((a, b) => a + b, 0), clientes: clientes.length, metricas, completo });
  } catch (e) {
    return json({ ok: false, error: String((e as Error)?.message || e).slice(0, 300) }, 500);
  }
});
