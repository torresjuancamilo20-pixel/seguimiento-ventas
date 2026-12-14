import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCan, useData, useLookup } from '../core/hooks';
import { useStore } from '../core/store';
import type { Order, OrderMode, OrderStatus, PaymentMethod } from '../core/types';
import { Badge, Btn, Drawer, Field, Icon, Modal, Notice, OriginBadge, PageHead, Panel, Seg, Status, Table, toast, STATUS_LABEL } from '../components/ui';
import { dateTime, money, minutesAgo, n, relative, time, uid } from '../core/format';

export const FLOW: Record<OrderMode, OrderStatus[]> = {
  domicilio: ['nuevo', 'pago_pendiente', 'confirmado', 'preparacion', 'listo', 'asignado', 'en_camino', 'entregado'],
  salon: ['nuevo', 'confirmado', 'preparacion', 'listo', 'despachado'],
  recoger: ['nuevo', 'confirmado', 'preparacion', 'listo', 'entregado'],
};
export function nextStatus(o: Order): OrderStatus | null {
  const f = FLOW[o.mode]; const i = f.indexOf(o.status);
  if (i < 0 || i === f.length - 1) return null;
  let k = i + 1;
  // la espera de pago sólo aplica a transferencias con comprobante en verificación
  if (f[k] === 'pago_pendiente' && o.payStatus !== 'verificacion') k++;
  return f[k] ?? null;
}
export const NEXT_LABEL: Partial<Record<OrderStatus, string>> = { pago_pendiente: 'Esperar pago', confirmado: 'Confirmar', preparacion: 'Iniciar preparación', listo: 'Marcar listo', asignado: 'Asignar repartidor', en_camino: 'Enviar', entregado: 'Confirmar entrega', despachado: 'Marcar servido' };

export function useTick(ms = 30000) { const [, set] = useState(0); useEffect(() => { const t = setInterval(() => set(x => x + 1), ms); return () => clearInterval(t); }, [ms]); }

export function advance(o: Order, dispatch: ReturnType<typeof useStore.getState>['dispatch'], drivers: string[]) {
  const nx = nextStatus(o); if (!nx) return;
  if (nx === 'entregado' && o.mode === 'domicilio' && o.payStatus !== 'pagado' && o.payMethod !== 'Efectivo') { toast('Antes de cerrar el domicilio, caja debe confirmar el pago'); return; }
  dispatch({ t: 'order.status', id: o.id, status: nx, at: new Date().toISOString(), driverId: nx === 'asignado' ? o.driverId ?? drivers[0] : undefined });
  if (nx === 'entregado' && o.payMethod === 'Efectivo' && o.payStatus !== 'pagado') dispatch({ t: 'order.pay', id: o.id, at: new Date().toISOString() });
  toast(`Pedido #${o.number}: ${STATUS_LABEL[nx]}`);
}

export function Orders() {
  const d = useData(); const L = useLookup(); const branch = useStore(s => s.branch); const can = useCan();
  const [params, setParams] = useSearchParams();
  const [mode, setMode] = useState<'todos' | OrderMode>('todos'); const [st, setSt] = useState<'activos' | 'todos' | 'verificacion'>('activos');
  const [creating, setCreating] = useState(false);
  useTick();
  const rows = useMemo(() => d.orders.filter(o => (branch === 'all' || o.branchId === branch) && (mode === 'todos' || o.mode === mode) && (st === 'todos' || (st === 'verificacion' ? o.payStatus === 'verificacion' : !['entregado', 'despachado', 'cancelado'].includes(o.status)))).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [d, branch, mode, st]);
  const open = params.get('o');
  return (
    <>
      <PageHead eyebrow="Operación" title="Pedidos" sub="Todos los pedidos de salón, domicilio y para recoger. Los creados por Pedro llegan con el resumen confirmado por el cliente."
        actions={<><Seg value={st} onChange={setSt} options={[['activos', 'En curso'], ['verificacion', 'Pago en verificación'], ['todos', 'Todos']]} />{can('agenda', 'c') && <Btn kind="primary" icon="Plus" onClick={() => setCreating(true)}>Nuevo pedido</Btn>}</>} />
      <div className="row" style={{ marginBottom: 12 }}>{(['todos', 'salon', 'domicilio', 'recoger'] as const).map(m => <button key={m} className={`chip ${mode === m ? 'on' : ''}`} onClick={() => setMode(m)}>{m === 'todos' ? 'Todas las modalidades' : STATUS_LABEL[m]}</button>)}</div>
      <Panel flush>
        <Table rows={rows} pageSize={15} onRow={o => setParams({ o: o.id })} cols={[
          { h: 'Pedido', c: o => <b className="num">#{o.number}</b> },
          { h: 'Hora', c: o => <span className="faint">{st === 'todos' ? dateTime(o.createdAt) : `${time(o.createdAt)} · ${relative(o.createdAt)}`}</span> },
          { h: 'Cliente', c: o => L.client.get(o.clientId)?.name },
          { h: 'Modalidad', c: o => <span className="row" style={{ gap: 6 }}><Status s={o.mode} />{o.table && <span className="faint xs">{o.table}</span>}</span> },
          { h: 'Productos', c: o => <span className="faint">{o.items.reduce((s, i) => s + i.qty, 0)} ítems</span> },
          { h: 'Estado', c: o => <Status s={o.status} /> },
          { h: 'Pago', c: o => <span className="row" style={{ gap: 6 }}><Status s={o.payStatus} /><span className="faint xs">{o.payMethod}</span></span> },
          { h: 'Origen', c: o => <OriginBadge o={o.origin} /> },
          { h: 'Total', c: o => money(o.subtotal + o.deliveryFee), num: true },
        ]} />
      </Panel>
      {open && <OrderDetail id={open} onClose={() => setParams({})} />}
      {creating && <NewOrder onClose={() => setCreating(false)} />}
    </>
  );
}

export function OrderDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const d = useData(); const L = useLookup(); const dispatch = useStore(s => s.dispatch); const can = useCan();
  const o = d.orders.find(x => x.id === id); if (!o) return null;
  const drivers = d.staff.filter(s => s.roleId === 'driver');
  const nx = nextStatus(o);
  const closed = ['entregado', 'despachado', 'cancelado'].includes(o.status);
  return (
    <Drawer onClose={onClose} title={<h3 style={{ fontSize: 17 }}>Pedido #{o.number}</h3>} sub={`${dateTime(o.createdAt)} · ${L.client.get(o.clientId)?.name} · ${L.client.get(o.clientId)?.phone}`}>
      <div className="row"><Status s={o.mode} /><Status s={o.status} /><Status s={o.payStatus} /><OriginBadge o={o.origin} />{o.priority === 'alta' && <Badge tone="bad">Prioridad alta</Badge>}</div>
      <div className="mt" style={{ border: '1px solid var(--border)', borderRadius: 10 }}>
        {o.items.map((it, i) => { const p = L.catalog.get(it.productId)!; return <div className="list-row" key={i} style={{ padding: '9px 12px' }}><b className="orange num" style={{ width: 26 }}>{it.qty}×</b><div style={{ flex: 1 }}><div className="small">{p.name}</div>{it.mods && <div className="warn xs">{it.mods}</div>}</div><span className="num small">{money(p.price * it.qty)}</span></div>; })}
        <div className="list-row" style={{ padding: '9px 12px' }}><span className="faint small" style={{ flex: 1 }}>Subtotal</span><span className="num small">{money(o.subtotal)}</span></div>
        {o.deliveryFee > 0 && <div className="list-row" style={{ padding: '9px 12px' }}><span className="faint small" style={{ flex: 1 }}>Domicilio</span><span className="num small">{money(o.deliveryFee)}</span></div>}
        <div className="list-row" style={{ padding: '9px 12px' }}><b style={{ flex: 1 }}>Total</b><b className="num">{money(o.subtotal + o.deliveryFee)}</b></div>
      </div>
      <div className="grid g2 mt" style={{ gap: 8 }}>
        {o.address && <div className="small"><span className="faint">Dirección: </span>{o.address}</div>}
        {o.table && <div className="small"><span className="faint">Mesa: </span>{o.table}</div>}
        <div className="small"><span className="faint">Medio de pago: </span>{o.payMethod}</div>
        {o.mode === 'domicilio' && <div className="small"><span className="faint">Repartidor: </span>{o.driverId ? L.staff.get(o.driverId)?.name : 'Sin asignar'}</div>}
        {o.instructions && <div className="small"><span className="faint">Instrucciones: </span>{o.instructions}</div>}
      </div>
      {o.payStatus === 'verificacion' && <div className="mt"><Notice tone="warn" icon="CircleAlert">Transferencia <b>pendiente de verificación</b>. Recibir la imagen de un comprobante no confirma el pago: caja debe validarlo contra el extracto bancario o la confirmación de la pasarela.</Notice>
        {can('finanzas', 'e') || can('operacional', 'e') ? <div className="row mt"><Btn kind="primary" icon="ShieldCheck" onClick={() => { if (confirm('¿Caja verificó el ingreso en la cuenta bancaria?')) { dispatch({ t: 'order.pay', id: o.id, at: new Date().toISOString() }); toast('Pago conciliado por caja'); } }}>Caja confirma el pago</Btn></div> : null}</div>}
      {!closed && can('operacional', 'e') && <div className="row mt">
        {o.mode === 'domicilio' && (o.status === 'listo' || o.status === 'asignado') && <select className="select" style={{ width: 200 }} value={o.driverId ?? ''} onChange={e => dispatch({ t: 'order.status', id: o.id, status: 'asignado', driverId: e.target.value, at: new Date().toISOString() })}><option value="" disabled>Asignar repartidor</option>{drivers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}
        {nx && <Btn kind="primary" onClick={() => advance(o, dispatch, drivers.map(x => x.id))}>{NEXT_LABEL[nx] ?? STATUS_LABEL[nx]}</Btn>}
        {o.mode === 'domicilio' && <Btn onClick={() => { dispatch({ t: 'order.status', id: o.id, status: 'incidencia', at: new Date().toISOString() }); toast('Incidencia registrada'); }}>Registrar incidencia</Btn>}
        <Btn kind="danger" onClick={() => { if (confirm('¿Cancelar el pedido?')) { dispatch({ t: 'order.status', id: o.id, status: 'cancelado', at: new Date().toISOString() }); toast('Pedido cancelado'); } }}>Cancelar</Btn>
      </div>}
      {o.status === 'incidencia' && <div className="row mt"><Btn onClick={() => dispatch({ t: 'order.status', id: o.id, status: 'en_camino', at: new Date().toISOString() })}>Resolver y reenviar</Btn></div>}
      <div className="mt faint small">Tiempos: creado hace {minutesAgo(o.createdAt)} min{o.readyAt ? ` · listo en ${Math.round((new Date(o.readyAt).getTime() - new Date(o.createdAt).getTime()) / 60000)} min` : ''}{o.deliveredAt ? ` · entregado en ${Math.round((new Date(o.deliveredAt).getTime() - new Date(o.createdAt).getTime()) / 60000)} min` : ''}</div>
    </Drawer>
  );
}

function NewOrder({ onClose }: { onClose: () => void }) {
  const d = useData(); const dispatch = useStore(s => s.dispatch); const branch = useStore(s => s.branch);
  const [mode, setMode] = useState<OrderMode>('domicilio'); const [q, setQ] = useState(''); const [clientId, setClientId] = useState('');
  const [items, setItems] = useState<Record<string, number>>({}); const [mods, setMods] = useState<Record<string, string>>({});
  const [address, setAddress] = useState(''); const [table, setTable] = useState('Mesa 1'); const [pay, setPay] = useState<PaymentMethod>('Efectivo'); const [fee, setFee] = useState(5000); const [instr, setInstr] = useState('');
  const products = d.catalog;
  const subtotal = Object.entries(items).reduce((s, [id, qty]) => s + (products.find(p => p.id === id)?.price ?? 0) * qty, 0);
  const matches = q.length >= 2 && !clientId ? d.clients.filter(c => c.name.toLowerCase().includes(q.toLowerCase())).slice(0, 5) : [];
  const valid = !!clientId && subtotal > 0 && (mode !== 'domicilio' || address.trim().length > 4);
  const save = () => {
    const now = new Date().toISOString();
    const o: Order = { id: uid('or'), number: Math.max(...d.orders.map(x => x.number)) + 1, clientId, items: Object.entries(items).filter(([, q2]) => q2 > 0).map(([productId, qty]) => ({ productId, qty, mods: mods[productId] || undefined })), mode, status: 'nuevo', createdAt: now, updatedAt: now, subtotal, deliveryFee: mode === 'domicilio' ? fee : 0, payStatus: pay === 'Transferencia' ? 'verificacion' : 'pendiente', payMethod: pay, priority: 'normal', origin: 'humano', branchId: branch === 'all' ? 'b1' : branch, table: mode === 'salon' ? table : undefined, address: mode === 'domicilio' ? address : undefined, instructions: instr || undefined };
    dispatch({ t: 'order.create', o }); toast(`Pedido #${o.number} enviado al panel de cocina`); onClose();
  };
  return (
    <Modal wide title="Nuevo pedido" onClose={onClose} footer={<><span className="faint small" style={{ marginRight: 'auto' }}>Total: <b className="num" style={{ color: 'var(--text)' }}>{money(subtotal + (mode === 'domicilio' ? fee : 0))}</b></span><Btn onClick={onClose}>Cancelar</Btn><Btn kind="primary" disabled={!valid} onClick={save}>Registrar y enviar a cocina</Btn></>}>
      <div className="form">
        <Field label="Modalidad" full><Seg value={mode} onChange={setMode} options={[['domicilio', 'Domicilio'], ['salon', 'Salón'], ['recoger', 'Para recoger']]} /></Field>
        <Field label="Cliente" full>{clientId ? <div className="row"><Badge tone="orange">{d.clients.find(c => c.id === clientId)?.name}</Badge><Btn size="sm" kind="ghost" onClick={() => { setClientId(''); setQ(''); }}>Cambiar</Btn></div> : <><input className="input" placeholder="Busca por nombre" value={q} onChange={e => setQ(e.target.value)} />{matches.map(c => <button key={c.id} className="btn ghost sm" style={{ justifyContent: 'flex-start', marginTop: 2 }} onClick={() => setClientId(c.id)}>{c.name} <span className="faint">· {c.phone}</span></button>)}</>}</Field>
        <div className="full" style={{ border: '1px solid var(--border)', borderRadius: 10, maxHeight: 260, overflow: 'auto' }}>
          {products.map(p => (
            <div className="list-row" key={p.id} style={{ padding: '8px 12px', opacity: p.active ? 1 : 0.45 }}>
              <div style={{ flex: 1 }}><div className="small">{p.name}{!p.active && <Badge tone="bad">Agotado</Badge>}</div><div className="faint xs">{p.category} · {money(p.price)}</div></div>
              {p.options && (items[p.id] ?? 0) > 0 && <select className="select" style={{ width: 170 }} value={mods[p.id] ?? ''} onChange={e => setMods({ ...mods, [p.id]: e.target.value })}><option value="">Sin modificación</option>{p.options.map(op => <option key={op}>{op}</option>)}</select>}
              <div className="row" style={{ gap: 4 }}><Btn size="sm" icon="X" title="Quitar" disabled={!items[p.id]} onClick={() => setItems({ ...items, [p.id]: Math.max(0, (items[p.id] ?? 0) - 1) })} /><b className="num" style={{ width: 22, textAlign: 'center' }}>{items[p.id] ?? 0}</b><Btn size="sm" icon="Plus" title="Agregar" disabled={!p.active} onClick={() => setItems({ ...items, [p.id]: (items[p.id] ?? 0) + 1 })} /></div>
            </div>
          ))}
        </div>
        {mode === 'domicilio' && <><Field label="Dirección de entrega"><input className="input" value={address} onChange={e => setAddress(e.target.value)} /></Field><Field label="Costo del domicilio"><select className="select" value={fee} onChange={e => setFee(+e.target.value)}>{[4000, 5000, 6000, 7000].map(v => <option key={v} value={v}>{money(v)}</option>)}</select></Field></>}
        {mode === 'salon' && <Field label="Mesa"><select className="select" value={table} onChange={e => setTable(e.target.value)}>{d.resources.map(r => <option key={r.id}>{r.name}</option>)}</select></Field>}
        <Field label="Medio de pago"><select className="select" value={pay} onChange={e => setPay(e.target.value as PaymentMethod)}>{(['Efectivo', 'Transferencia', 'Tarjeta'] as PaymentMethod[]).map(m => <option key={m}>{m}</option>)}</select></Field>
        <Field label="Instrucciones especiales" full><input className="input" value={instr} onChange={e => setInstr(e.target.value)} /></Field>
        {pay === 'Transferencia' && <div className="full"><Notice>El pedido quedará con pago <b>pendiente de verificación</b> hasta que caja concilie la transferencia.</Notice></div>}
      </div>
    </Modal>
  );
}

const DCOLS: [OrderStatus, string][] = [['nuevo', 'Pedido recibido'], ['pago_pendiente', 'Pago pendiente'], ['confirmado', 'Confirmado'], ['preparacion', 'En preparación'], ['listo', 'Listo'], ['asignado', 'Asignado a repartidor'], ['en_camino', 'En camino'], ['entregado', 'Entregado hoy']];

export function Deliveries() {
  const d = useData(); const L = useLookup(); const dispatch = useStore(s => s.dispatch); const branch = useStore(s => s.branch);
  const [open, setOpen] = useState<string | null>(null);
  useTick();
  const drivers = d.staff.filter(s => s.roleId === 'driver');
  const today = new Date().toDateString();
  const list = d.orders.filter(o => o.mode === 'domicilio' && (branch === 'all' || o.branchId === branch) && (new Date(o.createdAt).toDateString() === today || !['entregado', 'cancelado'].includes(o.status)));
  const alt = list.filter(o => o.status === 'cancelado' || o.status === 'incidencia');
  return (
    <>
      <PageHead eyebrow="Operación" title="Domicilios" sub="Pipeline de entregas con repartidor asignado, dirección, valor y medio de pago. Las cancelaciones e incidencias se gestionan por separado." />
      <div className="grid g4" style={{ marginBottom: 14 }}>
        {drivers.map(s => { const mine = list.filter(o => o.driverId === s.id); return <div className="panel" key={s.id} style={{ padding: 14 }}><div className="row" style={{ justifyContent: 'space-between' }}><b className="small">{s.name}</b><Icon name="Bike" size={15} className="faint" /></div><div className="faint xs mt" style={{ marginTop: 6 }}>{mine.filter(o => o.status === 'en_camino').length} en camino · {mine.filter(o => o.status === 'entregado').length} entregados hoy</div></div>; })}
        <div className="panel" style={{ padding: 14 }}><div className="faint small">Cancelaciones e incidencias hoy</div><div style={{ fontSize: 20, fontWeight: 300 }}>{n(alt.length)}</div></div>
      </div>
      <div className="kanban" style={{ gridAutoColumns: 'minmax(230px, 1fr)' }}>
        {DCOLS.map(([st, label]) => {
          const items = list.filter(o => o.status === st);
          return (
            <section className="kcol" key={st}>
              <div className="kcol-h"><h4>{label}</h4><Badge>{items.length}</Badge></div>
              <div className="kcol-b">
                {items.map(o => (
                  <article className="kcard" key={o.id} onClick={() => setOpen(o.id)} style={{ cursor: 'pointer' }}>
                    <div className="row" style={{ justifyContent: 'space-between' }}><b>#{o.number}</b><span className="faint xs">{relative(o.createdAt)}</span></div>
                    <div className="small ellipsis">{L.client.get(o.clientId)?.name}</div>
                    <div className="faint xs ellipsis"><Icon name="MapPin" size={11} /> {o.address}</div>
                    <div className="row" style={{ marginTop: 6, justifyContent: 'space-between' }}><span className="num small">{money(o.subtotal + o.deliveryFee)}</span><Status s={o.payStatus} /></div>
                    {o.driverId && <div className="faint xs" style={{ marginTop: 4 }}>Repartidor: {L.staff.get(o.driverId)?.name}</div>}
                    {nextStatus(o) && <button className="btn sm" style={{ marginTop: 8, width: '100%', justifyContent: 'center' }} onClick={e => { e.stopPropagation(); advance(o, dispatch, drivers.map(x => x.id)); }}>{NEXT_LABEL[nextStatus(o)!]}</button>}
                  </article>
                ))}
              </div>
            </section>
          );
        })}
        <section className="kcol"><div className="kcol-h"><h4>Canceladas / incidencias</h4><Badge tone="bad">{alt.length}</Badge></div><div className="kcol-b">{alt.map(o => <article className="kcard" key={o.id} onClick={() => setOpen(o.id)}><b>#{o.number}</b> <Status s={o.status} /><div className="small">{L.client.get(o.clientId)?.name}</div></article>)}</div></section>
      </div>
      {open && <OrderDetail id={open} onClose={() => setOpen(null)} />}
    </>
  );
}
