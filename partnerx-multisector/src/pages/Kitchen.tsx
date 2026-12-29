import { useState } from 'react';
import { useCan, useData, useLookup } from '../core/hooks';
import { useStore } from '../core/store';
import type { Order } from '../core/types';
import { Badge, Btn, Icon, PageHead, Status, STATUS_LABEL } from '../components/ui';
import { minutesAgo, time } from '../core/format';
import { isLateOrder } from '../core/metrics';
import { advance, nextStatus, NEXT_LABEL, OrderDetail, useTick } from './Orders';

const COLS: { key: string; label: string; match: (o: Order) => boolean }[] = [
  { key: 'nuevo', label: 'Nuevo pedido', match: o => o.status === 'nuevo' || o.status === 'pago_pendiente' },
  { key: 'confirmado', label: 'Confirmado', match: o => o.status === 'confirmado' },
  { key: 'preparacion', label: 'En preparación', match: o => o.status === 'preparacion' },
  { key: 'listo', label: 'Listo', match: o => o.status === 'listo' },
  { key: 'despachado', label: 'Despachado o servido', match: o => ['asignado', 'en_camino', 'despachado'].includes(o.status) },
  { key: 'entregado', label: 'Entregado', match: o => o.status === 'entregado' },
];
const MODE_ICON = { domicilio: 'Bike', salon: 'Armchair', recoger: 'Store' } as const;

export function Kitchen() {
  const d = useData(); const L = useLookup(); const dispatch = useStore(s => s.dispatch); const branch = useStore(s => s.branch); const can = useCan();
  const [full, setFull] = useState(false); const [open, setOpen] = useState<string | null>(null);
  useTick(20000);
  const today = new Date().toDateString();
  const list = d.orders.filter(o => (branch === 'all' || o.branchId === branch) && o.status !== 'cancelado' && (new Date(o.createdAt).toDateString() === today) && (!['entregado', 'despachado', 'en_camino'].includes(o.status) || minutesAgo(o.updatedAt) < 90 || minutesAgo(o.createdAt) < 120)).sort((a, b) => (a.priority === 'alta' ? -1 : 0) - (b.priority === 'alta' ? -1 : 0) || a.createdAt.localeCompare(b.createdAt));
  const drivers = d.staff.filter(s => s.roleId === 'driver').map(s => s.id);
  const canEdit = can('operacional', 'e') || can('operacional', 'c');
  const late = list.filter(o => isLateOrder(o)).length;
  const body = (
    <>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <div className="row">
          <span className="pill-status"><span className={`dot ${late ? 'warn' : ''}`} />{late ? `${late} ${late === 1 ? 'pedido demorado' : 'pedidos demorados'}` : 'Cocina al día'}</span>
          <span className="legend"><span><Icon name="Armchair" size={12} /> Mesa</span><span><Icon name="Bike" size={12} /> Domicilio</span><span><Icon name="Store" size={12} /> Recoger</span></span>
        </div>
        <Btn icon={full ? 'Minimize2' : 'Maximize2'} onClick={() => setFull(!full)}>{full ? 'Salir de pantalla completa' : 'Pantalla completa'}</Btn>
      </div>
      <div className="kds">
        {COLS.map(col => {
          const items = list.filter(col.match);
          return (
            <section className="kds-col" key={col.key}>
              <div className="kds-col-h"><b>{col.label}</b><Badge>{items.length}</Badge></div>
              <div className="kds-b">
                {items.map(o => {
                  const mins = minutesAgo(o.createdAt);
                  const isLate = isLateOrder(o);
                  const nx = nextStatus(o);
                  return (
                    <article key={o.id} className={`ticket ${isLate ? 'late' : ''}`}>
                      <div className="ticket-h">
                        <div className="row"><span className="no">#{o.number}</span><Icon name={MODE_ICON[o.mode]} size={15} className="faint" /><span className="faint small">{o.mode === 'salon' ? o.table : STATUS_LABEL[o.mode]}</span></div>
                        <span className={`small num ${isLate ? 'bad' : 'faint'}`} title={`Ingresó ${time(o.createdAt)}`}><Icon name="Clock" size={12} /> {mins} min</span>
                      </div>
                      <div className="ticket-b">
                        {o.items.map((it, i) => <div className="ticket-item" key={i}><span className="q">{it.qty}</span><span><div>{L.catalog.get(it.productId)?.name}</div>{it.mods && <div className="m">{it.mods}</div>}</span></div>)}
                        {o.instructions && <div className="warn xs" style={{ marginTop: 2 }}><Icon name="CircleAlert" size={11} /> {o.instructions}</div>}
                        <div className="row" style={{ marginTop: 4, gap: 5 }}>{o.priority === 'alta' && <Badge tone="bad">Prioridad</Badge>}<Status s={o.payStatus} />{isLate && <Badge tone="bad"><Icon name="Flame" size={11} />Demorado</Badge>}<span className="faint xs">Ingreso {time(o.createdAt)}</span></div>
                      </div>
                      {canEdit && nx && <div className="ticket-f"><button className="btn primary" onClick={() => advance(o, dispatch, drivers)}>{NEXT_LABEL[nx]}</button><button className="btn icon" title="Detalle" aria-label="Detalle" onClick={() => setOpen(o.id)}><Icon name="MoreHorizontal" size={15} /></button></div>}
                    </article>
                  );
                })}
                {!items.length && <div className="empty small">Sin pedidos</div>}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
  return (
    <>
      <PageHead eyebrow="Operación" title="Panel de cocina" sub="Kitchen Display System: optimizado para pantallas táctiles de cocina. Los pedidos tomados por Pedro llegan aquí automáticamente." />
      {full ? <div className="kds-full">{body}</div> : body}
      {open && <OrderDetail id={open} onClose={() => setOpen(null)} />}
    </>
  );
}
