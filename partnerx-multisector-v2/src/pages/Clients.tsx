import { useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCan, useCfg, useData, useLookup } from '../core/hooks';
import { useStore } from '../core/store';
import { lastPurchaseMap, segmentOf, SEGMENT_RULES } from '../core/metrics';
import type { Client, Channel } from '../core/types';
import { Avatar, Badge, Btn, Drawer, Field, Icon, Modal, Notice, OriginBadge, PageHead, Panel, Status, Table, Tabs, toast } from '../components/ui';
import { dateShort, dateTime, money, n, relative, uid } from '../core/format';

const SEG_LABEL = { nuevo: 'Nuevo', recurrente: 'Recurrente', vip: 'VIP', inactivo: 'Inactivo' } as const;
const SEG_TONE = { nuevo: 'info', recurrente: 'ok', vip: 'orange', inactivo: undefined } as const;

export function Clients() {
  const d = useData(); const cfg = useCfg(); const L = useLookup(); const branch = useStore(s => s.branch); const can = useCan();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(''); const [seg, setSeg] = useState<'todos' | 'nuevo' | 'recurrente' | 'vip' | 'inactivo'>('todos');
  const [stage, setStage] = useState('all'); const [creating, setCreating] = useState(false);
  const lp = useMemo(() => lastPurchaseMap(d), [d]);
  const rows = useMemo(() => {
    const s = q.toLowerCase();
    return d.clients
      .filter(c => branch === 'all' || c.branchId === branch)
      .map(c => ({ c, info: lp.get(c.id), seg: segmentOf(lp.get(c.id), c.createdAt) }))
      .filter(x => (seg === 'todos' || x.seg === seg) && (stage === 'all' || x.c.stage === stage) && (!s || x.c.name.toLowerCase().includes(s) || x.c.phone.includes(s) || x.c.tags.some(t => t.toLowerCase().includes(s))))
      .sort((a, b) => (b.info?.last ?? b.c.createdAt).localeCompare(a.info?.last ?? a.c.createdAt));
  }, [d, lp, q, seg, stage, branch]);
  const counts = useMemo(() => { const m = { nuevo: 0, recurrente: 0, vip: 0, inactivo: 0 }; for (const c of d.clients) if (branch === 'all' || c.branchId === branch) m[segmentOf(lp.get(c.id), c.createdAt)]++; return m; }, [d, lp, branch]);
  const open = params.get('c');
  const title = cfg.id === 'digital-business' ? 'Contactos' : 'Clientes';
  return (
    <>
      <PageHead eyebrow="Gestión comercial" title={title} sub={`Ficha unificada: contacto, conversaciones, ${cfg.terms.bookings.toLowerCase()}, pagos, campañas y notas. Segmentos por regla: VIP ≥ ${SEGMENT_RULES.vipMin} compras · inactivo sin compra en ${SEGMENT_RULES.inactiveDays} días.`}
        actions={<><Btn icon="Download" onClick={() => exportCsv(rows.map(r => r.c), lp)}>Exportar CSV</Btn>{can('clientes', 'c') && <Btn kind="primary" icon="UserPlus" onClick={() => setCreating(true)}>Nuevo {cfg.id === 'digital-business' ? 'contacto' : 'cliente'}</Btn>}</>} />
      <div className="grid g4 stats" style={{ marginBottom: 18 }}>
        {(['nuevo', 'recurrente', 'vip', 'inactivo'] as const).map(k => (
          <button key={k} className="panel" style={{ padding: 14, textAlign: 'left', cursor: 'pointer', outline: seg === k ? '2px solid var(--ink)' : undefined }} onClick={() => setSeg(seg === k ? 'todos' : k)}>
            <div className="faint small">{SEG_LABEL[k]}s</div><div style={{ fontSize: 22, fontWeight: 300 }} className="num">{n(counts[k])}</div>
          </button>
        ))}
      </div>
      <Panel flush title={<span className="row"><div className="search" style={{ maxWidth: 320, height: 32 }}><Icon name="Search" size={14} /><input placeholder="Nombre, teléfono o etiqueta" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar clientes" /></div>
        <select className="select" style={{ width: 210 }} value={stage} onChange={e => setStage(e.target.value)} aria-label="Etapa"><option value="all">Todas las etapas</option>{d.pipeline.map(p => <option key={p}>{p}</option>)}</select></span>}
        actions={<span className="faint small">{n(rows.length)} resultados</span>}>
        <Table rows={rows} pageSize={14} onRow={r => setParams({ c: r.c.id })} cols={[
          { h: 'Cliente', c: r => <span className="row" style={{ flexWrap: 'nowrap' }}><Avatar name={r.c.name} size="sm" /><span><div>{r.c.name}</div><div className="faint xs">{r.c.phone}</div></span></span> },
          { h: 'Segmento', c: r => <Badge tone={SEG_TONE[r.seg]}>{SEG_LABEL[r.seg]}</Badge> },
          { h: 'Etapa', c: r => <span className="muted">{r.c.stage}</span> },
          { h: 'Canal', c: r => <span className="faint">{r.c.channel}</span> },
          { h: 'Responsable', c: r => <span className="faint">{L.staff.get(r.c.ownerId)?.name}</span> },
          { h: 'Compras', c: r => n(r.info?.count ?? 0), num: true },
          { h: 'Valor acumulado', c: r => money(r.info?.value ?? 0), num: true },
          { h: 'Última actividad', c: r => <span className="faint">{relative(r.info?.last ?? r.c.createdAt)}</span> },
        ]} />
      </Panel>
      {open && L.client.get(open) && <ClientDrawer client={L.client.get(open)!} onClose={() => setParams({})} />}
      {creating && <NewClient onClose={() => setCreating(false)} onCreated={id => { setCreating(false); setParams({ c: id }); }} />}
    </>
  );
}

function exportCsv(list: Client[], lp: ReturnType<typeof lastPurchaseMap>) {
  const rows = [['Nombre', 'Teléfono', 'Etapa', 'Canal', 'Compras', 'Valor acumulado', 'Creado'], ...list.map(c => [c.name, c.phone, c.stage, c.channel, String(lp.get(c.id)?.count ?? 0), String(lp.get(c.id)?.value ?? 0), c.createdAt.slice(0, 10)])];
  const csv = rows.map(r => r.map(x => `"${x.replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = 'clientes-demo.csv'; a.click();
  toast('Exportación generada con datos de demostración');
}

export function NewClient({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const d = useData(); const cfg = useCfg(); const dispatch = useStore(s => s.dispatch); const branch = useStore(s => s.branch);
  const [f, setF] = useState({ name: '', phone: '+57 ', email: '', birthday: '', channel: cfg.channels[0] as Channel, ownerId: d.staff.find(s => s.serves)?.id ?? d.staff[0].id, branchId: branch === 'all' ? d.branches[0].id : branch, consent: true });
  const norm = (p: string) => p.replace(/\D/g, '').slice(-10);
  const dup = f.phone.replace(/\D/g, '').length >= 10 ? d.clients.find(c => norm(c.phone) === norm(f.phone)) : undefined;
  const valid = f.name.trim().length > 2 && f.phone.replace(/\D/g, '').length >= 10 && !dup;
  const save = () => {
    const c: Client = { id: uid('cl'), name: f.name.trim(), phone: f.phone, email: f.email || undefined, birthday: f.birthday ? f.birthday.slice(5) : undefined, tags: [], createdAt: new Date().toISOString(), channel: f.channel, ownerId: f.ownerId, branchId: f.branchId, stage: d.pipeline[0], consent: f.consent, notes: [] };
    dispatch({ t: 'client.create', c }); toast('Cliente creado'); onCreated(c.id);
  };
  return (
    <Modal title={`Nuevo ${cfg.id === 'digital-business' ? 'contacto' : 'cliente'}`} onClose={onClose} footer={<><Btn onClick={onClose}>Cancelar</Btn><Btn kind="primary" disabled={!valid} onClick={save}>Crear</Btn></>}>
      <div className="form">
        <Field label="Nombre completo"><input className="input" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} autoFocus /></Field>
        <Field label="Teléfono (WhatsApp)"><input className="input" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="Correo (opcional)"><input className="input" type="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Fecha de nacimiento (opcional)" help="Sólo si el cliente la suministra voluntariamente."><input className="input" type="date" value={f.birthday} onChange={e => setF({ ...f, birthday: e.target.value })} /></Field>
        <Field label="Canal de origen"><select className="select" value={f.channel} onChange={e => setF({ ...f, channel: e.target.value as Channel })}>{cfg.channels.map(c => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Responsable"><select className="select" value={f.ownerId} onChange={e => setF({ ...f, ownerId: e.target.value })}>{d.staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        {d.branches.length > 1 && <Field label="Sucursal"><select className="select" value={f.branchId} onChange={e => setF({ ...f, branchId: e.target.value })}>{d.branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>}
        <label className="chk full"><input type="checkbox" checked={f.consent} onChange={e => setF({ ...f, consent: e.target.checked })} />Acepta recibir mensajes comerciales (consentimiento registrado)</label>
        {dup && <div className="full"><Notice tone="warn" icon="CircleAlert">Ya existe un cliente con este teléfono: <b>{dup.name}</b>. Para evitar perfiles duplicados, abre su ficha en lugar de crear uno nuevo.</Notice></div>}
      </div>
    </Modal>
  );
}

export function ClientDrawer({ client, onClose }: { client: Client; onClose: () => void }) {
  const d = useData(); const cfg = useCfg(); const L = useLookup(); const dispatch = useStore(s => s.dispatch);
  const [tab, setTab] = useState<'timeline' | 'ops' | 'pagos' | 'notas'>('timeline');
  const [note, setNote] = useState('');
  const lp = useMemo(() => lastPurchaseMap(d), [d]); const info = lp.get(client.id); const seg = segmentOf(info, client.createdAt);
  const bookings = d.bookings.filter(b => b.clientId === client.id).sort((a, b) => b.start.localeCompare(a.start));
  const orders = d.orders.filter(o => o.clientId === client.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const incomes = d.incomes.filter(i => i.clientId === client.id).sort((a, b) => b.date.localeCompare(a.date));
  const convs = d.conversations.filter(c => c.clientId === client.id);
  const camps = d.campaigns.filter(c => c.status !== 'borrador' && c.status !== 'programada').slice(0, 2);
  const timeline = useMemo(() => {
    const ev: { at: string; icon: string; text: string; sub?: string }[] = [{ at: client.createdAt, icon: 'UserPlus', text: `Llegó por ${client.channel}`, sub: `Asignado a ${L.staff.get(client.ownerId)?.name}` }];
    for (const b of bookings) ev.push({ at: b.start, icon: 'CalendarCheck', text: `${b.serviceId === 'presentacion' ? (cfg.id === 'construction' ? 'Visita a sala de ventas' : 'Presentación') : L.catalog.get(b.serviceId)?.name ?? cfg.terms.booking} · ${L.resource.get(b.resourceId)?.name ?? ''}`, sub: `${b.status}${b.origin === 'pedro' ? ' · gestionada por Pedro' : ''}` });
    for (const o of orders) ev.push({ at: o.createdAt, icon: 'ReceiptText', text: `Pedido #${o.number} · ${money(o.subtotal + o.deliveryFee)}`, sub: `${o.mode} · ${o.status}` });
    for (const i of incomes) ev.push({ at: i.date, icon: 'BadgeDollarSign', text: `Pago ${money(i.paid)} · ${i.method}`, sub: `${i.concept} · ${i.reconciliation}` });
    for (const c of convs) ev.push({ at: c.lastAt, icon: 'MessagesSquare', text: `Conversación por ${c.channel}`, sub: c.outcome ?? (c.handler === 'pedro' ? 'Atendida por Pedro' : 'Atendida por asesor') });
    for (const nt of client.notes) ev.push({ at: nt.slice(0, 24), icon: 'FileText', text: nt.slice(25) });
    return ev.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 40);
  }, [client, bookings, orders, incomes, convs, L, cfg]);
  const addNote = () => { if (!note.trim()) return; dispatch({ t: 'client.update', id: client.id, patch: { notes: [...client.notes, `${new Date().toISOString()} ${note.trim()}`] } }); setNote(''); toast('Nota interna guardada'); };
  return (
    <Drawer onClose={onClose} title={<div className="row" style={{ flexWrap: 'nowrap' }}><Avatar name={client.name} size="lg" /><div><h3 style={{ fontSize: 16 }}>{client.name}</h3><div className="row" style={{ marginTop: 4 }}><Badge tone={SEG_TONE[seg]}>{SEG_LABEL[seg]}</Badge>{client.tags.map(t => <Badge key={t} tone="outline">{t}</Badge>)}</div></div></div>}>
      <div className="grid g2" style={{ gap: 10 }}>
        <Info icon="Phone" l="Teléfono" v={client.phone} />
        <Info icon="Mail" l="Correo" v={client.email ?? '—'} />
        <Info icon="Cake" l="Cumpleaños" v={client.birthday ? client.birthday.split('-').reverse().join('/') : 'No suministrado'} />
        <Info icon="Users" l="Responsable" v={L.staff.get(client.ownerId)?.name ?? '—'} />
        <Info icon="Columns3" l="Etapa" v={<select className="select" value={client.stage} onChange={e => dispatch({ t: 'client.update', id: client.id, patch: { stage: e.target.value } })}>{d.pipeline.map(p => <option key={p}>{p}</option>)}</select>} />
        <Info icon="Clock" l="Próximo seguimiento" v={client.nextFollowUp ? dateShort(client.nextFollowUp) : info ? `${dateShort(new Date(new Date(info.last).getTime() + 21 * 864e5))} (sugerido)` : 'Pedro a las 24 h'} />
      </div>
      <div className="grid g3 mt" style={{ gap: 1, background: 'var(--border)', borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border)' }}>
        <Stat l="Valor acumulado" v={money(info?.value ?? 0)} /><Stat l="Compras" v={n(info?.count ?? 0)} /><Stat l="Última actividad" v={relative(info?.last ?? client.createdAt)} />
      </div>
      <div className="row mt small faint"><Icon name={client.consent ? 'ShieldCheck' : 'Lock'} size={14} />{client.consent ? 'Acepta mensajes comerciales' : 'No acepta mensajes comerciales: se excluye de campañas'} · Campañas recibidas: {camps.map(c => c.name).join(', ') || 'ninguna'}</div>
      <div className="mt"><Tabs value={tab} onChange={setTab} options={[['timeline', 'Línea de tiempo'], ['ops', d.industry === 'restaurants' ? 'Pedidos' : cfg.terms.bookings], ['pagos', 'Pagos'], ['notas', 'Notas internas']]} /></div>
      {tab === 'timeline' && <div>{timeline.map((e, i) => <div className="list-row" key={i} style={{ alignItems: 'flex-start' }}><span className="avatar sm" style={{ background: 'var(--surface-3)', color: 'var(--text-2)' }}><Icon name={e.icon} size={12} /></span><div style={{ flex: 1 }}><div className="small">{e.text}</div>{e.sub && <div className="faint xs">{e.sub}</div>}</div><span className="faint xs num">{dateShort(e.at)}</span></div>)}</div>}
      {tab === 'ops' && (d.industry === 'restaurants'
        ? <Table rows={orders} pageSize={8} cols={[{ h: 'Pedido', c: o => `#${o.number}` }, { h: 'Fecha', c: o => dateTime(o.createdAt) }, { h: 'Modalidad', c: o => <Status s={o.mode} /> }, { h: 'Estado', c: o => <Status s={o.status} /> }, { h: 'Total', c: o => money(o.subtotal + o.deliveryFee), num: true }]} />
        : <Table rows={bookings} pageSize={8} cols={[{ h: 'Fecha', c: b => dateTime(b.start) }, { h: cfg.terms.resource, c: b => L.resource.get(b.resourceId)?.name }, { h: 'Estado', c: b => <Status s={b.status} /> }, { h: 'Origen', c: b => <OriginBadge o={b.origin} /> }, { h: 'Valor', c: b => money(b.price), num: true }]} />)}
      {tab === 'pagos' && <Table rows={incomes} pageSize={8} cols={[{ h: 'Fecha', c: i => dateShort(i.date) }, { h: 'Concepto', c: i => i.concept }, { h: 'Medio', c: i => i.method }, { h: 'Conciliación', c: i => <Status s={i.reconciliation} /> }, { h: 'Pagado', c: i => money(i.paid), num: true }]} />}
      {tab === 'notas' && <div>
        <div className="row" style={{ flexWrap: 'nowrap' }}><input className="input" placeholder="Escribe una nota interna (no la ve el cliente)" value={note} onChange={e => setNote(e.target.value)} onKeyDown={e => e.key === 'Enter' && addNote()} /><Btn kind="primary" onClick={addNote}>Guardar</Btn></div>
        {[...client.notes].reverse().map((nt, i) => <div className="list-row" key={i}><Icon name="FileText" size={14} className="faint" /><span className="small" style={{ flex: 1 }}>{nt.slice(25)}</span><span className="faint xs">{relative(nt.slice(0, 24))}</span></div>)}
        {!client.notes.length && <div className="empty">Sin notas internas.</div>}
      </div>}
    </Drawer>
  );
}

function Info({ icon, l, v }: { icon: string; l: string; v: ReactNode }) {
  return <div style={{ padding: 10, borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--border)', minWidth: 0 }}><div className="faint xs row"><Icon name={icon} size={12} />{l}</div><div className="small" style={{ marginTop: 4 }}>{v}</div></div>;
}
function Stat({ l, v }: { l: string; v: string }) { return <div style={{ background: 'var(--surface-2)', padding: 12 }}><div className="faint xs">{l}</div><div style={{ fontWeight: 600 }} className="num">{v}</div></div>; }
