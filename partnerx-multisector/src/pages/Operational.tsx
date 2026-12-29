import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCfg, useCtx, useLookup } from '../core/hooks';
import { useStore } from '../core/store';
import { heatmap, lastPurchaseMap, occupancy, series, topClients, weekdayTotals, type Kpi, Ctx } from '../core/metrics';
import { Avatar, Badge, Bar, Icon, KpiGrid, PageHead, Panel, Status, Table, OriginBadge, Seg } from '../components/ui';
import { Bars, C, Heatmap, Donut } from '../components/charts';
import { DAY, addDays, hourLabel, money, n, pct, relative, sameDay, startOfDay, time, dateShort } from '../core/format';

const QUESTION: Record<string, string> = {
  sports: '¿Qué está sucediendo con la ocupación de mi centro deportivo?',
  'beauty-health': '¿Cómo está funcionando hoy mi agenda y mi equipo?',
  restaurants: '¿Cómo va la operación de cocina, salón y domicilios?',
  'digital-business': '¿Qué tan activo y efectivo está mi equipo comercial?',
  construction: '¿Cómo están mis salas de ventas y qué tan efectivos son mis asesores?',
};

export function Operational() {
  const c = useCtx();
  return (
    <>
      <PageHead eyebrow="Panel operacional" title={QUESTION[c.ind]} sub={`${c.r.label}. Indicadores calculados con los registros de la demo.`} />
      {c.ind === 'sports' && <SportsOps c={c} />}
      {c.ind === 'beauty-health' && <BeautyOps c={c} />}
      {c.ind === 'restaurants' && <RestaurantOps c={c} />}
      {(c.ind === 'digital-business' || c.ind === 'construction') && <DigitalOps c={c} />}
    </>
  );
}

/** Clientes más recurrentes: número de compras y dinero, ordenables por cualquiera de los dos. */
function RecurrentClients({ c, unit, desc, sub }: { c: Ctx; unit: string; desc?: string; sub?: (x: ReturnType<typeof topClients>[number]) => string }) {
  const [by, setBy] = useState<'count' | 'value'>('count');
  const rows = useMemo(() => {
    const all = topClients(c, 500);
    return (by === 'value' ? [...all].sort((a, b) => b.value - a.value) : all).slice(0, 8);
  }, [c, by]);
  return (
    <Panel title="Clientes más recurrentes" desc={desc ?? `${c.r.label} · compras realizadas y dinero`} actions={<Seg value={by} onChange={setBy} options={[['count', 'Compras'], ['value', 'Dinero']]} />} flush>
      <div style={{ padding: '0 16px 8px' }}>
        {rows.map((x, i) => (
          <div className="list-row" key={x.client.id}>
            <span className="rank">{i + 1}</span><Avatar name={x.client.name} size="sm" />
            <div style={{ flex: 1, minWidth: 0 }}><div className="ellipsis small">{x.client.name}</div>{sub && <div className="faint xs ellipsis">{sub(x)}</div>}</div>
            <span className={`num small ${by === 'count' ? '' : 'faint'}`} style={{ fontWeight: by === 'count' ? 600 : 400 }}>{x.count} {unit}</span>
            <span className={`num small ${by === 'value' ? '' : 'faint'}`} style={{ width: 96, textAlign: 'right', fontWeight: by === 'value' ? 600 : 400 }}>{money(x.value)}</span>
          </div>
        ))}
        {!rows.length && <div className="empty">Sin compras en el período.</div>}
      </div>
    </Panel>
  );
}

function nowBusy(c: Ctx) {
  const now = Date.now();
  return new Set(c.d.bookings.filter(b => b.status !== 'cancelada' && new Date(b.start).getTime() <= now && new Date(b.start).getTime() + b.durationMin * 60000 > now).map(b => b.resourceId));
}

function SportsOps({ c }: { c: Ctx }) {
  const compare = useStore(s => s.compare); const L = useLookup();
  const occ = useMemo(() => occupancy(c), [c]);
  const occP = useMemo(() => occupancy(new Ctx(c.d, c.p, c.branch)), [c]);
  const hm = useMemo(() => heatmap(c), [c]);
  const wk = useMemo(() => weekdayTotals(c), [c]);
  const busy = nowBusy(c);
  const res = c.d.resources.filter(r => c.bOk(r.branchId));
  const active = c.d.bookings.filter(b => b.serviceId !== 'mesa' && c.bOk(b.branchId) && (b.status === 'confirmada' || b.status === 'pendiente' || b.status === 'en_atencion') && new Date(b.start).getTime() + b.durationMin * 60000 > Date.now()).length;
  const avgPrice = res.reduce((s, r) => s + (r.pricePerHour ?? 0), 0) / Math.max(1, res.length);
  // horas libres en franjas de demanda media/alta (≥ 40 % en el mapa) valoradas a tarifa promedio: estimación
  const peakFree = hm.cells.reduce((s, row, wd) => s + row.reduce((x, v, i) => x + (v >= 0.4 ? (1 - v) * (hm.raw[wd][i] / Math.max(v, 0.0001)) : 0), 0), 0);
  const sorted = [...wk].sort((a, b) => b.value - a.value);
  const kpis: Kpi[] = [
    { id: 'occ', label: 'Ocupación', value: occ.occ, prev: occP.occ, fmt: 'pct', def: 'Horas reservadas (no canceladas) ÷ horas habilitadas de todas las canchas en el período.' },
    { id: 'free', label: 'Canchas disponibles ahora', value: res.length - busy.size, fmt: 'n', def: 'Canchas sin reserva en curso en este momento.' },
    { id: 'busy', label: 'Canchas ocupadas ahora', value: busy.size, fmt: 'n', def: 'Canchas con una reserva en curso en este momento.' },
    { id: 'act', label: 'Reservas activas', value: active, fmt: 'n', def: 'Reservas confirmadas, pendientes o en curso que aún no terminan.' },
    { id: 'ha', label: 'Horas habilitadas', value: occ.avail, prev: occP.avail, fmt: 'h', def: 'Canchas × horas de apertura × días del período.' },
    { id: 'hr', label: 'Horas reservadas', value: occ.booked, prev: occP.booked, fmt: 'h', def: 'Suma de la duración de reservas no canceladas del período.' },
    { id: 'iph', label: 'Ingreso promedio por hora', value: occ.revenuePerHour, prev: occP.revenuePerHour, fmt: 'money', def: 'Ingresos del período ÷ horas reservadas.' },
    { id: 'loss', label: 'Pérdida potencial (estimación)', value: peakFree * avgPrice, fmt: 'money', def: 'Estimación: horas libres en franjas con demanda ≥ 40 % × tarifa promedio por hora. No es una pérdida contable.', invert: true },
  ];
  return (
    <>
      <KpiGrid kpis={kpis} compare={compare} />
      <div className="grid g-31 mt">
        <Panel title="Mapa de calor de ocupación" desc="Día de la semana × franja horaria · todas las canchas de la selección"><Heatmap {...hm} /></Panel>
        <Panel title="Demanda por día" desc="Ocupación promedio por día de la semana">
          <Bars data={wk.map(w => ({ label: w.day, v: w.value }))} keys={[['v', 'Ocupación', C.orange]]} fmt="pct" height={200} />
          <div className="divider" />
          <div className="row small" style={{ justifyContent: 'space-between' }}><span className="faint">Mejor día</span><b>{sorted[0].day} · {pct(sorted[0].value, 0)}</b></div>
          <div className="row small mt" style={{ justifyContent: 'space-between', marginTop: 6 }}><span className="faint">Menor demanda</span><b>{sorted[6].day} · {pct(sorted[6].value, 0)}</b></div>
        </Panel>
      </div>
      <div className="grid g2 mt">
        <Panel title="Ranking de canchas" desc="Ocupación e ingresos del período" flush>
          <div style={{ padding: '0 16px 8px' }}>
            {occ.byRes.map((r, i) => (
              <div className="list-row" key={r.id}>
                <span className="rank">{i + 1}</span>
                <div style={{ flex: 1, minWidth: 0 }}><div className="row" style={{ justifyContent: 'space-between' }}><span className="ellipsis small">{r.name}</span><b className="num small">{pct(r.occ, 0)}</b></div><Bar v={r.occ} /><div className="faint xs mt" style={{ marginTop: 4 }}>{n(r.hours)} h · {money(r.revenue)} · {busy.has(r.id) ? <span className="ok">ocupada ahora</span> : 'libre ahora'}</div></div>
              </div>
            ))}
          </div>
        </Panel>
<RecurrentClients c={c} unit="res." desc={`${c.r.label} · reservas realizadas y dinero`} sub={x => x.client.tags.join(' · ') || (L.branch.get(x.client.branchId)?.name ?? '')} />
      </div>
    </>
  );
}

function BeautyOps({ c }: { c: Ctx }) {
  const compare = useStore(s => s.compare); const L = useLookup();
  const today = new Date(); const busy = nowBusy(c);
  const occ = useMemo(() => occupancy(c), [c]);
  const hm = useMemo(() => heatmap(c), [c]);
  const todayB = c.d.bookings.filter(b => c.bOk(b.branchId) && sameDay(new Date(b.start), today)).sort((a, b) => a.start.localeCompare(b.start));
  const inR = c.d.bookings.filter(b => c.bOk(b.branchId) && c.inR(b.start));
  const done = inR.filter(b => b.status === 'realizada');
  const cnt = (s: string) => todayB.filter(b => b.status === s).length;
  const lp = useMemo(() => lastPurchaseMap(c.d), [c.d]);
  const nextVisit = useMemo(() => [...lp.entries()].map(([id, x]) => ({ client: L.client.get(id)!, last: x.last, due: addDays(new Date(x.last), 21) })).filter(x => x.client && x.due >= startOfDay(today) && x.due < addDays(today, 7)).sort((a, b) => a.due.getTime() - b.due.getTime()).slice(0, 8), [lp, L]);
  const byCabin = useMemo(() => {
    const m = new Map<string, number>();
    for (const b of inR) if (b.status !== 'cancelada') { const k = L.catalog.get(b.serviceId)?.resourceKinds?.[0] ?? 'Otro'; m.set(k, (m.get(k) ?? 0) + b.durationMin); }
    const days = Math.round((c.r.to.getTime() - c.r.from.getTime()) / DAY) * (6 / 7);
    return [...m.entries()].map(([name, min]) => ({ name, occ: Math.min(1, min / 60 / ((c.d.industry === 'beauty-health' ? 12 : 10) * days)) })).sort((a, b) => b.occ - a.occ);
  }, [inR, L, c]);
  const services = useMemo(() => { const m = new Map<string, number>(); for (const b of inR) if (b.status !== 'cancelada') { const k = L.catalog.get(b.serviceId)?.name ?? ''; m.set(k, (m.get(k) ?? 0) + 1); } return [...m.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value); }, [inR, L]);
  const due = inR.filter(b => b.status === 'realizada' || b.status === 'no_asistio');
  const pros = c.d.resources.filter(r => c.bOk(r.branchId));
  const kpis: Kpi[] = [
    { id: 'pa', label: 'Profesionales disponibles', value: pros.length - busy.size, fmt: 'n', def: 'Profesionales sin cita en curso en este momento.' },
    { id: 'po', label: 'Profesionales ocupados', value: busy.size, fmt: 'n', def: 'Profesionales con una cita en curso ahora.' },
    { id: 'cp', label: 'Citas pendientes hoy', value: cnt('pendiente') + cnt('confirmada'), fmt: 'n', def: 'Citas de hoy confirmadas o por confirmar que aún no inician.' },
    { id: 'ca', label: 'En atención', value: cnt('en_atencion'), fmt: 'n', def: 'Citas en curso.' },
    { id: 'cf', label: 'Finalizadas hoy', value: cnt('realizada'), fmt: 'n', def: 'Citas de hoy ya atendidas.' },
    { id: 'cc', label: 'Canceladas (período)', value: inR.filter(b => b.status === 'cancelada').length, fmt: 'n', def: 'Citas canceladas en el período.', invert: true },
    { id: 'ns', label: 'Inasistencias (período)', value: due.filter(b => b.status === 'no_asistio').length, fmt: 'n', def: 'Citas no asistidas en el período. Tasa = no asistidas ÷ citas que debían realizarse.', invert: true, hint: due.length ? pct(due.filter(b => b.status === 'no_asistio').length / due.length) : '' },
    { id: 'tm', label: 'Tiempo promedio de atención', value: done.length ? done.reduce((s, b) => s + b.durationMin, 0) / done.length : 0, fmt: 'min', def: 'Duración promedio de las citas realizadas (duración agendada del servicio).' },
  ];
  return (
    <>
      <KpiGrid kpis={kpis} compare={compare} />
      <div className="grid g-21 mt">
        <Panel title="Agenda del día" desc={`${todayB.length} citas · ${today.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })}`} flush>
          <Table rows={todayB} pageSize={9} cols={[
            { h: 'Hora', c: b => <span className="num">{time(b.start)}</span> },
            { h: 'Cliente', c: b => L.client.get(b.clientId)?.name },
            { h: 'Servicio', c: b => <span className="faint">{L.catalog.get(b.serviceId)?.name}</span> },
            { h: 'Profesional', c: b => L.resource.get(b.resourceId)?.name },
            { h: 'Estado', c: b => <Status s={b.status} /> },
            { h: 'Origen', c: b => <OriginBadge o={b.origin} /> },
          ]} />
        </Panel>
        <Panel title="Ocupación por profesional" desc={c.r.label}>
          {occ.byRes.map(r => <div key={r.id} style={{ marginBottom: 12 }}><div className="row small" style={{ justifyContent: 'space-between' }}><span>{r.name} <span className="faint">· {r.kind}</span></span><b className="num">{pct(r.occ, 0)}</b></div><Bar v={r.occ} /><div className="faint xs" style={{ marginTop: 3 }}>{r.count} citas · {money(r.revenue)} · {busy.has(r.id) ? <span className="ok">atendiendo ahora</span> : 'disponible ahora'}</div></div>)}
        </Panel>
      </div>
      <div className="grid g3 mt">
        <Panel title="Mapa de calor de ocupación" desc="Profesionales · domingo cerrado" className="span2"><Heatmap {...hm} /></Panel>
        <Panel title="Ocupación por cabina o consultorio" desc="Minutos agendados ÷ horario de apertura">
          {byCabin.map(r => <div key={r.name} style={{ marginBottom: 10 }}><div className="row small" style={{ justifyContent: 'space-between' }}><span>{r.name}</span><b className="num">{pct(r.occ, 0)}</b></div><Bar v={r.occ} /></div>)}
        </Panel>
        <Panel title="Servicios con mayor demanda" desc="Citas no canceladas"><Donut data={services} fmt="n" height={170} /></Panel>
      </div>
      <div className="mt">
        <Panel title="Próxima visita recomendada" desc="Clientes que cumplen 21 días desde su último servicio en los próximos 7 días" flush>
          <Table rows={nextVisit} pageSize={8} cols={[
            { h: 'Cliente', c: x => <span className="row"><Avatar name={x.client.name} size="sm" />{x.client.name}</span> },
            { h: 'Último servicio', c: x => <span className="faint">{dateShort(x.last)}</span> },
            { h: 'Visita sugerida', c: x => dateShort(x.due) },
            { h: '', c: () => <Badge tone="orange"><Icon name="Bot" size={12} />Pedro recordará</Badge> },
          ]} />
        </Panel>
      </div>
    </>
  );
}

function RestaurantOps({ c }: { c: Ctx }) {
  const compare = useStore(s => s.compare); const L = useLookup();
  const today = new Date();
  const live = c.d.orders.filter(o => c.bOk(o.branchId));
  const todayO = live.filter(o => sameDay(new Date(o.createdAt), today));
  const cnt = (f: (s: string) => boolean, list = live) => list.filter(o => f(o.status)).length;
  const inR = live.filter(o => c.inR(o.createdAt));
  const prep = inR.filter(o => o.readyAt).map(o => (new Date(o.readyAt!).getTime() - new Date(o.createdAt).getTime()) / 60000);
  const deliv = inR.filter(o => o.deliveredAt).map(o => (new Date(o.deliveredAt!).getTime() - new Date(o.createdAt).getTime()) / 60000);
  const avg = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
  const now = Date.now();
  const tables = c.d.resources;
  const occupiedTables = new Set([
    ...c.d.bookings.filter(b => b.serviceId === 'mesa' && b.status !== 'cancelada' && new Date(b.start).getTime() <= now && new Date(b.start).getTime() + 90 * 60000 > now).map(b => b.resourceId),
    ...live.filter(o => o.mode === 'salon' && ['nuevo', 'confirmado', 'preparacion', 'listo'].includes(o.status)).map(o => tables.find(t => t.name === o.table)?.id).filter(Boolean) as string[],
  ]);
  const resToday = c.d.bookings.filter(b => b.serviceId === 'mesa' && sameDay(new Date(b.start), today) && (b.status === 'confirmada' || b.status === 'pendiente'));
  const kpis: Kpi[] = [
    { id: 'p', label: 'Pedidos pendientes', value: cnt(s => s === 'nuevo' || s === 'pago_pendiente'), fmt: 'n', def: 'Pedidos nuevos o con pago pendiente.' },
    { id: 'c', label: 'Confirmados', value: cnt(s => s === 'confirmado'), fmt: 'n', def: 'Pedidos confirmados que aún no entran a preparación.' },
    { id: 'pr', label: 'En preparación', value: cnt(s => s === 'preparacion'), fmt: 'n', def: 'Pedidos en cocina.' },
    { id: 'l', label: 'Listos', value: cnt(s => s === 'listo'), fmt: 'n', def: 'Pedidos listos para servir, despachar o entregar.' },
    { id: 'd', label: 'Despachados hoy', value: cnt(s => ['asignado', 'en_camino', 'despachado'].includes(s), todayO), fmt: 'n', def: 'Pedidos de hoy servidos en mesa o en camino.' },
    { id: 'e', label: 'Entregados hoy', value: cnt(s => s === 'entregado', todayO), fmt: 'n', def: 'Domicilios y pedidos para recoger entregados hoy.' },
    { id: 'r', label: 'Reservas activas hoy', value: resToday.length, fmt: 'n', def: 'Reservas de mesa de hoy confirmadas o pendientes.' },
    { id: 'mo', label: 'Mesas ocupadas / disponibles', value: occupiedTables.size, fmt: 'n', def: `Mesas con reserva en curso o pedido de salón activo. Disponibles: ${tables.length - occupiedTables.size} de ${tables.length}.` },
    { id: 'tp', label: 'Tiempo promedio de preparación', value: avg(prep), fmt: 'min', def: 'Desde que se crea el pedido hasta que cocina lo marca como listo.', invert: true },
    { id: 'te', label: 'Tiempo promedio de entrega', value: avg(deliv), fmt: 'min', def: 'Domicilios: desde la creación del pedido hasta la confirmación de entrega.', invert: true },
  ];
  const hourly = useMemo(() => { const hrs = Array.from({ length: 12 }, (_, i) => 11 + i); return hrs.map(h => ({ label: hourLabel(h), salon: 0, domicilio: 0, recoger: 0, ...Object.fromEntries((['salon', 'domicilio', 'recoger'] as const).map(m => [m, inR.filter(o => new Date(o.createdAt).getHours() === h && o.mode === m).length])) })); }, [inR]);
  const hm = useMemo(() => heatmap(c), [c]);
  const s = useMemo(() => series(c), [c]);
  const kitchen = useMemo(() => { const m = new Map<string, number[]>(); for (const o of inR) if (o.readyAt) { const k = dateShort(o.createdAt); (m.get(k) ?? m.set(k, []).get(k)!).push((new Date(o.readyAt).getTime() - new Date(o.createdAt).getTime()) / 60000); } return [...m.entries()].map(([label, a]) => ({ label, v: Math.round(avg(a)) })); }, [inR]);
  const products = useMemo(() => { const m = new Map<string, number>(); for (const o of inR) if (o.status !== 'cancelado') for (const it of o.items) m.set(it.productId, (m.get(it.productId) ?? 0) + it.qty); return [...m.entries()].map(([id, qty]) => ({ name: L.catalog.get(id)?.name ?? id, qty })).sort((a, b) => b.qty - a.qty).slice(0, 7); }, [inR, L]);
  return (
    <>
      <KpiGrid kpis={kpis} compare={compare} />
      <div className="grid g-21 mt">
        <Panel title="Demanda por hora" desc="Pedidos del período por modalidad"><Bars data={hourly} keys={[['salon', 'Salón', C.orange], ['domicilio', 'Domicilio', C.brown], ['recoger', 'Recoger', C.light]]} stacked height={240} /></Panel>
        <Panel title="Rendimiento de cocina" desc="Minutos promedio de preparación por día"><Bars data={kitchen} keys={[['v', 'Minutos', C.brown]]} height={240} /></Panel>
      </div>
      <div className="grid g-31 mt">
        <Panel title="Demanda por día y hora" desc="Pedidos por franja (relativo a la franja más alta)"><Heatmap {...hm} /></Panel>
        <Panel title="Evolución de pedidos" desc={c.r.label}><Bars data={s} keys={[['ops', 'Pedidos', C.orange]]} height={230} /></Panel>
      </div>
      <div className="grid g2 mt">
        <Panel title="Productos más solicitados" flush><div style={{ padding: '0 16px 8px' }}>{products.map((p, i) => <div className="list-row" key={p.name}><span className="rank">{i + 1}</span><span style={{ flex: 1 }} className="small">{p.name}</span><b className="num small">{n(p.qty)}</b></div>)}</div></Panel>
        <RecurrentClients c={c} unit="ped." desc={`${c.r.label} · pedidos entregados y dinero`} />
      </div>
    </>
  );
}

function DigitalOps({ c }: { c: Ctx }) {
  const compare = useStore(s => s.compare); const L = useLookup(); const cfg = useCfg();
  const leads = c.leadsIn();
  const pres = c.d.bookings.filter(b => c.inR(b.start));
  const due = pres.filter(b => b.status === 'realizada' || b.status === 'no_asistio');
  const pending = c.d.bookings.filter(b => (b.status === 'confirmada' || b.status === 'pendiente') && new Date(b.start).getTime() > Date.now());
  const noFollow = c.d.clients.filter(x => x.stage === c.d.pipeline[0] && Date.now() - new Date(x.createdAt).getTime() > DAY);
  const P = c.d.pipeline; const CONS = c.ind === 'construction';
  const opp = c.d.clients.filter(x => x.stage === P[5] || x.stage === P[4]);
  const resp = c.d.conversations.map(x => { const a = x.messages.find(m => m.from === 'cliente'); const b = x.messages.find(m => m.from !== 'cliente' && m.from !== 'sistema' && a && m.at > a.at); return a && b ? (new Date(b.at).getTime() - new Date(a.at).getTime()) / 60000 : null; }).filter((v): v is number => v != null);
  const renewals = c.d.incomes.filter(i => i.serviceId === 'c3' && i.status === 'activo' && (Date.now() - new Date(i.date).getTime()) / DAY >= 23 && (Date.now() - new Date(i.date).getTime()) / DAY <= 30);
  const kpis: Kpi[] = [
    { id: 'pa', label: CONS ? 'Visitas pendientes' : 'Agendamientos pendientes', value: pending.length, fmt: 'n', def: CONS ? 'Visitas a sala de ventas futuras, confirmadas o por confirmar.' : 'Presentaciones futuras confirmadas o por confirmar.' },
    { id: 'cu', label: CONS ? 'Cumplimiento de visitas' : 'Cumplimiento de citas', value: due.length ? due.filter(b => b.status === 'realizada').length / due.length : 0, fmt: 'pct', def: CONS ? 'Visitas realizadas ÷ visitas que debían realizarse en el período.' : 'Presentaciones realizadas ÷ presentaciones que debían realizarse en el período.' },
    { id: 'tr', label: 'Tiempo promedio de respuesta', value: resp.length ? resp.reduce((s, v) => s + v, 0) / resp.length : 0, fmt: 'min', def: 'Minutos entre el primer mensaje del cliente y la primera respuesta (Pedro o asesor) en las conversaciones registradas.', invert: true },
    { id: 'ns', label: 'Leads sin seguimiento', value: noFollow.length, fmt: 'n', def: 'Leads en "Nuevo lead" con más de 24 horas sin pasar de etapa.', invert: true },
    { id: 'op', label: 'Oportunidades pendientes', value: opp.length, fmt: 'n', def: `Contactos en "${P[4]}" o "${P[5]}".` },
    { id: 'pe', label: CONS ? 'Visitas agendadas por Pedro' : 'Agendamientos de Pedro', value: pres.filter(b => b.origin === 'pedro' && b.status !== 'cancelada').length, fmt: 'n', def: CONS ? 'Visitas del período agendadas por Pedro.' : 'Presentaciones del período agendadas por Pedro.' },
    CONS ? { id: 'rn', label: 'Separaciones sin promesa', value: c.d.clients.filter(x => x.stage === P[6]).length, fmt: 'n', def: `Compradores en "${P[6]}" que aún no firman la promesa de compraventa.` } : { id: 'rn', label: 'Renovaciones próximas', value: renewals.length, fmt: 'n', def: 'Membresías mensuales que cumplen ciclo en los próximos 7 días.' },
    { id: 'ld', label: 'Leads del período', value: leads.length, fmt: 'n', def: 'Contactos nuevos del período.' },
  ];
  const team = c.d.staff.filter(s => s.serves).map(s => {
    const myLeads = c.d.clients.filter(x => x.ownerId === s.id);
    const myPres = pres.filter(b => b.staffId === s.id);
    const myDue = myPres.filter(b => b.status === 'realizada' || b.status === 'no_asistio');
    const sales = c.incomesIn().filter(i => i.refType === 'venta' && i.ownerId === s.id);
    return { s, open: myLeads.filter(x => ![P[6], P[7]].includes(x.stage)).length, newLeads: myLeads.filter(x => c.inR(x.createdAt)).length, pres: myPres.length, show: myDue.length ? myDue.filter(b => b.status === 'realizada').length / myDue.length : 0, sales: sales.length, revenue: sales.reduce((x, i) => x + i.total, 0) };
  }).sort((a, b) => b.revenue - a.revenue);
  const stages = c.d.pipeline.map(st => ({ label: st, v: c.d.clients.filter(x => x.stage === st).length }));
  return (
    <>
      <KpiGrid kpis={kpis} compare={compare} />
      <div className="grid g-21 mt">
        <Panel title={CONS ? 'Rendimiento por asesor' : 'Rendimiento por ejecutivo'} desc={`${c.r.label} · carga de trabajo = leads abiertos asignados`} flush>
          <Table rows={team} cols={[
            { h: CONS ? 'Asesor' : 'Ejecutivo', c: r => <span className="row"><Avatar name={r.s.name} size="sm" />{r.s.name}</span> },
            { h: 'Carga', c: r => <span className="row" style={{ flexWrap: 'nowrap' }}><span className="num" style={{ width: 34 }}>{r.open}</span><span style={{ width: 70 }}><Bar v={r.open / Math.max(...team.map(t => t.open), 1)} /></span></span> },
            { h: 'Leads nuevos', c: r => n(r.newLeads), num: true },
            { h: CONS ? 'Visitas' : 'Presentaciones', c: r => n(r.pres), num: true },
            { h: 'Cumplimiento', c: r => pct(r.show, 0), num: true },
            { h: CONS ? 'Separaciones' : 'Ventas', c: r => n(r.sales), num: true },
            { h: CONS ? 'Recaudo' : 'Facturación', c: r => money(r.revenue), num: true },
          ]} />
        </Panel>
        <Panel title="Rendimiento por etapa" desc="Contactos actuales en cada etapa"><Bars data={stages} keys={[['v', 'Contactos', C.orange]]} horizontal height={300} /></Panel>
      </div>
      <div className="grid g3 mt">
        <Panel title={CONS ? 'Visitas pendientes' : 'Agendamientos pendientes'} actions={<Link className="btn sm ghost" to={`/demo/${cfg.id}/agenda`}>Agenda</Link>} flush>
          <div style={{ padding: '0 16px 8px' }}>{pending.sort((a, b) => a.start.localeCompare(b.start)).slice(0, 7).map(b => <div className="list-row" key={b.id}><span className="faint small num" style={{ width: 104 }}>{dateShort(b.start)} · {time(b.start)}</span><span className="ellipsis small" style={{ flex: 1 }}>{L.client.get(b.clientId)?.name}</span><span className="faint xs">{L.staff.get(b.staffId!)?.name.split(' ')[0]}</span></div>)}</div>
        </Panel>
        <Panel title="Leads sin seguimiento" desc="Más de 24 h en «Nuevo lead»" flush>
          <div style={{ padding: '0 16px 8px' }}>{noFollow.slice(0, 7).map(x => <div className="list-row" key={x.id}><Avatar name={x.name} size="sm" /><span className="ellipsis small" style={{ flex: 1 }}>{x.name}</span><span className="faint xs">{relative(x.createdAt)}</span></div>)}</div>
        </Panel>
        <Panel title="Seguimiento automático de Pedro" desc="Reglas activas para leads que no responden">
          {[['24 horas', 'Recordatorio con resumen de la conversación'], ['3 días', 'Contenido de valor del producto de interés'], ['7 días', 'Invitación a una presentación'], ['1 mes', 'Reactivación con novedad del mes']].map(([t, d], i) => <div className="list-row" key={t}><span className="avatar sm" style={{ background: 'var(--orange-12)', color: 'var(--orange)' }}>{i + 1}</span><div><b className="small">{t}</b><div className="faint xs">{d}</div></div></div>)}
        </Panel>
      </div>
    </>
  );
}
