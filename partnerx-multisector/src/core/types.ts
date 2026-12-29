// Modelo de dominio común a las cinco industrias.
// Un solo núcleo: cada industria se diferencia por configuración, no por un sistema distinto.

export type IndustryId = 'sports' | 'beauty-health' | 'restaurants' | 'digital-business' | 'construction';

export type Channel = 'WhatsApp' | 'Instagram' | 'Meta Ads' | 'Google' | 'Referido' | 'Sitio web' | 'Integración';
export type Origin = 'pedro' | 'humano' | 'integracion' | 'web';

export interface Branch { id: string; name: string; city: string }

export interface Staff {
  id: string;
  name: string;
  roleId: string;
  branchId: string;
  active: boolean;
  /** Profesional/ejecutivo que atiende (aparece en agendas y rankings). */
  serves: boolean;
}

export interface Role {
  id: string;
  name: string;
  /** Permisos por módulo: v=ver c=crear e=editar a=aprobar x=exportar d=eliminar */
  perms: Record<string, string>;
  system?: boolean;
}

/** Recurso reservable: cancha, profesional, cabina, mesa, ejecutivo. */
export interface Resource {
  id: string;
  name: string;
  kind: string; // 'Fútbol 5', 'Pádel', 'Cabina', 'Mesa', ...
  branchId: string;
  capacity?: number;
  pricePerHour?: number;
  staffId?: string;
}

/** Servicio o producto del catálogo. */
export interface CatalogItem {
  id: string;
  name: string;
  category: string;
  price: number;
  durationMin?: number;
  active: boolean;
  deposit?: number;
  staffIds?: string[];
  resourceKinds?: string[];
  options?: string[];
  description?: string;
  cancellationPolicy?: string;
}

export type ClientSegment = 'nuevo' | 'recurrente' | 'vip' | 'inactivo';

export interface Client {
  id: string;
  name: string;
  phone: string;
  email?: string;
  birthday?: string; // MM-DD, sólo si fue suministrada voluntariamente
  tags: string[];
  createdAt: string; // ISO
  channel: Channel;
  ownerId: string;
  branchId: string;
  stage: string; // etapa del pipeline comercial
  consent: boolean; // acepta mensajes de campañas
  notes: string[];
  nextFollowUp?: string;
}

export type BookingStatus = 'pendiente' | 'confirmada' | 'en_atencion' | 'realizada' | 'cancelada' | 'no_asistio';
export type PayStatus = 'pendiente' | 'anticipo' | 'pagado' | 'verificacion' | 'reembolsado';

/** Reserva / cita / reserva de mesa / presentación agendada. */
export interface Booking {
  id: string;
  clientId: string;
  resourceId: string;
  serviceId: string;
  staffId?: string; // profesional asignado o responsable comercial
  start: string; // ISO
  durationMin: number;
  price: number;
  deposit: number;
  status: BookingStatus;
  payStatus: PayStatus;
  origin: Origin;
  ownerId: string;
  branchId: string;
  guests?: number;
  notes?: string;
}

export type OrderMode = 'salon' | 'domicilio' | 'recoger';
export type OrderStatus =
  | 'nuevo' | 'pago_pendiente' | 'confirmado' | 'preparacion' | 'listo'
  | 'asignado' | 'en_camino' | 'despachado' | 'entregado' | 'cancelado' | 'incidencia';

export interface OrderItem { productId: string; qty: number; mods?: string }

export interface Order {
  id: string;
  number: number;
  clientId: string;
  items: OrderItem[];
  mode: OrderMode;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  readyAt?: string;
  deliveredAt?: string;
  subtotal: number;
  deliveryFee: number;
  payStatus: PayStatus;
  payMethod: PaymentMethod;
  priority: 'normal' | 'alta';
  origin: Origin;
  branchId: string;
  table?: string;
  address?: string;
  driverId?: string;
  instructions?: string;
}

export type PaymentMethod = 'Efectivo' | 'Transferencia' | 'Tarjeta' | 'Pasarela' | 'Otro';
export type Reconciliation = 'conciliado' | 'pendiente' | 'verificacion';

export interface Income {
  id: string;
  clientId: string;
  concept: string;
  refType: 'reserva' | 'cita' | 'pedido' | 'venta' | 'manual';
  refId?: string;
  serviceId?: string;
  total: number;
  paid: number;
  discount: number;
  date: string;
  method: PaymentMethod;
  ownerId: string;
  branchId: string;
  origin: Origin;
  reconciliation: Reconciliation;
  voucher: boolean;
  status: 'activo' | 'anulado' | 'devuelto';
  notes?: string;
  auto: boolean;
}

export interface Expense {
  id: string;
  category: string;
  concept: string;
  amount: number;
  date: string;
  branchId: string;
  ownerId: string;
  supplier?: string;
  attachment: boolean;
  status: 'pagado' | 'por_pagar';
}

export type CommissionScope = 'general' | 'servicio' | 'producto' | 'reserva' | 'ejecutivo' | 'profesional' | 'sucursal';

export interface CommissionRule {
  id: string;
  name: string;
  scope: CommissionScope;
  targetId?: string;
  type: 'porcentaje' | 'fijo';
  value: number;
  pedroGeneratesHuman: boolean;
  trigger: 'al_pagar' | 'al_realizar';
  payCycle: 'quincenal' | 'mensual' | 'inmediato';
  active: boolean;
  version: number;
  updatedAt: string;
}

export type CommissionStatus = 'pendiente' | 'aprobada' | 'pagada' | 'anulada';

export interface Commission {
  id: string;
  incomeId: string;
  staffId: string;
  base: number;
  amount: number;
  status: CommissionStatus;
  createdAt: string;
  /** Copia de la regla vigente al generarse: no cambia si la regla se edita después. */
  rule: { id: string; name: string; type: 'porcentaje' | 'fijo'; value: number; version: number };
}

export interface Message {
  from: 'cliente' | 'pedro' | 'agente' | 'sistema';
  text: string;
  at: string;
  action?: string; // acción registrada en el CRM
}

export interface Conversation {
  id: string;
  clientId: string;
  channel: 'WhatsApp' | 'Instagram';
  handler: 'pedro' | 'humano';
  status: 'abierta' | 'resuelta' | 'transferida';
  lastAt: string;
  messages: Message[];
  outcome?: string;
  scripted?: boolean;
}

export type CampaignStatus = 'borrador' | 'programada' | 'activa' | 'finalizada';

export interface Campaign {
  id: string;
  name: string;
  segment: string;
  objective: string;
  channel: 'WhatsApp' | 'Instagram' | 'Correo';
  message: string;
  startDate: string;
  endDate: string;
  sendTime: string;
  promo: { type: 'porcentaje' | 'fijo' | 'beneficio' | 'ninguna'; value: number; label: string };
  status: CampaignStatus;
  audience: number;
  stats?: { sent: number; delivered: number; replies: number; conversions: number; revenue: number };
}

export type IntegrationStatus = 'conectada' | 'propuesta' | 'requiere_implementacion' | 'desconectada' | 'error';

export interface Integration {
  id: string;
  name: string;
  category: string;
  status: IntegrationStatus;
  lastSync?: string;
  permissions: string[];
  syncs: string[];
  errors: { at: string; text: string }[];
  note: string;
  /** Existe hoy en Partner X (true) o es una propuesta (false). */
  existing: boolean;
}

export interface AuditEntry { id: string; at: string; user: string; module: string; action: string; detail: string }

export interface PedroConfig {
  active: boolean;
  tone: string;
  personality: string;
  hours: string;
  knowledge: string[];
  faqs: { q: string; a: string }[];
  rules: string[];
  cancellation: string;
  paymentMethods: PaymentMethod[];
  handoff: string[];
  promos: string[];
}

export interface PedroActivity { at: string; text: string; kind: 'reserva' | 'seguimiento' | 'transferencia' | 'campaña' | 'recordatorio' | 'pedido' | 'venta' }

export interface DataSet {
  version: number;
  industry: IndustryId;
  generatedAt: string;
  branches: Branch[];
  roles: Role[];
  staff: Staff[];
  resources: Resource[];
  catalog: CatalogItem[];
  clients: Client[];
  bookings: Booking[];
  orders: Order[];
  incomes: Income[];
  expenses: Expense[];
  commissionRules: CommissionRule[];
  commissions: Commission[];
  conversations: Conversation[];
  campaigns: Campaign[];
  integrations: Integration[];
  audit: AuditEntry[];
  modules: Record<string, boolean>;
  pipeline: string[];
  pedro: PedroConfig;
  pedroLog: PedroActivity[];
  aiCredits: { included: number; used: number };
}
