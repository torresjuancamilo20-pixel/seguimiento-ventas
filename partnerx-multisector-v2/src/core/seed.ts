// Generador determinista de datos de demostración (ficticios).
// Misma semilla + misma fecha ancla => mismos datos. Todos los indicadores se calculan
// después a partir de estos registros, nunca se escriben cifras a mano.
import type {
  Booking, Campaign, Client, Commission, CommissionRule, Conversation, DataSet, Expense, Income,
  IndustryId, Order, OrderStatus, Origin, PaymentMethod, PedroActivity,
} from './types';
import { INDUSTRIES } from '../industries';
import type { IndustryConfig } from '../industries/types';
import { addDays, startOfDay, weekdayIdx } from './format';

export const DATA_VERSION = 4;
export const HISTORY_DAYS = 75;
export const FUTURE_DAYS = 21;

function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type R = () => number;
const pickOne = <T,>(r: R, a: T[]) => a[Math.floor(r() * a.length)];
const weighted = <T,>(r: R, items: [T, number][]) => {
  const tot = items.reduce((s, [, w]) => s + w, 0); let x = r() * tot;
  for (const [v, w] of items) { if ((x -= w) <= 0) return v; }
  return items[items.length - 1][0];
};

const FIRST = ['Santiago', 'Valentina', 'Sebastián', 'Mariana', 'Juan David', 'Daniela', 'Andrés', 'Laura', 'Camilo', 'Paula', 'Felipe', 'Sofía', 'Mateo', 'Isabella', 'Nicolás', 'Gabriela', 'Julián', 'Manuela', 'Esteban', 'Carolina', 'Tomás', 'Natalia', 'Samuel', 'Luisa', 'David', 'Ana María', 'Alejandro', 'Juliana', 'Miguel', 'Catalina', 'Diego', 'Lucía', 'Simón', 'Antonia', 'Martín', 'Valeria', 'Emilio', 'Sara', 'Jerónimo', 'Mónica', 'Óscar', 'Lorena', 'Hernán', 'Claudia', 'Ricardo', 'Adriana', 'Fabián', 'Ximena'];
const LAST = ['Rodríguez', 'Gómez', 'Martínez', 'López', 'García', 'Ramírez', 'Vargas', 'Perdomo', 'Polanía', 'Cuéllar', 'Trujillo', 'Losada', 'Ospina', 'Cabrera', 'Silva', 'Medina', 'Charry', 'Quintero', 'Andrade', 'Rojas', 'Bonilla', 'Díaz', 'Castro', 'Ortiz', 'Murcia', 'Salazar', 'Tovar', 'Vanegas', 'Lugo', 'Calderón', 'Ruiz', 'Narváez'];
const STREETS = ['Calle 8', 'Carrera 5', 'Calle 21', 'Carrera 16', 'Calle 64', 'Avenida 26', 'Carrera 7', 'Calle 13'];

/** Curvas de demanda (0–1) por día de la semana (Lun=0) y hora. */
function demand(ind: IndustryId, wd: number, h: number, kind = ''): number {
  if (ind === 'sports') {
    const day = [0.55, 0.42, 0.6, 0.72, 0.95, 1, 0.82][wd];
    let hr = h < 6 ? 0 : h < 9 ? 0.35 : h < 12 ? 0.22 : h < 16 ? 0.16 : h < 18 ? 0.5 : h < 22 ? 0.97 : 0.45;
    if (wd >= 5 && h >= 8 && h < 13) hr = kind === 'Pádel' || kind === 'Tenis' ? 0.9 : 0.75;
    if (wd === 1 && h >= 14 && h < 16) hr *= 0.35; // martes 2–4 p. m.: la franja más débil
    return Math.min(0.98, day * hr * 1.05);
  }
  if (ind === 'beauty-health') {
    if (wd === 6) return 0;
    const day = [0.62, 0.55, 0.66, 0.74, 0.92, 1][wd];
    const hr = h < 9 ? 0.45 : h < 12 ? 0.9 : h < 14 ? 0.55 : h < 18 ? 0.95 : 0.6;
    return day * hr;
  }
  if (ind === 'restaurants') {
    const day = [0.6, 0.55, 0.62, 0.75, 1, 1, 0.85][wd];
    const hr = h < 12 ? 0.25 : h < 15 ? 1 : h < 18 ? 0.25 : h < 22 ? 0.95 : 0.3;
    return day * hr;
  }
  if (ind === 'construction') {
    // las salas de ventas reciben más visitas el fin de semana
    const day = [0.5, 0.45, 0.5, 0.55, 0.65, 1, 0.8][wd];
    const hr = h < 9 ? 0.4 : h < 12 ? 0.95 : h < 14 ? 0.5 : h < 17 ? 0.85 : 0.4;
    return day * hr;
  }
  const day = [1, 0.95, 0.9, 0.9, 0.8, 0.4, 0.25][wd];
  const hr = h < 9 ? 0.4 : h < 12 ? 0.9 : h < 14 ? 0.5 : h < 19 ? 0.85 : 0.6;
  return day * hr;
}
export { demand };

function hashStr(s: string) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

export function generate(industry: IndustryId, anchorISO: string): DataSet {
  const cfg = INDUSTRIES[industry];
  const FN = industry === 'digital-business' || industry === 'construction';
  const CONS = industry === 'construction';
  const r = mulberry32(hashStr(industry + anchorISO.slice(0, 10)));
  const now = new Date(anchorISO);
  const today = startOfDay(now);
  const from = addDays(today, -HISTORY_DAYS);
  let seq = 0; const id = (p: string) => `${p}${(++seq).toString(36)}`;
  const servers = cfg.staff.filter(s => s.serves);
  const sellers = cfg.staff.filter(s => ['director', 'exec', 'reception', 'cashier'].includes(s.roleId) || (FN && s.serves));
  const sellerPool = sellers.length ? sellers : servers;

  // ---------- Clientes ----------
  const nClients = { sports: 520, 'beauty-health': 460, restaurants: 900, 'digital-business': 1150, construction: 640 }[industry];
  const clients: Client[] = [];
  for (let i = 0; i < nClients; i++) {
    // la mitad de la base existía antes del período visible (clientes antiguos)
    const old = r() < 0.5;
    const created = old ? addDays(from, -Math.floor(r() * 300) - 1) : addDays(from, Math.floor(Math.pow(r(), 0.85) * (HISTORY_DAYS + 1)));
    created.setHours(7 + Math.floor(r() * 14), Math.floor(r() * 60));
    if (created > now) created.setTime(now.getTime() - 3600000 * (1 + r() * 5));
    const name = `${pickOne(r, FIRST)} ${pickOne(r, LAST)}`;
    const hasBday = r() < 0.55;
    clients.push({
      id: id('cl'), name,
      phone: `+57 3${Math.floor(r() * 3) + 0}${Math.floor(r() * 10)} ${String(Math.floor(r() * 900) + 100)} ${String(Math.floor(r() * 9000) + 1000)}`,
      email: r() < 0.6 ? `${name.split(' ')[0].toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}${Math.floor(r() * 90) + 10}@correo-demo.co` : undefined,
      birthday: hasBday ? `${String(Math.floor(r() * 12) + 1).padStart(2, '0')}-${String(Math.floor(r() * 28) + 1).padStart(2, '0')}` : undefined,
      tags: [], createdAt: created.toISOString(),
      channel: weighted(r, cfg.channels.map((c, k) => [c, k === 0 ? 5 : k === 2 ? 3 : 2] as [typeof c, number])),
      ownerId: pickOne(r, sellerPool).id, branchId: weighted(r, cfg.branches.map((b, k) => [b.id, k === 0 ? 3 : 1] as [string, number])),
      stage: cfg.pipeline[0], consent: r() < 0.9, notes: [],
    });
  }
  // Pareto: unos pocos clientes concentran muchas compras
  const weightsCl = clients.map((c, i) => [c, i % 9 === 0 ? 9 : i % 4 === 0 ? 3 : 1] as [Client, number]);
  const pickClient = (atDate: Date, branchId?: string) => {
    for (let k = 0; k < 12; k++) {
      const c = weighted(r, weightsCl);
      if (new Date(c.createdAt) <= atDate && (!branchId || c.branchId === branchId || k > 8)) return c;
    }
    return clients[Math.floor(r() * clients.length)];
  };

  const bookings: Booking[] = [];
  const orders: Order[] = [];
  const incomes: Income[] = [];
  const pedroLog: PedroActivity[] = [];
  const method = (): PaymentMethod => weighted(r, [['Transferencia', 5], ['Tarjeta', 3], ['Efectivo', FN ? 0.2 : 3], ['Pasarela', FN ? 5 : 0.5]]);
  const origin = (): Origin => weighted(r, [['pedro', 46], ['humano', 38], ['integracion', industry === 'sports' ? 8 : 2], ['web', 8]]);

  const addIncome = (b: { clientId: string; concept: string; refType: Income['refType']; refId: string; serviceId?: string; total: number; paid?: number; date: string; ownerId: string; branchId: string; origin: Origin; m?: PaymentMethod }) => {
    const m = b.m ?? method();
    const recent = now.getTime() - new Date(b.date).getTime() < 2 * 86400000;
    const inc: Income = {
      id: id('in'), clientId: b.clientId, concept: b.concept, refType: b.refType, refId: b.refId, serviceId: b.serviceId,
      total: b.total, paid: b.paid ?? b.total, discount: 0, date: b.date, method: m, ownerId: b.ownerId, branchId: b.branchId, origin: b.origin,
      reconciliation: m === 'Transferencia' && recent && r() < 0.5 ? 'verificacion' : m === 'Efectivo' && recent ? 'pendiente' : 'conciliado',
      voucher: m === 'Transferencia', status: 'activo', auto: true,
    };
    incomes.push(inc); return inc;
  };

  // ---------- Reservas / citas / presentaciones ----------
  if (industry === 'sports' || industry === 'beauty-health' || FN) {
    const [h0, h1] = cfg.hours;
    for (let d = -HISTORY_DAYS; d <= FUTURE_DAYS; d++) {
      const day = addDays(today, d); const wd = weekdayIdx(day);
      for (const res of cfg.resources) {
        const services = cfg.catalog.filter(c => !c.resourceKinds || c.resourceKinds.includes(res.kind) || (c.staffIds && res.staffId && c.staffIds.includes(res.staffId)));
        let h = h0 * 60;
        while (h < h1 * 60) {
          const hour = Math.floor(h / 60);
          const svc = FN ? null : pickOne(r, services.length ? services : cfg.catalog);
          const dur = FN ? (CONS ? 60 : 30) : svc!.durationMin ?? 60;
          let p = demand(industry, wd, hour, res.kind);
          if (FN) p *= CONS ? 0.5 : 0.42;
          if (d > 0) p *= Math.max(0.25, 1 - d / (FUTURE_DAYS + 4)); // el futuro aún se está llenando
          if (h + dur > h1 * 60 || r() > p) { h += industry === 'beauty-health' ? 30 : FN ? 30 : 60; continue; }
          const start = new Date(day); start.setHours(0, h, 0, 0);
          const cl = pickClient(start, res.branchId);
          const past = start.getTime() + dur * 60000 < now.getTime();
          const inProgress = !past && start <= now;
          let status: Booking['status'];
          if (past) status = weighted(r, industry === 'beauty-health' ? [['realizada', 86], ['cancelada', 7], ['no_asistio', 7]] : FN ? [['realizada', 78], ['cancelada', 8], ['no_asistio', 14]] : [['realizada', 91], ['cancelada', 7], ['no_asistio', 2]]);
          else if (inProgress) status = 'en_atencion';
          else status = weighted(r, [['confirmada', d <= 2 ? 75 : 55], ['pendiente', d <= 2 ? 20 : 42], ['cancelada', 3]]);
          const price = FN ? 0 : svc!.price;
          const org = origin();
          const ownerId = FN ? res.staffId! : pickOne(r, sellerPool).id;
          const deposit = FN ? 0 : (svc!.deposit ?? (industry === 'sports' && hour >= 18 ? Math.round(price / 2) : 0));
          const payStatus: Booking['payStatus'] = status === 'realizada' || status === 'en_atencion' ? 'pagado' : status === 'cancelada' || status === 'no_asistio' ? (deposit ? 'anticipo' : 'pendiente') : deposit ? (r() < 0.75 ? 'anticipo' : r() < 0.5 ? 'verificacion' : 'pendiente') : 'pendiente';
          const b: Booking = {
            id: id('bk'), clientId: cl.id, resourceId: res.id, serviceId: svc?.id ?? 'presentacion', staffId: res.staffId ?? ownerId,
            start: start.toISOString(), durationMin: dur, price, deposit, status, payStatus: FN ? 'pendiente' : payStatus,
            origin: org, ownerId, branchId: res.branchId,
          };
          bookings.push(b);
          if (!FN && (status === 'realizada' || status === 'en_atencion')) {
            addIncome({ clientId: cl.id, concept: `${svc!.name} · ${res.name}`, refType: industry === 'sports' ? 'reserva' : 'cita', refId: b.id, serviceId: svc!.id, total: price, date: start.toISOString(), ownerId: b.ownerId, branchId: b.branchId, origin: org });
          } else if (!FN && deposit && (payStatus === 'anticipo')) {
            const depDate = new Date(Math.min(start.getTime() - 86400000, now.getTime() - 3600000));
            addIncome({ clientId: cl.id, concept: `Anticipo · ${svc!.name}`, refType: industry === 'sports' ? 'reserva' : 'cita', refId: b.id, serviceId: svc!.id, total: deposit, date: depDate.toISOString(), ownerId: b.ownerId, branchId: b.branchId, origin: org });
          }
          h += dur + (industry === 'beauty-health' && r() < 0.3 ? 15 : 0);
        }
      }
    }
  }

  // ---------- Restaurantes: pedidos y reservas de mesa ----------
  if (industry === 'restaurants') {
    let num = 1000;
    const products = cfg.catalog.filter(p => p.active);
    const drivers = cfg.staff.filter(s => s.roleId === 'driver');
    for (let d = -HISTORY_DAYS; d <= 0; d++) {
      const day = addDays(today, d); const wd = weekdayIdx(day);
      for (let hour = 11; hour < 23; hour++) {
        const expected = cfg.dailyVolume * demand(industry, wd, hour) / 6.2;
        const k = Math.floor(expected + r());
        for (let j = 0; j < k; j++) {
          const at = new Date(day); at.setHours(hour, Math.floor(r() * 60), 0, 0);
          if (at > now) continue;
          const mode = weighted(r, [['salon', 45], ['domicilio', 38], ['recoger', 17]] as [Order['mode'], number][]);
          const cl = pickClient(at);
          const items = Array.from({ length: 1 + Math.floor(r() * 3) }, () => {
            const p = pickOne(r, products); return { productId: p.id, qty: 1 + (r() < 0.3 ? 1 : 0), mods: p.options && r() < 0.35 ? pickOne(r, p.options) : undefined };
          });
          const subtotal = items.reduce((s, it) => s + (cfg.catalog.find(p => p.id === it.productId)!.price * it.qty), 0);
          const age = (now.getTime() - at.getTime()) / 60000;
          let status: OrderStatus;
          if (age > 95) status = r() < 0.035 ? 'cancelado' : mode === 'salon' ? 'despachado' : 'entregado';
          else if (mode === 'domicilio') status = age < 6 ? 'nuevo' : age < 10 ? 'pago_pendiente' : age < 15 ? 'confirmado' : age < 33 ? 'preparacion' : age < 38 ? 'listo' : age < 42 ? 'asignado' : age < 70 ? 'en_camino' : 'entregado';
          else status = age < 6 ? 'nuevo' : age < 12 ? 'confirmado' : age < 30 ? 'preparacion' : age < 40 ? 'listo' : 'despachado';
          const org = origin(); const m = method();
          const done = status === 'entregado' || status === 'despachado';
          const o: Order = {
            id: id('or'), number: ++num, clientId: cl.id, items, mode, status, createdAt: at.toISOString(),
            updatedAt: at.toISOString(), readyAt: done ? new Date(at.getTime() + (16 + r() * 18) * 60000).toISOString() : undefined,
            deliveredAt: status === 'entregado' && mode === 'domicilio' ? new Date(at.getTime() + (38 + r() * 25) * 60000).toISOString() : undefined,
            subtotal, deliveryFee: mode === 'domicilio' ? pickOne(r, [4000, 5000, 6000, 7000]) : 0,
            payStatus: done ? 'pagado' : m === 'Transferencia' ? 'verificacion' : 'pendiente', payMethod: m, priority: r() < 0.08 ? 'alta' : 'normal',
            origin: mode === 'salon' ? 'humano' : org, branchId: r() < 0.7 ? 'b1' : 'b2',
            table: mode === 'salon' ? `Mesa ${1 + ((num * 7) % 10)}` : undefined,
            address: mode === 'domicilio' ? `${pickOne(r, STREETS)} # ${Math.floor(r() * 80) + 1}-${Math.floor(r() * 90) + 10}` : undefined,
            driverId: mode === 'domicilio' && ['asignado', 'en_camino', 'entregado'].includes(status) ? pickOne(r, drivers).id : undefined,
            instructions: r() < 0.15 ? pickOne(r, ['Sin cubiertos', 'Llamar al llegar', 'Salsas aparte', 'Es para un niño, poco picante']) : undefined,
          };
          orders.push(o);
          if (done) addIncome({ clientId: cl.id, concept: `Pedido #${o.number} · ${mode === 'salon' ? 'salón' : mode}`, refType: 'pedido', refId: o.id, total: subtotal + o.deliveryFee, date: o.readyAt!, ownerId: o.origin === 'pedro' ? 's6' : 's6', branchId: o.branchId, origin: o.origin, m });
        }
      }
    }
    // reservas de mesa
    for (let d = -HISTORY_DAYS; d <= FUTURE_DAYS; d++) {
      const day = addDays(today, d); const wd = weekdayIdx(day);
      for (const res of cfg.resources) {
        for (const hour of [12, 13, 19, 20, 21]) {
          if (r() > demand(industry, wd, hour) * 0.22 * (d > 0 ? 0.6 : 1)) continue;
          const start = new Date(day); start.setHours(hour, r() < 0.5 ? 0 : 30, 0, 0);
          const past = start < now;
          bookings.push({
            id: id('bk'), clientId: pickClient(start).id, resourceId: res.id, serviceId: 'mesa', start: start.toISOString(), durationMin: 90,
            price: 0, deposit: 0, status: past ? weighted(r, [['realizada', 88], ['cancelada', 6], ['no_asistio', 6]]) : weighted(r, [['confirmada', 70], ['pendiente', 30]]),
            payStatus: 'pendiente', origin: origin(), ownerId: 's6', branchId: res.branchId, guests: Math.max(1, Math.min(res.capacity ?? 4, 2 + Math.floor(r() * (res.capacity ?? 4)))),
          });
        }
      }
    }
  }

  // ---------- Negocios digitales: ventas desde presentaciones ----------
  if (FN) {
    for (const b of bookings) {
      if (b.status !== 'realizada') continue;
      if (r() < (CONS ? 0.17 : 0.31)) {
        const pool = CONS ? cfg.catalog.filter(x => (b.branchId === 'b2') === (x.category === 'Mirador del Valle')) : cfg.catalog;
        const p = weighted(r, pool.map((c, k) => [c, [3, 4, 2, 1][k] ?? 1] as [typeof c, number]));
        const date = new Date(new Date(b.start).getTime() + (r() < 0.6 ? 40 : 40 + r() * 4 * 1440) * 60000);
        if (date > now) continue;
        addIncome({ clientId: b.clientId, concept: CONS ? `Separación · ${p.name} · ${p.category}` : p.name, refType: 'venta', refId: b.id, serviceId: p.id, total: CONS ? p.deposit ?? 0 : p.price, date: date.toISOString(), ownerId: b.ownerId, branchId: b.branchId, origin: b.origin === 'pedro' ? 'humano' : b.origin });
        (b as Booking & { sold?: string }).sold = p.id;
      }
    }
    // ventas directas de membresía (sin presentación, cerradas por Pedro)
    if (!CONS) for (let d = -HISTORY_DAYS; d <= 0; d++) {
      const k = Math.floor(r() * 3);
      for (let j = 0; j < k; j++) {
        const at = addDays(today, d); at.setHours(8 + Math.floor(r() * 13), Math.floor(r() * 60));
        if (at > now) continue;
        const cl = pickClient(at);
        addIncome({ clientId: cl.id, concept: 'Membresía Órbita Pro', refType: 'venta', serviceId: 'c3', refId: id('dv'), total: 149000, date: at.toISOString(), ownerId: cl.ownerId, branchId: 'b1', origin: 'pedro', m: 'Pasarela' });
      }
    }
  }

  // ---------- Etapa del pipeline derivada de la actividad ----------
  const byClient = new Map<string, { done: number; future: number; pending: number; buys: number; last?: string }>();
  const touch = (cid: string) => { if (!byClient.has(cid)) byClient.set(cid, { done: 0, future: 0, pending: 0, buys: 0 }); return byClient.get(cid)!; };
  for (const b of bookings) {
    const s = touch(b.clientId);
    if (b.status === 'realizada') { s.done++; s.last = !s.last || b.start > s.last ? b.start : s.last; }
    if (b.status === 'confirmada') s.future++;
    if (b.status === 'pendiente') s.pending++;
  }
  for (const o of orders) { const s = touch(o.clientId); if (o.status === 'entregado' || o.status === 'despachado') { s.done++; s.last = !s.last || o.createdAt > s.last ? o.createdAt : s.last; } else if (o.status !== 'cancelado') s.pending++; }
  for (const i of incomes) if (i.refType === 'venta') touch(i.clientId).buys++;
  const P = cfg.pipeline;
  for (const c of clients) {
    const s = byClient.get(c.id);
    const early = () => P[Math.min(P.length - 1, Math.floor(r() * 3))];
    if (FN) {
      if (s?.buys) c.stage = s.buys > 1 || r() < 0.3 ? P[7] : P[6];
      else if (s?.done) c.stage = r() < 0.7 ? P[5] : P[4];
      else if (s?.future || s?.pending) c.stage = P[3];
      else c.stage = weighted(r, [[P[0], 4], [P[1], 3], [P[2], 2]]);
    } else if (industry === 'restaurants') {
      c.stage = !s ? early() : s.done > 1 ? 'Recompra' : s.done === 1 ? 'Entregado' : s.pending ? 'Pedido en curso' : early();
    } else {
      const last = P[P.length - 1];
      if (s?.done && s.done > 1) c.stage = last;
      else if (s?.future) c.stage = industry === 'sports' ? 'Reserva confirmada' : 'Cita confirmada';
      else if (s?.pending) c.stage = industry === 'sports' ? 'Reserva pendiente' : 'Cita agendada';
      else if (s?.done) c.stage = industry === 'sports' ? 'Servicio realizado' : r() < 0.6 ? 'Seguimiento' : 'Servicio realizado';
      else c.stage = early();
    }
    // etiquetas
    const ageDays = (now.getTime() - new Date(c.createdAt).getTime()) / 86400000;
    if (s?.done && s.done >= 6) c.tags.push('VIP');
    if (r() < 0.25) c.tags.push(industry === 'sports' ? pickOne(r, ['Pádel', 'Fútbol 5', 'Torneos']) : industry === 'beauty-health' ? pickOne(r, ['Uñas', 'Color', 'Barba', 'Facial']) : industry === 'restaurants' ? pickOne(r, ['Domicilio frecuente', 'Familia', 'Eventos']) : CONS ? pickOne(r, ['Vivienda propia', 'Inversión', 'Subsidio']) : pickOne(r, ['Emprendedor', 'Empresa', 'Estudiante']));
    if (ageDays < 3) c.nextFollowUp = addDays(now, 1).toISOString();
  }

  // ---------- Gastos ----------
  const expenses: Expense[] = [];
  for (let mBack = 3; mBack >= 0; mBack--) {
    const base = new Date(today.getFullYear(), today.getMonth() - mBack, 1);
    for (const [cat, amount] of Object.entries(cfg.expenseBase)) {
      const parts = cat === 'Insumos' || cat === 'Publicidad' || cat === 'Proveedores' ? 4 : 1;
      for (let p = 0; p < parts; p++) {
        const date = new Date(base); date.setDate(cat === 'Arriendos' ? 5 : cat === 'Nómina y colaboradores' ? 28 : 3 + p * 7 + Math.floor(r() * 4)); date.setHours(10);
        const due = date > now;
        if (due && mBack > 0) continue;
        expenses.push({
          id: id('ex'), category: cat, concept: expenseConcept(cat, p), amount: Math.round(amount / parts * (0.9 + r() * 0.2) / 1000) * 1000,
          date: date.toISOString(), branchId: r() < 0.7 ? cfg.branches[0].id : cfg.branches[cfg.branches.length - 1].id,
          ownerId: cfg.staff.find(s => s.roleId === 'finance')?.id ?? cfg.staff[0].id, supplier: cat === 'Insumos' || cat === 'Proveedores' ? pickOne(r, ['Distribuidora Andina (demo)', 'Suministros del Sur (demo)', 'Proveedor Central (demo)']) : undefined,
          attachment: r() < 0.85, status: due ? 'por_pagar' : 'pagado',
        });
      }
    }
  }

  // ---------- Comisiones ----------
  const rules = defaultRules(cfg, now.toISOString());
  const commissions = computeCommissions(cfg.id, rules, incomes, bookings, orders, now, r);

  // ---------- Conversaciones ----------
  const conversations: Conversation[] = [];
  const scripts = [cfg.script, ...cfg.extraScripts];
  scripts.forEach((s, k) => {
    const cl: Client = { ...clients[k], id: id('cl'), name: s.client, createdAt: new Date(now.getTime() - (k + 1) * 3 * 3600000).toISOString(), stage: P[Math.min(P.length - 1, 3)], tags: ['Conversación de ejemplo'] };
    clients.push(cl);
    const t0 = new Date(cl.createdAt).getTime();
    conversations.push({
      id: id('cv'), clientId: cl.id, channel: 'WhatsApp', handler: s.lines.some(l => l.from === 'agente') ? 'humano' : 'pedro',
      status: s.lines.some(l => l.from === 'agente') ? 'transferida' : 'resuelta', lastAt: new Date(t0 + s.lines.length * 90000).toISOString(),
      messages: s.lines.map((l, j) => ({ ...l, at: new Date(t0 + j * 90000).toISOString() })), outcome: s.title, scripted: true,
    });
  });
  const recent = clients.filter(c => now.getTime() - new Date(c.createdAt).getTime() < 4 * 86400000).slice(0, 26);
  const openers = openersFor(industry);
  recent.forEach((c, k) => {
    const t = new Date(c.createdAt).getTime();
    const o = openers[k % openers.length];
    const transferred = k % 7 === 3;
    conversations.push({
      id: id('cv'), clientId: c.id, channel: c.channel === 'Instagram' ? 'Instagram' : 'WhatsApp', handler: transferred ? 'humano' : 'pedro',
      status: transferred ? 'transferida' : k % 3 === 0 ? 'abierta' : 'resuelta', lastAt: new Date(t + 4 * 60000).toISOString(),
      messages: [
        { from: 'cliente', text: o[0], at: new Date(t).toISOString() },
        { from: 'pedro', text: o[1].replace('{n}', c.name.split(' ')[0]), at: new Date(t + 40000).toISOString(), action: o[2] },
        ...(transferred ? [{ from: 'sistema' as const, text: 'Transferido a un asesor humano: el cliente pidió hablar con una persona', at: new Date(t + 3 * 60000).toISOString() }] : []),
      ],
    });
  });
  conversations.sort((a, b) => b.lastAt.localeCompare(a.lastAt));

  // ---------- Actividad de Pedro ----------
  const recentPedro = bookings.filter(b => b.origin === 'pedro' && Math.abs(new Date(b.start).getTime() - now.getTime()) < 3 * 86400000).slice(-14);
  for (const b of recentPedro) {
    const cl = clients.find(c => c.id === b.clientId)!;
    pedroLog.push({ at: new Date(Math.min(now.getTime() - 600000 * (1 + Math.floor(r() * 30)), new Date(b.start).getTime() - 3600000)).toISOString(), kind: FN ? 'reserva' : 'reserva', text: `${FN ? (CONS ? 'Agendó visita a sala de ventas' : 'Agendó presentación') : `Registró ${cfg.terms.booking.toLowerCase()}`} para ${cl.name}` });
  }
  for (const o of orders.filter(o => o.origin === 'pedro').slice(-10)) pedroLog.push({ at: o.createdAt, kind: 'pedido', text: `Tomó el pedido #${o.number} (${o.mode === 'domicilio' ? 'domicilio' : 'para recoger'})` });
  pedroLog.push(
    { at: new Date(now.getTime() - 50 * 60000).toISOString(), kind: 'seguimiento', text: 'Envió 12 seguimientos programados (24 h)' },
    { at: new Date(now.getTime() - 3 * 3600000).toISOString(), kind: 'recordatorio', text: `Envió recordatorios de ${cfg.terms.bookings.toLowerCase()} de mañana` },
    { at: new Date(now.getTime() - 5 * 3600000).toISOString(), kind: 'transferencia', text: 'Transfirió 2 conversaciones a un asesor humano' },
  );
  pedroLog.sort((a, b) => b.at.localeCompare(a.at));

  const campaigns = defaultCampaigns(cfg, now);

  return {
    version: DATA_VERSION, industry, generatedAt: now.toISOString(),
    branches: cfg.branches, roles: cfg.roles, staff: cfg.staff, resources: cfg.resources, catalog: cfg.catalog,
    clients, bookings, orders, incomes, expenses, commissionRules: rules, commissions, conversations, campaigns,
    integrations: cfg.integrations.map(i => ({ ...i, lastSync: i.status === 'conectada' ? new Date(now.getTime() - 4 * 60000).toISOString() : undefined })),
    audit: [
      { id: id('au'), at: new Date(now.getTime() - 26 * 3600000).toISOString(), user: cfg.staff[0].name, module: 'Configuración', action: 'Activó módulo', detail: 'Pedro IA' },
      { id: id('au'), at: new Date(now.getTime() - 20 * 3600000).toISOString(), user: cfg.staff.find(s => s.roleId === 'finance')?.name ?? cfg.staff[0].name, module: 'Comisiones', action: 'Aprobó comisiones', detail: 'Liquidación de la quincena anterior' },
      { id: id('au'), at: new Date(now.getTime() - 6 * 3600000).toISOString(), user: cfg.staff[1].name, module: 'Campañas', action: 'Programó campaña', detail: campaigns[1]?.name ?? '' },
    ],
    modules: { ...cfg.modules }, pipeline: [...cfg.pipeline], pedro: { ...cfg.pedro }, pedroLog,
    aiCredits: { included: industry === 'restaurants' ? 12000 : 8000, used: Math.round((industry === 'restaurants' ? 12000 : 8000) * (0.48 + r() * 0.2)) },
  };
}

function expenseConcept(cat: string, p: number) {
  const m: Record<string, string> = {
    'Nómina y colaboradores': 'Nómina del mes', Arriendos: 'Canon de arrendamiento', 'Servicios públicos': 'Energía, agua y gas',
    Mantenimiento: 'Mantenimiento de instalaciones', Publicidad: `Pauta digital · semana ${p + 1}`, Insumos: `Compra de insumos · semana ${p + 1}`,
    Proveedores: `Pedido a proveedor · semana ${p + 1}`, 'Gastos administrativos': 'Contador, papelería y software',
    'Plataformas y software': 'Suscripciones de software', 'Producción de contenido': 'Edición y grabación', Otros: 'Gastos varios',
  };
  return m[cat] ?? cat;
}

export function defaultRules(cfg: IndustryConfig, at: string): CommissionRule[] {
  const base = { version: 1, updatedAt: at, active: true, payCycle: 'quincenal' as const };
  switch (cfg.id) {
    case 'sports': return [
      { ...base, id: 'cr1', name: 'Reservas gestionadas por ejecutivo', scope: 'reserva', type: 'porcentaje', value: 10, pedroGeneratesHuman: false, trigger: 'al_realizar' },
      { ...base, id: 'cr2', name: 'Fútbol 8 · bono fijo', scope: 'servicio', targetId: 'c2', type: 'fijo', value: 5000, pedroGeneratesHuman: false, trigger: 'al_realizar', active: false },
    ];
    case 'beauty-health': return [
      { ...base, id: 'cr1', name: 'Profesionales · servicios', scope: 'profesional', type: 'porcentaje', value: 40, pedroGeneratesHuman: true, trigger: 'al_realizar' },
      { ...base, id: 'cr2', name: 'Odontología · tarifa especial', scope: 'servicio', targetId: 'c7', type: 'porcentaje', value: 30, pedroGeneratesHuman: true, trigger: 'al_realizar' },
    ];
    case 'restaurants': return [
      { ...base, id: 'cr1', name: 'Repartidores · por domicilio entregado', scope: 'general', type: 'fijo', value: 2500, pedroGeneratesHuman: true, trigger: 'al_realizar', payCycle: 'inmediato' },
    ];
    case 'construction': return [
      { ...base, id: 'cr1', name: 'Asesores · por separación', scope: 'ejecutivo', type: 'fijo', value: 600000, pedroGeneratesHuman: false, trigger: 'al_pagar', payCycle: 'mensual' },
      { ...base, id: 'cr2', name: 'Inmobiliaria aliada · separaciones referidas', scope: 'ejecutivo', targetId: 's6', type: 'fijo', value: 1000000, pedroGeneratesHuman: false, trigger: 'al_pagar', payCycle: 'mensual' },
    ];
    default: return [
      { ...base, id: 'cr1', name: 'Ejecutivos · ventas cerradas', scope: 'ejecutivo', type: 'porcentaje', value: 10, pedroGeneratesHuman: false, trigger: 'al_pagar', payCycle: 'mensual' },
      { ...base, id: 'cr2', name: 'Afiliados · ventas referidas', scope: 'ejecutivo', targetId: 's6', type: 'porcentaje', value: 20, pedroGeneratesHuman: false, trigger: 'al_pagar', payCycle: 'mensual' },
    ];
  }
}

/** Genera comisiones aplicando la regla vigente y guardando una copia de ella en cada registro. */
export function computeCommissions(ind: IndustryId, rules: CommissionRule[], incomes: Income[], bookings: Booking[], orders: Order[], now: Date, r: () => number = Math.random): Commission[] {
  const out: Commission[] = []; let k = 0;
  const bk = new Map(bookings.map(b => [b.id, b])); const od = new Map(orders.map(o => [o.id, o]));
  const statusFor = (date: string): Commission['status'] => {
    const d = (now.getTime() - new Date(date).getTime()) / 86400000;
    return d > 16 ? (r() < 0.97 ? 'pagada' : 'anulada') : d > 6 ? 'aprobada' : 'pendiente';
  };
  for (const inc of incomes) {
    if (inc.status !== 'activo') continue;
    for (const rule of rules) {
      if (!rule.active) continue;
      if (ind === 'restaurants') {
        const o = inc.refId ? od.get(inc.refId) : undefined;
        if (!o || o.mode !== 'domicilio' || !o.driverId) continue;
        out.push({ id: `cm${++k}`, incomeId: inc.id, staffId: o.driverId, base: inc.total, amount: rule.value, status: statusFor(inc.date), createdAt: inc.date, rule: { id: rule.id, name: rule.name, type: rule.type, value: rule.value, version: rule.version } });
        continue;
      }
      if (inc.concept.startsWith('Anticipo')) continue;
      if (inc.origin === 'pedro' && !rule.pedroGeneratesHuman) continue;
      if (rule.scope === 'servicio' && inc.serviceId !== rule.targetId) continue;
      if (rule.scope === 'ejecutivo' && rule.targetId && inc.ownerId !== rule.targetId) continue;
      if (rule.scope === 'ejecutivo' && !rule.targetId && inc.ownerId === 's6') continue;
      const b = inc.refId ? bk.get(inc.refId) : undefined;
      const staffId = rule.scope === 'profesional' || ind === 'beauty-health' ? (b?.staffId ?? inc.ownerId) : inc.ownerId;
      // en belleza, la regla general de profesional no aplica cuando hay una regla por servicio
      if (ind === 'beauty-health' && rule.scope === 'profesional' && rules.some(x => x.active && x.scope === 'servicio' && x.targetId === inc.serviceId)) continue;
      const amount = rule.type === 'porcentaje' ? Math.round(inc.total * rule.value / 100) : rule.value;
      out.push({ id: `cm${++k}`, incomeId: inc.id, staffId, base: inc.total, amount, status: statusFor(inc.date), createdAt: inc.date, rule: { id: rule.id, name: rule.name, type: rule.type, value: rule.value, version: rule.version } });
    }
  }
  return out;
}

function openersFor(ind: IndustryId): [string, string, string][] {
  switch (ind) {
    case 'sports': return [
      ['¿Tienen cancha de fútbol 5 para hoy en la noche?', 'Hola, {n}. Hoy tengo la Cancha 2 a las 9:00 p. m. ¿Te la separo?', 'Consultó disponibilidad'],
      ['Precio del pádel?', 'Hola, {n}. La pista de pádel cuesta $90.000 la hora o $135.000 por 90 minutos.', 'Respondió tarifas'],
      ['Quiero reservar todos los jueves', 'Claro, {n}. Te puedo dejar una reserva fija los jueves. ¿A qué hora juegan?', 'Oportunidad de reserva recurrente'],
    ];
    case 'beauty-health': return [
      ['¿Tienen cita para corte hoy?', 'Hola, {n}. Natalia tiene espacio hoy a las 5:00 p. m. ¿Te la agendo?', 'Consultó agenda'],
      ['Cuánto vale la limpieza facial?', 'Hola, {n}. La limpieza facial profunda cuesta $160.000 y dura 90 minutos.', 'Respondió precio'],
      ['Necesito mover mi cita', 'Claro, {n}. ¿Para qué día te queda mejor?', 'Reprogramación en curso'],
    ];
    case 'restaurants': return [
      ['Me regalas la carta porfa', 'Hola, {n}. Aquí está la carta de hoy. ¿Domicilio o para recoger?', 'Compartió carta'],
      ['Tienen mesa para 4 hoy?', 'Hola, {n}. Hoy a las 8:00 p. m. tengo la Mesa 5. ¿La reservo?', 'Consultó mesas'],
      ['¿Hasta qué hora hacen domicilios?', 'Hola, {n}. Tomamos pedidos hasta las 10:30 p. m.', 'Respondió horario'],
    ];
    case 'construction': return [
      ['Precio de los apartamentos de Reserva del Río?', 'Hola, {n}. Hay apartamentos de 2 y 3 alcobas desde $248.000.000. ¿Buscas para vivir o para invertir?', 'Calificación iniciada'],
      ['Cuánto es la separación?', 'Hola, {n}. Depende del inmueble: desde $5.000.000. Un asesor te entrega el plan de pagos completo.', 'Respondió separación'],
      ['Puedo ir a ver el apartamento modelo el sábado?', 'Claro, {n}. El sábado tengo visitas a las 10:00 a. m. y a las 11:30 a. m. ¿Cuál te sirve?', 'Consultó agenda de sala de ventas'],
    ];
    default: return [
      ['Info del curso por favor', 'Hola, {n}. Con gusto. Para orientarte mejor: ¿qué te gustaría lograr con el curso?', 'Calificación iniciada'],
      ['¿Cuánto cuesta la membresía?', 'Hola, {n}. La Membresía Órbita Pro cuesta $149.000 al mes e incluye clases semanales en vivo.', 'Respondió precio'],
      ['Quiero hablar con un asesor', 'Claro, {n}. Te comunico con un asesor del equipo.', 'Solicitud de asesor'],
    ];
  }
}

function defaultCampaigns(cfg: IndustryConfig, now: Date): Campaign[] {
  const d = (k: number) => addDays(now, k).toISOString().slice(0, 10);
  const promo = cfg.pedro.promos[0] ?? '';
  const list: Campaign[] = [
    { id: 'cp1', name: 'Reactivación de inactivos', segment: cfg.segments.find(s => s.includes('inactivos')) ?? cfg.segments[3], objective: 'Recuperar clientes', channel: 'WhatsApp', message: 'Hola {nombre}, hace un tiempo no te vemos. Tenemos algo para ti esta semana.', startDate: d(-24), endDate: d(-17), sendTime: '10:00', promo: { type: 'porcentaje', value: 15, label: '15 % en la próxima compra' }, status: 'finalizada', audience: 0 },
    { id: 'cp2', name: promo ? 'Promoción franja de baja demanda' : 'Promoción de temporada', segment: cfg.segments[1], objective: 'Aumentar ocupación', channel: 'WhatsApp', message: promo, startDate: d(1), endDate: d(14), sendTime: '09:30', promo: { type: 'porcentaje', value: 20, label: promo || '20 %' }, status: 'programada', audience: 0 },
    { id: 'cp3', name: 'Cumpleaños del mes', segment: cfg.segments.find(s => s.includes('Cumpleaños')) ?? cfg.segments[4], objective: 'Fidelización', channel: 'WhatsApp', message: '¡Feliz cumpleaños, {nombre}! Este mes tienes un beneficio especial.', startDate: d(-10), endDate: d(20), sendTime: '08:00', promo: { type: 'beneficio', value: 0, label: 'Beneficio de cumpleaños' }, status: 'activa', audience: 0 },
    { id: 'cp4', name: 'Recuperar abandonos', segment: cfg.segments.find(s => /abandon|no finaliz|No terminaron/.test(s)) ?? cfg.segments[5], objective: 'Recuperar ventas', channel: 'WhatsApp', message: 'Hola {nombre}, vimos que no terminaste tu proceso. ¿Te ayudamos?', startDate: d(-40), endDate: d(-33), sendTime: '11:00', promo: { type: 'ninguna', value: 0, label: 'Sin promoción' }, status: 'finalizada', audience: 0 },
  ];
  return list;
}
