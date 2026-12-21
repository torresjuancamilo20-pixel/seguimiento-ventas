import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

// Notificaciones push (Web Push) para los agentes de la plataforma Legendary.
// La llama sync-nexus al terminar cada corrida (cada minuto) y envía:
//  - Un aviso por cada FTD nuevo (nexus_cuentas con ftd_at y sin push_at): al agente y a los directores.
//  - Un aviso por cada lead nuevo asignado (clientes_lead sin push_at; llegan con sync-ghl).
//  - Hitos de la meta del mes (25/50/75/100% de FTD de IQ Option vs metas_agente.meta_ftd).
//  - Resumen diario "Así vas de tu meta" a las 9 p. m. hora Colombia.
//  - A los directores: cada registro nuevo en Nexus (de cualquier agente) y, a las 11:59 p. m., el total de leads del día.
//  - A los directores: cada venta nueva confirmada en Nexus (movements/sales), con vendedor, producto, monto y avance del equipo.
//  - A los directores: cada intento de compra (venta Pendiente / En proceso) y cada compra de puntos (intento y confirmada).
//    Al agente vendedor le llegan los mismos avisos, solo de sus clientes.
// ?dry=1 calcula todo sin enviar ni guardar estado. ?test=<agente> envía una notificación de prueba (&tipo=ftd|registro|venta|intento|puntos).

const SHEET_CSV = "https://docs.google.com/spreadsheets/d/1-xleSrkekqfKX1DUzWgjQHYIuJaCSbaq4YMl-VDtNjI/export?format=csv&gid=0";
// Nombres del Sheet de facturación que no coinciden con el de la plataforma
const VENTAS_ALIAS: Record<string, string> = {
  "maria jose guzman": "Maria Jose Rivera",
  "keiner suarez": "Keiner Santiago Suárez",
  "juliana facundo": "Keren Juliana Facundo Legendary",
};
const META_EQUIPO = 22000; // meta de facturación del equipo (USD), la misma de la barra Meta Legendary
const HORA_RESUMEN = 21; // 9 p. m. Colombia
const HORA_LEADS_DIR = 23, MIN_LEADS_DIR = 59; // 11:59 p. m. Colombia: total de leads del día al director

const norm = (s: string) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
function sameAgent(a: string, b: string) {
  a = norm(a); b = norm(b);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.split(" ").length < 2 || b.split(" ").length < 2) return false;
  return a.includes(b) || b.includes(a);
}
const ahoraCol = () => new Date(Date.now() - 5 * 3600 * 1000); // reloj en hora Colombia (campos UTC)
const nombreCorto = (s: string) => (s || "").trim().split(/\s+/)[0] || "";
const usd = (v: number) => "$" + Math.round(v || 0).toLocaleString("en-US");
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json" } });

function parseCSV(t: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], f = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n") { row.push(f); rows.push(row); row = []; f = ""; }
    else if (c !== "\r") f += c;
  }
  if (f.length || row.length) { row.push(f); rows.push(row); }
  return rows;
}
type FilaVenta = { name: string; total: number; celdas: { col: number; prod: string; v: number }[] };
async function ventasSheet(): Promise<FilaVenta[]> {
  try {
    const r = await fetch(SHEET_CSV + "&_t=" + Date.now());
    if (!r.ok) return [];
    const rows = parseCSV(await r.text());
    const hi = rows.findIndex((r) => r.some((c) => norm(c) === "nombre"));
    if (hi < 0) return [];
    const h = rows[hi].map((c) => norm(c));
    const ni = h.indexOf("nombre"), ti = h.findIndex((c) => c.includes("total"));
    const num = (v: string) => parseFloat(String(v || "").replace(/[^0-9.\-]/g, "")) || 0;
    const prodCols = h.map((c, i) => i).filter((i) => i > ni && i !== ti && h[i]);
    return rows.slice(hi + 1).filter((r) => (r[ni] || "").trim() && norm(r[ni]) !== "total")
      .map((r) => ({ name: r[ni].trim(), total: num(r[ti]),
        celdas: prodCols.map((i) => ({ col: i, prod: rows[hi][i].trim(), v: num(r[i]) })) }));
  } catch { return []; }
}
function ventaDe(L: FilaVenta[], ag: string) {
  return L.find((v) => sameAgent(v.name, ag)) || L.find((v) => { const a = VENTAS_ALIAS[norm(v.name)]; return !!a && sameAgent(a, ag); }) || null;
}

// Ventas del mes en Nexus. Usa el token que sync-nexus renueva cada minuto (no inicia sesión aquí).
// Devuelve null si no hay token vigente o la API falla, para no tocar el estado en esa corrida.
async function nexusGet(cfg: Record<string, string>, path: string): Promise<any | null> {
  if (!cfg.nexus_token || +(cfg.nexus_token_exp || 0) < Date.now()) return null;
  try {
    const r = await fetch((cfg.nexus_api || "https://factechgroup.com") + path, { headers: {
      Origin: "https://comunidadnexus.com.co", "User-Agent": "Mozilla/5.0", Authorization: `Bearer ${cfg.nexus_token}` }, signal: AbortSignal.timeout(20000) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}
async function ventasNexus(cfg: Record<string, string>, desdeUtc: string): Promise<any[] | null> {
  const hasta = new Date(Date.now() + 864e5).toISOString().slice(0, 19) + "Z";
  const out: any[] = [];
  for (let p = 0; p < 30; p++) {
    const j = await nexusGet(cfg, `/api/v1/movements/sales?page=${p}&size=100&from=${encodeURIComponent(desdeUtc)}&to=${encodeURIComponent(hasta)}`);
    if (!j) return null;
    out.push(...(j.content || []));
    if (p + 1 >= (j.totalPages || 0)) break;
  }
  return out;
}
const vendidoNx = (v: any) => v.status === "CONFIRMADA" && (+v.payableAmount || 0) > 0;
function totalesNx(vs: any[]) { // USD confirmados del mes por vendedor (si hay varios vendedores se reparte) y del equipo
  const por = new Map<string, number>(); let eq = 0;
  for (const v of vs) if (vendidoNx(v)) {
    const m = +v.payableAmount || 0, ss = v.sellers || []; eq += m;
    for (const s of ss) por.set(s.name, (por.get(s.name) || 0) + m / ss.length);
  }
  return { por, eq };
}
async function productosNx(cfg: Record<string, string>, id: string) {
  const d = await nexusGet(cfg, `/api/v1/movements/${id}`);
  const ls = (d?.lines || []).map((l: any) => l.productName).filter(Boolean);
  return ls.length ? ls.join(" + ") : "Venta";
}

// Compras de puntos recientes (Nexus las lista de la más nueva a la más vieja): hasta 3 días atrás.
async function puntosNexus(cfg: Record<string, string>): Promise<any[] | null> {
  const corte = Date.now() - 3 * 864e5, out: any[] = [];
  for (let p = 0; p < 5; p++) {
    const j = await nexusGet(cfg, `/api/v1/movements/points-movements?page=${p}&size=100&type=COMPRA_PUNTOS`);
    if (!j) return null;
    const c = j.content || [];
    out.push(...c);
    if (!c.length || p + 1 >= (j.totalPages || 0) || Date.parse(c[c.length - 1].occurredAt) < corte) break;
  }
  return out.filter((m) => Date.parse(m.occurredAt) >= corte);
}
const intentoNx = (st: string) => st === "PENDIENTE" || st === "EN_PROCESO";
// Vendedor de Nexus vs agente suscrito: todas las palabras del nombre más corto están en el otro
// (una inicial cuenta: "Carlos S" = "Carlos Silva"; "Evelin Gómez" = "Evelin Tatiana Gómez Zamudio").
function mismoVendedor(a: string, b: string) {
  let x = norm(a).split(" ").filter(Boolean), y = norm(b).split(" ").filter(Boolean);
  if (x.length > y.length) [x, y] = [y, x];
  if (x.length < 2 || x[0] !== y[0]) return false;
  return x.every((t) => y.some((u) => u === t || (t.length === 1 && u.startsWith(t))));
}

Deno.serve(async (req: Request) => {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: cfgRows } = await sb.from("app_config").select("key,value");
  const cfg: Record<string, string> = {};
  (cfgRows || []).forEach((r: any) => (cfg[r.key] = r.value));
  const url = new URL(req.url);
  const secret = req.headers.get("x-sync-secret") || url.searchParams.get("secret");
  if (!cfg.sync_secret || secret !== cfg.sync_secret) return json({ error: "no autorizado" }, 401);
  if (!cfg.vapid_public || !cfg.vapid_private) return json({ error: "faltan llaves VAPID en app_config" }, 500);
  webpush.setVapidDetails(cfg.vapid_subject || "https://nexus.nexustrading.workers.dev", cfg.vapid_public, cfg.vapid_private);

  const dry = url.searchParams.get("dry") === "1";
  const log: string[] = [];
  const { data: subsData } = await sb.from("push_subs").select("*");
  const subs: any[] = subsData || [];

  let enviados = 0, fallidos = 0;
  async function enviar(sub: any, msg: { title: string; body: string; tag?: string; url?: string }) {
    log.push(`→ ${sub.agente}: ${msg.title} | ${msg.body}`);
    if (dry) return;
    try {
      await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        JSON.stringify({ url: "/reportes/", ...msg }), { TTL: 6 * 3600, urgency: "high" });
      enviados++;
      await sb.from("push_subs").update({ ultimo_ok_at: new Date().toISOString() }).eq("endpoint", sub.endpoint);
    } catch (e: any) {
      fallidos++;
      const code = e?.statusCode;
      log.push(`  ✗ ${code || ""} ${String(e?.body || e?.message || e).slice(0, 160)}`);
      if (code === 404 || code === 410) await sb.from("push_subs").delete().eq("endpoint", sub.endpoint); // suscripción vencida
    }
  }
  const subsDe = (ag: string) => subs.filter((s) => s.rol !== "director" && sameAgent(s.agente, ag));
  const directores = subs.filter((s) => s.rol === "director");
  const subsVend = (n: string) => n ? subs.filter((s) => s.rol !== "director" && mismoVendedor(n, s.agente)) : [];

  // Prueba manual
  const test = url.searchParams.get("test");
  if (test) {
    const lst = subs.filter((s) => sameAgent(s.agente, test) || norm(s.agente) === norm(test));
    if (url.searchParams.get("tipo") === "ftd") { // ?test=<agente>&tipo=ftd: el último FTD real, con el formato del director, solo a esa persona
      const { data: u } = await sb.from("nexus_cuentas").select("agente,broker,cuenta,titular,monto_ftd").not("ftd_at", "is", null).order("ftd_at", { ascending: false }).limit(1);
      const c: any = (u || [])[0];
      if (c) {
        const bk = c.broker === "IQOPTION" ? "IQ Option" : c.broker === "EXNOVA" ? "Exnova" : (c.broker || "broker");
        const quien = c.titular ? String(c.titular).split(" ").slice(0, 2).join(" ") : "Un cliente";
        for (const s of lst) await enviar(s, { title: `🧪 Prueba · 🎉 FTD de ${nombreCorto(c.agente) || "sin agente"} · ${bk}${c.cuenta ? ` · ID ${c.cuenta}` : ""}`, body: `${quien} depositó ${usd(+c.monto_ftd)}. (Notificación de prueba con el último FTD)`, tag: "test-ftd" });
      }
      return json({ ok: true, subs: lst.length, enviados, fallidos, log });
    }
    if (url.searchParams.get("tipo") === "registro") { // ?test=<agente>&tipo=registro: el último registro real, solo a esa persona
      const { data: u } = await sb.from("nexus_cuentas").select("agente,broker,cuenta,titular").not("registrado_at", "is", null).order("registrado_at", { ascending: false }).limit(1);
      const c: any = (u || [])[0];
      if (c) {
        const bk = c.broker === "IQOPTION" ? "IQ Option" : c.broker === "EXNOVA" ? "Exnova" : (c.broker || "broker");
        const quien = c.titular ? String(c.titular).split(" ").slice(0, 2).join(" ") : "Un cliente";
        for (const s of lst) await enviar(s, { title: `🧪 Prueba · 📝 Registro de ${nombreCorto(c.agente) || "sin agente"} · ${bk}${c.cuenta ? ` · ID ${c.cuenta}` : ""}`, body: `${quien} se registró. (Notificación de prueba con el último registro)`, tag: "test-reg" });
      }
      return json({ ok: true, subs: lst.length, enviados, fallidos, log });
    }
    if (url.searchParams.get("tipo") === "venta") { // ?test=<agente>&tipo=venta: la última venta confirmada en Nexus, con el formato real, solo a esa persona
      const mesT = ahoraCol().toISOString().slice(0, 7);
      const vs = await ventasNexus(cfg, mesT + "-01T05:00:00Z");
      if (!vs) return json({ ok: false, error: "no se pudo leer las ventas de Nexus (token vencido o API caída)" });
      const idV = url.searchParams.get("id"); // ?id=<venta>: reenvía esa venta real (sin "Prueba"), con el formato del agente o del director
      if (idV) {
        const v = vs.find((x) => x.id === idV);
        if (!v) return json({ ok: false, error: "venta no encontrada en el mes" });
        const { por, eq } = totalesNx(vs), vend = v.sellers?.[0]?.name || "", prod = await productosNx(cfg, v.id);
        const cli = String(v.user?.name || "").split(" ").slice(0, 2).join(" "), pct = Math.round(eq / META_EQUIPO * 100);
        for (const s of lst) await enviar(s, s.rol === "director"
          ? { title: `💰 Venta de ${nombreCorto(vend)} · ${prod} ${usd(+v.payableAmount)}`, body: `Cliente: ${cli}. ${nombreCorto(vend)} lleva ${usd(por.get(vend) || 0)} este mes. Equipo: ${usd(eq)} de ${usd(META_EQUIPO)} (${pct}%).`, tag: `venta-${v.id}` }
          : { title: `💰 ¡Vendiste! ${prod} ${usd(+v.payableAmount)}`, body: `Cliente: ${cli}. Llevas ${usd(por.get(vend) || 0)} este mes. Equipo: ${usd(eq)} de ${usd(META_EQUIPO)} (${pct}%).`, tag: `venta-${v.id}` });
        return json({ ok: true, vendedor: vend, subs: lst.length, enviados, fallidos, log });
      }
      const ult = vs.filter(vendidoNx).sort((a, b) => String(b.confirmedAt).localeCompare(String(a.confirmedAt)))[0];
      if (ult) {
        const { por, eq } = totalesNx(vs), vend = ult.sellers?.[0]?.name || "";
        const prod = await productosNx(cfg, ult.id);
        for (const s of lst) await enviar(s, { title: `🧪 Prueba · 💰 Venta de ${nombreCorto(vend) || "sin vendedor"} · ${prod} ${usd(+ult.payableAmount)}`,
          body: `Cliente: ${String(ult.user?.name || "").split(" ").slice(0, 2).join(" ")}. ${nombreCorto(vend)} lleva ${usd(por.get(vend) || 0)} este mes. Equipo: ${usd(eq)} de ${usd(META_EQUIPO)} (${Math.round(eq / META_EQUIPO * 100)}%).`, tag: "test-venta" });
      }
      return json({ ok: true, subs: lst.length, enviados, fallidos, log });
    }
    if (url.searchParams.get("tipo") === "intento") { // ?test=<agente>&tipo=intento: el último intento de compra en Nexus
      const vs = await ventasNexus(cfg, ahoraCol().toISOString().slice(0, 7) + "-01T05:00:00Z");
      if (!vs) return json({ ok: false, error: "no se pudo leer las ventas de Nexus" });
      const v = vs.filter((x) => intentoNx(x.status) && (+x.payableAmount || 0) > 0).sort((a, b) => String(b.occurredAt).localeCompare(String(a.occurredAt)))[0];
      if (v) {
        const vend = v.sellers?.[0]?.name || "", prod = await productosNx(cfg, v.id);
        for (const s of lst) await enviar(s, { title: `🧪 Prueba · 🛒 Intento de compra · ${prod} ${usd(+v.payableAmount)}`,
          body: `${String(v.user?.name || "Un cliente").split(" ").slice(0, 2).join(" ")}${vend ? ` (cliente de ${nombreCorto(vend)})` : ""} está pagando${v.paymentMethod ? ` con ${String(v.paymentMethod).toLowerCase()}` : ""}. Aún no se confirma.`, tag: "test-intento" });
      }
      return json({ ok: true, subs: lst.length, enviados, fallidos, log });
    }
    if (url.searchParams.get("tipo") === "puntos") { // ?test=<agente>&tipo=puntos: la última compra de puntos (intento o confirmada)
      const pts = await puntosNexus(cfg);
      if (!pts) return json({ ok: false, error: "no se pudo leer los puntos de Nexus" });
      const m = pts.sort((a, b) => String(b.occurredAt).localeCompare(String(a.occurredAt)))[0];
      if (m) {
        const conf = m.status === "CONFIRMADA", n = `${Math.round(+m.points || 0).toLocaleString("en-US")} puntos`, c = String(m.user?.fullName || "Un cliente").split(" ").slice(0, 2).join(" ");
        for (const s of lst) await enviar(s, conf ? { title: `🧪 Prueba · 🪙 Compra de puntos · ${usd(+m.amount)}`, body: `${c} compró ${n}.`, tag: "test-pts" }
          : { title: `🧪 Prueba · 🪙 Intento de compra de puntos · ${usd(+m.amount)}`, body: `${c} está comprando ${n}. Aún no se confirma.`, tag: "test-pts" });
      }
      return json({ ok: true, subs: lst.length, enviados, fallidos, log });
    }
    for (const s of lst) await enviar(s, { title: "🔔 Notificaciones activas", body: "Así te llegarán tus FTD, tus leads y el avance de tu meta.", tag: "test" });
    return json({ ok: true, subs: lst.length, enviados, fallidos, log });
  }

  const hoyC = ahoraCol();
  const hoy = hoyC.toISOString().slice(0, 10), mes = hoy.slice(0, 7);
  const mesIniUtc = mes + "-01T05:00:00Z";

  // Metas del mes y FTD de IQ Option del mes por agente
  const { data: metas } = await sb.from("metas_agente").select("agente,meta_ftd,meta_fact_usd").eq("mes", mes);
  const { data: iqMes } = await sb.from("nexus_cuentas").select("agente").eq("broker", "IQOPTION").gte("ftd_at", mesIniUtc);
  const iqDe = (ag: string) => (iqMes || []).filter((x: any) => sameAgent(x.agente, ag)).length;
  const metaDe = (ag: string) => (metas || []).find((m: any) => sameAgent(m.agente, ag)) || null;
  const diasMes = new Date(Date.UTC(+mes.slice(0, 4), +mes.slice(5, 7), 0)).getUTCDate();
  const diasRest = diasMes - hoyC.getUTCDate() + 1;

  const { data: estRows } = await sb.from("push_estado").select("agente,clave,valor");
  const est = new Map<string, number>();
  (estRows || []).forEach((r: any) => est.set(r.agente + "|" + r.clave, +r.valor));
  const nuevosEst: any[] = [];
  const setEst = (agente: string, clave: string, valor: number) => { est.set(agente + "|" + clave, valor); nuevosEst.push({ agente, clave, valor, updated_at: new Date().toISOString() }); };

  // 1) FTD nuevos: se "reclaman" marcando push_at en la misma consulta, así dos corridas no avisan dos veces
  const marca = new Date().toISOString();
  let nuevos: any[] = [];
  if (dry) {
    const { data } = await sb.from("nexus_cuentas").select("id,agente,broker,cuenta,titular,monto_ftd,ftd_at").not("ftd_at", "is", null).is("push_at", null).order("ftd_at").limit(500);
    nuevos = data || [];
  } else {
    const { data } = await sb.from("nexus_cuentas").update({ push_at: marca }).not("ftd_at", "is", null).is("push_at", null).select("id,agente,broker,cuenta,titular,monto_ftd,ftd_at");
    nuevos = (data || []).sort((x: any, y: any) => String(x.ftd_at).localeCompare(String(y.ftd_at)));
  }
  const brokerNom = (b: string) => b === "IQOPTION" ? "IQ Option" : b === "EXNOVA" ? "Exnova" : (b || "broker");
  const quienDe = (c: any) => c.titular ? String(c.titular).split(" ").slice(0, 2).join(" ") : "Un cliente";
  const idDe = (c: any) => c.cuenta ? ` · ID ${c.cuenta}` : ""; // número de cuenta en el broker
  const porAg = new Map<string, any[]>();
  nuevos.forEach((c: any) => { const k = c.agente || "(sin agente)"; if (!porAg.has(k)) porAg.set(k, []); porAg.get(k)!.push(c); });
  for (const [ag, lst] of porAg) {
    const meta = metaDe(ag), metaFtd = +(meta?.meta_ftd || 0), iq = iqDe(ag);
    const avance = metaFtd ? ` Llevas ${iq}/${metaFtd} FTD de IQ (${Math.round(iq / metaFtd * 100)}% de tu meta).` : ` Llevas ${iq} FTD de IQ este mes.`;
    const dests = subsDe(ag);
    if (lst.length > 10) { // ráfaga (p. ej. una recarga grande): uno solo con el total
      const nIq = lst.filter((c) => c.broker === "IQOPTION").length;
      for (const s of dests) await enviar(s, { title: `🎉 ¡${lst.length} FTD nuevos!`, body: `${nIq} de IQ Option${lst.length - nIq ? ` y ${lst.length - nIq} de Exnova` : ""}.` + avance, tag: "ftd" });
      continue;
    }
    for (const c of lst) {
      const iqB = c.broker === "IQOPTION";
      const title = (iqB ? "🎉 ¡Nuevo FTD en IQ Option!" : `🎉 Nuevo FTD en ${brokerNom(c.broker)}`) + idDe(c);
      const body = `${quienDe(c)} depositó ${usd(+c.monto_ftd)}${iqB ? "." : " (no suma a tu meta de IQ)."}` + avance;
      for (const s of dests) await enviar(s, { title, body, tag: "ftd-" + c.id });
    }
  }
  if (nuevos.length && directores.length) {
    if (nuevos.length > 10) {
      const partes = [...porAg].map(([ag, l]) => `${nombreCorto(ag)} ${l.length}`);
      for (const s of directores) await enviar(s, { title: `🎉 ${nuevos.length} FTD nuevos en el equipo`, body: partes.join(" · "), tag: "ftd-equipo" });
    } else {
      for (const c of nuevos) for (const s of directores) await enviar(s, { title: `🎉 FTD de ${nombreCorto(c.agente) || "sin agente"} · ${brokerNom(c.broker)}${idDe(c)}`, body: `${quienDe(c)} depositó ${usd(+c.monto_ftd)}. ${nombreCorto(c.agente)} lleva ${iqDe(c.agente)} FTD de IQ este mes.`, tag: "ftd-" + c.id });
    }
  }

  // 1b) Registros nuevos en Nexus: solo a los directores (se reclaman con push_reg_at)
  let regs: any[] = [];
  if (dry) {
    const { data } = await sb.from("nexus_cuentas").select("id,agente,broker,cuenta,titular,registrado_at").not("registrado_at", "is", null).is("push_reg_at", null).order("registrado_at").limit(500);
    regs = data || [];
  } else {
    const { data } = await sb.from("nexus_cuentas").update({ push_reg_at: marca }).not("registrado_at", "is", null).is("push_reg_at", null).select("id,agente,broker,cuenta,titular,registrado_at");
    regs = (data || []).sort((x: any, y: any) => String(x.registrado_at).localeCompare(String(y.registrado_at)));
  }
  const regsRecientes = regs.filter((r: any) => Date.parse(r.registrado_at) > Date.now() - 864e5); // los viejos solo se marcan
  if (regsRecientes.length && directores.length) {
    if (regsRecientes.length > 10) {
      const cnt = new Map<string, number>();
      regsRecientes.forEach((r: any) => { const k = nombreCorto(r.agente) || "sin agente"; cnt.set(k, (cnt.get(k) || 0) + 1); });
      for (const s of directores) await enviar(s, { title: `📝 ${regsRecientes.length} registros nuevos en el equipo`, body: [...cnt].map(([a, n]) => `${a} ${n}`).join(" · "), tag: "reg-equipo" });
    } else {
      const { count: regHoy } = await sb.from("nexus_cuentas").select("id", { count: "exact", head: true }).gte("registrado_at", hoy + "T05:00:00Z");
      for (const r of regsRecientes) for (const s of directores)
        await enviar(s, { title: `📝 Registro de ${nombreCorto(r.agente) || "sin agente"} · ${brokerNom(r.broker)}${idDe(r)}`, body: `${quienDe(r)} se registró. El equipo lleva ${regHoy ?? "?"} registros hoy.`, tag: "reg-" + r.id });
    }
  }

  // 2) Un aviso por cada lead nuevo asignado (solo los que ya tienen agente; los demás esperan a ser asignados)
  let leads: any[] = [];
  if (dry) {
    const { data } = await sb.from("clientes_lead").select("contact_id,agente,nombre,llegada_at").is("push_at", null).not("agente", "is", null).neq("agente", "sin asignar").limit(500);
    leads = data || [];
  } else {
    const { data } = await sb.from("clientes_lead").update({ push_at: marca }).is("push_at", null).not("agente", "is", null).neq("agente", "sin asignar").select("contact_id,agente,nombre,llegada_at");
    leads = data || [];
  }
  const hoyIniUtc = hoy + "T05:00:00Z";
  const leadsPorAg = new Map<string, any[]>();
  leads.filter((l: any) => !l.llegada_at || Date.parse(l.llegada_at) > Date.now() - 864e5) // los de más de un día solo se marcan
    .forEach((l: any) => { if (!leadsPorAg.has(l.agente)) leadsPorAg.set(l.agente, []); leadsPorAg.get(l.agente)!.push(l); });
  for (const [ag, lst] of leadsPorAg) {
    const dests = subsDe(ag); if (!dests.length) continue;
    const { count } = await sb.from("clientes_lead").select("contact_id", { count: "exact", head: true }).eq("agente", ag).gte("llegada_at", hoyIniUtc);
    const hoyN = count || lst.length;
    if (lst.length > 10) {
      for (const s of dests) await enviar(s, { title: `📥 Te llegaron ${lst.length} leads nuevos`, body: `Hoy llevas ${hoyN} leads. ¡Contáctalos ya!`, tag: "leads" });
      continue;
    }
    for (const l of lst) {
      const nom = String(l.nombre || "").trim() || "Un nuevo cliente";
      for (const s of dests) await enviar(s, { title: "📥 ¡Nuevo lead! Contáctalo ya", body: `${nom} acaba de llegar. Hoy llevas ${hoyN} lead${hoyN === 1 ? "" : "s"}.`, tag: "lead-" + l.contact_id });
    }
  }

  // 3) Hitos de la meta (25/50/75/100% de FTD IQ)
  for (const m of metas || []) {
    const metaFtd = +m.meta_ftd || 0; if (!metaFtd) continue;
    const iq = iqDe(m.agente), hito = Math.min(100, Math.floor(iq / metaFtd * 4) * 25);
    const k = "hito:" + mes, prev = est.get(m.agente + "|" + k) ?? 0;
    if (hito > prev) {
      if (hito >= 25) {
        const t = hito === 100 ? "🏆 ¡CUMPLISTE TU META DE FTD!" : `🔥 ¡Llegaste al ${hito}% de tu meta!`;
        const b = hito === 100 ? `${iq} FTD de IQ este mes. ¡Eres Legendary!` : `Llevas ${iq} de ${metaFtd} FTD de IQ. Te faltan ${metaFtd - iq}.`;
        for (const s of subsDe(m.agente)) await enviar(s, { title: t, body: b, tag: "hito" });
        for (const s of directores) await enviar(s, { title: `${hito === 100 ? "🏆" : "🔥"} ${nombreCorto(m.agente)} llegó al ${hito}% de su meta`, body: `${iq} de ${metaFtd} FTD de IQ.`, tag: "hito-" + norm(m.agente) });
      }
      setEst(m.agente, k, hito);
    }
  }

  // 4) Resumen diario "Así vas de tu meta" (una vez al día, desde las 9 p. m.)
  if (hoyC.getUTCHours() >= HORA_RESUMEN) {
    const agentes = [...new Set(subs.filter((s) => s.rol !== "director").map((s) => s.agente))];
    const pend = agentes.filter((ag) => !est.has(ag + "|resumen:" + hoy));
    if (pend.length) {
      const ventas = await ventasSheet();
      const { data: mHoy } = await sb.from("metricas_diarias").select("agente,leads").eq("fecha", hoy);
      for (const ag of pend) {
        const meta = metaDe(ag), metaFtd = +(meta?.meta_ftd || 0), metaFact = +(meta?.meta_fact_usd || 0);
        const iq = iqDe(ag), v = ventaDe(ventas, ag), fact = v ? v.total : 0;
        const fila = (mHoy || []).find((r: any) => sameAgent(r.agente, ag));
        const leadsHoy = fila ? +fila.leads || 0 : 0;
        const falta = Math.max(0, metaFtd - iq), ritmo = falta && diasRest > 1 ? (falta / (diasRest - 1)).toFixed(1) : null;
        const partes = [
          metaFtd ? `FTD IQ: ${iq}/${metaFtd} (${Math.round(iq / metaFtd * 100)}%)` : `FTD IQ: ${iq}`,
          metaFact ? `Facturación: ${usd(fact)}/${usd(metaFact)} (${Math.round(fact / metaFact * 100)}%)` : `Facturación: ${usd(fact)}`,
          `Leads hoy: ${leadsHoy}`,
        ];
        const cola = falta ? (ritmo ? ` Te faltan ${falta} FTD: ${ritmo} por día.` : ` Te faltan ${falta} FTD.`) : (metaFtd ? " ¡Meta de FTD cumplida! 🏆" : "");
        for (const s of subsDe(ag)) await enviar(s, { title: `📊 Así vas de tu meta, ${nombreCorto(ag)}`, body: partes.join(" · ") + "." + cola, tag: "resumen" });
        setEst(ag, "resumen:" + hoy, 1);
      }
    }
  }

  // 5) Directores: total de leads del día a las 11:59 p. m. (si esa corrida falla, sale en la primera media hora del día siguiente)
  {
    const h = hoyC.getUTCHours(), mi = hoyC.getUTCMinutes();
    let dia: string | null = null;
    if (h === HORA_LEADS_DIR && mi >= MIN_LEADS_DIR) dia = hoy;
    else if (h === 0 && mi < 30) dia = new Date(hoyC.getTime() - 864e5).toISOString().slice(0, 10);
    const forzar = url.searchParams.get("leads_dir"); // ?leads_dir=YYYY-MM-DD para probar
    if (forzar && /^\d{4}-\d{2}-\d{2}$/.test(forzar)) dia = forzar;
    const k = "leads_dir:" + dia;
    if (dia && directores.length && (forzar || !est.has("_equipo|" + k))) {
      const { data: md } = await sb.from("metricas_diarias").select("agente,leads,registros_nexus,ftd_nexus").eq("fecha", dia);
      const filas = (md || []).filter((r: any) => (+r.leads || 0) > 0);
      const totLeads = filas.reduce((a: number, r: any) => a + (+r.leads || 0), 0);
      const totReg = (md || []).reduce((a: number, r: any) => a + (+r.registros_nexus || 0), 0);
      const totFtd = (md || []).reduce((a: number, r: any) => a + (+r.ftd_nexus || 0), 0);
      // Nombre corto; si dos agentes comparten nombre, se agrega la inicial del apellido
      const etiq = (ag: string) => { const p = (ag || "").trim().split(/\s+/); const dup = filas.filter((x: any) => nombreCorto(x.agente) === p[0]).length > 1; return dup && p[1] ? `${p[0]} ${p[1][0]}.` : p[0]; };
      const top = filas.filter((r: any) => +r.leads > 0).sort((a: any, b: any) => +b.leads - +a.leads)
        .map((r: any) => `${r.agente === "sin asignar" ? "Sin asignar" : etiq(r.agente)} ${r.leads}`);
      const fecha = dia.slice(8, 10) + "/" + dia.slice(5, 7);
      for (const s of directores) await enviar(s, {
        title: `📥 Leads recibidos el ${fecha}: ${totLeads}`,
        body: `${totReg} registros · ${totFtd} FTD. ` + (top.length ? top.join(" · ") : "Sin leads por agente."),
        tag: "leads-dia",
      });
      if (!forzar) setEst("_equipo", k, 1);
    }
  }

  // 6) Directores: cada venta nueva confirmada en Nexus (estado CONFIRMADA y monto > 0; las "Sin costo" no avisan).
  //    Se guarda cada venta avisada en push_estado (agente "_nxventa", clave = id). La primera corrida solo guarda la base.
  //    Una venta "En proceso" avisa cuando Nexus la confirma.
  let ventasNuevas = 0, intentosNuevos = 0, puntosNuevos = 0;
  if (directores.length) {
    const vs = await ventasNexus(cfg, mesIniUtc);
    if (vs) {
      const base = !est.has("_equipo|nxventa_base");
      const nuevas = vs.filter((v) => vendidoNx(v) && !est.has("_nxventa|" + v.id))
        .sort((a, b) => String(a.confirmedAt).localeCompare(String(b.confirmedAt)));
      for (const v of nuevas) setEst("_nxventa", v.id, +v.payableAmount || 0);
      if (base) setEst("_equipo", "nxventa_base", 1);
      else if (nuevas.length) {
        const { por, eq } = totalesNx(vs), pct = Math.round(eq / META_EQUIPO * 100);
        const vendedores = [...por.keys()];
        const quien = (n: string) => { const p = (n || "").trim().split(/\s+/); return p[1] && vendedores.filter((x) => nombreCorto(x) === p[0]).length > 1 ? `${p[0]} ${p[1][0]}.` : (p[0] || "Sin vendedor"); };
        if (nuevas.length > 5) {
          const suma = nuevas.reduce((a, v) => a + (+v.payableAmount || 0), 0);
          for (const s of directores) await enviar(s, { title: `💰 ${nuevas.length} ventas nuevas · ${usd(suma)}`, body: `El equipo lleva ${usd(eq)} de ${usd(META_EQUIPO)} este mes (${pct}%).`, tag: "ventas" });
        }
        for (const v of nuevas.slice(0, 20)) {
          const vend = v.sellers?.[0]?.name || "", dests = subsVend(vend), dir = nuevas.length <= 5;
          if (!dests.length && !dir) continue;
          const prod = await productosNx(cfg, v.id), cli = String(v.user?.name || "").split(" ").slice(0, 2).join(" ");
          for (const s of dests) await enviar(s, { title: `💰 ¡Vendiste! ${prod} ${usd(+v.payableAmount)}`,
            body: `Cliente: ${cli}. Llevas ${usd(por.get(vend) || 0)} este mes. Equipo: ${usd(eq)} de ${usd(META_EQUIPO)} (${pct}%).`, tag: `venta-${v.id}` });
          if (dir) for (const s of directores) await enviar(s, {
            title: `💰 Venta de ${quien(vend)} · ${prod} ${usd(+v.payableAmount)}`,
            body: `Cliente: ${String(v.user?.name || "").split(" ").slice(0, 2).join(" ")}. ${quien(vend)} lleva ${usd(por.get(vend) || 0)} este mes. Equipo: ${usd(eq)} de ${usd(META_EQUIPO)} (${pct}%).`,
            tag: `venta-${v.id}`,
          });
        }
      }
      ventasNuevas = base ? 0 : nuevas.length;

      // 6b) Intentos de compra: ventas nuevas en Pendiente / En proceso (con monto). Se avisa una vez por venta;
      //     si luego se confirma, llega además el aviso de venta. Las de más de un día solo se marcan.
      const baseI = !est.has("_equipo|nxint_base");
      const intentos = vs.filter((v) => intentoNx(v.status) && (+v.payableAmount || 0) > 0 && !est.has("_nxint|" + v.id))
        .sort((a, b) => String(a.occurredAt).localeCompare(String(b.occurredAt)));
      for (const v of intentos) setEst("_nxint", v.id, +v.payableAmount || 0);
      if (baseI) setEst("_equipo", "nxint_base", 1);
      const intRec = baseI ? [] : intentos.filter((v) => Date.parse(v.occurredAt) > Date.now() - 864e5);
      if (intRec.length > 5) {
        const suma = intRec.reduce((a, v) => a + (+v.payableAmount || 0), 0);
        for (const s of directores) await enviar(s, { title: `🛒 ${intRec.length} intentos de compra · ${usd(suma)}`, body: "Clientes iniciando el pago. Aún no se confirman.", tag: "intentos" });
      }
      for (const v of intRec.slice(0, 20)) {
        const vend = v.sellers?.[0]?.name || "", dests = subsVend(vend), dir = intRec.length <= 5;
        if (!dests.length && !dir) continue;
        const prod = await productosNx(cfg, v.id), cli = String(v.user?.name || "Un cliente").split(" ").slice(0, 2).join(" ");
        const met = v.paymentMethod ? ` con ${String(v.paymentMethod).toLowerCase()}` : "";
        for (const s of dests) await enviar(s, { title: `🛒 Tu cliente está comprando · ${prod} ${usd(+v.payableAmount)}`,
          body: `${cli} está pagando${met}. Aún no se confirma: acompáñalo para que termine la compra.`, tag: `intento-${v.id}` });
        if (dir) for (const s of directores) await enviar(s, {
          title: `🛒 Intento de compra · ${prod} ${usd(+v.payableAmount)}`,
          body: `${String(v.user?.name || "Un cliente").split(" ").slice(0, 2).join(" ")}${vend ? ` (cliente de ${nombreCorto(vend)})` : ""} está pagando${v.paymentMethod ? ` con ${String(v.paymentMethod).toLowerCase()}` : ""}. Aún no se confirma.`,
          tag: `intento-${v.id}`,
        });
      }
      intentosNuevos = intRec.length;
    }

    // 6c) Compras de puntos: aviso al intentar (Pendiente / En proceso) y al confirmarse.
    //     push_estado "_nxpts": 1 = intento avisado, 2 = confirmada avisada. La primera corrida solo guarda la base.
    const pts = await puntosNexus(cfg);
    if (pts) {
      const baseP = !est.has("_equipo|nxpts_base");
      const cliVend = new Map<string, string>(); // vendedor del cliente, si tiene alguna venta este mes
      for (const v of vs || []) if (v.user?.id && v.sellers?.[0]?.name) cliVend.set(v.user.id, v.sellers[0].name);
      const avisos: { m: any; conf: boolean }[] = [];
      for (const m of pts.sort((a, b) => String(a.occurredAt).localeCompare(String(b.occurredAt)))) {
        const prev = est.get("_nxpts|" + m.id) || 0, nivel = m.status === "CONFIRMADA" ? 2 : intentoNx(m.status) ? 1 : 0;
        if (nivel > prev) { if (!baseP) avisos.push({ m, conf: nivel === 2 }); setEst("_nxpts", m.id, nivel); }
      }
      if (baseP) setEst("_equipo", "nxpts_base", 1);
      const quienP = (m: any) => { const v = cliVend.get(m.user?.id); return `${String(m.user?.fullName || "Un cliente").split(" ").slice(0, 2).join(" ")}${v ? ` (cliente de ${nombreCorto(v)})` : ""}`; };
      const pts$ = (m: any) => `${Math.round(+m.points || 0).toLocaleString("en-US")} puntos`;
      if (avisos.length > 5) {
        const nC = avisos.filter((a) => a.conf).length;
        for (const s of directores) await enviar(s, { title: `🪙 ${avisos.length} movimientos de compra de puntos`, body: `${nC} confirmadas y ${avisos.length - nC} intentos.`, tag: "puntos" });
      }
      for (const { m, conf } of avisos.slice(0, 20)) {
        const vend = cliVend.get(m.user?.id) || "", cli = String(m.user?.fullName || "Un cliente").split(" ").slice(0, 2).join(" ");
        for (const s of subsVend(vend)) await enviar(s, conf
          ? { title: `🪙 Tu cliente compró puntos · ${usd(+m.amount)}`, body: `${cli} compró ${pts$(m)}.`, tag: `pts-${m.id}` }
          : { title: `🪙 Tu cliente está comprando puntos · ${usd(+m.amount)}`, body: `${cli} está comprando ${pts$(m)}. Aún no se confirma.`, tag: `pts-${m.id}` });
        if (avisos.length <= 5) for (const s of directores) await enviar(s, conf
          ? { title: `🪙 Compra de puntos · ${usd(+m.amount)}`, body: `${quienP(m)} compró ${pts$(m)}.`, tag: `pts-${m.id}` }
          : { title: `🪙 Intento de compra de puntos · ${usd(+m.amount)}`, body: `${quienP(m)} está comprando ${pts$(m)}. Aún no se confirma.`, tag: `pts-${m.id}` });
      }
      puntosNuevos = avisos.length;
    }
  }

  if (!dry && nuevosEst.length) await sb.from("push_estado").upsert(nuevosEst, { onConflict: "agente,clave" });
  return json({ ok: true, dry, subs: subs.length, ftd_nuevos: nuevos.length, registros_nuevos: regs.length, leads_nuevos: leads.length, ventas_nuevas: ventasNuevas, intentos_nuevos: intentosNuevos, puntos_nuevos: puntosNuevos, enviados, fallidos, log: log.slice(0, 200) });
});
