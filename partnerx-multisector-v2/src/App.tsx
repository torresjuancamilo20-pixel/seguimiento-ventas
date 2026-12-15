import { HashRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import type { ComponentType } from 'react';
import { Shell } from './layout/Shell';
import { Landing } from './pages/Landing';
import { Home } from './pages/Home';
import { Commercial } from './pages/Commercial';
import { Operational } from './pages/Operational';
import { Clients } from './pages/Clients';
import { Conversations } from './pages/Conversations';
import { useTheme } from './core/theme';
import { Pipeline } from './pages/Pipeline';
import { Agenda } from './pages/Agenda';
import { Catalog } from './pages/Catalog';
import { Orders, Deliveries } from './pages/Orders';
import { Kitchen } from './pages/Kitchen';
import { Tables } from './pages/Tables';
import { Menu } from './pages/Menu';
import { Sales, MyMoney } from './pages/Sales';
import { Campaigns } from './pages/Campaigns';
import { Pedro } from './pages/Pedro';
import { Admin } from './pages/Admin';
import { Integrations } from './pages/Integrations';
import { Settings } from './pages/Settings';
import { Toaster, Empty, Icon } from './components/ui';
import { useCan, useCfg } from './core/hooks';
import type { NavKey } from './industries/types';

const PAGES: Record<NavKey, ComponentType> = {
  inicio: Home, comercial: Commercial, operacional: Operational, clientes: Clients, conversaciones: Conversations, pipeline: Pipeline,
  agenda: Agenda, catalogo: Catalog, pedidos: Orders, cocina: Kitchen, domicilios: Deliveries, mesas: Tables, carta: Menu,
  ventas: Sales, midinero: MyMoney, campanas: Campaigns, pedro: Pedro, admin: Admin, integraciones: Integrations, configuracion: Settings,
};

function Page() {
  const { page } = useParams(); const cfg = useCfg(); const can = useCan();
  const item = cfg.nav.find(n => n.key === page);
  if (!item) return <Navigate to={`/demo/${cfg.id}/inicio`} replace />;
  const allowed = !item.module || can(item.module) || (item.module === 'comercial' && can('clientes'));
  if (!allowed) return <Empty><Icon name="Lock" size={22} /><div style={{ marginTop: 8 }}>El rol seleccionado no tiene permiso para ver «{item.label}».</div><div className="small">Cambia el rol en la parte inferior del menú o ajusta los permisos en Administración → Colaboradores y permisos.</div></Empty>;
  const P = PAGES[item.key];
  return <P key={cfg.id + item.key} />;
}

export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/demo/:ind/:page" element={<ShellRoute />} />
        <Route path="/demo/:ind" element={<RedirectHome />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster />
    </HashRouter>
  );
}
function ShellRoute() { const mode = useTheme(t => t.mode); return <Shell><Page key={mode} /></Shell>; }
function RedirectHome() { const { ind } = useParams(); return <Navigate to={`/demo/${ind}/inicio`} replace />; }
