import { useTheme } from '../core/theme';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { NavLink, useNavigate, useParams } from 'react-router-dom';
import { useStore, type RangePreset } from '../core/store';
import { useCan, useCfg, useData, useRange } from '../core/hooks';
import { INDUSTRY_LIST } from '../industries';
import { groups } from '../industries/common';
import type { NavItem } from '../industries/types';
import { Avatar, Btn, Dropdown, Icon, Toggle } from '../components/ui';
import { relative } from '../core/format';
import { isLateOrder } from '../core/metrics';
import type { IndustryId } from '../core/types';

export const BASE = import.meta.env.BASE_URL;
export const LOGO = `${BASE}brand/factech-logo-white.png`;
export const ICON = `${BASE}brand/factech-icon-white.png`;

export function Brand({ compact }: { compact?: boolean }) {
  return (
    <div className="brand">
      {compact ? <img className="icon-only" src={ICON} alt="FACTECH" /> : <img src={LOGO} alt="FACTECH GROUP SAS" />}
      {!compact && <><span className="brand-sep" /><span className="brand-px">Partner X</span></>}
    </div>
  );
}

function Sidebar({ collapsed, onToggle, onNav }: { collapsed: boolean; onToggle: () => void; onNav: () => void }) {
  const cfg = useCfg(); const d = useData(); const can = useCan();
  const branch = useStore(s => s.branch); const setBranch = useStore(s => s.setBranch);
  const role = useStore(s => s.role); const setRole = useStore(s => s.setRole); const reset = useStore(s => s.reset);
  const nav = useNavigate();
  const grouped = useMemo(() => {
    const g: Record<string, NavItem[]> = {};
    for (const it of cfg.nav) (g[it.group] ??= []).push(it);
    return g;
  }, [cfg]);
  const moduleOn = (it: NavItem) => {
    if (it.key === 'pedro') return d.modules.pedro;
    if (it.key === 'campanas') return d.modules.campanas;
    if (it.key === 'integraciones') return d.modules.integraciones;
    if (it.key === 'domicilios') return d.modules.domicilios;
    if (it.key === 'mesas') return d.modules.reservas;
    if (it.key === 'midinero') return d.modules.comisiones;
    return true;
  };
  return (
    <aside className="side" aria-label="Navegación principal">
      <div className="side-top">
        <Brand compact={collapsed} />
        <Dropdown align="left" trigger={open => (
          <button className="switch" onClick={open} aria-label="Cambiar empresa">
            <span className="avatar sm" style={{ background: 'var(--orange-12)', color: 'var(--orange)' }}><Icon name={cfg.icon} size={13} /></span>
            <span className="tx" style={{ flex: 1, minWidth: 0 }}><div className="t1 ellipsis">{cfg.company}</div><div className="t2 ellipsis">{cfg.product}</div></span>
            <span className="tx"><Icon name="ChevronDown" size={14} /></span>
          </button>
        )}>
          {close => <>
            <div className="lbl">Empresas de demostración</div>
            {INDUSTRY_LIST.map(i => (
              <button key={i.id} onClick={() => { close(); onNav(); nav(`/demo/${i.id}/inicio`); }}>
                <Icon name={i.icon} size={15} /><span style={{ flex: 1 }}><div style={{ color: 'var(--text)' }}>{i.company}</div><div className="faint xs">{i.product}</div></span>
                {i.id === cfg.id && <Icon name="Check" size={14} className="orange" />}
              </button>
            ))}
            <div className="sep" />
            <button onClick={() => { close(); nav('/'); }}><Icon name="LayoutGrid" size={15} />Selector de industria</button>
          </>}
        </Dropdown>
        {d.modules.sucursales && d.branches.length > 1 && !collapsed && (
          <select className="select" value={branch} onChange={e => setBranch(e.target.value)} aria-label="Sucursal">
            <option value="all">Todas las sucursales</option>
            {d.branches.map(b => <option key={b.id} value={b.id}>{b.name} · {b.city}</option>)}
          </select>
        )}
      </div>
      <nav className="nav">
        {Object.entries(grouped).map(([g, items]) => (
          <div className="nav-group" key={g}>
            <div className="nav-group-label">{groups[g as NavItem['group']]}</div>
            {items.filter(moduleOn).map(it => {
              const allowed = !it.module || can(it.module) || (it.module === 'comercial' && can('clientes'));
              return (
                <NavLink key={it.key} to={`/demo/${cfg.id}/${it.key}`} onClick={onNav} className={({ isActive }) => `${isActive ? 'active' : ''} ${allowed ? '' : 'locked'}`} title={collapsed ? it.label : allowed ? undefined : 'Sin permiso para este rol'}>
                  <Icon name={it.icon} size={16} /><span>{it.label}</span>{!allowed && !collapsed && <Icon name="Lock" size={12} className="faint" />}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="side-foot">
        {!collapsed && (
          <label className="field" style={{ gap: 4 }}>
            <span className="faint xs">Ver la demo como</span>
            <select className="select" value={role} onChange={e => setRole(e.target.value)} aria-label="Rol de la demo">
              {d.roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </label>
        )}
        <div className="row" style={{ justifyContent: collapsed ? 'center' : 'space-between' }}>
          <Btn kind="ghost" size="sm" icon={collapsed ? 'PanelLeftOpen' : 'PanelLeftClose'} title={collapsed ? 'Expandir menú' : 'Contraer menú'} onClick={onToggle} />
          {!collapsed && <Btn kind="ghost" size="sm" icon="RefreshCw" onClick={() => { if (confirm('¿Restablecer los datos de demostración de esta industria? Se perderán los cambios hechos en la demo.')) reset(); }}>Restablecer demo</Btn>}
        </div>
      </div>
    </aside>
  );
}

const PRESETS: [RangePreset, string][] = [['hoy', 'Hoy'], ['ayer', 'Ayer'], ['7d', 'Últimos 7 días'], ['30d', 'Últimos 30 días'], ['mes', 'Mes actual'], ['mes_anterior', 'Mes anterior']];

function DateFilter() {
  const preset = useStore(s => s.preset); const setPreset = useStore(s => s.setPreset);
  const custom = useStore(s => s.custom); const compare = useStore(s => s.compare); const setCompare = useStore(s => s.setCompare);
  const range = useRange();
  const [a, setA] = useState(custom[0]); const [b, setB] = useState(custom[1]);
  return (
    <Dropdown trigger={open => <button className="btn" onClick={open}><Icon name="CalendarRange" size={15} />{range.label}<Icon name="ChevronDown" size={13} /></button>}>
      {close => <div style={{ width: 250 }}>
        <div className="lbl">Período</div>
        {PRESETS.map(([k, l]) => <button key={k} onClick={() => { setPreset(k); close(); }}>{l}{preset === k && <Icon name="Check" size={14} className="orange" />}</button>)}
        <div className="sep" />
        <div className="lbl">Rango personalizado</div>
        <div style={{ padding: '4px 10px', display: 'grid', gap: 6 }}>
          <input className="input" type="date" value={a} onChange={e => setA(e.target.value)} aria-label="Desde" />
          <input className="input" type="date" value={b} onChange={e => setB(e.target.value)} aria-label="Hasta" />
          <button className="btn sm primary" style={{ justifyContent: 'center' }} disabled={!a || !b || a > b} onClick={() => { setPreset('custom', [a, b]); close(); }}>Aplicar rango</button>
        </div>
        <div className="sep" />
        <label className="row" style={{ padding: '6px 10px', justifyContent: 'space-between' }}><span className="muted small">Comparar con período anterior</span><Toggle on={compare} onChange={setCompare} label="Comparar períodos" /></label>
      </div>}
    </Dropdown>
  );
}

function GlobalSearch() {
  const d = useData(); const cfg = useCfg(); const nav = useNavigate();
  const [q, setQ] = useState(''); const [open, setOpen] = useState(false);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); document.getElementById('gsearch')?.focus(); } };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, []);
  const res = useMemo(() => {
    const s = q.trim().toLowerCase(); if (s.length < 2) return [];
    const out: { icon: string; label: string; sub: string; go: string }[] = [];
    for (const it of cfg.nav) if (it.label.toLowerCase().includes(s)) out.push({ icon: it.icon, label: it.label, sub: 'Módulo', go: `/demo/${cfg.id}/${it.key}` });
    for (const c of d.clients) { if (out.length > 12) break; if (c.name.toLowerCase().includes(s) || c.phone.replace(/\s/g, '').includes(s.replace(/\s/g, ''))) out.push({ icon: 'Users', label: c.name, sub: `${c.stage} · ${c.phone}`, go: `/demo/${cfg.id}/clientes?c=${c.id}` }); }
    if (d.industry === 'restaurants' && /^\d+$/.test(s)) for (const o of d.orders) { if (String(o.number).startsWith(s)) { out.push({ icon: 'ReceiptText', label: `Pedido #${o.number}`, sub: o.status, go: `/demo/${cfg.id}/pedidos?o=${o.id}` }); if (out.length > 14) break; } }
    return out.slice(0, 14);
  }, [q, d, cfg]);
  return (
    <div className="search" role="search">
      <Icon name="Search" size={15} />
      <input id="gsearch" placeholder={`Buscar clientes, ${cfg.terms.bookings.toLowerCase()}, módulos…`} value={q} onChange={e => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} aria-label="Buscador global" />
      <kbd className="desk-only">Ctrl K</kbd>
      {open && res.length > 0 && (
        <div className="search-results">
          {res.map((r, i) => <button key={i} onMouseDown={() => { nav(r.go); setQ(''); setOpen(false); }}><Icon name={r.icon} size={15} /><span style={{ flex: 1, minWidth: 0 }}><div className="ellipsis">{r.label}</div><div className="faint xs ellipsis">{r.sub}</div></span></button>)}
        </div>
      )}
    </div>
  );
}

function Notifications() {
  const d = useData(); const cfg = useCfg(); const nav = useNavigate();
  const items = useMemo(() => {
    const out: { icon: string; text: string; at: string; go: string }[] = [];
    const ver = d.incomes.filter(i => i.reconciliation === 'verificacion' && i.status === 'activo');
    if (ver.length) out.push({ icon: 'ReceiptText', text: `${ver.length} pagos por transferencia pendientes de verificación`, at: ver[ver.length - 1].date, go: 'admin?tab=ingresos' });
    const now = Date.now();
    const late = d.orders.filter(o => ['confirmado', 'preparacion'].includes(o.status) && now - new Date(o.createdAt).getTime() > 30 * 60000);
    if (late.length) out.push({ icon: 'Flame', text: `${late.length} pedidos superan 30 minutos en cocina`, at: late[0].createdAt, go: 'cocina' });
    const pend = d.commissions.filter(c => c.status === 'pendiente');
    if (pend.length) out.push({ icon: 'Wallet', text: `${pend.length} comisiones pendientes de aprobación`, at: pend[pend.length - 1].createdAt, go: 'admin?tab=comisiones' });
    const tr = d.conversations.filter(c => c.status === 'transferida');
    if (tr.length) out.push({ icon: 'MessagesSquare', text: `${tr.length} conversaciones transferidas por Pedro a un asesor`, at: tr[0].lastAt, go: 'conversaciones' });
    const due = d.expenses.filter(e => e.status === 'por_pagar');
    if (due.length) out.push({ icon: 'Landmark', text: `${due.length} gastos programados por pagar este mes`, at: due[0].date, go: 'admin?tab=gastos' });
    return out;
  }, [d]);
  return (
    <Dropdown trigger={open => <button className="btn icon ghost" onClick={open} aria-label="Notificaciones" style={{ position: 'relative' }}><Icon name="Bell" size={16} />{items.length > 0 && <span className="dot orange" style={{ position: 'absolute', top: 7, right: 7, width: 6, height: 6 }} />}</button>}>
      {close => <div style={{ width: 340 }}>
        <div className="lbl">Notificaciones</div>
        {items.map((it, i) => <button key={i} onClick={() => { close(); nav(`/demo/${cfg.id}/${it.go}`); }}><Icon name={it.icon} size={15} /><span style={{ flex: 1 }}><div style={{ color: 'var(--text)' }}>{it.text}</div><div className="faint xs">{relative(it.at)}</div></span></button>)}
        {!items.length && <div className="faint small" style={{ padding: 10 }}>Sin novedades.</div>}
      </div>}
    </Dropdown>
  );
}

function OperationStatus() {
  const d = useData(); const branch = useStore(s => s.branch);
  const late = d.orders.filter(o => (branch === 'all' || o.branchId === branch) && isLateOrder(o)).length;
  const errs = d.integrations.filter(i => i.status === 'error').length;
  const warn = late > 0 || errs > 0;
  return <span className="pill-status desk-only" title="Estado de la operación"><span className={`dot ${warn ? 'warn' : ''}`} />{warn ? (late ? `${late} ${late === 1 ? "pedido demorado" : "pedidos demorados"}` : 'Revisar integraciones') : 'Operación normal'}</span>;
}

function PedroStatus() {
  const d = useData(); const cfg = useCfg(); const nav = useNavigate();
  if (!d.modules.pedro) return null;
  return <button className="pill-status" onClick={() => nav(`/demo/${cfg.id}/pedro`)} style={{ cursor: 'pointer' }}><span className={`dot ${d.pedro.active ? 'orange' : 'off'}`} />Pedro {d.pedro.active ? 'activo' : 'en pausa'}</button>;
}

function Profile() {
  const d = useData(); const role = useStore(s => s.role); const nav = useNavigate(); const cfg = useCfg();
  const person = d.staff.find(s => s.roleId === role); const r = d.roles.find(x => x.id === role);
  const name = person?.name ?? 'Usuario demo';
  return (
    <Dropdown trigger={open => <button className="btn ghost" onClick={open} style={{ padding: '0 4px' }} aria-label="Perfil"><Avatar name={name} /></button>}>
      {close => <div style={{ width: 240 }}>
        <div style={{ padding: '8px 10px' }}><div style={{ fontWeight: 600 }}>{name}</div><div className="faint xs">{r?.name} · {cfg.company}</div></div>
        <div className="sep" />
        <button onClick={() => { close(); nav(`/demo/${cfg.id}/admin?tab=colaboradores`); }}><Icon name="ShieldCheck" size={15} />Roles y permisos</button>
        <button onClick={() => { close(); nav(`/demo/${cfg.id}/configuracion`); }}><Icon name="Settings2" size={15} />Configuración</button>
        <button onClick={() => { close(); nav('/'); }}><Icon name="LayoutGrid" size={15} />Cambiar de industria</button>
      </div>}
    </Dropdown>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { ind } = useParams();
  const setIndustry = useStore(s => s.setIndustry);
  const industry = useStore(s => s.industry);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const valid = INDUSTRY_LIST.some(i => i.id === ind);
  useEffect(() => { if (valid && ind !== industry) setIndustry(ind as IndustryId); }, [ind, industry, setIndustry, valid]);
  if (!valid || ind !== industry) return null;
  return (
    <div className={`app ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} onNav={() => setMobileOpen(false)} />
      {mobileOpen && <div className="drawer-ov mobile-only" style={{ zIndex: 74 }} onClick={() => setMobileOpen(false)} />}
      <div className="main">
        <header className="top">
          <span className="mobile-only"><Btn kind="ghost" icon="Menu" title="Abrir menú" onClick={() => setMobileOpen(true)} /></span>
          <GlobalSearch />
          <span className="spacer" />
          <span className="desk-only"><DateFilter /></span>
          <OperationStatus />
          <PedroStatus />
          <ThemeToggle />
          <Notifications />
          <Profile />
        </header>
        <div className="demo-ribbon"><Icon name="Info" size={13} /><b>Demostración conceptual de producto</b>· datos ficticios en pesos colombianos · no se envían mensajes, cobros ni conexiones reales<span className="mobile-only" style={{ marginLeft: 'auto' }}><DateFilter /></span></div>
        <main className="content" id="content">{children}</main>
      </div>
    </div>
  );
}

/** Modo día / modo noche. */
function ThemeToggle() {
  const mode = useTheme(t => t.mode); const set = useTheme(t => t.set);
  return (
    <div className="theme-tg" role="group" aria-label="Modo de color">
      <button className={mode === 'day' ? 'on' : ''} onClick={() => set('day')} aria-pressed={mode === 'day'} title="Modo día"><Icon name="Sun" size={14} /><span>Día</span></button>
      <button className={mode === 'night' ? 'on' : ''} onClick={() => set('night')} aria-pressed={mode === 'night'} title="Modo noche"><Icon name="Moon" size={14} /><span>Noche</span></button>
    </div>
  );
}
