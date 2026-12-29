import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useCfg, useCtx } from '../core/hooks';
import { useStore } from '../core/store';
import { channels, commercialKpis, funnel, newVsRecurrent, series } from '../core/metrics';
import { Icon, KpiGrid, PageHead, Panel, Table } from '../components/ui';
import { Channel } from '../components/channels';
import { Bars, C, Funnel, RevenueChart, Donut } from '../components/charts';
import { money, n, pct } from '../core/format';

const QUESTION: Record<string, string> = {
  sports: '¿Cómo está creciendo comercialmente mi centro deportivo?',
  'beauty-health': '¿Cuántas citas efectivas estoy generando y cuántos clientes vuelven?',
  restaurants: '¿Cuánto estoy vendiendo, por qué canal y quién vuelve a pedir?',
  'digital-business': '¿Cómo avanza mi embudo y qué tan efectivo es mi equipo comercial?',
  construction: '¿Cuántos leads de mis proyectos llegan a la sala de ventas y terminan en separación?',
};

export function Commercial() {
  const cfg = useCfg(); const c = useCtx(); const compare = useStore(s => s.compare);
  const kpis = useMemo(() => commercialKpis(c), [c]);
  const s = useMemo(() => series(c), [c]);
  const f = useMemo(() => funnel(c), [c]);
  const ch = useMemo(() => channels(c), [c]);
  const nv = useMemo(() => newVsRecurrent(c), [c]);
  const top = useMemo(() => (c.ind === 'restaurants' ? topProducts(c) : null), [c]);
  const modes = useMemo(() => {
    if (c.ind !== 'restaurants') return null;
    const m: Record<string, number> = {}; for (const o of c.d.orders) if (c.inR(o.createdAt) && c.bOk(o.branchId) && o.status !== 'cancelado') m[o.mode] = (m[o.mode] ?? 0) + o.subtotal + o.deliveryFee;
    return [['salon', 'Salón'], ['domicilio', 'Domicilio'], ['recoger', 'Para recoger']].map(([k, l]) => ({ name: l, value: m[k] ?? 0 }));
  }, [c]);
  return (
    <>
      <PageHead eyebrow="Panel comercial" title={QUESTION[c.ind]} sub={`${c.r.label}${compare ? ' · comparado con el período anterior de igual duración' : ''}. Pasa el cursor sobre el ícono de cada indicador para ver su definición.`}
        actions={<Link className="btn" to={`/demo/${cfg.id}/pipeline`}><Icon name="Columns3" size={15} />Ver tablero</Link>} />
      <KpiGrid kpis={kpis} compare={compare} />
      <div className="grid g-21 mt">
        <Panel title={c.ind === 'restaurants' ? 'Evolución de ventas y pedidos' : `Evolución de ${cfg.terms.bookings.toLowerCase()} e ingresos`} desc="Ingresos registrados por día; línea clara: operaciones no canceladas">
          <RevenueChart data={s} opsLabel={c.ind === 'restaurants' ? 'Pedidos' : c.ind === 'construction' ? 'Separaciones' : c.ind === 'digital-business' ? 'Ventas' : cfg.terms.bookings} compare={compare} />
        </Panel>
        <Panel title="Embudo comercial" desc="Leads del período por etapa alcanzada (etapas configurables)">
          <Funnel steps={f} />
        </Panel>
      </div>
      <div className={`grid ${c.ind === 'sports' ? 'g2' : 'g3'} mt`}>
        <Panel title="Clientes nuevos vs. recurrentes" desc="Clientes con compra en cada semana">
          <Bars data={nv} keys={[['nuevos', 'Nuevos', C.orange], ['recurrentes', 'Recurrentes', C.brown]]} stacked height={220} />
        </Panel>
        <Panel title="Rendimiento por canal" desc="Leads, conversión e ingresos del período" flush>
          <Table rows={ch} pageSize={7} cols={[
            { h: 'Canal', c: r => <Channel name={r.channel} /> },
            { h: 'Leads', c: r => n(r.leads), num: true },
            { h: 'Conv.', c: r => pct(r.leads ? r.conv / r.leads : 0, 0), num: true },
            { h: 'Ingresos', c: r => money(r.revenue), num: true },
          ]} />
        </Panel>
        {modes ? (
          <Panel title="Ventas por modalidad" desc="Salón, domicilio y para recoger"><Donut data={modes} /></Panel>
        ) : c.ind !== 'sports' && (
          <Panel title={c.ind === 'beauty-health' ? 'Servicios más vendidos' : 'Ventas por producto'} desc={c.r.label}>
            <Donut data={byService(c)} />
          </Panel>
        )}
      </div>
      {top && (
        <div className="mt">
          <Panel title="Productos más vendidos" desc="Unidades en pedidos no cancelados">
            <Bars data={top} keys={[['qty', 'Unidades', C.orange]]} horizontal xKey="name" height={260} />
          </Panel>
        </div>
      )}
    </>
  );
}

function byService(c: ReturnType<typeof useCtx>) {
  const m = new Map<string, number>();
  for (const i of c.incomesIn()) {
    const svc = c.d.catalog.find(x => x.id === i.serviceId);
    const key = svc?.name ?? 'Otros';
    m.set(key, (m.get(key) ?? 0) + i.total);
  }
  return [...m.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}

function topProducts(c: ReturnType<typeof useCtx>) {
  const m = new Map<string, number>();
  for (const o of c.d.orders) if (c.inR(o.createdAt) && c.bOk(o.branchId) && o.status !== 'cancelado') for (const it of o.items) m.set(it.productId, (m.get(it.productId) ?? 0) + it.qty);
  return [...m.entries()].map(([id, qty]) => ({ name: c.d.catalog.find(p => p.id === id)?.name ?? id, qty })).sort((a, b) => b.qty - a.qty).slice(0, 8);
}
