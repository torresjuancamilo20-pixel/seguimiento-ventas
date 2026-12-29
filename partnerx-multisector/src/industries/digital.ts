import type { IndustryConfig } from './types';
import { baseModules, baseRoles, commonIntegrations, commonTail, pick, role } from './common';

const B1 = 'b1';

// Toma como referencia directa la versión actual de Partner X (Home, Contactos, Tablero,
// WhatsApp, Campañas, Ventas, Pedro IA, Mi dinero). Los módulos de becas, depósitos y
// trading de la instancia Nexus NO se convierten en requisitos universales.
export const digital: IndustryConfig = {
  id: 'digital-business',
  product: 'Partner X Digital Business',
  sector: 'Infoproductores y negocios digitales',
  tagline: 'Tu equipo comercial y Pedro, en el mismo embudo.',
  pitch: 'La versión actual de Partner X: leads, tablero, WhatsApp, campañas con goteo, ventas y comisiones.',
  company: 'Academia Órbita · Demo',
  accent: '#FF6D29',
  icon: 'GraduationCap',
  terms: { booking: 'Agendamiento', bookings: 'Agendamientos', resource: 'Agenda', resources: 'Agendas', staff: 'Ejecutivo', staffPlural: 'Ejecutivos', service: 'Producto', services: 'Productos', agenda: 'Agendamientos' },
  hours: [8, 21],
  branches: [{ id: B1, name: 'Oficina principal', city: 'Bogotá' }],
  roles: baseRoles([
    role('affiliate', 'Afiliado', pick({ clientes: 'vc', comisiones: 'v' })),
  ]),
  staff: [
    { id: 's1', name: 'Alejandra Cárdenas', roleId: 'owner', branchId: B1, active: true, serves: false },
    { id: 's2', name: 'Mateo Rincón', roleId: 'director', branchId: B1, active: true, serves: true },
    { id: 's3', name: 'Juliana Prieto', roleId: 'exec', branchId: B1, active: true, serves: true },
    { id: 's4', name: 'Nicolás Herrera', roleId: 'exec', branchId: B1, active: true, serves: true },
    { id: 's5', name: 'Sara Castaño', roleId: 'exec', branchId: B1, active: true, serves: true },
    { id: 's6', name: 'David Muñoz', roleId: 'affiliate', branchId: B1, active: true, serves: true },
    { id: 's7', name: 'Lina Barrera', roleId: 'finance', branchId: B1, active: true, serves: false },
  ],
  resources: [
    { id: 'r2', name: 'Agenda · Mateo Rincón', kind: 'Presentación', branchId: B1, staffId: 's2' },
    { id: 'r3', name: 'Agenda · Juliana Prieto', kind: 'Presentación', branchId: B1, staffId: 's3' },
    { id: 'r4', name: 'Agenda · Nicolás Herrera', kind: 'Presentación', branchId: B1, staffId: 's4' },
    { id: 'r5', name: 'Agenda · Sara Castaño', kind: 'Presentación', branchId: B1, staffId: 's5' },
  ],
  catalog: [
    { id: 'c1', name: 'Curso Marketing de Contenidos', category: 'Cursos', price: 490000, active: true, description: 'Curso grabado · acceso 12 meses' },
    { id: 'c2', name: 'Programa Ventas Consultivas', category: 'Programas', price: 1890000, active: true, description: 'Programa de 8 semanas con mentorías en vivo' },
    { id: 'c3', name: 'Membresía Órbita Pro', category: 'Membresías', price: 149000, active: true, description: 'Mensual · comunidad y clases semanales' },
    { id: 'c4', name: 'Mentoría 1:1', category: 'Mentorías', price: 650000, active: true, description: '4 sesiones individuales' },
  ],
  pipeline: ['Nuevo lead', 'Contactado', 'Calificado', 'Agendado', 'Presentación', 'Seguimiento', 'Venta', 'Fidelización'],
  channels: ['WhatsApp', 'Instagram', 'Meta Ads', 'Google', 'Referido', 'Sitio web'],
  nav: [
    { key: 'inicio', label: 'Home', icon: 'LayoutGrid', group: 'principal' },
    { key: 'comercial', label: 'Panel comercial', icon: 'TrendingUp', module: 'comercial', group: 'principal' },
    { key: 'operacional', label: 'Panel operacional', icon: 'Activity', module: 'operacional', group: 'principal' },
    { key: 'clientes', label: 'Contactos', icon: 'Users', module: 'clientes', group: 'principal' },
    { key: 'pipeline', label: 'Tablero', icon: 'Columns3', module: 'comercial', group: 'principal' },
    { key: 'conversaciones', label: 'WhatsApp', icon: 'MessagesSquare', module: 'conversaciones', group: 'principal' },
    { key: 'agenda', label: 'Agendamientos', icon: 'CalendarCheck', module: 'agenda', group: 'operacion' },
    { key: 'ventas', label: 'Ventas', icon: 'BadgeDollarSign', module: 'comercial', group: 'operacion' },
    { key: 'catalogo', label: 'Productos', icon: 'Package', module: 'agenda', group: 'operacion' },
    { key: 'midinero', label: 'Mi dinero', icon: 'Wallet', module: 'comisiones', group: 'operacion' },
    ...commonTail,
  ],
  expenseCategories: ['Nómina y colaboradores', 'Publicidad', 'Comisiones', 'Plataformas y software', 'Producción de contenido', 'Gastos administrativos', 'Otros'],
  expenseBase: { 'Nómina y colaboradores': 16000000, Publicidad: 12500000, 'Plataformas y software': 2300000, 'Producción de contenido': 3500000, 'Gastos administrativos': 1400000, Otros: 500000 },
  segments: ['Leads nuevos', 'Leads sin seguimiento', 'Agendados sin presentación', 'No terminaron el pago', 'Compradores', 'Membresías por renovar', 'Clientes inactivos', 'Cumpleaños próximos'],
  integrations: [
    ...commonIntegrations(),
    { id: 'hotmart', name: 'Plataforma educativa / checkout', category: 'Plataformas educativas', status: 'propuesta', permissions: ['Leer ventas', 'Leer suscripciones'], syncs: ['Ventas', 'Renovaciones', 'Reembolsos'], errors: [], existing: false, note: 'Propuesta. Depende de la plataforma de cursos o checkout que use el cliente.' },
    { id: 'zoom', name: 'Videollamadas', category: 'Calendarios', status: 'requiere_implementacion', permissions: ['Crear reuniones'], syncs: ['Links de presentación'], errors: [], existing: false, note: 'Propuesta para generar el link de cada presentación agendada.' },
  ],
  pedro: {
    active: true,
    tone: 'Consultivo y directo. Hace preguntas antes de recomendar.',
    personality: 'Asesor comercial que califica al prospecto, resuelve objeciones con información aprobada y agenda con el ejecutivo indicado.',
    hours: 'Atiende 24/7. Agenda presentaciones en el horario de cada ejecutivo.',
    knowledge: ['Productos, precios y contenidos', 'Objeciones frecuentes y respuestas aprobadas', 'Testimonios autorizados', 'Política de reembolso'],
    faqs: [
      { q: '¿El curso tiene certificado?', a: 'Sí, certificado digital de finalización.' },
      { q: '¿Puedo pagar a cuotas?', a: 'Sí, con tarjeta de crédito según tu banco.' },
    ],
    rules: ['No prometer resultados económicos ni ingresos.', 'Calificar presupuesto y objetivo antes de agendar.', 'Ofrecer sólo condiciones comerciales aprobadas.'],
    cancellation: 'Reembolso según la política publicada del producto.',
    paymentMethods: ['Pasarela', 'Transferencia', 'Tarjeta'],
    handoff: ['Prospecto calificado listo para presentación', 'Solicitud de condiciones especiales', 'Reclamo o reembolso'],
    promos: ['Membresía Pro: primer mes con clase de bienvenida en vivo'],
  },
  script: {
    title: 'Calificación, objeción y agendamiento', client: 'Andrea Villalba',
    lines: [
      { from: 'cliente', text: 'Hola, vi el anuncio del programa de ventas. ¿De qué se trata?' },
      { from: 'pedro', text: '¡Hola, Andrea! Es un programa de 8 semanas para estructurar un proceso de ventas consultivas, con mentorías en vivo. Para orientarte mejor: ¿hoy vendes un producto o servicio propio?', action: 'Lead creado · origen Meta Ads' },
      { from: 'cliente', text: 'Sí, tengo una tienda de ropa online pero vendo poco por WhatsApp' },
      { from: 'pedro', text: 'Entiendo. El módulo 3 trabaja justo conversaciones de venta por WhatsApp. ¿Te gustaría verlo en una presentación de 20 minutos con un asesor?', action: 'Calificado · interés: Programa Ventas Consultivas' },
      { from: 'cliente', text: 'Me interesa pero me parece caro' },
      { from: 'pedro', text: 'Es válido. En la presentación te muestran el contenido completo y las formas de pago con tarjeta a cuotas, así decides con toda la información. ¿Te sirve mañana 10:00 a. m. o 4:00 p. m.?', action: 'Objeción de precio · respuesta aprobada' },
      { from: 'cliente', text: '4 pm' },
      { from: 'pedro', text: 'Agendado: mañana 4:00 p. m. con Juliana Prieto. Te envío el link 15 minutos antes.', action: 'Presentación agendada · asignada a Juliana Prieto' },
      { from: 'sistema', text: 'Si no responde: seguimiento automático a las 24 h, 3 días, 7 días y 1 mes' },
    ],
  },
  extraScripts: [
    { title: 'Recuperación de pago no finalizado', client: 'Felipe Arango', lines: [
      { from: 'pedro', text: 'Hola, Felipe. Vi que empezaste la inscripción a la Membresía Órbita Pro pero el pago no se completó. ¿Tuviste algún inconveniente?', action: 'Pago por recuperar' },
      { from: 'cliente', text: 'Sí, la tarjeta me rechazó' },
      { from: 'pedro', text: 'Puede pasar. Te envío un nuevo link de pago o, si prefieres, te comunico con Nicolás para pagar por transferencia.', action: 'Transferido a ejecutivo' },
    ] },
  ],
  dailyVolume: 18,
  modules: baseModules({ agendamientos: true, sucursales: false }),
};
