import { Link } from 'react-router-dom';
import { INDUSTRY_LIST } from '../industries';
import { Icon } from '../components/ui';
import { Brand } from '../layout/Shell';

const HIGHLIGHTS: Record<string, string[]> = {
  sports: ['Mapa de calor de ocupación', 'Calendario por cancha sin choques', 'Pedro reserva y sugiere horarios', 'Integración propuesta con EasyPadel'],
  'beauty-health': ['Agenda por profesional y cabina', 'Confirmaciones y control de inasistencias', 'Fidelización por ciclo de servicio', 'Comisiones por profesional'],
  restaurants: ['Panel de cocina (KDS)', 'Domicilios y repartidores', 'Reservas de mesas y carta digital', 'Pedro toma pedidos por WhatsApp'],
  'digital-business': ['La versión actual de Partner X', 'Tablero y embudo comercial', 'Seguimiento a 24 h, 3, 7 y 30 días', 'Rendimiento por ejecutivo'],
  construction: ['Leads por proyecto y tipología', 'Visitas a sala de ventas y apartamento modelo', 'Separaciones y seguimiento hasta la promesa', 'Comisiones por asesor e inmobiliaria aliada'],
};

const CORE = [
  ['TrendingUp', 'Gestión comercial', 'Prospectos, clientes, conversiones, ventas, reservas, campañas y recompra.'],
  ['Activity', 'Gestión operacional', 'Prestación del servicio, disponibilidad, productividad y demanda.'],
  ['Landmark', 'Gestión administrativa', 'Ingresos, gastos, pagos, comisiones, permisos y reglas.'],
  ['Bot', 'Inteligencia artificial', 'Pedro: conversaciones, automatizaciones, objetivos y resultados.'],
  ['Plug', 'Integraciones', 'WhatsApp, reservas, calendarios, pagos, POS y facturación.'],
];

export function Landing() {
  return (
    <div className="landing">
      <div className="landing-top">
        <Brand />
        <span className="pill-status"><Icon name="Info" size={13} />Demostración conceptual · datos ficticios</span>
      </div>
      <section className="landing-hero">
        <div className="eyebrow">Partner X multisector</div>
        <h1>Una plataforma. <em>Cinco industrias.</em> Un ecosistema inteligente.</h1>
        <p>El mismo núcleo de Partner X, configurado para cada modelo de negocio: clientes, atención con Pedro, operación y administración en un solo lugar. Elige una industria para recorrer la demo.</p>
      </section>
      <div className="ind-grid">
        {INDUSTRY_LIST.map(i => (
          <Link to={`/demo/${i.id}/inicio`} className="ind-card" key={i.id}>
            <span className="ic"><Icon name={i.icon} size={20} /></span>
            <div><div className="faint xs" style={{ marginBottom: 4 }}>{i.sector}</div><h3>{i.product}</h3></div>
            <p className="muted small">{i.pitch}</p>
            <ul>{HIGHLIGHTS[i.id].map(h => <li key={h}>{h}</li>)}</ul>
            <span className="row orange small" style={{ marginTop: 'auto', fontWeight: 500 }}>Abrir demo · {i.company}<Icon name="ArrowUpRight" size={14} /></span>
          </Link>
        ))}
      </div>
      <div className="core">
        {CORE.map(([ic, t, d]) => <div key={t}><h4><Icon name={ic} size={15} />{t}</h4><p>{d}</p></div>)}
      </div>
      <p className="faint xs" style={{ textAlign: 'center', paddingBottom: 30 }}>FACTECH GROUP SAS · Propuesta de producto. Las pantallas no corresponden a una plataforma operativa hasta que cada funcionalidad sea implementada y verificada.</p>
    </div>
  );
}
