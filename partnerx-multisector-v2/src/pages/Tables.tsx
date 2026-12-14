import { useData, useLookup } from '../core/hooks';
import { Badge, Panel } from '../components/ui';
import { ResourceCalendar } from './Agenda';
import { time } from '../core/format';

export function Tables() {
  const d = useData(); const L = useLookup();
  const now = Date.now();
  const status = d.resources.map(t => {
    const active = d.bookings.find(b => b.serviceId === 'mesa' && b.resourceId === t.id && b.status !== 'cancelada' && new Date(b.start).getTime() <= now && new Date(b.start).getTime() + 90 * 60000 > now);
    const order = d.orders.find(o => o.mode === 'salon' && o.table === t.name && ['nuevo', 'confirmado', 'preparacion', 'listo'].includes(o.status));
    const next = d.bookings.filter(b => b.serviceId === 'mesa' && b.resourceId === t.id && b.status !== 'cancelada' && new Date(b.start).getTime() > now && new Date(b.start).toDateString() === new Date().toDateString()).sort((a, b) => a.start.localeCompare(b.start))[0];
    return { t, busy: !!active || !!order, who: active ? L.client.get(active.clientId)?.name : order ? `Pedido #${order.number}` : undefined, next };
  });
  const grid = (
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', marginBottom: 18 }}>
        {status.map(s => (
          <Panel key={s.t.id} className="">
            <div className="row" style={{ justifyContent: 'space-between' }}><b>{s.t.name}</b>{s.busy ? <Badge tone="orange">Ocupada</Badge> : <Badge tone="ok">Disponible</Badge>}</div>
            <div className="faint xs" style={{ marginTop: 4 }}>{s.t.kind} · {s.t.capacity} personas</div>
            <div className="small ellipsis" style={{ marginTop: 6, minHeight: 18 }}>{s.who ?? (s.next ? <span className="faint">Reservada {time(s.next.start)}</span> : <span className="faint">Sin reservas próximas</span>)}</div>
          </Panel>
        ))}
      </div>
  );
  return <ResourceCalendar tables header={grid} />;
}
