// sync-partnerx: trae los leads de pauta de PartnerX (partnerx.com.co) a clientes_lead y metricas_diarias.leads_px.
// Corre cada minuto (cron sync-partnerx-1min). Recalcula completos los días de la ventana (hoy y los 2 anteriores,
// o ?desde=YYYY-MM-DD para recargar). Auth: header x-sync-secret = app_config.sync_secret.
// La sesión de PartnerX (cookie px2_s, dura ~30 días) se guarda en app_config.partnerx_cookie con
// POST ?guardar_sesion=1 {cookie}. Si vence, avisa una vez por correo (alert_email) y queda partnerx_estado=vencida.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const PX = "https://partnerx.com.co";
const norm = (s: string) => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const dloc = (iso: string) => new Date(Date.parse(iso) - 5 * 3600 * 1000).toISOString().slice(0, 10);
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: cfgRows } = await sb.from("app_config").select("key,value");
  const cfg: Record<string, string> = {};
  (cfgRows || []).forEach((r: any) => (cfg[r.key] = r.value));
  const setCfg = (k: string, v: string) => sb.from("app_config").upsert({ key: k, value: v }, { onConflict: "key" });
  const url = new URL(req.url);
  const secret = req.headers.get("x-sync-secret") || url.searchParams.get("secret");
  if (!cfg.sync_secret || secret !== cfg.sync_secret) return json({ error: "no autorizado" }, 401);

  if (url.searchParams.get("guardar_sesion") && req.method === "POST") {
    const b = await req.json().catch(() => ({}));
    const ck = String(b.cookie || "").trim();
    if (!/^[A-Za-z0-9_\-.%]{20,200}$/.test(ck)) return json({ error: "cookie inválida" }, 400);
    await setCfg("partnerx_cookie", ck); await setCfg("partnerx_estado", "ok");
    return json({ ok: true });
  }
  if (!cfg.partnerx_cookie) return json({ error: "falta partnerx_cookie" }, 500);

  const hoy = dloc(new Date().toISOString());
  const desde = url.searchParams.get("desde") || new Date(Date.parse(hoy + "T12:00:00Z") - 2 * 864e5).toISOString().slice(0, 10);
  const r = await fetch(`${PX}/api/contactos-todos?desde=${desde}&hasta=${hoy}`, { headers: { Cookie: "px2_s=" + cfg.partnerx_cookie, Accept: "application/json" } });
  if (r.status === 401 || r.status === 403 || (r.redirected && r.url.includes("/entrar"))) {
    if (cfg.partnerx_estado !== "vencida") {
      await setCfg("partnerx_estado", "vencida");
      if (cfg.resend_api_key && cfg.alert_email) {
        await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${cfg.resend_api_key}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from: cfg.resend_from || "Alertas Seguimiento <onboarding@resend.dev>", to: [cfg.alert_email],
            subject: "⚠️ Se venció la sesión de PartnerX", html: "<p>Los leads de PartnerX dejaron de cargarse porque la sesión venció. Hay que volver a iniciar sesión (celular + código).</p>" }) }).catch(() => {});
      }
    }
    return json({ ok: false, error: "sesion PartnerX vencida", status: r.status }, 502);
  }
  if (!r.ok) return json({ ok: false, error: "PartnerX " + r.status }, 502);
  const data = await r.json();
  if (cfg.partnerx_estado !== "ok") await setCfg("partnerx_estado", "ok");
  const lista: any[] = (data.beca || []).concat(data.seguimiento || []).filter((x: any) => x && x.tel && x.llego && !x.prueba);

  // Nombre del asesor en PartnerX -> nombre del agente en la plataforma (el de GHL / metricas_diarias)
  const { data: ags } = await sb.from("metricas_diarias").select("agente").gte("fecha", new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10));
  const cands = [...new Set((ags || []).map((a: any) => a.agente).filter((a: string) => a && a !== "sin asignar"))];
  const memo: Record<string, string> = {};
  const agenteDe = (asesor: string): string => {
    if (!asesor) return "sin asignar";
    if (memo[asesor]) return memo[asesor];
    const t = norm(asesor).split(" ");
    let hit = cands.find((c) => norm(c) === norm(asesor));
    if (!hit) { const ms = cands.filter((c) => { const ct = norm(c).split(" "); return ct.length > 1 && ct.every((w) => t.includes(w)); });
      if (ms.length) hit = ms.sort((a, b) => norm(b).length - norm(a).length)[0]; }
    if (!hit) { const ms = cands.filter((c) => { const ct = norm(c).split(" "); return t.every((w) => ct.some((x) => x.startsWith(w))); });
      if (ms.length === 1) hit = ms[0]; }
    return (memo[asesor] = hit || asesor);
  };

  const ahora = Date.now();
  const filas = lista.map((x: any) => {
    const llegMs = Date.parse(x.llego);
    const viejo = ahora - llegMs > 24 * 3600e3; // cargas atrasadas: sin correos de "se te está perdiendo"
    const f: any = { contact_id: "px_" + x.tel, agente: agenteDe(x.asesor), nombre: String(x.nombre || "Sin nombre").trim() || "Sin nombre",
      telefono: "+" + String(x.tel).replace(/\D/g, ""), email: x.correo || null, origen: "partnerx", llegada_at: new Date(llegMs).toISOString(),
      registrado_at: x.registro ? new Date(Date.parse(x.registro)).toISOString() : null, updated_at: new Date().toISOString() };
    if (viejo) Object.assign(f, { al_nr_4: true, al_nr_10: true, al_nr_20: true, al_rg_4: true, al_rg_10: true, al_rg_20: true });
    return f;
  });
  // agrupar por forma de fila (PostgREST exige las mismas columnas en un upsert)
  const nuevos = filas.filter((f) => !("al_nr_4" in f)), viejos = filas.filter((f) => "al_nr_4" in f);
  for (const grupo of [nuevos, viejos]) for (let i = 0; i < grupo.length; i += 300) {
    const { error } = await sb.from("clientes_lead").upsert(grupo.slice(i, i + 300), { onConflict: "contact_id" });
    if (error) return json({ ok: false, error: "clientes_lead: " + error.message }, 500);
  }

  // leads_px por día y agente: los días de la ventana se recalculan completos
  const cnt: Record<string, number> = {};
  for (const f of filas) { const d = dloc(f.llegada_at); if (d >= desde && d <= hoy) cnt[d + "|" + f.agente] = (cnt[d + "|" + f.agente] || 0) + 1; }
  const { data: prev } = await sb.from("metricas_diarias").select("fecha,agente").gte("fecha", desde).lte("fecha", hoy).gt("leads_px", 0);
  for (const p of prev || []) { const k = p.fecha + "|" + p.agente; if (!(k in cnt)) cnt[k] = 0; }
  const met = Object.entries(cnt).map(([k, n]) => { const [fecha, agente] = k.split("|"); return { fecha, agente, leads_px: n, updated_at: new Date().toISOString() }; });
  for (let i = 0; i < met.length; i += 300) {
    const { error } = await sb.from("metricas_diarias").upsert(met.slice(i, i + 300), { onConflict: "fecha,agente" });
    if (error) return json({ ok: false, error: "metricas: " + error.message }, 500);
  }
  const sinMapa = [...new Set(lista.map((x: any) => x.asesor).filter((a: string) => a && !cands.includes(agenteDe(a))))];
  return json({ ok: true, desde, hasta: hoy, leads: filas.length, metricas: met.length, sin_emparejar: sinMapa });
});
