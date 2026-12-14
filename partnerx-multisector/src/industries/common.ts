import type { Integration, Role } from '../core/types';
import type { NavItem } from './types';

const ALL = 'vceaxd';
export const MODULE_KEYS = ['comercial', 'operacional', 'clientes', 'conversaciones', 'agenda', 'campanas', 'pedro', 'admin', 'finanzas', 'comisiones', 'integraciones', 'configuracion', 'reportes'];

export function role(id: string, name: string, perms: Record<string, string>, system = false): Role {
  return { id, name, perms, system };
}
export const full = () => Object.fromEntries(MODULE_KEYS.map(k => [k, ALL]));
export const pick = (o: Record<string, string>) => ({ ...Object.fromEntries(MODULE_KEYS.map(k => [k, ''])), ...o });

export const baseRoles = (extra: Role[]): Role[] => [
  role('owner', 'Propietario', full(), true),
  role('admin', 'Administrador general', { ...full(), configuracion: 'vce' }, true),
  role('director', 'Director comercial', pick({ comercial: 'vx', operacional: 'v', clientes: 'vcea', conversaciones: 'vce', agenda: 'vce', campanas: 'vcea', pedro: 'vce', reportes: 'vx', comisiones: 'va' })),
  role('exec', 'Ejecutivo comercial', pick({ comercial: 'v', clientes: 'vce', conversaciones: 'vce', agenda: 'vce', campanas: 'v' })),
  role('finance', 'Responsable financiero', pick({ admin: 'vcea', finanzas: 'vceax', comisiones: 'vceax', reportes: 'vx' })),
  ...extra,
];

export const groups: Record<NavItem['group'], string> = {
  principal: 'General',
  operacion: 'Operación',
  crecimiento: 'Crecimiento',
  empresa: 'Empresa',
};

export const commonTail: NavItem[] = [
  { key: 'campanas', label: 'Campañas', icon: 'Megaphone', module: 'campanas', group: 'crecimiento' },
  { key: 'pedro', label: 'Pedro IA', icon: 'Bot', module: 'pedro', group: 'crecimiento' },
  { key: 'admin', label: 'Administración', icon: 'Landmark', module: 'admin', group: 'empresa' },
  { key: 'integraciones', label: 'Integraciones', icon: 'Plug', module: 'integraciones', group: 'empresa' },
  { key: 'configuracion', label: 'Configuración', icon: 'Settings2', module: 'configuracion', group: 'empresa' },
];

export const commonHead: NavItem[] = [
  { key: 'inicio', label: 'Inicio', icon: 'LayoutGrid', group: 'principal' },
  { key: 'comercial', label: 'Panel comercial', icon: 'TrendingUp', module: 'comercial', group: 'principal' },
  { key: 'operacional', label: 'Panel operacional', icon: 'Activity', module: 'operacional', group: 'principal' },
  { key: 'clientes', label: 'Clientes', icon: 'Users', module: 'clientes', group: 'principal' },
  { key: 'conversaciones', label: 'Conversaciones', icon: 'MessagesSquare', module: 'conversaciones', group: 'principal' },
  { key: 'pipeline', label: 'Tablero comercial', icon: 'Columns3', module: 'comercial', group: 'principal' },
];

const ago = (h: number) => new Date(Date.now() - h * 3600000).toISOString();

export const whatsapp = (): Integration => ({
  id: 'whatsapp', name: 'WhatsApp Business API', category: 'Mensajería', status: 'conectada', lastSync: ago(0.1),
  permissions: ['Enviar y recibir mensajes', 'Plantillas aprobadas', 'Estado de entrega'],
  syncs: ['Conversaciones', 'Contactos', 'Estados de entrega', 'Bajas de suscripción'],
  errors: [], existing: true,
  note: 'Canal activo hoy en Partner X. En el prototipo no se envía ningún mensaje real.',
});

export const commonIntegrations = (): Integration[] => [
  whatsapp(),
  { id: 'gcal', name: 'Google Calendar', category: 'Calendarios', status: 'requiere_implementacion', permissions: ['Leer disponibilidad', 'Crear eventos'], syncs: ['Citas', 'Bloqueos de agenda'], errors: [], existing: false, note: 'Propuesta. Requiere desarrollo del conector y autorización OAuth del cliente.' },
  { id: 'gateway', name: 'Pasarela de pagos', category: 'Pagos', status: 'propuesta', permissions: ['Crear links de pago', 'Consultar estado de transacción'], syncs: ['Pagos', 'Reembolsos', 'Conciliación'], errors: [], existing: false, note: 'Proveedor por definir. Sin una confirmación de pasarela, los pagos quedan en "pendiente de verificación".' },
  { id: 'einvoice', name: 'Facturación electrónica', category: 'Facturación', status: 'requiere_implementacion', permissions: ['Emitir documentos', 'Consultar estado DIAN'], syncs: ['Facturas', 'Notas crédito'], errors: [], existing: false, note: 'Propuesta. Depende del proveedor tecnológico de facturación que use la empresa.' },
  { id: 'meta', name: 'Meta Ads (leads)', category: 'Marketing', status: 'propuesta', permissions: ['Leer formularios de clientes potenciales'], syncs: ['Leads', 'Campaña de origen'], errors: [], existing: false, note: 'Propuesta para registrar automáticamente el origen de cada lead.' },
  { id: 'webhooks', name: 'API y webhooks Partner X', category: 'Desarrolladores', status: 'requiere_implementacion', permissions: ['Eventos de clientes', 'Eventos de ventas', 'Eventos de reservas/pedidos'], syncs: ['Eventos en tiempo real hacia sistemas externos'], errors: [], existing: false, note: 'Arquitectura propuesta: adaptadores por proveedor + cola de eventos + reintentos.' },
];

export const baseModules = (over: Record<string, boolean> = {}): Record<string, boolean> => ({
  comisiones: true, reservas: false, agendamientos: false, domicilios: false, fidelizacion: true, campanas: true,
  gastos: true, pasarelas: false, sucursales: true, pedro: true, integraciones: true, reportes: true, ...over,
});

export const MODULE_LABELS: Record<string, [string, string]> = {
  comisiones: ['Comisiones', 'Motor de reglas y liquidación de comisiones a colaboradores.'],
  reservas: ['Reservas', 'Reservas de espacios por horas o de mesas.'],
  agendamientos: ['Agendamientos', 'Citas por profesional, servicio y recurso.'],
  domicilios: ['Domicilios', 'Pipeline de entregas y repartidores.'],
  fidelizacion: ['Fidelización', 'Segmentos VIP, recompra, cumpleaños y reactivación.'],
  campanas: ['Campañas', 'Mensajes segmentados con promociones autorizadas.'],
  gastos: ['Control de gastos', 'Registro de gastos con soportes y categorías.'],
  pasarelas: ['Pasarelas de pago', 'Links de pago y conciliación automática.'],
  sucursales: ['Múltiples sucursales', 'Datos, permisos y reportes por sede.'],
  pedro: ['Pedro IA', 'Agente comercial de inteligencia artificial.'],
  integraciones: ['Integraciones externas', 'Conectores con sistemas de terceros.'],
  reportes: ['Reportes', 'Exportación y auditoría de cambios.'],
};
