import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const GHL = "https://services.leadconnectorhq.com";
const COOLDOWN_MS = 3 * 60 * 60 * 1000;
const ALERT_AFTER = 2;
const INACT_MIN = 60;
const WORK_START = 8, WORK_END = 23;
const ALERT_WINDOW_MS = 3 * 24 * 3600 * 1000; // solo se alerta sobre leads de los ultimos 3 dias

// Normaliza nombres de agente que llegan raros desde GHL a su nombre oficial
const RENAME: Record<string, string> = { "Agente Santiago Viveros": "Santiago Viveros" };
const fixName = (n: string) => RENAME[n] || n;

const REG_STAGE_LIST = [
  { p: "zc618ZmjSoakn6NDDzmZ", s: "388ccf92-dc06-4378-a1b6-ff33967fcb65" },
  { p: "zc618ZmjSoakn6NDDzmZ", s: "bbde2267-1efc-4b4f-b6e8-92742e2f5292" },
  { p: "zc618ZmjSoakn6NDDzmZ", s: "5a4f8adb-118c-4ff5-9767-0eae72dae140" },
  { p: "XXqF6KciSBDMYPBheuMQ", s: "f1f3d7cd-1329-4326-9a12-ffe342f392d1" },
  { p: "XXqF6KciSBDMYPBheuMQ", s: "545b6b86-b707-4db3-8fed-567c5dc385c9" },
  { p: "XXqF6KciSBDMYPBheuMQ", s: "89c1977a-81c3-4466-89b8-94234d08167d" },
  { p: "XXqF6KciSBDMYPBheuMQ", s: "6ddf11d3-8cda-4f6b-85b0-a946882833cc" },
  { p: "FulVaHBJDnhja6keEXRq", s: "8ba5384a-0fa1-4a56-af4b-c80c4825f11d" },
  { p: "FulVaHBJDnhja6keEXRq", s: "d53895b8-9fac-4f71-a958-117ea958a0e6" },
  { p: "hShl1tkmCb3auFbzeot2", s: "687dc10e-7862-4e29-9df4-d95632971c96" },
  { p: "hShl1tkmCb3auFbzeot2", s: "92b5af31-8b46-4a32-8fb2-41561ca762db" },
  { p: "yzuKZIASzV6rfBIZMyTQ", s: "adf76b55-5266-464a-a161-057442571bf7" },
  { p: "yzuKZIASzV6rfBIZMyTQ", s: "4659fdfa-900d-4983-95f6-0c8ce9f4b78c" },
];
const FTD_STAGES = new Set(["5a4f8adb-118c-4ff5-9767-0eae72dae140","6ddf11d3-8cda-4f6b-85b0-a946882833cc","d53895b8-9fac-4f71-a958-117ea958a0e6","92b5af31-8b46-4a32-8fb2-41561ca762db","4659fdfa-900d-4983-95f6-0c8ce9f4b78c"]);
const REG_SET = new Set(REG_STAGE_LIST.map((x) => x.s));
const EXCLUIR = new Set(["alejandro facundo","alejandro facundo junior","dannia cordoba","isabel ramirez","juan carlos","valentina gutierrez","juan miguel pacheco"]);
const norm = (s: string) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function fetchRetry(u: string, opts: any, tries = 3): Promise<Response> {
  let lastErr = "";
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(u, opts); if (r.ok) return r; lastErr = r.status + " " + (await r.text()).slice(0, 200); }
    catch (e) { lastErr = String((e as Error).message || e); }
    if (i < tries - 1) await sleep(1200 * (i + 1));
  }
  throw new Error(lastErr);
}
const dloc = (iso: string) => new Date(new Date(iso).getTime() - 5 * 3600 * 1000).toISOString().slice(0, 10);

Deno.serve(async (req: Request) => {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: cfgRows } = await sb.from("app_config").select("key,value");
  const cfg: Record<string, string> = {};
  (cfgRows || []).forEach((r: any) => (cfg[r.key] = r.value));
  const setCfg = (k: string, v: string) => sb.from("app_config").upsert({ key: k, value: v }, { onConflict: "key" });
  const esc2 = (s: string) => (s || "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" } as any)[c]);
  const fromAddr = cfg.resend_from || "Alertas Seguimiento <onboarding@resend.dev>";

  async function mailTo(to: string, subject: string, html: string): Promise<boolean> {
    if (!cfg.resend_api_key || !to) return false;
    try {
      const r = await fetch("https://api.resend.com/emails", { method: "POST",
        headers: { Authorization: `Bearer ${cfg.resend_api_key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: fromAddr, to: [to], subject, html }) });
      return r.ok;
    } catch (_) { return false; }
  }
  async function sendEmail(subject: string, html: string) { if (cfg.alert_email) await mailTo(cfg.alert_email, subject, html); }

  const url = new URL(req.url);
  const secret = req.headers.get("x-sync-secret") || url.searchParams.get("secret");
  if (!cfg.sync_secret || secret !== cfg.sync_secret) return json({ error: "no autorizado" }, 401);

  if (url.searchParams.get("test") === "email") { await sendEmail("✅ Prueba de alertas", `<p>Correo de prueba.</p>`); return json({ ok: true }); }

  const { data: agsRows } = await sb.from("agentes").select("email,nombre");
  const emailDe = (nombre: string) => {
    const n = norm(nombre);
    let hit = (agsRows || []).find((a: any) => norm(a.nombre) === n);
    if (!hit) hit = (agsRows || []).find((a: any) => { const an = norm(a.nombre); return an && n && an.split(" ").length > 1 && n.split(" ").length > 1 && (an.includes(n) || n.includes(an)); });
    return hit ? hit.email : null;
  };

  let recordatorios = 0;
  try {
    if (cfg.resend_api_key) {
      const nowMs0 = Date.now();
      const nb = new Date(nowMs0 - 5 * 3600 * 1000);
      const hoyB = nb.toISOString().slice(0, 10);
      const horaB = nb.getUTCHours();
      const { data: pagos } = await sb.from("pagos_agendados").select("*").not("fecha", "is", null).neq("estado", "pagado");
      for (const pg of (pagos || [])) {
        const to = emailDe(pg.agente); if (!to) continue;
        const dueMs = Date.parse(`${pg.fecha}T08:00:00.000-05:00`);
        const hoursUntil = (dueMs - nowMs0) / 3600000;
        const info = `${pg.producto ? esc2(pg.producto) + " · " : ""}${pg.monto ? ("$" + Math.round(pg.monto).toLocaleString("en-US")) : ""}`;
        const obs = pg.notas ? `<br>Observaciones: ${esc2(pg.notas)}` : "";
        let subject = "", html = "", campo = "";
        if (pg.fecha === hoyB && horaB >= 8 && !pg.recordado_dia) {
          campo = "recordado_dia";
          subject = `🟢 HOY PAGA ${pg.cliente}`;
          html = `<h2 style="font-family:Arial;color:#16a34a">HOY PAGA: ${esc2(pg.cliente)}</h2><p style="font-family:Arial;font-size:15px">Tienes un pago agendado para <b>HOY</b>. Haz el seguimiento.</p><p style="font-family:Arial">Cliente: <b>${esc2(pg.cliente)}</b><br>${info}${obs}</p>`;
        } else if (pg.fecha > hoyB && !pg.recordado_32h && hoursUntil > 0 && hoursUntil <= 32) {
          campo = "recordado_32h";
          subject = `⏰ Recordatorio: pago agendado — ${pg.cliente}`;
          html = `<h2 style="font-family:Arial">Pago agendado próximo</h2><p style="font-family:Arial;font-size:15px">Recuerda que tienes un pago agendado para el <b>${pg.fecha}</b>.</p><p style="font-family:Arial">Cliente: <b>${esc2(pg.cliente)}</b><br>${info}${obs}</p>`;
        }
        if (campo && await mailTo(to, subject, html)) { await sb.from("pagos_agendados").update({ [campo]: true }).eq("id", pg.id); recordatorios++; }
      }
    }
  } catch (_) {}

  try {
    const token = cfg.ghl_token, loc = cfg.ghl_location_id;
    const H: Record<string,string> = { Authorization: `Bearer ${token}`, Version: "2021-07-28", Accept: "application/json", "Content-Type": "application/json" };
    const now2 = new Date(Date.now() - 5 * 3600 * 1000);
    const hoy = now2.toISOString().slice(0, 10);
    const mesStart = hoy.slice(0, 7) + "-01";

    const uRes = await fetchRetry(`${GHL}/users/?locationId=${loc}`, { headers: H });
    const users = (await uRes.json()).users || [];
    const id2name: Record<string, string> = {};
    const roster: any[] = [];
    users.forEach((u: any) => { const nombre = fixName((u.name || "").replace(/\s+/g, " ").trim());
      id2name[u.id] = nombre; if (u.email && nombre) roster.push({ email: String(u.email).toLowerCase().trim(), nombre }); });
    if (roster.length) { const { error: rErr } = await sb.from("agentes").upsert(roster, { onConflict: "email" }); if (rErr) throw new Error("agentes: " + rErr.message); }

    const ftdRows: any[] = [];
    const regEvDay: Record<string, number> = {};
    const ftdEvDay: Record<string, number> = {};
    const lastAct: Record<string, number> = {};
    const cRegAt: Record<string, number> = {};
    const cFtdAt: Record<string, number> = {};
    for (const st of REG_STAGE_LIST) {
      for (let page = 1; page < 150; page++) {
        const u = `${GHL}/opportunities/search?location_id=${loc}&pipeline_id=${st.p}&pipeline_stage_id=${st.s}&limit=100&page=${page}`;
        const r = await fetchRetry(u, { headers: H }); const opps = (await r.json()).opportunities || [];
        for (const o of opps) {
          const ag = id2name[o.assignedTo] || "sin asignar";
          const changeIso = o.lastStageChangeAt || o.updatedAt || o.createdAt || null;
          if (!changeIso) continue;
          const day = dloc(String(changeIso));
          const ms = Date.parse(changeIso);
          if (ms > (lastAct[ag] || 0)) lastAct[ag] = ms;
          if (day >= mesStart) regEvDay[day + "|" + ag] = (regEvDay[day + "|" + ag] || 0) + 1;
          if (o.contactId) { const p0 = cRegAt[o.contactId]; if (!p0 || ms < p0) cRegAt[o.contactId] = ms; }
          if (FTD_STAGES.has(st.s)) {
            if (day >= mesStart) ftdEvDay[day + "|" + ag] = (ftdEvDay[day + "|" + ag] || 0) + 1;
            if (o.contactId) { const p1 = cFtdAt[o.contactId]; if (!p1 || ms < p1) cFtdAt[o.contactId] = ms; }
            const c = o.contact || {};
            ftdRows.push({ agente: ag, nombre: ((c.name || o.name || "").replace(/\s+/g," ").trim()) || "Sin nombre", ftd: true,
              telefono: c.phone || null, fecha_ftd: day, ghl_opportunity_id: o.id, ghl_contact_id: o.contactId, origen: "ghl" });
          }
        }
        if (opps.length < 100) break;
      }
    }
    let saved = 0;
    for (let i = 0; i < ftdRows.length; i += 200) {
      const chunk = ftdRows.slice(i, i + 200);
      const { error } = await sb.from("leads").upsert(chunk, { onConflict: "ghl_opportunity_id" });
      if (error) throw new Error("upsert: " + error.message); saved += chunk.length;
    }

    let metricasGuardadas = 0;
    const leadsHoy: Record<string, number> = {}, monthLeads: Record<string, number> = {};
    const leadsDay: Record<string, number> = {};
    const clientes: any[] = [];
    try {
      for (let page = 1; page < 120; page++) {
        const body = { locationId: loc, pageLimit: 100, page, filters: [{ field: "dateAdded", operator: "range", value: { gte: `${mesStart}T00:00:00-05:00`, lte: `${hoy}T23:59:59-05:00` } }] };
        const cr = await fetch(`${GHL}/contacts/search`, { method: "POST", headers: H, body: JSON.stringify(body) });
        if (!cr.ok) break;
        const cs = (await cr.json()).contacts || [];
        for (const c of cs) {
          const nm = id2name[c.assignedTo] || "sin asignar";
          const fecha = dloc(c.dateAdded);
          leadsDay[fecha + "|" + nm] = (leadsDay[fecha + "|" + nm] || 0) + 1;
          monthLeads[nm] = (monthLeads[nm] || 0) + 1;
          if (fecha === hoy) leadsHoy[nm] = (leadsHoy[nm] || 0) + 1;
          const addMs = Date.parse(c.dateAdded);
          if (nm !== "sin asignar" && !EXCLUIR.has(norm(nm))) {
            const opps = c.opportunities || [];
            const reg = cRegAt[c.id] || (opps.some((o: any) => REG_SET.has(o.pipelineStageId)) ? addMs : 0);
            const ftd = cFtdAt[c.id] || (opps.some((o: any) => FTD_STAGES.has(o.pipelineStageId)) ? addMs : 0);
            const att = c.attributionSource || c.lastAttributionSource || {};
            const origen = (att.medium || att.sessionSource || "").toString().toLowerCase() || null;
            clientes.push({ contact_id: c.id, agente: nm,
              nombre: ((c.contactName || [c.firstName, c.lastName].filter(Boolean).join(" ") || "Sin nombre").trim()),
              telefono: c.phone || null, email: c.email || null, origen, llegada_at: new Date(addMs).toISOString(),
              registrado_at: reg ? new Date(reg).toISOString() : null,
              ftd_at: ftd ? new Date(ftd).toISOString() : null, updated_at: new Date().toISOString() });
          }
        }
        if (cs.length < 100) break;
      }
      // leads_ghl: leads de GHL; el total (leads) lo calcula un trigger = leads_ghl + leads_px (PartnerX, sync-partnerx)
      const keys = new Set<string>([...Object.keys(leadsDay), ...Object.keys(regEvDay), ...Object.keys(ftdEvDay)]);
      const list = [...keys].map((k) => { const [fecha, agente] = k.split("|");
        return { fecha, agente, leads_ghl: leadsDay[k] || 0, registros: regEvDay[k] || 0, ftd: ftdEvDay[k] || 0, updated_at: new Date().toISOString() }; });
      for (let i = 0; i < list.length; i += 200) {
        const chunk = list.slice(i, i + 200);
        const { error } = await sb.from("metricas_diarias").upsert(chunk, { onConflict: "fecha,agente" });
        if (!error) metricasGuardadas += chunk.length;
      }
    } catch (_) {}

    let alertasLead = 0;
    try {
      if (clientes.length) {
        for (let i = 0; i < clientes.length; i += 200) {
          await sb.from("clientes_lead").upsert(clientes.slice(i, i + 200), { onConflict: "contact_id", ignoreDuplicates: false });
        }
      }
      const { data: cls } = await sb.from("clientes_lead").select("*").gte("llegada_at", new Date(Date.now() - ALERT_WINDOW_MS).toISOString());
      const horaCol = now2.getUTCHours();
      const enHorario = horaCol >= WORK_START && horaCol < WORK_END;
      if (enHorario) {
        const nowMs = Date.now();
        for (const c of (cls || [])) {
          if (c.ftd_at) continue;
          const to = emailDe(c.agente || ""); if (!to) continue;
          const wa = (c.telefono || "").replace(/[^0-9]/g, "");
          const tel = c.telefono ? `<br>Teléfono: <b>${esc2(c.telefono)}</b>${wa ? ` — <a href=\"https://wa.me/${wa}\">Escribir por WhatsApp</a>` : ""}` : "";
          let campo = "", subject = "", head = "", body = "", color = "#dc2626";
          if (!c.registrado_at) {
            const h = (nowMs - Date.parse(c.llegada_at)) / 3600000;
            if (h >= 20 && !c.al_nr_20) { campo = "al_nr_20"; subject = `🚨 ${c.nombre} ESTÁ A 4HRS DE MORIR AL 100%`;
              head = `${esc2(c.nombre)} ESTÁ A 4HRS DE MORIR AL 100%`;
              body = `Lleva <b>${Math.floor(h)} horas</b> sin registrarse. <b>Corre por tu meta y háblale YA.</b>`; }
            else if (h >= 10 && !c.al_nr_10) { campo = "al_nr_10"; subject = `⚠️ SEGUNDO AVISO — Estás dejando morir a ${c.nombre}`;
              head = `SEGUNDO AVISO: estás dejando morir un cliente`; color = "#ea580c";
              body = `<b>${esc2(c.nombre)}</b> lleva <b>${Math.floor(h)} horas</b> sin registrarse.`; }
            else if (h >= 4 && !c.al_nr_4) { campo = "al_nr_4"; subject = `⏳ Se te está perdiendo ${c.nombre}`;
              head = `Se te está perdiendo un cliente`; color = "#d97706";
              body = `<b>${esc2(c.nombre)}</b> llegó hace <b>${Math.floor(h)} horas</b> y aún no tiene registro.`; }
          } else {
            const h = (nowMs - Date.parse(c.registrado_at)) / 3600000;
            if (h >= 20 && !c.al_rg_20) { campo = "al_rg_20"; subject = `🚨 ${c.nombre}: registrado hace ${Math.floor(h)}h y sin FTD`;
              head = `${esc2(c.nombre)} — registrado, pero a punto de perderse`;
              body = `Se registró hace <b>${Math.floor(h)} horas</b> y aún <b>no lo vuelves FTD</b>. Última llamada.`; }
            else if (h >= 10 && !c.al_rg_10) { campo = "al_rg_10"; subject = `⚠️ SEGUNDO AVISO — ${c.nombre} sigue sin FTD`; color = "#ea580c";
              head = `SEGUNDO AVISO: ${esc2(c.nombre)} sigue sin FTD`;
              body = `Ya está <b>registrado</b> hace <b>${Math.floor(h)} horas</b>, pero aún no lo vuelves FTD.`; }
            else if (h >= 4 && !c.al_rg_4) { campo = "al_rg_4"; subject = `⏳ ${c.nombre}: ya registrado, falta el FTD`; color = "#d97706";
              head = `${esc2(c.nombre)} ya está registrado`;
              body = `Se registró hace <b>${Math.floor(h)} horas</b>, pero <b>aún no lo vuelves FTD</b>.`; }
          }
          if (campo) {
            const html = `<div style="font-family:Arial"><h2 style="color:${color};margin:0 0 10px">${head}</h2>`+
              `<p style="font-size:15px;line-height:1.6">${body}</p>`+
              `<p style="font-size:14px">Cliente: <b>${esc2(c.nombre)}</b>${tel}</p>`+
              `<p style="color:#94a3b8;font-size:12px">Aviso automático de NEXUS.</p></div>`;
            if (await mailTo(to, subject, html)) { await sb.from("clientes_lead").update({ [campo]: true }).eq("contact_id", c.contact_id); alertasLead++; }
          }
        }
      }
    } catch (_) {}

    try {
      const nowIso = new Date().toISOString();
      const nowMs = Date.now();
      const horaCol = now2.getUTCHours();
      const enHorario = horaCol >= WORK_START && horaCol < WORK_END;
      const sellers = Object.keys(monthLeads).filter((a) => a !== "sin asignar" && !EXCLUIR.has(norm(a)) && monthLeads[a] > 0);
      const { data: prevRows } = await sb.from("actividad_agente").select("*");
      const prev: Record<string, any> = {}; (prevRows || []).forEach((r: any) => (prev[r.agente] = r));
      const inactivos: { agente: string; mins: number; registros: number }[] = [];
      const ups: any[] = [];
      for (const a of sellers) {
        const r = regEvDay[hoy + "|" + a] || 0;
        const p = prev[a];
        const nuevoDia = !p || p.dia !== hoy;
        let uaMs = lastAct[a] || 0;
        if (p?.ultima_actividad_at) uaMs = Math.max(uaMs, Date.parse(p.ultima_actividad_at));
        let row: any;
        if (nuevoDia) {
          row = { agente: a, dia: hoy, leads_hoy: leadsHoy[a] || 0, registros_hoy: r,
            ultimo_registro_at: r > 0 ? nowIso : null, primer_visto_at: nowIso, alertado: false };
        } else {
          row = { agente: a, dia: hoy, leads_hoy: leadsHoy[a] || 0, registros_hoy: r,
            ultimo_registro_at: p.ultimo_registro_at, primer_visto_at: p.primer_visto_at || nowIso, alertado: p.alertado };
          if (r > (p.registros_hoy || 0)) { row.ultimo_registro_at = nowIso; row.alertado = false; }
        }
        row.ultima_actividad_at = uaMs > 0 ? new Date(uaMs).toISOString() : null;
        if ((leadsHoy[a] || 0) > 0) {
          const ref = row.ultimo_registro_at || row.primer_visto_at;
          const mins = ref ? (nowMs - Date.parse(ref)) / 60000 : 0;
          if (enHorario && mins >= INACT_MIN && !row.alertado) { inactivos.push({ agente: a, mins: Math.round(mins), registros: r }); row.alertado = true; }
        }
        row.updated_at = nowIso;
        ups.push(row);
      }
      if (ups.length) await sb.from("actividad_agente").upsert(ups, { onConflict: "agente" });
      if (inactivos.length) {
        const filas = inactivos.map((x) => `<tr><td style="padding:6px 10px"><b>${x.agente}</b></td><td style="padding:6px 10px">${x.registros} registros hoy</td><td style="padding:6px 10px;color:#b91c1c">${x.mins} min sin registrar</td></tr>`).join("");
        await sendEmail(`⚠️ ${inactivos.length} agente(s) llevan +60 min sin registrar`,
          `<h3 style="font-family:Arial">Agentes inactivos (sin registro en ${INACT_MIN}+ min)</h3><table style="font-family:Arial;border-collapse:collapse;font-size:14px">${filas}</table>`);
      }
    } catch (_) {}

    await sb.from("sync_log").insert({ ok: true, leads: saved, message: null });
    if (cfg.sync_state === "fail") await sendEmail("✅ Sincronización RECUPERADA", `<p>Volvió a la normalidad (${saved} leads).</p>`);
    await setCfg("sync_state", "ok"); await setCfg("fail_count", "0");
    return json({ ok: true, agentes: roster.length, guardados: saved, metricas: metricasGuardadas, recordatorios, clientes: clientes.length, alertas_lead: alertasLead });
  } catch (e) {
    const msg = String((e && (e as Error).message) || e).slice(0, 500);
    await sb.from("sync_log").insert({ ok: false, leads: null, message: msg });
    const failCount = (parseInt(cfg.fail_count || "0") || 0) + 1;
    const lastAlert = cfg.last_alert_at ? Date.parse(cfg.last_alert_at) : 0;
    const cooldownOver = !lastAlert || (Date.now() - lastAlert) > COOLDOWN_MS;
    if (failCount >= ALERT_AFTER && (cfg.sync_state !== "fail" || cooldownOver)) {
      await sendEmail("⚠️ FALLA en la sincronización con GoHighLevel", `<p>Falló <b>${failCount}</b> veces seguidas.</p><pre>${msg.replace(/</g, "&lt;")}</pre>`);
      await setCfg("last_alert_at", new Date().toISOString()); await setCfg("sync_state", "fail");
    }
    await setCfg("fail_count", String(failCount));
    return json({ ok: false, error: msg, fail_count: failCount, recordatorios }, 500);
  }
});

function json(body: unknown, status = 200) { return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }); }
