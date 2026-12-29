// Estado de la demo. Los datos base se regeneran de forma determinista y sobre ellos se
// reaplican las acciones del usuario guardadas en localStorage (persistencia local liviana).
import { create } from 'zustand';
import type {
  AuditEntry, Booking, Campaign, CatalogItem, Client, CommissionRule, CommissionStatus, DataSet, Expense, Income,
  IndustryId, Order, OrderStatus, PedroConfig, Role, Staff,
} from './types';
import { computeCommissions, DATA_VERSION, generate } from './seed';
import { uid } from './format';
import { INDUSTRIES } from '../industries';

export type Action =
  | { t: 'booking.create'; b: Booking }
  | { t: 'booking.update'; id: string; patch: Partial<Booking> }
  | { t: 'order.create'; o: Order }
  | { t: 'order.status'; id: string; status: OrderStatus; driverId?: string; at: string }
  | { t: 'order.pay'; id: string; at: string }
  | { t: 'client.create'; c: Client }
  | { t: 'client.update'; id: string; patch: Partial<Client> }
  | { t: 'income.create'; i: Income }
  | { t: 'income.update'; id: string; patch: Partial<Income> }
  | { t: 'expense.create'; e: Expense }
  | { t: 'rule.upsert'; rule: CommissionRule }
  | { t: 'commission.status'; ids: string[]; status: CommissionStatus }
  | { t: 'module.toggle'; key: string }
  | { t: 'campaign.upsert'; c: Campaign }
  | { t: 'pedro.update'; patch: Partial<PedroConfig> }
  | { t: 'integration.toggle'; id: string; at: string }
  | { t: 'catalog.upsert'; item: CatalogItem }
  | { t: 'role.upsert'; role: Role }
  | { t: 'staff.upsert'; s: Staff }
  | { t: 'pipeline.set'; stages: string[] };

interface Stamped { a: Action; at: string; user: string }

const KEY = (i: IndustryId) => `partnerx-demo:${i}:v${DATA_VERSION}`;
const USER = 'Usuario demo';

function load(i: IndustryId): { anchor: string; log: Stamped[] } {
  try {
    const raw = localStorage.getItem(KEY(i));
    if (raw) {
      const p = JSON.parse(raw) as { anchor: string; log: Stamped[] };
      const sameDay = p.anchor.slice(0, 10) === new Date().toISOString().slice(0, 10);
      if (p.log.length || sameDay) return p;
    }
  } catch { /* almacenamiento no disponible: la demo funciona en memoria */ }
  return { anchor: new Date().toISOString(), log: [] };
}
function save(i: IndustryId, anchor: string, log: Stamped[]) {
  try { localStorage.setItem(KEY(i), JSON.stringify({ anchor, log })); } catch { /* ignorar */ }
}

function audit(d: DataSet, s: Stamped, module: string, action: string, detail: string) {
  const e: AuditEntry = { id: uid('au'), at: s.at, user: s.user, module, action, detail };
  d.audit.unshift(e);
}

function addIncomeWithCommissions(d: DataSet, inc: Income) {
  d.incomes.push(inc);
  // el motor de comisiones puede desactivarse por completo desde Configuración > Módulos
  if (!d.modules.comisiones) return;
  const extra = computeCommissions(d.industry, d.commissionRules, [inc], d.bookings, d.orders, new Date(inc.date), () => 0.5)
    .map(c => ({ ...c, id: uid('cm'), status: 'pendiente' as const }));
  d.commissions.push(...extra);
}

function apply(d: DataSet, s: Stamped) {
  const a = s.a;
  const cfg = INDUSTRIES[d.industry];
  const cname = (id: string) => d.clients.find(c => c.id === id)?.name ?? '';
  switch (a.t) {
    case 'booking.create':
      d.bookings.push(a.b);
      audit(d, s, cfg.terms.agenda, `Creó ${cfg.terms.booking.toLowerCase()}`, `${cname(a.b.clientId)} · ${new Date(a.b.start).toLocaleString('es-CO')}`);
      break;
    case 'booking.update': {
      const b = d.bookings.find(x => x.id === a.id); if (!b) break;
      const before = { ...b };
      Object.assign(b, a.patch);
      const what = a.patch.status === 'cancelada' ? 'Canceló' : a.patch.start ? 'Reprogramó' : 'Editó';
      audit(d, s, cfg.terms.agenda, `${what} ${cfg.terms.booking.toLowerCase()}`, `${cname(b.clientId)}${a.patch.start ? ` · de ${new Date(before.start).toLocaleString('es-CO')} a ${new Date(b.start).toLocaleString('es-CO')}` : a.patch.status ? ` · estado: ${a.patch.status}` : ''}`);
      if (a.patch.status === 'realizada' && before.status !== 'realizada' && b.price > 0 && !d.incomes.some(i => i.refId === b.id && !i.concept.startsWith('Anticipo'))) {
        const paidDeposit = d.incomes.filter(i => i.refId === b.id).reduce((x, i) => x + i.paid, 0);
        const svc = d.catalog.find(c => c.id === b.serviceId);
        addIncomeWithCommissions(d, { id: uid('in'), clientId: b.clientId, concept: `${svc?.name ?? 'Servicio'} · saldo`, refType: d.industry === 'sports' ? 'reserva' : 'cita', refId: b.id, serviceId: b.serviceId, total: b.price - paidDeposit, paid: b.price - paidDeposit, discount: 0, date: s.at, method: 'Tarjeta', ownerId: b.ownerId, branchId: b.branchId, origin: b.origin, reconciliation: 'pendiente', voucher: false, status: 'activo', auto: true });
        b.payStatus = 'pagado';
      }
      break;
    }
    case 'order.create':
      d.orders.push(a.o);
      audit(d, s, 'Pedidos', 'Registró pedido', `#${a.o.number} · ${cname(a.o.clientId)}`);
      break;
    case 'order.status': {
      const o = d.orders.find(x => x.id === a.id); if (!o) break;
      o.status = a.status; o.updatedAt = a.at;
      if (a.driverId) o.driverId = a.driverId;
      if (a.status === 'listo') o.readyAt = a.at;
      if (a.status === 'entregado') o.deliveredAt = a.at;
      audit(d, s, 'Pedidos', 'Cambió estado', `#${o.number} → ${a.status}`);
      if ((a.status === 'entregado' || a.status === 'despachado') && o.payStatus === 'pagado' && !d.incomes.some(i => i.refId === o.id)) {
        addIncomeWithCommissions(d, { id: uid('in'), clientId: o.clientId, concept: `Pedido #${o.number}`, refType: 'pedido', refId: o.id, total: o.subtotal + o.deliveryFee, paid: o.subtotal + o.deliveryFee, discount: 0, date: a.at, method: o.payMethod, ownerId: 's6', branchId: o.branchId, origin: o.origin, reconciliation: 'conciliado', voucher: o.payMethod === 'Transferencia', status: 'activo', auto: true });
      }
      break;
    }
    case 'order.pay': {
      const o = d.orders.find(x => x.id === a.id); if (!o) break;
      o.payStatus = 'pagado';
      audit(d, s, 'Pedidos', 'Confirmó pago', `#${o.number} · ${o.payMethod} conciliado por caja`);
      if ((o.status === 'entregado' || o.status === 'despachado') && !d.incomes.some(i => i.refId === o.id)) {
        addIncomeWithCommissions(d, { id: uid('in'), clientId: o.clientId, concept: `Pedido #${o.number}`, refType: 'pedido', refId: o.id, total: o.subtotal + o.deliveryFee, paid: o.subtotal + o.deliveryFee, discount: 0, date: a.at, method: o.payMethod, ownerId: 's6', branchId: o.branchId, origin: o.origin, reconciliation: 'conciliado', voucher: o.payMethod === 'Transferencia', status: 'activo', auto: true });
      }
      break;
    }
    case 'client.create': d.clients.push(a.c); audit(d, s, 'Clientes', 'Creó cliente', a.c.name); break;
    case 'client.update': {
      const c = d.clients.find(x => x.id === a.id); if (!c) break;
      const prevStage = c.stage; Object.assign(c, a.patch);
      audit(d, s, 'Clientes', a.patch.stage && a.patch.stage !== prevStage ? 'Movió etapa' : 'Editó cliente', a.patch.stage && a.patch.stage !== prevStage ? `${c.name}: ${prevStage} → ${a.patch.stage}` : c.name);
      break;
    }
    case 'income.create': addIncomeWithCommissions(d, a.i); audit(d, s, 'Administración', 'Registró ingreso', `${a.i.concept} · $${a.i.paid.toLocaleString('es-CO')}`); break;
    case 'income.update': {
      const i = d.incomes.find(x => x.id === a.id); if (!i) break;
      Object.assign(i, a.patch);
      if (a.patch.status === 'anulado' || a.patch.status === 'devuelto') d.commissions.filter(c => c.incomeId === i.id && c.status !== 'pagada').forEach(c => { c.status = 'anulada'; });
      audit(d, s, 'Administración', a.patch.status ? `Marcó ingreso como ${a.patch.status}` : a.patch.reconciliation ? 'Concilió ingreso' : 'Editó ingreso', i.concept);
      break;
    }
    case 'expense.create': d.expenses.push(a.e); audit(d, s, 'Administración', 'Registró gasto', `${a.e.category} · ${a.e.concept} · $${a.e.amount.toLocaleString('es-CO')}`); break;
    case 'rule.upsert': {
      const k = d.commissionRules.findIndex(x => x.id === a.rule.id);
      if (k >= 0) d.commissionRules[k] = a.rule; else d.commissionRules.push(a.rule);
      audit(d, s, 'Comisiones', k >= 0 ? `Editó regla (v${a.rule.version})` : 'Creó regla', `${a.rule.name}: ${a.rule.type === 'porcentaje' ? `${a.rule.value} %` : `$${a.rule.value.toLocaleString('es-CO')}`}${a.rule.active ? '' : ' · inactiva'}`);
      break;
    }
    case 'commission.status':
      d.commissions.filter(c => a.ids.includes(c.id)).forEach(c => { c.status = a.status; });
      audit(d, s, 'Comisiones', `Marcó ${a.ids.length} comisión(es) como ${a.status}`, '');
      break;
    case 'module.toggle':
      d.modules[a.key] = !d.modules[a.key];
      audit(d, s, 'Configuración', d.modules[a.key] ? 'Activó módulo' : 'Desactivó módulo', a.key);
      break;
    case 'campaign.upsert': {
      const k = d.campaigns.findIndex(x => x.id === a.c.id);
      if (k >= 0) d.campaigns[k] = a.c; else d.campaigns.unshift(a.c);
      audit(d, s, 'Campañas', k >= 0 ? 'Editó campaña' : 'Creó campaña', a.c.name);
      break;
    }
    case 'pedro.update':
      Object.assign(d.pedro, a.patch);
      audit(d, s, 'Pedro IA', 'active' in a.patch ? (a.patch.active ? 'Activó a Pedro' : 'Pausó a Pedro') : 'Editó configuración', Object.keys(a.patch).join(', '));
      break;
    case 'integration.toggle': {
      const it = d.integrations.find(x => x.id === a.id); if (!it) break;
      if (it.status === 'conectada') { it.status = 'desconectada'; }
      else if (it.status === 'desconectada') { it.status = 'conectada'; it.lastSync = a.at; }
      audit(d, s, 'Integraciones', it.status === 'conectada' ? 'Reconectó (simulado)' : 'Desconectó (simulado)', it.name);
      break;
    }
    case 'catalog.upsert': {
      const k = d.catalog.findIndex(x => x.id === a.item.id);
      if (k >= 0) d.catalog[k] = a.item; else d.catalog.push(a.item);
      audit(d, s, cfg.terms.services, k >= 0 ? 'Editó' : 'Creó', `${a.item.name} · $${a.item.price.toLocaleString('es-CO')}${a.item.active ? '' : ' · inactivo'}`);
      break;
    }
    case 'role.upsert': {
      const k = d.roles.findIndex(x => x.id === a.role.id);
      if (k >= 0) d.roles[k] = a.role; else d.roles.push(a.role);
      audit(d, s, 'Permisos', k >= 0 ? 'Editó rol' : 'Creó rol', a.role.name);
      break;
    }
    case 'staff.upsert': {
      const k = d.staff.findIndex(x => x.id === a.s.id);
      if (k >= 0) d.staff[k] = a.s; else d.staff.push(a.s);
      audit(d, s, 'Colaboradores', k >= 0 ? 'Editó colaborador' : 'Creó colaborador', a.s.name);
      break;
    }
    case 'pipeline.set': d.pipeline = a.stages; audit(d, s, 'Configuración', 'Editó etapas del pipeline', a.stages.join(' → ')); break;
  }
}

function clone<T>(x: T): T { return JSON.parse(JSON.stringify(x)); }

const baseCache = new Map<string, DataSet>();
function build(i: IndustryId, anchor: string, log: Stamped[]): DataSet {
  const key = i + anchor;
  if (!baseCache.has(key)) baseCache.set(key, generate(i, anchor));
  const d = clone(baseCache.get(key)!);
  // el registro conserva los objetos: los cambios de la demo son copias de la base
  d.staff = clone(d.staff); d.roles = clone(d.roles); d.catalog = clone(d.catalog);
  for (const s of log) apply(d, s);
  return d;
}

export type RangePreset = 'hoy' | 'ayer' | '7d' | 'mes' | 'mes_anterior' | '30d' | 'custom';

interface State {
  industry: IndustryId;
  anchor: string;
  log: Stamped[];
  data: DataSet;
  rev: number;
  branch: string; // 'all' | id
  preset: RangePreset;
  custom: [string, string];
  compare: boolean;
  role: string;
  setIndustry: (i: IndustryId) => void;
  dispatch: (a: Action) => void;
  reset: () => void;
  setBranch: (b: string) => void;
  setPreset: (p: RangePreset, custom?: [string, string]) => void;
  setCompare: (c: boolean) => void;
  setRole: (r: string) => void;
}

const initial: IndustryId = 'sports';
const init = load(initial);

export const useStore = create<State>((set, get) => ({
  industry: initial,
  anchor: init.anchor,
  log: init.log,
  data: build(initial, init.anchor, init.log),
  rev: 0,
  branch: 'all',
  preset: '30d',
  custom: [new Date(Date.now() - 13 * 86400000).toISOString().slice(0, 10), new Date().toISOString().slice(0, 10)],
  compare: true,
  role: 'owner',
  setIndustry: (i) => {
    if (i === get().industry) return;
    const p = load(i);
    set({ industry: i, anchor: p.anchor, log: p.log, data: build(i, p.anchor, p.log), rev: get().rev + 1, branch: 'all', role: 'owner' });
  },
  dispatch: (a) => {
    const s = get();
    const st: Stamped = { a, at: new Date().toISOString(), user: s.data.staff.find(x => x.roleId === s.role)?.name ?? USER };
    const log = [...s.log, st];
    const d = s.data; apply(d, st);
    save(s.industry, s.anchor, log);
    set({ log, data: { ...d }, rev: s.rev + 1 });
  },
  reset: () => {
    const s = get(); const anchor = new Date().toISOString();
    try { localStorage.removeItem(KEY(s.industry)); } catch { /* */ }
    set({ anchor, log: [], data: build(s.industry, anchor, []), rev: s.rev + 1 });
  },
  setBranch: (branch) => set({ branch }),
  setPreset: (preset, custom) => set(custom ? { preset, custom } : { preset }),
  setCompare: (compare) => set({ compare }),
  setRole: (role) => set({ role }),
}));

/** Fecha de referencia de la demo (el "ahora" con el que se generaron los datos). */
export const useNow = () => useStore(s => s.anchor);
