import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCfg, useCtx, useData, useLookup } from '../core/hooks';
import { useStore } from '../core/store';
import { Ctx, resolveRange, series, recommendations, occupancy, finance, staffPerformance, channels } from '../core/metrics';
import { Avatar, Badge, Icon, OriginBadge, Panel, Status } from '../components/ui';
import { RevenueChart } from '../components/charts';
import { dateLong, money, moneyShort, n, relative, time, sameDay, pct, initials } from '../core/format';

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function Home() {
  const cfg = useCfg(); const c = useCtx(); const d = useData(); const L = useLookup();
  const compare = useStore(s => s.compare); const branch = useStore(s => s.branch); const rev = useStore(s => s.rev);
  const [open, setOpen] = useState(false);
  const today = new Date();
  const isRest = d.industry === 'restaurants'; const isDig = d.industry === 'digital-business';
  const opsWord = isRest ? 'Pedidos' : isDig ? 'Ventas' : cfg.terms.bookings;

  // Contextos fijos: mes en curso y hoy (independientes del filtro de fechas, como en Partner X).
  const cm = useMemo(() => new Ctx(d, resolveRange('mes', ['', '']), branch), [d, branch, rev]);
  const ct = useMemo(() => new Ctx(d, resolveRange('hoy', ['', '']), branch), [d, branch, rev]);
  const month = useMemo(() => {
    const ops = cm.opsIn().filter(o => o.status !== 'cancel');
    return { leads: cm.leadsIn().length, ops: ops.length, pedro: ops.filter(o => o.origin === 'pedro').length, buyers: cm.buyers().total, income: cm.incomesIn().reduce((s, i) => s + i.total, 0) };
  }, [cm]);
  const day = useMemo(() => {
    const ops = ct.opsIn().filter(o => o.status !== 'cancel');
    return { leads: ct.leadsIn().length, ops: ops.length, pedro: ops.filter(o => o.origin === 'pedro').length, income: ct.incomesIn().reduce((s, i) => s + i.total, 0) };
  }, [ct]);
  const lastClient = useMemo(() => d.clients.filter(x => c.bOk(x.branchId)).reduce((a, b) => (b.createdAt > a.createdAt ? b : a)), [d, c]);
  const lastIncome = useMemo(() => { const l = d.incomes.filter(i => i.status === 'activo' && c.bOk(i.branchId)); return l.length ? l.reduce((a, b) => (b.date > a.date ? b : a)) : null; }, [d, c]);

  const staff = useMemo(() => staffPerformance(cm).filter(s => s.revenue > 0), [cm]);
  const chans = useMemo(() => channels(cm).slice(0, 5), [cm]);
  const s = useMemo(() => series(c), [c]);
  const recs = useMemo(() => recommendations(c), [c]);
  const fin = useMemo(() => finance(c), [c]);
  const occ = useMemo(() => (isRest || isDig ? null : occupancy(c)), [c, isRest, isDig]);
  const op = fin.kpis.find(x => x.id === 'op')!; const col = fin.kpis.find(x => x.id === 'col')!;

  const todays = useMemo(() => {
    if (isRest) return d.orders.filter(o => !['entregado', 'despachado', 'cancelado'].includes(o.status) && c.bOk(o.branchId)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return d.bookings.filter(b => b.serviceId !== 'mesa' && sameDay(new Date(b.start), today) && c.bOk(b.branchId)).sort((a, b) => a.start.localeCompare(b.start));
  }, [d, c]);
  const counts = useMemo(() => {
    if (isRest) { const o = todays as typeof d.orders; return [['Nuevos', o.filter(x => x.status === 'nuevo').length], ['En preparación', o.filter(x => x.status === 'preparacion').length], ['Listos', o.filter(x => x.status === 'listo').length], ['En camino', o.filter(x => x.status === 'en_camino').length]] as [string, number][]; }
    const b = todays as typeof d.bookings;
    return [['Agendadas', b.filter(x => x.status !== 'cancelada').length], ['Cumplidas', b.filter(x => x.status === 'realizada').length], ['No llegó', b.filter(x => x.status === 'no_asistio').length], ['Canceladas', b.filter(x => x.status === 'cancelada').length]] as [string, number][];
  }, [todays, isRest]);
  const active = isRest ? todays : (todays as typeof d.bookings).filter(b => b.status !== 'cancelada');
  const byPedro = active.filter(x => x.origin === 'pedro').length;
  const hour = today.getHours(); const greet = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
  const mName = MONTHS[today.getMonth()]; const next = MONTHS[(today.getMonth() + 1) % 12];
  const banner = isRest ? 'Pedidos en curso' : isDig ? 'Agendamientos de hoy' : `${cfg.terms.bookings} de hoy`;
  const go = (p: string) => `/demo/${cfg.id}/${p}`;
  const top3 = staff.slice(0, 3); const pod = [top3[1], top3[0], top3[2]];
  const maxCh = Math.max(1, ...chans.map(x => x.leads));

  return (
    <>
      <section className="hello">
        <div>
          <h1>{greet}, {d.staff[0].name.split(' ')[0]}</h1>
          <div className="faint small" style={{ marginTop: 4 }}>{cap(dateLong(today))} · {cfg.company}</div>
          <div className="id-chips">
            <div className="id-chip-wrap"><div className="lbl">Último registro</div>
              <Link to={go(`clientes?c=${lastClient.id}`)} className="id-chip"><small>ID</small>{lastClient.id.toUpperCase()}<span className="sep" style={{ background: 'rgba(255,255,255,.2)' }} /><span style={{ fontSize: 14, fontWeight: 400 }}>{lastClient.name}</span></Link>
            </div>
            {lastIncome && <div className="id-chip-wrap"><div className="lbl">Último ingreso</div>
              <Link to={go('admin?tab=ingresos')} className="id-chip y"><small>{relative(lastIncome.date)}</small>{money(lastIncome.total)}<span className="sep" /><span style={{ fontSize: 14, fontWeight: 400 }}>{lastIncome.method}</span></Link>
            </div>}
          </div>
        </div>
        <div className="month-stats">
          <div className="mt-head"><b>{cap(mName)}</b> · tu {isRest ? 'restaurante' : 'negocio'}</div>
          <div className="mt-sub">El conteo arranca de cero el 1 de {next}</div>
          <div className="big-stats">
            <div className="big-stat"><div className="n">{n(month.leads)}</div><div className="t"><span className="ic"><Icon name="UserPlus" size={13} /></span>Leads del mes</div></div>
            <div className="big-stat"><div className="n">{n(month.ops)}</div><div className="t"><span className="ic"><Icon name={isRest ? 'ReceiptText' : 'CalendarCheck'} size={13} /></span>{opsWord} del mes</div></div>
            <div className="big-stat"><div className="n">{n(month.buyers)}</div><div className="t"><span className="ic"><Icon name="BadgeCheck" size={13} /></span>Clientes con compra</div></div>
          </div>
        </div>
      </section>

      <div className="hero-row">
        <div className="card dark">
          <h3>Ingresos</h3>
          <div className="lbl" style={{ marginTop: 28 }}>Total {mName}</div>
          <div className="mega" style={{ marginTop: 8 }}>{moneyShort(month.income)}</div>
          <div className="faint small" style={{ marginTop: 18 }}>Hoy</div>
          <div style={{ fontSize: 26, fontWeight: 300 }} className="num">{money(day.income)}</div>
          <div className="foot"><div><div className="faint xs">Ingresos registrados</div><div className="small">{n(cm.incomesIn().length)} movimientos este mes</div></div><Link to={go('ventas')} className="small">ver las ventas ›</Link></div>
        </div>
        <div className="card">
          <h3>{opsWord}</h3>
          <Link to={go(isRest ? 'pedidos' : isDig ? 'ventas' : 'agenda')} className="go" aria-label={`Ver ${opsWord}`}><Icon name="ArrowUpRight" size={17} /></Link>
          <div className="lbl" style={{ marginTop: 28 }}>Total {mName}</div>
          <div className="mega" style={{ marginTop: 8 }}>{n(month.ops)}</div>
          <div className="faint small" style={{ marginTop: 10 }}>{month.ops ? pct(month.pedro / month.ops, 0) : '0 %'} registradas por Pedro · {n(month.pedro)}</div>
          <div className="foot"><div><div className="faint xs">{opsWord} de hoy</div><div style={{ fontSize: 22, fontWeight: 300 }}>{n(day.ops)}</div></div>{occ && <div className="right"><div className="faint xs">Ocupación del período</div><div style={{ fontSize: 22, fontWeight: 300 }}>{pct(occ.occ, 0)}</div></div>}</div>
        </div>
        <div className="card">
          <h3>Hoy <span className="faint" style={{ fontWeight: 400, fontSize: 14 }}>· hasta las {time(today)}</span></h3>
          <div style={{ marginTop: 14 }}>
            <div className="today-row"><i />Leads<span className="n">{n(day.leads)}</span></div>
            <div className="today-row"><i style={{ background: 'var(--yellow)' }} />{opsWord}<span className="n">{n(day.ops)}</span></div>
            <div className="today-row"><i style={{ background: '#7C83C9' }} />Con Pedro<span className="n">{n(day.pedro)}</span></div>
          </div>
        </div>
      </div>

      <div className="grid g2 mt">
        <Panel title={`Ranking ${cfg.company} · ingresos`} desc={`${cap(mName)} · ${cfg.terms.staffPlural.toLowerCase()} con ${opsWord.toLowerCase()} completadas`}>
          {top3.length >= 3 ? <>
            <div className="podium">
              {pod.map((p, i) => p && (
                <div className={`pod ${i === 1 ? 'first' : ''}`} key={p.id}>
                  <div className="av">{initials(p.name)}</div>
                  <div className="nm">{p.name}</div><div className="sb">{p.role}</div>
                  <div className="vl num">{moneyShort(p.revenue)}</div>
                  <div className="blk" style={{ height: i === 1 ? 96 : i === 0 ? 72 : 56 }}>{i === 1 ? 1 : i === 0 ? 2 : 3}</div>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 10 }}>
              {staff.slice(3, 7).map((p, i) => <div className="list-row" key={p.id}><span className="rank">{i + 4}</span><Avatar name={p.name} size="sm" /><span style={{ flex: 1 }} className="ellipsis">{p.name}</span><span className="faint xs">{n(p.done)} {opsWord.toLowerCase()}</span><b className="num" style={{ fontWeight: 500 }}>{moneyShort(p.revenue)}</b></div>)}
            </div>
          </> : <div className="empty">Aún no hay suficientes registros este mes para el ranking.</div>}
        </Panel>
        <Panel title="Ranking de canales" desc={`${cap(mName)} · leads nuevos por canal de origen`}>
          <div className="vbars">
            {chans.map((ch, i) => (
              <div className="vbar" key={ch.channel}>
                <div className="vn">{n(ch.leads)}</div>
                <div className="vb" style={{ height: `${Math.max(14, (ch.leads / maxCh) * 70)}%` }}><span className="badge-n">{i + 1}</span></div>
                <div className="vl">{ch.channel}</div>
                <div className="vs">{n(ch.conv)} con compra</div>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div className="mt">
        <div className="banner">
          <span className="ic"><Icon name={isRest ? 'ChefHat' : 'CalendarCheck'} size={20} /></span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="row"><h3>{banner}</h3><span className="cnt">{active.length}</span></div>
            <div className="small" style={{ opacity: .75 }}>{n(byPedro)} {isRest ? 'tomados' : 'anotadas'} por Pedro</div>
          </div>
          <button className="btn" onClick={() => setOpen(!open)}>{open ? 'Ver menos' : 'Ver más'}<Icon name={open ? 'ChevronUp' : 'ChevronDown'} size={14} /></button>
        </div>
        {open && <>
          <div className="stat-pills">{counts.map(([l, v]) => <span className="stat-pill" key={l}><b>{v}</b>{l}</span>)}</div>
          <div className="banner-list">
            {isRest ? (todays as typeof d.orders).slice(0, 12).map(o => (
              <div className="panel" style={{ padding: 14 }} key={o.id}><div className="row between"><b className="num">#{o.number}</b><Status s={o.status} /></div><div className="small mt-s ellipsis">{L.client.get(o.clientId)?.name}</div><div className="faint xs">{o.mode === 'salon' ? o.table : o.mode} · {relative(o.createdAt)}</div></div>
            )) : (todays as typeof d.bookings).slice(0, 12).map(b => (
              <div className="panel" style={{ padding: 14 }} key={b.id}><div className="row between"><b className="num">{time(b.start)}</b>{b.origin === 'pedro' ? <OriginBadge o="pedro" /> : <Status s={b.status} />}</div><div className="small mt-s ellipsis">{L.client.get(b.clientId)?.name}</div><div className="faint xs ellipsis">{L.resource.get(b.resourceId)?.name}{b.serviceId !== 'presentacion' ? ` · ${L.catalog.get(b.serviceId)?.name}` : ''}</div></div>
            ))}
          </div>
          {!todays.length && <div className="empty">No hay registros para hoy.</div>}
        </>}
      </div>

      <div className="section-title">Análisis del período · {c.r.label}</div>
      <div className="grid g-21">
        <Panel title="Ingresos y operación" desc={`${c.r.label} · ingresos registrados y ${opsWord.toLowerCase()}`}>
          <RevenueChart data={s} opsLabel={opsWord} compare={compare} />
        </Panel>
        <Panel title="Pedro recomienda" desc="Sugerencias calculadas con los datos de la demo" actions={<Badge tone="orange"><Icon name="Sparkles" size={12} />Simulado</Badge>}>
          <div className="col" style={{ gap: 10 }}>
            {recs.map(r => (
              <div key={r.title} style={{ padding: 14, borderRadius: 16, background: 'var(--surface-2)' }}>
                <b className="small">{r.title}</b>
                <p className="muted small" style={{ marginTop: 4 }}>{r.text}</p>
                <Link to={go(r.action === 'Crear campaña' ? 'campanas?new=1' : 'configuracion')} className="small row" style={{ marginTop: 8, fontWeight: 600, textDecoration: 'underline' }}>{r.action}<Icon name="ArrowUpRight" size={13} /></Link>
              </div>
            ))}
          </div>
        </Panel>
      </div>
      <div className="grid g2 mt">
        <Panel title="Actividad de Pedro" actions={<Link className="btn sm" to={go('pedro')}>Centro de control</Link>} flush>
          <div style={{ padding: '0 22px 10px' }}>
            {d.pedroLog.slice(0, 6).map((a, i) => <div className="list-row" key={i}><Avatar name="P" size="sm" pedro /><div style={{ flex: 1, minWidth: 0 }}><div className="ellipsis small">{a.text}</div><div className="faint xs">{relative(a.at)}</div></div></div>)}
          </div>
        </Panel>
        <Panel title="Pulso administrativo" desc={c.r.label} actions={<Link className="btn sm" to={go('admin')}>Administración</Link>}>
          <div className="grid g2" style={{ gap: 12 }}>
            <div className="today-row" style={{ marginTop: 0, display: 'block' }}><div className="faint small">Ingresos cobrados</div><div style={{ fontSize: 24, fontWeight: 300 }} className="num">{money(col.value)}</div></div>
            <div className="today-row" style={{ marginTop: 0, display: 'block' }}><div className="faint small">Resultado operativo estimado</div><div style={{ fontSize: 24, fontWeight: 300 }} className="num">{money(op.value)}</div><div className="faint xs">No es utilidad neta contable.</div></div>
          </div>
          <div className="row mt"><Badge tone="warn">{d.incomes.filter(i => i.reconciliation === 'verificacion').length} pagos en verificación</Badge><Badge tone="info">{d.commissions.filter(x => x.status === 'pendiente').length} comisiones pendientes</Badge></div>
        </Panel>
      </div>
    </>
  );
}
