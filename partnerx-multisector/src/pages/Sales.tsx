import { useMemo, useState } from 'react';
import { useCfg, useCtx, useData, useLookup } from '../core/hooks';
import { useStore } from '../core/store';
import { Avatar, Badge, KpiGrid, OriginBadge, PageHead, Panel, Status, Table } from '../components/ui';
import { Bars, C } from '../components/charts';
import { dateShort, money, n } from '../core/format';
import type { Kpi } from '../core/metrics';

export function Sales() {
  const c = useCtx(); const L = useLookup(); const compare = useStore(s => s.compare); const cfg = useCfg(); const CONS = cfg.id === 'construction';
  const V = CONS ? { sale: 'Separaciones', one: 'separación', rev: 'Recaudo', pres: 'Visita', who: 'Asesor', prod: 'Inmueble' } : { sale: 'Ventas', one: 'venta', rev: 'Facturación', pres: 'Presentación', who: 'Ejecutivo', prod: 'Producto' };
  const sales = useMemo(() => c.incomesIn().filter(i => i.refType === 'venta').sort((a, b) => b.date.localeCompare(a.date)), [c]);
  const salesP = c.incomesIn(c.p).filter(i => i.refType === 'venta');
  const sum = (l: typeof sales) => l.reduce((s, i) => s + i.total, 0);
  // pagos por recuperar: agendados con presentación realizada en los últimos 10 días que no compraron
  const buyers = new Set(c.d.incomes.filter(i => i.refType === 'venta').map(i => i.clientId));
  const recover = c.d.bookings.filter(b => b.status === 'realizada' && Date.now() - new Date(b.start).getTime() < 10 * 864e5 && !buyers.has(b.clientId)).slice(0, 40);
  const kpis: Kpi[] = [
    { id: 'v', label: V.sale, value: sales.length, prev: salesP.length, fmt: 'n', def: `${V.sale} registradas en el período.` },
    { id: 'f', label: V.rev, value: sum(sales), prev: sum(salesP), fmt: 'money', def: CONS ? 'Suma de separaciones del período (no es el valor total de los inmuebles).' : 'Suma de ventas del período.' },
    { id: 't', label: CONS ? 'Separación promedio' : 'Ticket promedio', value: sales.length ? sum(sales) / sales.length : 0, prev: salesP.length ? sum(salesP) / salesP.length : 0, fmt: 'money', def: 'Facturación ÷ número de ventas.' },
    { id: 'r', label: 'Oportunidades por recuperar', value: recover.length, fmt: 'n', def: CONS ? 'Personas con visita realizada en los últimos 10 días que aún no separan.' : 'Personas con presentación realizada en los últimos 10 días que aún no compran.' },
  ];
  const byProduct = c.d.catalog.map(p => ({ label: p.name.replace('Programa ', '').replace('Curso ', ''), v: sum(sales.filter(s => s.serviceId === p.id)) }));
  return (
    <>
      <PageHead eyebrow={V.sale} title={CONS ? 'Separaciones y oportunidades por recuperar' : 'Ventas y pagos por recuperar'} sub={CONS ? 'Cada separación queda asociada al comprador, al inmueble, al asesor y al origen (Pedro o asesor). La separación se marca como pagada sólo con la verificación del pago.' : 'Cada venta queda asociada al contacto, al producto, al ejecutivo y al origen (Pedro o asesor).'} />
      <KpiGrid kpis={kpis} compare={compare} />
      <div className="grid g-21 mt">
        <Panel title={`${V.sale} del período`} flush>
          <Table rows={sales} pageSize={10} cols={[
            { h: 'Fecha', c: i => dateShort(i.date) }, { h: 'Contacto', c: i => L.client.get(i.clientId)?.name }, { h: V.prod, c: i => i.concept },
            { h: V.who, c: i => <span className="faint">{L.staff.get(i.ownerId)?.name}</span> }, { h: 'Origen', c: i => <OriginBadge o={i.origin} /> },
            { h: 'Pago', c: i => <Status s={i.reconciliation} /> }, { h: 'Valor', c: i => money(i.total), num: true },
          ]} />
        </Panel>
        <Panel title={`${V.sale} por ${V.prod.toLowerCase()}`}><Bars data={byProduct} keys={[['v', V.rev, C.orange]]} horizontal fmt="money" height={240} /></Panel>
      </div>
      <Panel title="Pagos y oportunidades por recuperar" desc="Pedro les escribe automáticamente; el ejecutivo puede llamar desde su WhatsApp" className="mt" flush>
        <Table rows={recover} pageSize={8} cols={[
          { h: 'Contacto', c: b => <span className="row"><Avatar name={L.client.get(b.clientId)?.name ?? ''} size="sm" />{L.client.get(b.clientId)?.name}</span> },
          { h: V.pres, c: b => dateShort(b.start) }, { h: V.who, c: b => L.staff.get(b.staffId!)?.name },
          { h: 'Estado', c: () => <Badge tone="orange">Pedro le escribió</Badge> },
        ]} />
      </Panel>
    </>
  );
}

export function MyMoney() {
  const d = useData(); const L = useLookup(); const c = useCtx();
  const [who, setWho] = useState(d.staff.find(s => s.roleId === 'exec')?.id ?? d.staff[0].id);
  const mine = d.commissions.filter(x => x.staffId === who).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const tot = (st: string) => mine.filter(x => x.status === st).reduce((s, x) => s + x.amount, 0);
  const inR = mine.filter(x => c.inR(x.createdAt));
  const kpis: Kpi[] = [
    { id: 'g', label: 'Generado en el período', value: inR.filter(x => x.status !== 'anulada').reduce((s, x) => s + x.amount, 0), fmt: 'money', def: 'Comisiones generadas en el período (sin anuladas).' },
    { id: 'p', label: 'Pendiente de aprobación', value: tot('pendiente'), fmt: 'money', def: 'Comisiones generadas que finanzas aún no aprueba.' },
    { id: 'a', label: 'Aprobado por pagar', value: tot('aprobada'), fmt: 'money', def: 'Comisiones aprobadas para la próxima liquidación.' },
    { id: 'pa', label: 'Pagado (histórico)', value: tot('pagada'), fmt: 'money', def: 'Comisiones ya liquidadas.' },
  ];
  return (
    <>
      <PageHead eyebrow="Mi dinero" title="Mis comisiones" sub="Vista del colaborador: cada comisión conserva la regla vigente cuando se generó." actions={<select className="select" style={{ width: 220 }} value={who} onChange={e => setWho(e.target.value)} aria-label="Colaborador">{d.staff.filter(s => s.serves).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>} />
      <KpiGrid kpis={kpis} compare={false} />
      <Panel className="mt" flush title={`Movimientos · ${n(mine.length)}`}>
        <Table rows={mine} pageSize={12} cols={[
          { h: 'Fecha', c: x => dateShort(x.createdAt) }, { h: 'Origen', c: x => d.incomes.find(i => i.id === x.incomeId)?.concept },
          { h: 'Cliente', c: x => L.client.get(d.incomes.find(i => i.id === x.incomeId)?.clientId ?? '')?.name },
          { h: 'Regla aplicada', c: x => <span className="faint">{x.rule.name} · {x.rule.type === 'porcentaje' ? `${x.rule.value} %` : money(x.rule.value)} · v{x.rule.version}</span> },
          { h: 'Base', c: x => money(x.base), num: true }, { h: 'Comisión', c: x => money(x.amount), num: true }, { h: 'Estado', c: x => <Status s={x.status} /> },
        ]} />
      </Panel>
    </>
  );
}
