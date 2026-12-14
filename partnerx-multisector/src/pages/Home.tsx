import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useCfg, useCtx, useData, useLookup } from '../core/hooks';
import { useStore } from '../core/store';
import { headline, series, recommendations, occupancy, finance } from '../core/metrics';
import { Avatar, Badge, Icon, KpiGrid, OriginBadge, PageHead, Panel, Status } from '../components/ui';
import { RevenueChart } from '../components/charts';
import { dateLong, money, relative, time, sameDay, pct } from '../core/format';

export function Home() {
  const cfg = useCfg(); const c = useCtx(); const d = useData(); const L = useLookup(); const compare = useStore(s => s.compare);
  const k = useMemo(() => headline(c), [c]);
  const s = useMemo(() => series(c), [c]);
  const recs = useMemo(() => recommendations(c), [c]);
  const fin = useMemo(() => finance(c), [c]);
  const occ = useMemo(() => (d.industry === 'restaurants' || d.industry === 'digital-business' ? null : occupancy(c)), [c, d.industry]);
  const today = new Date();
  const todays = useMemo(() => {
    if (d.industry === 'restaurants') return d.orders.filter(o => !['entregado', 'despachado', 'cancelado'].includes(o.status)).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(0, 7);
    return d.bookings.filter(b => b.serviceId !== 'mesa' && sameDay(new Date(b.start), today) && b.status !== 'cancelada' && c.bOk(b.branchId)).sort((a, b) => a.start.localeCompare(b.start));
  }, [d, c]);
  const upcoming = d.industry === 'restaurants' ? todays : (todays as typeof d.bookings).filter(b => new Date(b.start).getTime() + b.durationMin * 60000 > Date.now()).slice(0, 7);
  const op = fin.kpis.find(x => x.id === 'op')!; const col = fin.kpis.find(x => x.id === 'col')!;
  return (
    <>
      <PageHead eyebrow={cfg.product} title={`Hola, ${d.staff[0].name.split(' ')[0]}`} sub={<>{dateLong(today)} · {cfg.company}. {cfg.tagline}</>}
        actions={<><Link className="btn" to={`/demo/${cfg.id}/comercial`}><Icon name="TrendingUp" size={15} />Panel comercial</Link><Link className="btn primary" to={`/demo/${cfg.id}/${d.industry === 'restaurants' ? 'pedidos' : 'agenda'}`}><Icon name="Plus" size={15} />{d.industry === 'restaurants' ? 'Nuevo pedido' : `Nueva ${cfg.terms.booking.toLowerCase()}`}</Link></>} />
      <KpiGrid kpis={k} compare={compare} big />
      <div className="grid g-21 mt">
        <Panel title="Ingresos y operación" desc={`${c.r.label} · ingresos registrados y ${cfg.terms.bookings.toLowerCase()} ${d.industry === 'digital-business' ? '(ventas)' : ''}`}>
          <RevenueChart data={s} opsLabel={d.industry === 'restaurants' ? 'Pedidos' : d.industry === 'digital-business' ? 'Ventas' : cfg.terms.bookings} compare={compare} />
        </Panel>
        <Panel title="Pedro recomienda" desc="Sugerencias calculadas con los datos de la demo" actions={<Badge tone="orange"><Icon name="Sparkles" size={12} />Simulado</Badge>}>
          <div className="col" style={{ gap: 12 }}>
            {recs.map(r => (
              <div key={r.title} style={{ padding: 12, borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <div className="row" style={{ justifyContent: 'space-between' }}><b className="small">{r.title}</b></div>
                <p className="muted small" style={{ marginTop: 4 }}>{r.text}</p>
                <Link to={`/demo/${cfg.id}/${r.action === 'Crear campaña' ? 'campanas?new=1' : 'configuracion'}`} className="orange small row" style={{ marginTop: 8, fontWeight: 500 }}>{r.action}<Icon name="ArrowUpRight" size={13} /></Link>
              </div>
            ))}
          </div>
        </Panel>
      </div>
      <div className="grid g3 mt">
        <Panel title={d.industry === 'restaurants' ? 'Pedidos en curso' : `Próximas ${cfg.terms.bookings.toLowerCase()} de hoy`} actions={<Link className="btn sm ghost" to={`/demo/${cfg.id}/${d.industry === 'restaurants' ? 'cocina' : 'agenda'}`}>Ver todo</Link>} flush>
          <div style={{ padding: '0 16px 10px' }}>
            {d.industry === 'restaurants' ? (todays as typeof d.orders).map(o => (
              <div className="list-row" key={o.id}><b className="num" style={{ width: 54 }}>#{o.number}</b><div style={{ flex: 1, minWidth: 0 }}><div className="ellipsis">{L.client.get(o.clientId)?.name}</div><div className="faint xs">{o.mode === 'salon' ? o.table : o.mode} · {relative(o.createdAt)}</div></div><Status s={o.status} /></div>
            )) : (upcoming as typeof d.bookings).map(b => (
              <div className="list-row" key={b.id}><span className="num faint small" style={{ width: 62 }}>{time(b.start)}</span><div style={{ flex: 1, minWidth: 0 }}><div className="ellipsis">{L.client.get(b.clientId)?.name}</div><div className="faint xs ellipsis">{L.resource.get(b.resourceId)?.name}{b.serviceId !== 'presentacion' ? ` · ${L.catalog.get(b.serviceId)?.name}` : ''}</div></div>{b.origin === 'pedro' ? <OriginBadge o="pedro" /> : <Status s={b.status} />}</div>
            ))}
            {!upcoming.length && <div className="empty">No hay más {cfg.terms.bookings.toLowerCase()} para hoy.</div>}
          </div>
        </Panel>
        <Panel title="Actividad de Pedro" actions={<Link className="btn sm ghost" to={`/demo/${cfg.id}/pedro`}>Centro de control</Link>} flush>
          <div style={{ padding: '0 16px 10px' }}>
            {d.pedroLog.slice(0, 7).map((a, i) => <div className="list-row" key={i}><Avatar name="P" size="sm" pedro /><div style={{ flex: 1, minWidth: 0 }}><div className="ellipsis small">{a.text}</div><div className="faint xs">{relative(a.at)}</div></div></div>)}
          </div>
        </Panel>
        <Panel title="Pulso administrativo" desc={c.r.label} actions={<Link className="btn sm ghost" to={`/demo/${cfg.id}/admin`}>Administración</Link>}>
          <div className="col" style={{ gap: 14 }}>
            <div><div className="faint small">Ingresos cobrados</div><div style={{ fontSize: 20, fontWeight: 600 }} className="num">{money(col.value)}</div></div>
            <div><div className="faint small">Resultado operativo estimado</div><div style={{ fontSize: 20, fontWeight: 600 }} className="num">{money(op.value)}</div><div className="faint xs">No es utilidad neta contable.</div></div>
            {occ && <div><div className="row" style={{ justifyContent: 'space-between' }}><span className="faint small">Ocupación del período</span><b className="num">{pct(occ.occ)}</b></div><div className="bar mt" style={{ marginTop: 6 }}><i style={{ width: `${occ.occ * 100}%` }} /></div></div>}
            <div className="row"><Badge tone="warn">{d.incomes.filter(i => i.reconciliation === 'verificacion').length} pagos en verificación</Badge><Badge tone="info">{d.commissions.filter(x => x.status === 'pendiente').length} comisiones pendientes</Badge></div>
          </div>
        </Panel>
      </div>
    </>
  );
}
