// Business Intelligence: todas las métricas se calculan a partir de los registros.
// Cada métrica declara su definición, que se muestra en la interfaz.
import type { DataSet, IndustryId } from './types';
import type { RangePreset } from './store';
import { DAY, addDays, startOfDay, weekdayIdx, hourLabel, WEEKDAYS, dateShort } from './format';
import { INDUSTRIES } from '../industries';

export interface Range { from: Date; to: Date; label: string }
export function resolveRange(p: RangePreset, custom: [string, string], nowISO = new Date().toISOString()): Range {
  const now = new Date(nowISO); const t0 = startOfDay(now);
  switch (p) {
    case 'hoy': return { from: t0, to: addDays(t0, 1), label: 'Hoy' };
    case 'ayer': return { from: addDays(t0, -1), to: t0, label: 'Ayer' };
    case '7d': return { from: addDays(t0, -6), to: addDays(t0, 1), label: 'Últimos 7 días' };
    case '30d': return { from: addDays(t0, -29), to: addDays(t0, 1), label: 'Últimos 30 días' };
    case 'mes': return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: addDays(t0, 1), label: 'Mes actual' };
    case 'mes_anterior': return { from: new Date(now.getFullYear(), now.getMonth() - 1, 1), to: new Date(now.getFullYear(), now.getMonth(), 1), label: 'Mes anterior' };
    case 'custom': { const a = new Date(custom[0] + 'T00:00:00'); const b = addDays(new Date(custom[1] + 'T00:00:00'), 1); return { from: a, to: b, label: `${dateShort(a)} – ${dateShort(addDays(b, -1))}` }; }
  }
}
export function previousRange(r: Range): Range {
  const len = r.to.getTime() - r.from.getTime();
  return { from: new Date(r.from.getTime() - len), to: new Date(r.from.getTime()), label: 'Período anterior' };
}

export type Fmt = 'n' | 'money' | 'pct' | 'min' | 'h';
export interface Kpi { id: string; label: string; value: number; prev?: number; fmt: Fmt; def: string; invert?: boolean; hint?: string }

/** Operación unificada: reserva, cita, pedido o venta. */
export interface Op { id: string; clientId: string; date: string; status: 'done' | 'cancel' | 'noshow' | 'pending' | 'active'; value: number; origin: string; ownerId: string; branchId: string; resourceId?: string; serviceId?: string; durationMin?: number }

export function ops(d: DataSet): Op[] {
  if (d.industry === 'restaurants') {
    return d.orders.map(o => ({
      id: o.id, clientId: o.clientId, date: o.createdAt, value: o.subtotal + o.deliveryFee, origin: o.origin, ownerId: o.driverId ?? 's6', branchId: o.branchId,
      status: o.status === 'entregado' || o.status === 'despachado' ? 'done' : o.status === 'cancelado' ? 'cancel' : 'active',
    }));
  }
  if (d.industry === 'digital-business' || d.industry === 'construction') {
    return d.incomes.filter(i => i.refType === 'venta' && i.status === 'activo').map(i => ({ id: i.id, clientId: i.clientId, date: i.date, value: i.total, origin: i.origin, ownerId: i.ownerId, branchId: i.branchId, status: 'done', serviceId: i.serviceId }));
  }
  return d.bookings.map(b => ({
    id: b.id, clientId: b.clientId, date: b.start, value: b.price, origin: b.origin, ownerId: b.ownerId, branchId: b.branchId, resourceId: b.resourceId, serviceId: b.serviceId, durationMin: b.durationMin,
    status: b.status === 'realizada' ? 'done' : b.status === 'cancelada' ? 'cancel' : b.status === 'no_asistio' ? 'noshow' : b.status === 'en_atencion' ? 'active' : 'pending',
  }));
}

export class Ctx {
  d: DataSet; r: Range; p: Range; branch: string; ind: IndustryId; all: Op[]; now: Date;
  constructor(d: DataSet, r: Range, branch: string) {
    this.d = d; this.r = r; this.p = previousRange(r); this.branch = branch; this.ind = d.industry; this.now = new Date();
    this.all = ops(d).filter(o => this.bOk(o.branchId));
  }
  bOk = (b: string) => this.branch === 'all' || b === this.branch;
  inR = (iso: string, r: Range = this.r) => { const t = new Date(iso).getTime(); return t >= r.from.getTime() && t < r.to.getTime(); };
  opsIn(r: Range = this.r) { return this.all.filter(o => this.inR(o.date, r)); }
  leadsIn(r: Range = this.r) { return this.d.clients.filter(c => this.bOk(c.branchId) && this.inR(c.createdAt, r)); }
  incomesIn(r: Range = this.r) { return this.d.incomes.filter(i => i.status === 'activo' && this.bOk(i.branchId) && this.inR(i.date, r)); }
  expensesIn(r: Range = this.r) { return this.d.expenses.filter(e => this.bOk(e.branchId) && this.inR(e.date, r)); }
  commissionsIn(r: Range = this.r) { return this.d.commissions.filter(c => this.inR(c.createdAt, r)); }
  /** Clientes con compra en el período, separando nuevos (primera compra) y recurrentes. */
  buyers(r: Range = this.r) {
    const first = new Map<string, string>(); const countIn = new Map<string, number>();
    for (const o of this.all) if (o.status === 'done') {
      const f = first.get(o.clientId); if (!f || o.date < f) first.set(o.clientId, o.date);
      if (this.inR(o.date, r)) countIn.set(o.clientId, (countIn.get(o.clientId) ?? 0) + 1);
    }
    let nuevos = 0, recurrentes = 0;
    for (const [cid, k] of countIn) { const f = first.get(cid)!; if (this.inR(f, r) && k === 1) nuevos++; else recurrentes++; }
    return { total: countIn.size, nuevos, recurrentes };
  }
  doneValue(r: Range = this.r) { const o = this.opsIn(r).filter(x => x.status === 'done'); return { count: o.length, value: o.reduce((s, x) => s + x.value, 0) }; }
}

const DEF = {
  leads: 'Contactos nuevos creados en el período (todas las fuentes).',
  conversion: 'Leads del período con al menos una operación no cancelada ÷ leads del período.',
  recompra: 'Clientes con compra en el período que ya habían comprado antes (o compraron más de una vez) ÷ clientes con compra en el período.',
  ticket: 'Ingresos de operaciones completadas ÷ número de operaciones completadas.',
  ocupacion: 'Horas reservadas (no canceladas) ÷ horas habilitadas de todos los espacios en el período.',
  inasistencia: 'Citas no asistidas ÷ citas que debían realizarse en el período.',
  pedro: 'Operaciones cuyo origen registrado es Pedro (regla de atribución: Pedro creó la reserva, cita, pedido o agendamiento).',
};

function convRate(c: Ctx, r: Range) {
  const leads = c.leadsIn(r); if (!leads.length) return 0;
  const withOp = new Set(c.all.filter(o => o.status !== 'cancel').map(o => o.clientId));
  if (c.ind === 'digital-business' || c.ind === 'construction') c.d.bookings.forEach(b => { if (b.status !== 'cancelada') withOp.add(b.clientId); });
  return leads.filter(l => withOp.has(l.id)).length / leads.length;
}

export function commercialKpis(c: Ctx): Kpi[] {
  const { r, p } = c; const cfg = INDUSTRIES[c.ind];
  const B = (rr: Range) => c.buyers(rr);
  const rec = (rr: Range) => { const b = B(rr); return b.total ? b.recurrentes / b.total : 0; };
  const tk = (rr: Range) => { const x = c.doneValue(rr); return x.count ? x.value / x.count : 0; };
  const inc = (rr: Range) => c.incomesIn(rr).reduce((s, i) => s + i.total, 0);
  const opsN = (rr: Range, f: (o: Op) => boolean) => c.opsIn(rr).filter(f).length;
  const totalClients = (rr: Range) => c.d.clients.filter(x => c.bOk(x.branchId) && new Date(x.createdAt) < rr.to).length;
  const k = (id: string, label: string, f: (rr: Range) => number, fmt: Fmt, def: string, invert = false): Kpi => ({ id, label, value: f(r), prev: f(p), fmt, def, invert });
  const T = cfg.terms;
  const common = {
    leads: k('leads', c.ind === 'restaurants' ? 'Clientes atendidos' : 'Leads recibidos', rr => c.ind === 'restaurants' ? new Set(c.opsIn(rr).map(o => o.clientId)).size + c.leadsIn(rr).length : c.leadsIn(rr).length, 'n', c.ind === 'restaurants' ? 'Clientes distintos con pedido + contactos nuevos del período.' : DEF.leads),
    nuevos: k('nuevos', 'Clientes nuevos', rr => B(rr).nuevos, 'n', 'Clientes cuya primera compra ocurrió en el período.'),
    recurrentes: k('recurrentes', 'Clientes recurrentes', rr => B(rr).recurrentes, 'n', 'Clientes con compra en el período que ya habían comprado antes o compraron más de una vez.'),
    recompra: k('recompra', 'Tasa de recompra', rec, 'pct', DEF.recompra),
    ticket: k('ticket', 'Ticket promedio', tk, 'money', DEF.ticket),
    conversion: k('conv', 'Conversión', rr => convRate(c, rr), 'pct', DEF.conversion),
    ingresos: k('ingresos', c.ind === 'restaurants' ? 'Ventas totales' : `Ingresos por ${T.bookings.toLowerCase()}`, inc, 'money', 'Suma de ingresos registrados (generados) en el período, sin anulados.'),
    clientes: k('clientes', 'Total de clientes', totalClients, 'n', 'Clientes registrados en la base al final del período.'),
  };
  if (c.ind === 'sports') return [
    common.leads,
    k('gen', 'Reservas generadas', rr => opsN(rr, () => true), 'n', 'Reservas con fecha de juego en el período, en cualquier estado.'),
    k('conf', 'Reservas confirmadas', rr => opsN(rr, o => o.status !== 'cancel' && o.status !== 'pending'), 'n', 'Reservas confirmadas, en curso o realizadas.'),
    k('pedro', 'Reservas por Pedro', rr => opsN(rr, o => o.origin === 'pedro' && o.status !== 'cancel'), 'n', DEF.pedro),
    common.clientes, common.nuevos, common.recurrentes, common.recompra,
    { ...common.conversion, label: 'Conversión lead → reserva' },
    k('cancel', 'Reservas canceladas', rr => opsN(rr, o => o.status === 'cancel'), 'n', 'Reservas canceladas con fecha en el período.', true),
    common.ingresos, common.ticket,
  ];
  if (c.ind === 'beauty-health') return [
    common.leads,
    k('agend', 'Citas agendadas', rr => opsN(rr, () => true), 'n', 'Citas con fecha en el período, en cualquier estado.'),
    k('conf', 'Citas confirmadas', rr => opsN(rr, o => o.status !== 'cancel' && o.status !== 'pending'), 'n', 'Citas confirmadas, en atención o realizadas.'),
    k('real', 'Citas realizadas', rr => opsN(rr, o => o.status === 'done'), 'n', 'Citas atendidas.'),
    k('pedro', 'Citas gestionadas por Pedro', rr => opsN(rr, o => o.origin === 'pedro' && o.status !== 'cancel'), 'n', DEF.pedro),
    common.nuevos, common.recurrentes, common.conversion, common.recompra,
    k('noshow', 'Tasa de inasistencia', rr => { const due = c.opsIn(rr).filter(o => o.status === 'done' || o.status === 'noshow'); return due.length ? due.filter(o => o.status === 'noshow').length / due.length : 0; }, 'pct', DEF.inasistencia, true),
    { ...common.ingresos, label: 'Ingresos por servicios' }, common.ticket,
  ];
  if (c.ind === 'restaurants') return [
    common.leads,
    k('ped', 'Pedidos recibidos', rr => opsN(rr, () => true), 'n', 'Pedidos creados en el período en todas las modalidades.'),
    k('pedro', 'Pedidos por Pedro', rr => opsN(rr, o => o.origin === 'pedro'), 'n', DEF.pedro),
    k('mesas', 'Reservas de mesa', rr => c.d.bookings.filter(b => b.serviceId === 'mesa' && c.bOk(b.branchId) && c.inR(b.start, rr) && b.status !== 'cancelada').length, 'n', 'Reservas de mesa no canceladas con fecha en el período.'),
    k('conf', 'Pedidos confirmados', rr => opsN(rr, o => o.status !== 'cancel'), 'n', 'Pedidos no cancelados.'),
    common.ingresos, common.ticket, common.nuevos, common.recurrentes, common.recompra,
    k('conv', 'Conversación → pedido', rr => { const cv = c.d.conversations.filter(x => c.inR(x.lastAt, rr)); const buyers = new Set(c.opsIn(rr).map(o => o.clientId)); return cv.length ? cv.filter(x => buyers.has(x.clientId)).length / cv.length : 0; }, 'pct', 'Conversaciones del período cuyo cliente hizo un pedido en el período ÷ conversaciones del período.'),
  ];
  // digital y constructoras
  const pres = (rr: Range, f: (s: string) => boolean) => c.d.bookings.filter(b => c.inR(b.start, rr) && f(b.status)).length;
  if (c.ind === 'construction') return [
    common.leads,
    k('calif', 'Leads calificados', rr => c.leadsIn(rr).filter(l => c.d.pipeline.indexOf(l.stage) >= 2).length, 'n', 'Leads del período que llegaron a la etapa "Calificado" o posterior.'),
    k('agend', 'Visitas agendadas', rr => pres(rr, s => s !== 'cancelada'), 'n', 'Visitas a sala de ventas con fecha en el período, no canceladas.'),
    k('pres', 'Visitas realizadas', rr => pres(rr, s => s === 'realizada'), 'n', 'Visitas a sala de ventas marcadas como realizadas.'),
    k('ventas', 'Separaciones', rr => c.doneValue(rr).count, 'n', 'Inmuebles separados en el período.'),
    { ...common.conversion, label: 'Conversión lead → visita' },
    { ...common.ingresos, label: 'Recaudo por separaciones', def: 'Suma de separaciones registradas en el período (no es el valor total de los inmuebles vendidos).' }, { ...common.ticket, label: 'Separación promedio' },
    k('pedro', 'Visitas agendadas por Pedro', rr => c.d.bookings.filter(b => c.inR(b.start, rr) && b.origin === 'pedro' && b.status !== 'cancelada').length, 'n', DEF.pedro),
  ];
  return [
    common.leads,
    k('calif', 'Leads calificados', rr => c.leadsIn(rr).filter(l => c.d.pipeline.indexOf(l.stage) >= 2).length, 'n', 'Leads del período que llegaron a la etapa "Calificado" o posterior.'),
    k('agend', 'Agendamientos', rr => pres(rr, s => s !== 'cancelada'), 'n', 'Presentaciones agendadas con fecha en el período.'),
    k('pres', 'Presentaciones realizadas', rr => pres(rr, s => s === 'realizada'), 'n', 'Presentaciones marcadas como realizadas.'),
    k('ventas', 'Ventas', rr => c.doneValue(rr).count, 'n', 'Ventas registradas (cursos, programas, membresías y mentorías).'),
    common.conversion,
    { ...common.ingresos, label: 'Facturación' }, common.ticket,
    k('pedro', 'Ventas con Pedro', rr => opsN(rr, o => o.origin === 'pedro'), 'n', DEF.pedro),
    common.recompra,
  ];
}

export function headline(c: Ctx): Kpi[] {
  const all = commercialKpis(c);
  const pick = (ids: string[]) => ids.map(id => all.find(k => k.id === id)!).filter(Boolean);
  return c.ind === 'restaurants' ? pick(['ingresos', 'ped', 'ticket', 'pedro']) : (c.ind === 'digital-business' || c.ind === 'construction') ? pick(['ingresos', 'ventas', 'conv', 'agend']) : pick(['ingresos', c.ind === 'sports' ? 'conf' : 'real', 'ticket', 'pedro']);
}

export function series(c: Ctx) {
  const hourly = c.r.to.getTime() - c.r.from.getTime() <= DAY;
  const buckets: { key: string; label: string; ops: number; ingresos: number; pedro: number; prevIngresos?: number }[] = [];
  if (hourly) {
    for (let h = 0; h < 24; h++) buckets.push({ key: String(h), label: hourLabel(h), ops: 0, ingresos: 0, pedro: 0 });
    for (const o of c.opsIn()) if (o.status !== 'cancel') { const h = new Date(o.date).getHours(); buckets[h].ops++; if (o.origin === 'pedro') buckets[h].pedro++; }
    for (const i of c.incomesIn()) buckets[new Date(i.date).getHours()].ingresos += i.total;
    return buckets.filter((b, i) => b.ops || b.ingresos || (i >= 6 && i <= 22));
  }
  const days = Math.round((c.r.to.getTime() - c.r.from.getTime()) / DAY);
  const idx = new Map<string, number>();
  for (let k = 0; k < days; k++) { const dd = addDays(c.r.from, k); const key = dd.toDateString(); idx.set(key, k); buckets.push({ key, label: dateShort(dd), ops: 0, ingresos: 0, pedro: 0, prevIngresos: 0 }); }
  for (const o of c.opsIn()) if (o.status !== 'cancel') { const k = idx.get(new Date(o.date).toDateString()); if (k != null) { buckets[k].ops++; if (o.origin === 'pedro') buckets[k].pedro++; } }
  for (const i of c.incomesIn()) { const k = idx.get(new Date(i.date).toDateString()); if (k != null) buckets[k].ingresos += i.total; }
  for (const i of c.incomesIn(c.p)) { const k = Math.floor((new Date(i.date).getTime() - c.p.from.getTime()) / DAY); if (buckets[k]) buckets[k].prevIngresos! += i.total; }
  return buckets;
}

/** Embudo: leads del período que alcanzaron cada etapa (o una posterior). */
export function funnel(c: Ctx) {
  const leads = c.leadsIn(); const P = c.d.pipeline;
  return P.map((stage, k) => ({ stage, count: leads.filter(l => P.indexOf(l.stage) >= k).length }));
}

export function channels(c: Ctx) {
  const leads = c.leadsIn(); const withOp = new Set(c.all.filter(o => o.status !== 'cancel').map(o => o.clientId));
  const revBy = new Map<string, number>(); for (const i of c.incomesIn()) revBy.set(i.clientId, (revBy.get(i.clientId) ?? 0) + i.total);
  const m = new Map<string, { channel: string; leads: number; conv: number; revenue: number }>();
  for (const l of leads) {
    const x = m.get(l.channel) ?? { channel: l.channel, leads: 0, conv: 0, revenue: 0 };
    x.leads++; if (withOp.has(l.id)) x.conv++; x.revenue += revBy.get(l.id) ?? 0; m.set(l.channel, x);
  }
  return [...m.values()].sort((a, b) => b.leads - a.leads);
}

export function newVsRecurrent(c: Ctx) {
  const weeks: { label: string; nuevos: number; recurrentes: number }[] = [];
  const days = Math.max(1, Math.round((c.r.to.getTime() - c.r.from.getTime()) / DAY));
  const step = days > 21 ? 7 : 1;
  for (let k = 0; k < days; k += step) {
    const rr: Range = { from: addDays(c.r.from, k), to: addDays(c.r.from, Math.min(days, k + step)), label: '' };
    const b = c.buyers(rr); weeks.push({ label: step === 7 ? `Sem ${dateShort(rr.from)}` : dateShort(rr.from), nuevos: b.nuevos, recurrentes: b.recurrentes });
  }
  return weeks;
}

export function staffPerformance(c: Ctx) {
  const cfg = INDUSTRIES[c.ind];
  const people = c.d.staff.filter(s => s.serves);
  const leads = c.leadsIn();
  return people.map(s => {
    const mine = c.opsIn().filter(o => (c.ind === 'beauty-health' ? c.d.bookings.find(b => b.id === o.id)?.staffId === s.id : o.ownerId === s.id));
    const done = mine.filter(o => o.status === 'done');
    const myLeads = leads.filter(l => l.ownerId === s.id);
    const withOp = new Set(mine.filter(o => o.status !== 'cancel').map(o => o.clientId));
    return { id: s.id, name: s.name, role: c.d.roles.find(r => r.id === s.roleId)?.name ?? '', ops: mine.filter(o => o.status !== 'cancel').length, done: done.length, revenue: done.reduce((x, o) => x + o.value, 0), leads: myLeads.length, conv: myLeads.length ? myLeads.filter(l => withOp.has(l.id)).length / myLeads.length : 0, term: cfg.terms.bookings };
  }).sort((a, b) => b.revenue - a.revenue);
}

// ---------- Operación ----------

/** Mapa de calor de ocupación: día de la semana × hora. Valor = ocupación 0–1. */
export function heatmap(c: Ctx, resourceFilter?: (id: string) => boolean) {
  const cfg = INDUSTRIES[c.ind]; const [h0, h1] = cfg.hours;
  const res = c.d.resources.filter(x => c.bOk(x.branchId) && (!resourceFilter || resourceFilter(x.id)));
  const hours = Array.from({ length: h1 - h0 }, (_, i) => h0 + i);
  const occ = Array.from({ length: 7 }, () => hours.map(() => 0));
  const cap = Array.from({ length: 7 }, () => 0);
  const days = Math.round((c.r.to.getTime() - c.r.from.getTime()) / DAY);
  for (let k = 0; k < days; k++) cap[weekdayIdx(addDays(c.r.from, k))] += res.length;
  const resIds = new Set(res.map(x => x.id));
  const list = c.ind === 'restaurants' ? [] : c.d.bookings.filter(b => resIds.has(b.resourceId) && b.status !== 'cancelada' && c.inR(b.start));
  for (const b of list) {
    const s = new Date(b.start); const wd = weekdayIdx(s);
    let m = s.getHours() * 60 + s.getMinutes(); const end = m + b.durationMin;
    while (m < end) { const hi = Math.floor(m / 60) - h0; const nxt = Math.min(end, (Math.floor(m / 60) + 1) * 60); if (hi >= 0 && hi < hours.length) occ[wd][hi] += (nxt - m) / 60; m = nxt; }
  }
  if (c.ind === 'restaurants') {
    // demanda de pedidos por franja (pedidos por hora, normalizado al máximo)
    for (const o of c.opsIn()) { const s = new Date(o.date); const hi = s.getHours() - h0; if (hi >= 0 && hi < hours.length) occ[weekdayIdx(s)][hi] += 1; }
    const max = Math.max(1, ...occ.flat());
    return { hours, cells: occ.map(row => row.map(v => v / max)), raw: occ, mode: 'demanda' as const };
  }
  const cells = occ.map((row, wd) => row.map(v => (cap[wd] ? Math.min(1, v / cap[wd]) : 0)));
  if (c.ind === 'beauty-health') cells[6] = cells[6].map(() => -1); // domingo cerrado
  return { hours, cells, raw: occ, mode: 'ocupacion' as const };
}

export function occupancy(c: Ctx) {
  const cfg = INDUSTRIES[c.ind]; const [h0, h1] = cfg.hours;
  const days = Math.round((c.r.to.getTime() - c.r.from.getTime()) / DAY);
  let openDays = 0; for (let k = 0; k < days; k++) if (!(c.ind === 'beauty-health' && weekdayIdx(addDays(c.r.from, k)) === 6)) openDays++;
  const res = c.d.resources.filter(x => c.bOk(x.branchId));
  const avail = res.length * (h1 - h0) * openDays;
  const bk = c.d.bookings.filter(b => b.serviceId !== 'mesa' && c.bOk(b.branchId) && b.status !== 'cancelada' && c.inR(b.start));
  const booked = bk.reduce((s, b) => s + b.durationMin / 60, 0);
  const revenue = c.incomesIn().reduce((s, i) => s + i.total, 0);
  const byRes = res.map(x => {
    const mine = bk.filter(b => b.resourceId === x.id);
    const hrs = mine.reduce((s, b) => s + b.durationMin / 60, 0);
    const rev = c.incomesIn().filter(i => mine.some(b => b.id === i.refId)).reduce((s, i) => s + i.total, 0);
    return { id: x.id, name: x.name, kind: x.kind, hours: hrs, avail: (h1 - h0) * openDays, occ: openDays ? hrs / ((h1 - h0) * openDays) : 0, revenue: rev, count: mine.length };
  }).sort((a, b) => b.occ - a.occ);
  return { avail, booked, occ: avail ? booked / avail : 0, revenuePerHour: booked ? revenue / booked : 0, byRes, free: Math.max(0, avail - booked) };
}

export function topClients(c: Ctx, n = 8) {
  const m = new Map<string, { count: number; value: number }>();
  for (const o of c.opsIn()) if (o.status === 'done') { const x = m.get(o.clientId) ?? { count: 0, value: 0 }; x.count++; x.value += o.value; m.set(o.clientId, x); }
  return [...m.entries()].map(([id, x]) => ({ client: c.d.clients.find(cl => cl.id === id)!, ...x })).filter(x => x.client).sort((a, b) => b.count - a.count || b.value - a.value).slice(0, n);
}

export function weekdayTotals(c: Ctx) {
  const hm = heatmap(c);
  return WEEKDAYS.map((d, i) => ({ day: d, value: hm.cells[i].filter(v => v >= 0).reduce((s, v) => s + v, 0) / Math.max(1, hm.cells[i].filter(v => v >= 0).length) }));
}

/** Recomendaciones de Pedro calculadas a partir del mapa de calor y los registros (simuladas). */
export interface Rec { title: string; text: string; action: string; stat: string; statLabel: string }
export function recommendations(c: Ctx): Rec[] {
  const hm = heatmap(c); const out: Rec[] = [];
  const cfg = INDUSTRIES[c.ind];
  // franja de 2 horas con menor ocupación entre semana en horario laboral
  let best = { v: 2, wd: 0, h: 0 }; let peak = { v: -1, wd: 0, h: 0 };
  for (let wd = 0; wd < 5; wd++) for (let i = 0; i < hm.hours.length - 1; i++) {
    const h = hm.hours[i]; if (h < 9 || h > 18) continue;
    const v = (hm.cells[wd][i] + hm.cells[wd][i + 1]) / 2;
    if (v < best.v) best = { v, wd, h };
  }
  for (let wd = 0; wd < 7; wd++) for (let i = 0; i < hm.hours.length; i++) if (hm.cells[wd][i] > peak.v) peak = { v: hm.cells[wd][i], wd, h: hm.hours[i] };
  const dayName = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados', 'domingos'];
  const metric = hm.mode === 'demanda' ? 'demanda relativa' : 'ocupación';
  out.push({ title: 'Franja de baja demanda', text: `Los ${dayName[best.wd]} entre las ${hourLabel(best.h)} y las ${hourLabel(best.h + 2)} registran la menor ${metric} (${Math.round(best.v * 100)} %). Considera activar una promoción para clientes recurrentes.`, action: 'Crear campaña', stat: `${Math.round(best.v * 100)} %`, statLabel: `${metric} · ${dayName[best.wd]} ${hourLabel(best.h)}` });
  out.push({ title: 'Franja de mayor demanda', text: `Los ${dayName[peak.wd]} a las ${hourLabel(peak.h)} alcanzan ${Math.round(peak.v * 100)} % de ${metric}. Prioriza clientes recurrentes y pide anticipo en esa franja.`, action: 'Ver configuración', stat: `${Math.round(peak.v * 100)} %`, statLabel: `${metric} · ${dayName[peak.wd]} ${hourLabel(peak.h)}` });
  const now = new Date();
  const lastDone = new Map<string, string>();
  for (const o of c.all) if (o.status === 'done') { const l = lastDone.get(o.clientId); if (!l || o.date > l) lastDone.set(o.clientId, o.date); }
  const inactive = [...lastDone.values()].filter(d => (now.getTime() - new Date(d).getTime()) / DAY > 30).length;
  out.push({ title: 'Clientes para reactivar', text: `${inactive} clientes no registran ${cfg.terms.bookings.toLowerCase()} hace más de 30 días. Pedro puede enviarles un mensaje de reactivación con una promoción autorizada.`, action: 'Crear campaña', stat: `${inactive}`, statLabel: 'clientes sin compra hace +30 días' });
  return out;
}

export function lastPurchaseMap(d: DataSet) {
  const m = new Map<string, { last: string; count: number; value: number; first: string }>();
  for (const o of ops(d)) if (o.status === 'done') {
    const x = m.get(o.clientId) ?? { last: o.date, first: o.date, count: 0, value: 0 };
    x.count++; x.value += o.value; if (o.date > x.last) x.last = o.date; if (o.date < x.first) x.first = o.date; m.set(o.clientId, x);
  }
  return m;
}

/** Segmento configurable: VIP ≥ 6 compras · inactivo sin compra en 45 días · nuevo ≤ 1 compra. */
export const SEGMENT_RULES = { vipMin: 6, inactiveDays: 45 };
export function segmentOf(info: { last: string; count: number } | undefined, createdAt: string, now = new Date()): 'nuevo' | 'recurrente' | 'vip' | 'inactivo' {
  if (!info) return (now.getTime() - new Date(createdAt).getTime()) / DAY > SEGMENT_RULES.inactiveDays ? 'inactivo' : 'nuevo';
  if ((now.getTime() - new Date(info.last).getTime()) / DAY > SEGMENT_RULES.inactiveDays) return 'inactivo';
  if (info.count >= SEGMENT_RULES.vipMin) return 'vip';
  return info.count > 1 ? 'recurrente' : 'nuevo';
}

// ---------- Finanzas ----------
export function finance(c: Ctx) {
  const inc = c.incomesIn(); const incP = c.incomesIn(c.p);
  const exp = c.expensesIn(); const expP = c.expensesIn(c.p);
  const com = c.commissionsIn().filter(x => x.status !== 'anulada'); const comP = c.commissionsIn(c.p).filter(x => x.status !== 'anulada');
  const generated = (l: typeof inc) => l.reduce((s, i) => s + i.total, 0);
  const collected = (l: typeof inc) => l.filter(i => i.reconciliation === 'conciliado').reduce((s, i) => s + i.paid, 0);
  const paidExp = (l: typeof exp) => l.filter(e => e.status === 'pagado').reduce((s, e) => s + e.amount, 0);
  const sum = (l: typeof exp) => l.reduce((s, e) => s + e.amount, 0);
  const csum = (l: typeof com, f?: string) => l.filter(x => !f || x.status === f).reduce((s, x) => s + x.amount, 0);
  const receivable = c.d.incomes.filter(i => i.status === 'activo' && c.bOk(i.branchId) && i.reconciliation !== 'conciliado').reduce((s, i) => s + i.paid, 0)
    + c.d.incomes.filter(i => i.status === 'activo' && c.bOk(i.branchId)).reduce((s, i) => s + (i.total - i.paid), 0);
  const payable = c.d.expenses.filter(e => e.status === 'por_pagar' && c.bOk(e.branchId)).reduce((s, e) => s + e.amount, 0) + c.d.commissions.filter(x => x.status === 'aprobada' || x.status === 'pendiente').reduce((s, x) => s + x.amount, 0);
  const k = (id: string, label: string, v: number, pv: number, def: string, invert = false): Kpi => ({ id, label, value: v, prev: pv, fmt: 'money', def, invert });
  return {
    kpis: [
      k('gen', 'Ingresos totales', generated(inc), generated(incP), 'Ingresos generados (registrados) en el período, sin anulados.'),
      k('col', 'Ingresos cobrados', collected(inc), collected(incP), 'Valor pagado de ingresos ya conciliados. Excluye transferencias pendientes de verificación.'),
      k('exp', 'Gastos', sum(exp), sum(expP), 'Gastos registrados en el período (pagados y por pagar).', true),
      k('comg', 'Comisiones generadas', csum(com), csum(comP), 'Comisiones generadas en el período (sin anuladas).', true),
      k('comp', 'Comisiones pagadas', csum(com, 'pagada'), csum(comP, 'pagada'), 'Comisiones del período ya liquidadas.'),
      k('compe', 'Comisiones pendientes', csum(com, 'pendiente') + csum(com, 'aprobada'), csum(comP, 'pendiente') + csum(comP, 'aprobada'), 'Comisiones pendientes o aprobadas sin pagar.'),
      { id: 'ar', label: 'Cuentas por cobrar', value: receivable, fmt: 'money', def: 'Saldos pendientes + pagos en verificación (a la fecha).' } as Kpi,
      { id: 'ap', label: 'Cuentas por pagar', value: payable, fmt: 'money', def: 'Gastos por pagar + comisiones pendientes o aprobadas (a la fecha).' } as Kpi,
      k('cash', 'Flujo de caja', collected(inc) - paidExp(exp) - csum(com, 'pagada'), collected(incP) - paidExp(expP) - csum(comP, 'pagada'), 'Cobrado − gastos pagados − comisiones pagadas en el período.'),
      k('op', 'Resultado operativo estimado', generated(inc) - sum(exp) - csum(com), generated(incP) - sum(expP) - csum(comP), 'Ingresos generados − gastos − comisiones. No es utilidad neta: no incluye impuestos, depreciaciones ni otras obligaciones.'),
    ],
    byCategory: Object.entries(exp.reduce<Record<string, number>>((m, e) => { m[e.category] = (m[e.category] ?? 0) + e.amount; return m; }, {})).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
    byMethod: Object.entries(inc.reduce<Record<string, number>>((m, i) => { m[i.method] = (m[i.method] ?? 0) + i.total; return m; }, {})).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
    byBranch: c.d.branches.map(b => ({ name: b.name, ingresos: c.d.incomes.filter(i => i.status === 'activo' && i.branchId === b.id && c.inR(i.date)).reduce((s, i) => s + i.total, 0), gastos: c.d.expenses.filter(e => e.branchId === b.id && c.inR(e.date)).reduce((s, e) => s + e.amount, 0) })),
  };
}

export function monthly(d: DataSet, branch: string) {
  const now = new Date(); const out: { label: string; ingresos: number; cobrado: number; gastos: number; comisiones: number }[] = [];
  const bOk = (b: string) => branch === 'all' || b === branch;
  for (let k = 3; k >= 0; k--) {
    const a = new Date(now.getFullYear(), now.getMonth() - k, 1); const b = new Date(now.getFullYear(), now.getMonth() - k + 1, 1);
    const inR = (s: string) => { const t = new Date(s); return t >= a && t < b; };
    out.push({
      label: a.toLocaleDateString('es-CO', { month: 'short' }).replace('.', '') + (k === 0 ? ' (en curso)' : ''),
      ingresos: d.incomes.filter(i => i.status === 'activo' && bOk(i.branchId) && inR(i.date)).reduce((s, i) => s + i.total, 0),
      cobrado: d.incomes.filter(i => i.status === 'activo' && bOk(i.branchId) && inR(i.date) && i.reconciliation === 'conciliado').reduce((s, i) => s + i.paid, 0),
      gastos: d.expenses.filter(e => bOk(e.branchId) && inR(e.date)).reduce((s, e) => s + e.amount, 0),
      comisiones: d.commissions.filter(x => x.status !== 'anulada' && inR(x.createdAt)).reduce((s, x) => s + x.amount, 0),
    });
  }
  return out;
}

/** Audiencia y resultados de campaña calculados con los registros de la demo. */
export function campaignAudience(d: DataSet, segment: string) {
  const lp = lastPurchaseMap(d); const now = new Date();
  const S = segment.toLowerCase();
  return d.clients.filter(c => {
    if (!c.consent) return false;
    const info = lp.get(c.id); const seg = segmentOf(info, c.createdAt, now);
    if (S.includes('inactiv')) return seg === 'inactivo';
    if (S.includes('vip')) return seg === 'vip';
    if (S.includes('recurrent') || S.includes('compradores') || S.includes('frecuente')) return seg === 'recurrente' || seg === 'vip';
    if (S.includes('nuevo')) return seg === 'nuevo';
    if (S.includes('cumplea')) { if (!c.birthday) return false; const [m] = c.birthday.split('-').map(Number); return m === now.getMonth() + 1 || m === ((now.getMonth() + 1) % 12) + 1; }
    if (S.includes('sin seguimiento')) return c.stage === d.pipeline[0];
    if (S.includes('abandon') || S.includes('no finaliz') || S.includes('no terminaron') || S.includes('pendiente')) return c.stage.toLowerCase().includes('pendiente') || c.stage === d.pipeline[2];
    if (S.includes('agendados')) return c.stage === 'Agendado';
    if (S.includes('renovar')) return c.stage === 'Fidelización';
    if (S.includes('pádel') || S.includes('padel')) return c.tags.includes('Pádel');
    if (S.includes('fútbol')) return c.tags.includes('Fútbol 5');
    if (S.includes('próxima visita')) return !!info && (now.getTime() - new Date(info.last).getTime()) / DAY >= 18 && (now.getTime() - new Date(info.last).getTime()) / DAY <= 30;
    if (S.includes('inasist')) return d.bookings.some(b => b.clientId === c.id && b.status === 'no_asistio');
    if (S.includes('domicilio')) return d.orders.some(o => o.clientId === c.id && o.mode === 'domicilio');
    if (S.includes('salón')) return d.orders.some(o => o.clientId === c.id && o.mode === 'salon');
    return seg !== 'inactivo';
  });
}

export function campaignResults(d: DataSet, camp: { startDate: string; endDate: string; segment: string; status: string }) {
  if (camp.status !== 'finalizada' && camp.status !== 'activa') return undefined;
  const aud = campaignAudience(d, camp.segment);
  const a = new Date(camp.startDate + 'T00:00:00'); const b = addDays(new Date(camp.endDate + 'T00:00:00'), 8);
  const ids = new Set(aud.map(x => x.id));
  const conv = new Map<string, number>();
  for (const i of d.incomes) if (i.status === 'activo' && ids.has(i.clientId)) { const t = new Date(i.date); if (t >= a && t < b) conv.set(i.clientId, (conv.get(i.clientId) ?? 0) + i.total); }
  const sent = aud.length; const delivered = Math.round(sent * 0.96); const replies = Math.round(delivered * 0.24);
  return { sent, delivered, replies, conversions: conv.size, revenue: [...conv.values()].reduce((s, v) => s + v, 0) };
}

/** Umbrales de demora del KDS (minutos desde que ingresó el pedido). Usados por la cocina y por el estado de la operación. */
export const KDS_LATE_MIN: Record<string, number> = { nuevo: 5, confirmado: 10, preparacion: 30, listo: 10 };
export function isLateOrder(o: { status: string; createdAt: string }, now = Date.now()) {
  const lim = KDS_LATE_MIN[o.status]; return lim !== undefined && (now - new Date(o.createdAt).getTime()) / 60000 > lim;
}
