import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// Sincroniza registros y FTD de Nexus (comunidadnexus.com.co) a metricas_diarias
// (columnas registros_nexus / ftd_nexus). No toca leads/registros/ftd que escribe sync-ghl.
// Registros: por fecha de registro. FTD: por fecha del primer depósito. Hora Colombia.

// Nombre del referente en Nexus -> nombre del agente en la plataforma (GHL)
const MAP: Record<string, string> = {
  "santiago lemus perdomo": "Santiago Lemus",
  "evelin tatiana gomez zamudio": "Evelin Gómez",
  "daniel esteban laverde latorre": "Daniel Laverde",
  "carlos s": "Carlos Silva",
  "maria jose rivera guzman": "Maria Jose Rivera",
  "juan pablo castro lamilla": "Juan Pablo Castro",
  "santiago viveros artunduaga": "Santiago Viveros",
  "andres felipe calle gonzalez": "Andrés Felipe Calle Gonzalez",
  "juan pablo rojas figueroa": "JUAN PABLO ROJAS FIGUEROA",
  "keiner suarez": "Keiner Santiago Suárez",
  "liseth dayana lemus perdomo": "Liseth Lemus",
  "juan camilo torres": "Juan Camilo Torres",
  "daniel felipe": "Daniel Felipe Ramon Perdomo",
  "keren juliana facundo legendary": "Keren Juliana Facundo Legendary",
};
const norm = (s: string) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
const dloc = (iso: string) => new Date(Date.parse(iso) - 5 * 3600 * 1000).toISOString().slice(0, 10);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

Deno.serve(async (req: Request) => {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: cfgRows } = await sb.from("app_config").select("key,value");
  const cfg: Record<string, string> = {};
  (cfgRows || []).forEach((r: any) => (cfg[r.key] = r.value));

  const url = new URL(req.url);
  const secret = req.headers.get("x-sync-secret") || url.searchParams.get("secret");
  if (!cfg.sync_secret || secret !== cfg.sync_secret) return json({ error: "no autorizado" }, 401);

  const API = cfg.nexus_api || "https://factechgroup.com";
  const hoy = dloc(new Date().toISOString());
  // Ventana: desde el 1 del mes (o 3 días atrás si es inicio de mes). ?desde=YYYY-MM-DD para recalcular histórico.
  const tres = new Date(Date.parse(hoy + "T12:00:00Z") - 3 * 864e5).toISOString().slice(0, 10);
  const mesIni = hoy.slice(0, 8) + "01";
  const qDesde = url.searchParams.get("desde");
  // ?modo=rapido (cada minuto): solo ayer y hoy, sin recorrer el histórico de FTD; luego avisa por push.
  const rapido = url.searchParams.get("modo") === "rapido";
  const ayer = new Date(Date.parse(hoy + "T12:00:00Z") - 864e5).toISOString().slice(0, 10);
  const desde = rapido ? ayer : (qDesde && /^\d{4}-\d{2}-\d{2}$/.test(qDesde) ? qDesde : (tres < mesIni ? tres : mesIni));
  const avisar = async () => { // notificaciones push (FTD, leads, meta) después de cada corrida
    try { await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/notify-push?secret=${encodeURIComponent(cfg.sync_secret)}`, { signal: AbortSignal.timeout(60000) }); } catch (_) {}
  };

  // Si Nexus ya rechazó estas mismas credenciales, no reintentar (evita bloquear la cuenta)
  const credKey = (cfg.nexus_user || "").trim() + "|" + (cfg.nexus_pass || "");
  if (cfg.nexus_login_fail && cfg.nexus_login_fail === credKey) { await avisar(); return json({ ok: false, error: "credenciales de Nexus rechazadas; actualiza nexus_user / nexus_pass en app_config" }, 200); }

  try {
    const H0 = { "Content-Type": "application/json", Origin: "https://comunidadnexus.com.co", "User-Agent": "Mozilla/5.0" };
    // El token de Nexus dura 15 min: se reutiliza (guardado en app_config) para no iniciar sesión cada minuto
    let token = "";
    if (cfg.nexus_token && +(cfg.nexus_token_exp || 0) > Date.now() + 60000 && cfg.nexus_token_cred === credKey) token = cfg.nexus_token;
    if (!token) {
      const lr = await fetch(`${API}/api/v1/auth/login`, { method: "POST", headers: H0, body: JSON.stringify({ identifier: (cfg.nexus_user || "").trim(), password: cfg.nexus_pass || "" }) });
      const lj = await lr.json().catch(() => ({}));
      if (lr.status === 401) await sb.from("app_config").upsert({ key: "nexus_login_fail", value: credKey }, { onConflict: "key" });
      if (!lr.ok || !lj.accessToken) throw new Error("login Nexus: " + lr.status + " " + (lj.detail || lj.title || "").slice(0, 200));
      token = lj.accessToken;
      await sb.from("app_config").upsert([{ key: "nexus_token", value: token }, { key: "nexus_token_exp", value: String(Date.now() + 12 * 60000) }, { key: "nexus_token_cred", value: credKey }], { onConflict: "key" });
    }
    const H = { ...H0, Authorization: `Bearer ${token}` };

    async function page(sort: string, p: number): Promise<any[]> {
      let last = "";
      for (let i = 0; i < 3; i++) {
        try {
          const r = await fetch(`${API}/api/v1/broker-accounts?page=${p}&size=100&sort=${encodeURIComponent(sort)}`, { headers: H });
          if (r.ok) return (await r.json()).content || [];
          if (r.status === 401) await sb.from("app_config").upsert({ key: "nexus_token_exp", value: "0" }, { onConflict: "key" }); // token vencido: la próxima corrida inicia sesión
          last = r.status + " " + (await r.text()).slice(0, 200);
        } catch (e) { last = String((e as Error).message || e); }
        await sleep(1000 * (i + 1));
      }
      throw new Error("broker-accounts: " + last);
    }

    // Lista de agentes de la plataforma para emparejar nombres no mapeados
    const { data: ags } = await sb.from("metricas_diarias").select("agente").gte("fecha", "2026-07-01").limit(10000);
    const plataforma = [...new Set((ags || []).map((a: any) => a.agente as string))].filter((a) => a && a !== "sin asignar");
    const agente = (ref: any): string => {
      const full = ((ref?.firstName || "") + " " + (ref?.lastName || "")).replace(/\s+/g, " ").trim();
      if (!full) return "sin referente";
      const n = norm(full);
      if (MAP[n]) return MAP[n];
      const exact = plataforma.find((a) => norm(a) === n);
      if (exact) return exact;
      // coincidencia por nombre + primer apellido
      const t = n.split(" ");
      const hit = plataforma.find((a) => { const u = norm(a).split(" "); return u.length > 1 && t.length > 1 && u.every((w) => t.includes(w)); });
      return hit || full;
    };

    const reg: Record<string, number> = {}, ftd: Record<string, number> = {};
    // Detalle por cuenta (para que cada agente vea sus clientes): FTD desde DETALLE_DESDE + registros de la ventana
    const DETALLE_DESDE = "2026-07-01";
    const detalle: Record<string, any> = {};
    const nowIso = new Date().toISOString();
    const addDetalle = (r: any) => {
      const a = r.activity || {}, u = r.user || {};
      if (!r.id) return;
      detalle[r.id] = {
        id: r.id, agente: agente(r.referrer), broker: r.broker?.name || null, cuenta: r.accountId || null, estado: r.status || null,
        titular: ((u.firstName || "") + " " + (u.lastName || "")).replace(/\s+/g, " ").trim() || null, pais: a.countryCode || null,
        registrado_at: a.registeredAt || r.declaredAt || null, ftd_at: a.firstDepositAt || null,
        monto_ftd: a.firstDepositAmount ?? null, depositos_total: a.depositsTotal ?? null, operaciones: a.operationsCount ?? null,
        primera_operacion_at: a.firstOperationAt || null, ultima_operacion_at: a.lastOperationAt || null, updated_at: nowIso,
      };
    };
    // 1) Registros, del más reciente hacia atrás
    for (let p = 0; p < 200; p++) {
      const rows = await page("registeredAt,desc", p);
      let viejo = false;
      for (const r of rows) {
        const ts = r.activity?.registeredAt || r.declaredAt; if (!ts) continue;
        const d = dloc(ts);
        if (d < desde) { viejo = true; continue; }
        if (d > hoy) continue;
        const k = d + "|" + agente(r.referrer); reg[k] = (reg[k] || 0) + 1;
        addDetalle(r);
      }
      if (viejo || rows.length < 100) break;
    }
    // 2) FTD, por fecha del primer depósito (se recorre hasta DETALLE_DESDE para refrescar depósitos y operaciones)
    const hastaFtd = rapido ? desde : (desde < DETALLE_DESDE ? desde : DETALLE_DESDE);
    for (let p = 0; p < 200; p++) {
      const rows = await page("firstDepositAt,desc", p);
      let viejo = false;
      for (const r of rows) {
        const ts = r.activity?.firstDepositAt; if (!ts) { viejo = true; continue; }
        const d = dloc(ts);
        if (d < hastaFtd) { viejo = true; continue; }
        if (d > hoy) continue;
        addDetalle(r);
        if (d < desde) continue;
        const k = d + "|" + agente(r.referrer); ftd[k] = (ftd[k] || 0) + 1;
      }
      if (viejo || rows.length < 100) break;
    }
    const det = Object.values(detalle);
    for (let i = 0; i < det.length; i += 500) {
      const { error } = await sb.from("nexus_cuentas").upsert(det.slice(i, i + 500), { onConflict: "id" });
      if (error) throw new Error("nexus_cuentas: " + error.message);
    }
    // Avance del equipo en la liquidación del mes (niveles por FTD)
    if (!rapido) try {
      const pr = await fetch(`${API}/api/v1/afftrack-settlements/mine/progress`, { headers: H });
      if (pr.ok) await sb.from("nexus_resumen").upsert({ clave: "equipo_mes", datos: await pr.json(), updated_at: nowIso }, { onConflict: "clave" });
    } catch (_) {}

    // Poner en 0 lo que ya había en la ventana y ahora no aparece; luego guardar los conteos
    const { data: prev } = await sb.from("metricas_diarias").select("fecha,agente").gte("fecha", desde).lte("fecha", hoy).limit(10000);
    const keys = new Set<string>([...Object.keys(reg), ...Object.keys(ftd)]);
    const ups: any[] = [];
    for (const k of keys) { const [fecha, ag] = k.split("|"); ups.push({ fecha, agente: ag, registros_nexus: reg[k] || 0, ftd_nexus: ftd[k] || 0, nexus_at: nowIso }); }
    for (const r of (prev || [])) { if (!keys.has(r.fecha + "|" + r.agente)) ups.push({ fecha: r.fecha, agente: r.agente, registros_nexus: 0, ftd_nexus: 0, nexus_at: nowIso }); }
    let guardadas = 0;
    for (let i = 0; i < ups.length; i += 300) {
      const { error } = await sb.from("metricas_diarias").upsert(ups.slice(i, i + 300), { onConflict: "fecha,agente" });
      if (error) throw new Error("upsert: " + error.message);
      guardadas += Math.min(300, ups.length - i);
    }
    await sb.from("app_config").upsert([{ key: "nexus_last_ok", value: nowIso }, { key: "nexus_last_error", value: "" }], { onConflict: "key" });
    const totReg = Object.values(reg).reduce((a, b) => a + b, 0), totFtd = Object.values(ftd).reduce((a, b) => a + b, 0);
    await avisar();
    return json({ ok: true, rapido, desde, hasta: hoy, registros: totReg, ftd: totFtd, filas: guardadas, cuentas: det.length });
  } catch (e) {
    const msg = String((e as Error)?.message || e).slice(0, 500);
    await sb.from("app_config").upsert({ key: "nexus_last_error", value: new Date().toISOString() + " " + msg }, { onConflict: "key" });
    await avisar();
    return json({ ok: false, error: msg }, 500);
  }
});

function json(body: unknown, status = 200) { return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }); }
