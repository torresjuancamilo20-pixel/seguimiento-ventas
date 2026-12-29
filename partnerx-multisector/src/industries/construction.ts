import type { IndustryConfig } from './types';
import { baseModules, baseRoles, commonIntegrations, commonTail, pick, role } from './common';

const B1 = 'b1', B2 = 'b2';

// Constructora con proyectos de vivienda sobre planos. Empresa, proyectos, precios y personas son ficticios.
// El ingreso que registra la demo es la separación de cada inmueble (no el valor total de la venta).
export const construction: IndustryConfig = {
  id: 'construction',
  product: 'Partner X Constructoras',
  sector: 'Constructoras e inmobiliarias',
  tagline: 'Cada lead del proyecto, desde el anuncio hasta la separación.',
  pitch: 'Leads por proyecto, visitas a sala de ventas y apartamento modelo, separaciones, seguimiento hasta la promesa y comisiones por asesor.',
  company: 'Constructora Horizonte Andino · Demo',
  accent: '#FF6D29',
  icon: 'Building2',
  terms: { booking: 'Visita', bookings: 'Visitas', resource: 'Agenda', resources: 'Agendas', staff: 'Asesor', staffPlural: 'Asesores', service: 'Inmueble', services: 'Inmuebles', agenda: 'Visitas a sala de ventas' },
  hours: [8, 18],
  branches: [{ id: B1, name: 'Proyecto Reserva del Río', city: 'Neiva' }, { id: B2, name: 'Proyecto Mirador del Valle', city: 'Pitalito' }],
  roles: baseRoles([
    role('broker', 'Inmobiliaria aliada', pick({ clientes: 'vc', comisiones: 'v' })),
  ]),
  staff: [
    { id: 's1', name: 'Gustavo Cárdenas', roleId: 'owner', branchId: B1, active: true, serves: false },
    { id: 's2', name: 'Patricia Losada', roleId: 'director', branchId: B1, active: true, serves: true },
    { id: 's3', name: 'Andrés Polanía', roleId: 'exec', branchId: B1, active: true, serves: true },
    { id: 's4', name: 'Vanessa Trujillo', roleId: 'exec', branchId: B1, active: true, serves: true },
    { id: 's5', name: 'Camilo Cuéllar', roleId: 'exec', branchId: B2, active: true, serves: true },
    { id: 's6', name: 'Inmobiliaria Plaza Sur', roleId: 'broker', branchId: B1, active: true, serves: true },
    { id: 's7', name: 'Marcela Charry', roleId: 'finance', branchId: B1, active: true, serves: false },
  ],
  resources: [
    { id: 'r2', name: 'Sala de ventas · Patricia Losada', kind: 'Visita', branchId: B1, staffId: 's2' },
    { id: 'r3', name: 'Sala de ventas · Andrés Polanía', kind: 'Visita', branchId: B1, staffId: 's3' },
    { id: 'r4', name: 'Sala de ventas · Vanessa Trujillo', kind: 'Visita', branchId: B1, staffId: 's4' },
    { id: 'r5', name: 'Sala de ventas · Camilo Cuéllar', kind: 'Visita', branchId: B2, staffId: 's5' },
  ],
  catalog: [
    { id: 'c1', name: 'Apartamento 2 alcobas · 58 m²', category: 'Reserva del Río', price: 248000000, deposit: 5000000, active: true, description: 'Torre 1 · balcón · 1 parqueadero comunal · entrega estimada 2028' },
    { id: 'c2', name: 'Apartamento 3 alcobas · 74 m²', category: 'Reserva del Río', price: 326000000, deposit: 8000000, active: true, description: 'Torre 2 · estudio · parqueadero privado' },
    { id: 'c3', name: 'Apartamento 3 alcobas · 92 m² · piso alto', category: 'Reserva del Río', price: 418000000, deposit: 10000000, active: true, description: 'Pisos 12 a 15 · vista al río · 2 parqueaderos' },
    { id: 'c4', name: 'Casa 3 alcobas · 105 m²', category: 'Mirador del Valle', price: 295000000, deposit: 6000000, active: true, description: 'Conjunto cerrado · patio · entrega estimada 2027' },
  ],
  pipeline: ['Nuevo lead', 'Contactado', 'Calificado', 'Visita agendada', 'Visita realizada', 'Seguimiento', 'Separación', 'Promesa firmada'],
  channels: ['WhatsApp', 'Instagram', 'Meta Ads', 'Google', 'Referido', 'Sitio web'],
  nav: [
    { key: 'inicio', label: 'Inicio', icon: 'LayoutGrid', group: 'principal' },
    { key: 'comercial', label: 'Panel comercial', icon: 'TrendingUp', module: 'comercial', group: 'principal' },
    { key: 'operacional', label: 'Panel operacional', icon: 'Activity', module: 'operacional', group: 'principal' },
    { key: 'clientes', label: 'Prospectos y compradores', icon: 'Users', module: 'clientes', group: 'principal' },
    { key: 'pipeline', label: 'Tablero comercial', icon: 'Columns3', module: 'comercial', group: 'principal' },
    { key: 'conversaciones', label: 'WhatsApp', icon: 'MessagesSquare', module: 'conversaciones', group: 'principal' },
    { key: 'agenda', label: 'Visitas a sala de ventas', icon: 'CalendarCheck', module: 'agenda', group: 'operacion' },
    { key: 'ventas', label: 'Separaciones', icon: 'BadgeDollarSign', module: 'comercial', group: 'operacion' },
    { key: 'catalogo', label: 'Inventario de inmuebles', icon: 'Building2', module: 'agenda', group: 'operacion' },
    { key: 'midinero', label: 'Comisiones', icon: 'Wallet', module: 'comisiones', group: 'operacion' },
    ...commonTail,
  ],
  expenseCategories: ['Nómina comercial', 'Publicidad', 'Sala de ventas y apartamento modelo', 'Comisiones a inmobiliarias', 'Plataformas y software', 'Gastos administrativos', 'Otros'],
  expenseBase: { 'Nómina comercial': 14500000, Publicidad: 11000000, 'Sala de ventas y apartamento modelo': 4200000, 'Plataformas y software': 1600000, 'Gastos administrativos': 1300000, Otros: 400000 },
  segments: ['Leads nuevos', 'Leads sin seguimiento', 'Visitas sin separación', 'Separaciones sin promesa', 'Compradores', 'Interesados en subsidio', 'Clientes inactivos', 'Cumpleaños próximos'],
  integrations: [
    ...commonIntegrations(),
    { id: 'portales', name: 'Portales inmobiliarios', category: 'Marketing', status: 'propuesta', permissions: ['Leer leads de los avisos'], syncs: ['Leads', 'Proyecto de interés'], errors: [], existing: false, note: 'Propuesta. Depende de que cada portal ofrezca exportación de leads o API.' },
    { id: 'fiducia', name: 'Fiduciaria / encargo fiduciario', category: 'Pagos', status: 'propuesta', permissions: ['Consultar consignaciones'], syncs: ['Separaciones', 'Cuotas iniciales'], errors: [], existing: false, note: 'Propuesta. Sin confirmación de la fiduciaria, la separación queda "pendiente de verificación".' },
    { id: 'erp', name: 'ERP / sistema de inventario de la constructora', category: 'Desarrolladores', status: 'requiere_implementacion', permissions: ['Leer disponibilidad de unidades', 'Bloquear unidad separada'], syncs: ['Inventario', 'Precios', 'Estado de cada unidad'], errors: [], existing: false, note: 'Adaptador según el sistema que use la constructora. Sujeto a disponibilidad de API.' },
  ],
  pedro: {
    active: true,
    tone: 'Cercano y claro. Explica cifras sin tecnicismos.',
    personality: 'Asesor de proyectos que conoce tipologías, precios publicados y formas de pago, califica al interesado y agenda la visita a la sala de ventas.',
    hours: 'Atiende 24/7. Agenda visitas en el horario de la sala de ventas (8:00 a. m. a 6:00 p. m.).',
    knowledge: ['Proyectos, tipologías, áreas y precios publicados', 'Plan de pagos y cuota inicial aprobados', 'Requisitos para subsidio y crédito (texto aprobado)', 'Ubicación y horarios de las salas de ventas'],
    faqs: [
      { q: '¿Cuánto es la separación?', a: 'Depende del inmueble: desde $5.000.000. El asesor te entrega el plan de pagos completo.' },
      { q: '¿Aplica subsidio de vivienda?', a: 'Algunas unidades pueden aplicar. Un asesor revisa tu caso con la información de tu caja de compensación.' },
    ],
    rules: ['No prometer valorización, rentabilidad ni aprobación de crédito o subsidio.', 'Dar sólo precios y planes de pago publicados por la constructora.', 'No confirmar una separación sin verificación del pago.'],
    cancellation: 'Desistimiento según lo pactado en el documento de separación.',
    paymentMethods: ['Transferencia', 'Pasarela', 'Tarjeta'],
    handoff: ['Interesado listo para visitar o separar', 'Preguntas de crédito, subsidio o escrituración', 'Solicitud de descuento o condición especial', 'El cliente pide una persona'],
    promos: ['Visita al apartamento modelo con recorrido guiado los sábados'],
  },
  script: {
    title: 'Calificación y visita a sala de ventas', client: 'Laura Medina',
    lines: [
      { from: 'cliente', text: 'Hola, vi el anuncio de Reserva del Río. ¿Qué precios tienen?' },
      { from: 'pedro', text: '¡Hola, Laura! Reserva del Río tiene apartamentos de 2 y 3 alcobas desde $248.000.000. Para recomendarte bien: ¿lo buscas para vivir o para invertir, y cuántas alcobas necesitas?', action: 'Lead creado · origen Meta Ads · Reserva del Río' },
      { from: 'cliente', text: 'Para vivir, somos 4. Necesito 3 alcobas' },
      { from: 'pedro', text: 'Perfecto. El de 3 alcobas de 74 m² cuesta $326.000.000 y la separación es de $8.000.000. ¿Ya tienes crédito preaprobado o te gustaría que un asesor te explique las opciones?', action: 'Calificado · interés: Apartamento 3 alcobas · 74 m²' },
      { from: 'cliente', text: 'Todavía no tengo crédito. ¿Puedo ver el apartamento modelo?' },
      { from: 'pedro', text: 'Claro. Te puedo agendar con Andrés Polanía en la sala de ventas: sábado 10:00 a. m. u 11:30 a. m. ¿Cuál te sirve?', action: 'Consultó agenda · sala de ventas' },
      { from: 'cliente', text: 'Sábado 10' },
      { from: 'pedro', text: 'Agendado: sábado 10:00 a. m. con Andrés Polanía en la sala de ventas de Reserva del Río. El viernes te envío la ubicación y un recordatorio.', action: 'Visita agendada · asignada a Andrés Polanía' },
      { from: 'sistema', text: 'Si no responde: seguimiento automático a las 24 h, 3 días, 7 días y 1 mes' },
    ],
  },
  extraScripts: [
    { title: 'Seguimiento después de la visita', client: 'Jorge Ramírez', lines: [
      { from: 'pedro', text: 'Hola, Jorge. ¿Cómo te pareció el apartamento modelo de 3 alcobas que visitaste el sábado?', action: 'Seguimiento · visita realizada' },
      { from: 'cliente', text: 'Nos gustó, pero queremos saber si el banco nos presta' },
      { from: 'pedro', text: 'Entiendo. No puedo confirmar la aprobación del crédito, pero Vanessa Trujillo te explica los requisitos y el plan de cuota inicial. ¿Te llama hoy a las 5:00 p. m.?', action: 'Transferido a asesor · pregunta de crédito' },
    ] },
  ],
  dailyVolume: 10,
  modules: baseModules({ agendamientos: true, sucursales: true }),
};
