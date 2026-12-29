import { useMemo, useState, type ReactNode } from 'react';
import { useCan, useCfg, useData, useLookup } from '../core/hooks';
import { useStore } from '../core/store';
import type { Booking, BookingStatus, Origin, PayStatus } from '../core/types';
import { Badge, Btn, Drawer, Field, Modal, Notice, OriginBadge, PageHead, Seg, Status, toast } from '../components/ui';
import { DAY, WEEKDAYS, addDays, dateLong, dateShort, hourLabel, money, sameDay, startOfDay, time, uid, weekdayIdx } from '../core/format';

type View = 'dia' | 'semana' | 'mes';
const HOUR_H = 54;

export function Agenda() { return <ResourceCalendar />; }

export function ResourceCalendar({ tables, header }: { tables?: boolean; header?: ReactNode }) {
  const d = useData(); const cfg = useCfg(); const L = useLookup(); const branch = useStore(s => s.branch); const can = useCan();
  const [view, setView] = useState<View>('dia');
  const [day, setDay] = useState(startOfDay(new Date()));
  const kinds = useMemo(() => [...new Set(d.resources.map(r => r.kind))], [d.resources]);
  const [kind, setKind] = useState('all');
  const resources = d.resources.filter(r => (branch === 'all' || r.branchId === branch) && (kind === 'all' || r.kind === kind));
  const [weekRes, setWeekRes] = useState(resources[0]?.id ?? '');
  const [editing, setEditing] = useState<Partial<Booking> | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [h0, h1] = cfg.hours;
  const hours = Array.from({ length: h1 - h0 }, (_, i) => h0 + i);
  const isMesa = !!tables;
  const list = useMemo(() => d.bookings.filter(b => (isMesa ? b.serviceId === 'mesa' : b.serviceId !== 'mesa')), [d.bookings, isMesa]);
  const resIds = new Set(resources.map(r => r.id));
  const cols = view === 'dia'
    ? resources.map(r => ({ key: r.id, title: r.name, sub: isMesa ? `${r.kind} · ${r.capacity} personas` : r.kind, date: day, resId: r.id }))
    : Array.from({ length: 7 }, (_, i) => { const dd = addDays(day, i - weekdayIdx(day)); return { key: dd.toDateString(), title: `${WEEKDAYS[i]} ${dd.getDate()}`, sub: sameDay(dd, new Date()) ? 'Hoy' : '', date: dd, resId: weekRes }; });
  const evFor = (col: { date: Date; resId: string }) => list.filter(b => b.resourceId === col.resId && sameDay(new Date(b.start), col.date));
  const step = (k: number) => setDay(view === 'mes' ? new Date(day.getFullYear(), day.getMonth() + k, 1) : addDays(day, view === 'semana' ? 7 * k : k));
  const newAt = (resId: string, date: Date, hour: number, min = 0) => {
    if (!can('agenda', 'c')) { toast('El rol seleccionado no puede crear registros en la agenda'); return; }
    const s = new Date(date); s.setHours(hour, min, 0, 0);
    setEditing({ resourceId: resId, start: s.toISOString() });
  };
  const title = isMesa ? 'Reservas de mesas' : cfg.terms.agenda;
  const nowTop = (() => { const n = new Date(); return ((n.getHours() - h0) * 60 + n.getMinutes()) / 60 * HOUR_H; })();
  return (
    <>
      <PageHead eyebrow="Operación" title={title}
        sub={cfg.id === 'sports' ? 'Reservas por cancha, deporte, sucursal y horario. El sistema bloquea reservas superpuestas sobre el mismo espacio.' : cfg.id === 'beauty-health' ? 'Citas por profesional, servicio y cabina. Se evitan choques de profesional y de recurso (cabina o consultorio).' : isMesa ? 'Mesas, capacidad, horarios y comensales.' : 'Presentaciones agendadas por ejecutivo. Pedro agenda dentro del horario de cada agenda.'}
        actions={<>
          <Seg value={view} onChange={setView} options={[['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes']]} />
          {can('agenda', 'c') && <Btn kind="primary" icon="Plus" onClick={() => newAt(view === 'dia' ? resources[0]?.id : weekRes, day, Math.max(h0, Math.min(h1 - 1, new Date().getHours() + 1)))}>Nueva {isMesa ? 'reserva' : cfg.terms.booking.toLowerCase()}</Btn>}
        </>} />
      {header}
      <div className="row" style={{ marginBottom: 12, justifyContent: 'space-between' }}>
        <div className="row">
          <Btn icon="ChevronLeft" title="Anterior" onClick={() => step(-1)} /><Btn onClick={() => setDay(startOfDay(new Date()))}>Hoy</Btn><Btn icon="ChevronRight" title="Siguiente" onClick={() => step(1)} />
          <b style={{ marginLeft: 6, textTransform: 'capitalize' }}>{view === 'mes' ? day.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' }) : view === 'semana' ? `Semana del ${dateShort(addDays(day, -weekdayIdx(day)))}` : dateLong(day)}</b>
        </div>
        <div className="row">
          {kinds.length > 1 && <div className="row" style={{ gap: 6 }}><button className={`chip ${kind === 'all' ? 'on' : ''}`} onClick={() => setKind('all')}>Todos</button>{kinds.map(k => <button key={k} className={`chip ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>{k}</button>)}</div>}
          {view !== 'dia' && <select className="select" style={{ width: 220 }} value={weekRes} onChange={e => setWeekRes(e.target.value)} aria-label={cfg.terms.resource}>{resources.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select>}
        </div>
      </div>
      <div className="legend" style={{ marginBottom: 10 }}>
        <span><i style={{ background: 'var(--orange)' }} />Confirmada</span><span><i style={{ background: 'var(--warn)' }} />Pendiente</span><span><i style={{ background: 'var(--ok)' }} />En curso</span><span><i style={{ background: '#6f6670' }} />Realizada</span><span><i style={{ background: 'var(--bad)' }} />Cancelada / no asistió</span><span><i style={{ background: 'var(--orange)', borderRadius: '50%' }} />Punto: gestionada por Pedro</span>
      </div>
      {view === 'mes' ? <MonthView day={day} list={list.filter(b => resIds.has(b.resourceId))} resources={resources.length} hours={h1 - h0} onPick={dd => { setDay(dd); setView('dia'); }} /> : (
        <div className="cal" style={{ gridTemplateColumns: `56px repeat(${cols.length}, minmax(${view === 'dia' ? 150 : 120}px, 1fr))` }}>
          <div className="cal-head" style={{ position: 'sticky', left: 0, zIndex: 4, borderLeft: 0 }} />
          {cols.map(c => <div className="cal-head" key={c.key}>{c.title}<small>{c.sub || ' '}</small></div>)}
          <div style={{ position: 'relative', height: hours.length * HOUR_H }} className="cal-hour-col">
            {hours.map((h, i) => <div key={h} className="cal-hour" style={{ position: 'absolute', top: i * HOUR_H, right: 0, left: 0 }}>{hourLabel(h)}</div>)}
          </div>
          {cols.map(col => (
            <div key={col.key} className="cal-colbody" style={{ height: hours.length * HOUR_H }}>
              {hours.map((h, i) => <div key={h}><div className="cal-line" style={{ top: i * HOUR_H }} /><div className="cal-slot" style={{ top: i * HOUR_H, height: HOUR_H / 2 }} onClick={() => newAt(col.resId, col.date, h)} title={`Crear a las ${hourLabel(h)}`} /><div className="cal-slot" style={{ top: i * HOUR_H + HOUR_H / 2, height: HOUR_H / 2 }} onClick={() => newAt(col.resId, col.date, h, 30)} /></div>)}
              {sameDay(col.date, new Date()) && nowTop > 0 && nowTop < hours.length * HOUR_H && <div className="now-line" style={{ top: nowTop }} />}
              {evFor(col).map(b => {
                const s = new Date(b.start); const top = ((s.getHours() - h0) * 60 + s.getMinutes()) / 60 * HOUR_H; const hgt = Math.max(22, b.durationMin / 60 * HOUR_H - 3);
                const cl = L.client.get(b.clientId);
                return (
                  <div key={b.id} className={`ev ${b.status}`} style={{ top: top + 1, height: hgt }} onClick={() => setDetail(b.id)} title={`${cl?.name} · ${time(b.start)}`}>
                    {b.origin === 'pedro' && <span className="pedro" />}
                    <b>{cl?.name}</b>
                    <span className="faint">{time(b.start)}{hgt > 40 ? ` · ${isMesa ? `${b.guests} pers.` : b.serviceId === 'presentacion' ? (cfg.id === 'construction' ? 'Visita a sala de ventas' : 'Presentación') : L.catalog.get(b.serviceId)?.name ?? ''}` : ''}</span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
      {editing && <BookingForm init={editing} isMesa={isMesa} onClose={() => setEditing(null)} />}
      {detail && <BookingDetail id={detail} onClose={() => setDetail(null)} onEdit={b => { setDetail(null); setEditing(b); }} />}
    </>
  );
}

function MonthView({ day, list, resources, hours, onPick }: { day: Date; list: Booking[]; resources: number; hours: number; onPick: (d: Date) => void }) {
  const first = new Date(day.getFullYear(), day.getMonth(), 1);
  const start = addDays(first, -weekdayIdx(first));
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const byDay = new Map<string, Booking[]>(); for (const b of list) { const k = new Date(b.start).toDateString(); (byDay.get(k) ?? byDay.set(k, []).get(k)!).push(b); }
  return (
    <div className="month">
      {WEEKDAYS.map(w => <div className="mh" key={w}>{w}</div>)}
      {days.map(dd => {
        const items = (byDay.get(dd.toDateString()) ?? []).filter(b => b.status !== 'cancelada');
        const hrs = items.reduce((s, b) => s + b.durationMin / 60, 0); const occ = resources ? hrs / (resources * hours) : 0;
        return (
          <div key={dd.toISOString()} className={`md ${dd.getMonth() !== day.getMonth() ? 'other' : ''} ${sameDay(dd, new Date()) ? 'today' : ''}`} onClick={() => onPick(dd)}>
            <div className="dn">{dd.getDate()}</div>
            {items.length > 0 && <><div className="small" style={{ marginTop: 6 }}>{items.length} registros</div><div className="faint xs">{items.filter(b => b.origin === 'pedro').length} por Pedro</div><div className="occ-bar"><i style={{ width: `${Math.min(1, occ) * 100}%` }} /></div></>}
          </div>
        );
      })}
    </div>
  );
}

/** Conflictos: mismo espacio/profesional o mismo recurso físico (cabina) en horario superpuesto. */
export function findConflict(all: Booking[], b: Partial<Booking> & { start: string; durationMin: number; resourceId: string }, kindOf: (serviceId: string) => string | undefined) {
  const s = new Date(b.start).getTime(); const e = s + b.durationMin * 60000;
  const myKind = b.serviceId ? kindOf(b.serviceId) : undefined;
  return all.find(x => x.id !== b.id && x.status !== 'cancelada' && x.status !== 'no_asistio' && (() => {
    const xs = new Date(x.start).getTime(); const xe = xs + x.durationMin * 60000;
    if (!(xs < e && s < xe)) return false;
    if (x.resourceId === b.resourceId) return true;
    const k = kindOf(x.serviceId);
    const physical = (v?: string) => !!v && (v.startsWith('Cabina') || v.startsWith('Consultorio'));
    return physical(myKind) && k === myKind && x.branchId === b.branchId;
  })());
}

function BookingForm({ init, isMesa, onClose }: { init: Partial<Booking>; isMesa: boolean; onClose: () => void }) {
  const d = useData(); const cfg = useCfg(); const L = useLookup(); const dispatch = useStore(s => s.dispatch);
  const editing = !!init.id;
  const res0 = L.resource.get(init.resourceId ?? '') ?? d.resources[0];
  const svcFor = (rid: string) => d.catalog.filter(c => { const r = L.resource.get(rid); return !c.resourceKinds || !r || c.resourceKinds.includes(r.kind) || (c.staffIds && r.staffId && c.staffIds.includes(r.staffId)); });
  const [f, setF] = useState(() => {
    const s = new Date(init.start ?? new Date().toISOString());
    const svc = init.serviceId ?? (isMesa ? 'mesa' : (cfg.id === 'digital-business' || cfg.id === 'construction') ? 'presentacion' : svcFor(res0.id)[0]?.id ?? '');
    return {
      clientId: init.clientId ?? '', q: init.clientId ? L.client.get(init.clientId)?.name ?? '' : '',
      resourceId: init.resourceId ?? res0.id, serviceId: svc,
      date: `${s.getFullYear()}-${String(s.getMonth() + 1).padStart(2, '0')}-${String(s.getDate()).padStart(2, '0')}`,
      time: `${String(s.getHours()).padStart(2, '0')}:${String(s.getMinutes()).padStart(2, '0')}`,
      durationMin: init.durationMin ?? (isMesa ? 90 : cfg.id === 'construction' ? 60 : cfg.id === 'digital-business' ? 30 : d.catalog.find(c => c.id === svc)?.durationMin ?? 60),
      price: init.price ?? (isMesa || (cfg.id === 'digital-business' || cfg.id === 'construction') ? 0 : d.catalog.find(c => c.id === svc)?.price ?? 0),
      deposit: init.deposit ?? d.catalog.find(c => c.id === svc)?.deposit ?? 0,
      status: (init.status ?? 'confirmada') as BookingStatus, payStatus: (init.payStatus ?? 'pendiente') as PayStatus, origin: (init.origin ?? 'humano') as Origin,
      ownerId: init.ownerId ?? d.staff.find(s => s.serves)?.id ?? d.staff[0].id, guests: init.guests ?? 2, notes: init.notes ?? '',
    };
  });
  const startISO = new Date(`${f.date}T${f.time}:00`).toISOString();
  const kindOf = (sid: string) => d.catalog.find(c => c.id === sid)?.resourceKinds?.[0];
  const conflict = findConflict(d.bookings.filter(b => (isMesa ? b.serviceId === 'mesa' : b.serviceId !== 'mesa')), { id: init.id, start: startISO, durationMin: f.durationMin, resourceId: f.resourceId, serviceId: f.serviceId, branchId: L.resource.get(f.resourceId)?.branchId }, kindOf);
  const [h0, h1] = cfg.hours; const st = new Date(startISO); const endMin = st.getHours() * 60 + st.getMinutes() + f.durationMin;
  const outOfHours = st.getHours() < h0 || endMin > h1 * 60;
  const matches = f.q.length >= 2 && !f.clientId ? d.clients.filter(c => c.name.toLowerCase().includes(f.q.toLowerCase())).slice(0, 6) : [];
  const res = L.resource.get(f.resourceId);
  const capOk = !isMesa || !res?.capacity || f.guests <= res.capacity;
  const valid = !!f.clientId && !conflict && !outOfHours && capOk;
  const save = () => {
    if (editing) {
      dispatch({ t: 'booking.update', id: init.id!, patch: { resourceId: f.resourceId, serviceId: f.serviceId, start: startISO, durationMin: f.durationMin, price: f.price, deposit: f.deposit, status: f.status, payStatus: f.payStatus, ownerId: f.ownerId, guests: isMesa ? f.guests : undefined, notes: f.notes } });
      toast('Cambios guardados');
    } else {
      const b: Booking = { id: uid('bk'), clientId: f.clientId, resourceId: f.resourceId, serviceId: f.serviceId, staffId: res?.staffId ?? f.ownerId, start: startISO, durationMin: f.durationMin, price: f.price, deposit: f.deposit, status: f.status, payStatus: f.payStatus, origin: f.origin, ownerId: f.ownerId, branchId: res?.branchId ?? d.branches[0].id, guests: isMesa ? f.guests : undefined, notes: f.notes };
      dispatch({ t: 'booking.create', b }); toast(`${isMesa ? 'Reserva' : cfg.terms.booking} creada (simulada)`);
    }
    onClose();
  };
  const svcs = svcFor(f.resourceId);
  return (
    <Modal wide title={`${editing ? 'Editar / reprogramar' : 'Nueva'} ${isMesa ? 'reserva de mesa' : cfg.terms.booking.toLowerCase()}`} onClose={onClose} footer={<><Btn onClick={onClose}>Cancelar</Btn><Btn kind="primary" disabled={!valid} onClick={save}>{editing ? 'Guardar cambios' : 'Crear'}</Btn></>}>
      <div className="form">
        <Field label="Cliente" full>
          {f.clientId ? <div className="row"><Badge tone="orange">{L.client.get(f.clientId)?.name}</Badge>{!editing && <Btn size="sm" kind="ghost" onClick={() => setF({ ...f, clientId: '', q: '' })}>Cambiar</Btn>}</div> : <>
            <input className="input" placeholder="Busca por nombre" value={f.q} onChange={e => setF({ ...f, q: e.target.value })} autoFocus />
            {matches.length > 0 && <div className="col" style={{ gap: 2, marginTop: 4 }}>{matches.map(c => <button key={c.id} className="btn ghost sm" style={{ justifyContent: 'flex-start' }} onClick={() => setF({ ...f, clientId: c.id, q: c.name })}>{c.name} <span className="faint">· {c.phone}</span></button>)}</div>}
          </>}
        </Field>
        <Field label={isMesa ? 'Mesa' : cfg.terms.resource}><select className="select" value={f.resourceId} onChange={e => { const s2 = svcFor(e.target.value)[0]; setF({ ...f, resourceId: e.target.value, ...(isMesa || (cfg.id === 'digital-business' || cfg.id === 'construction') || !s2 ? {} : { serviceId: s2.id, durationMin: s2.durationMin ?? 60, price: s2.price, deposit: s2.deposit ?? 0 }) }); }}>{d.resources.map(r => <option key={r.id} value={r.id}>{r.name}{r.capacity ? ` · ${r.capacity} pers.` : ''}</option>)}</select></Field>
        {!isMesa && !(cfg.id === 'digital-business' || cfg.id === 'construction') && <Field label={cfg.terms.service}><select className="select" value={f.serviceId} onChange={e => { const s2 = d.catalog.find(c => c.id === e.target.value)!; setF({ ...f, serviceId: s2.id, durationMin: s2.durationMin ?? 60, price: s2.price, deposit: s2.deposit ?? 0 }); }}>{svcs.map(s2 => <option key={s2.id} value={s2.id}>{s2.name} · {money(s2.price)}</option>)}</select></Field>}
        {isMesa && <Field label="Comensales" help={res?.capacity ? `Capacidad de la mesa: ${res.capacity}` : undefined}><input className="input" type="number" min={1} value={f.guests} onChange={e => setF({ ...f, guests: +e.target.value })} /></Field>}
        <Field label="Fecha"><input className="input" type="date" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Hora de inicio"><input className="input" type="time" step={900} value={f.time} onChange={e => setF({ ...f, time: e.target.value })} /></Field>
        <Field label="Duración (minutos)" help={`Termina a las ${time(new Date(new Date(startISO).getTime() + f.durationMin * 60000))}`}><input className="input" type="number" step={15} min={15} value={f.durationMin} onChange={e => setF({ ...f, durationMin: +e.target.value })} /></Field>
        {!isMesa && !(cfg.id === 'digital-business' || cfg.id === 'construction') && <>
          <Field label="Precio (COP)"><input className="input" type="number" value={f.price} onChange={e => setF({ ...f, price: +e.target.value })} /></Field>
          <Field label="Anticipo (COP)" help={f.deposit ? `Saldo pendiente: ${money(f.price - f.deposit)}` : undefined}><input className="input" type="number" value={f.deposit} onChange={e => setF({ ...f, deposit: +e.target.value })} /></Field>
          <Field label="Estado del pago"><select className="select" value={f.payStatus} onChange={e => setF({ ...f, payStatus: e.target.value as PayStatus })}>{(['pendiente', 'anticipo', 'verificacion', 'pagado'] as PayStatus[]).map(s2 => <option key={s2} value={s2}>{s2 === 'verificacion' ? 'En verificación' : s2[0].toUpperCase() + s2.slice(1)}</option>)}</select></Field>
        </>}
        <Field label="Estado"><select className="select" value={f.status} onChange={e => setF({ ...f, status: e.target.value as BookingStatus })}>{(['pendiente', 'confirmada', 'en_atencion', 'realizada', 'no_asistio', 'cancelada'] as BookingStatus[]).map(s2 => <option key={s2} value={s2}>{({ pendiente: 'Pendiente', confirmada: 'Confirmada', en_atencion: 'En atención', realizada: 'Realizada', no_asistio: 'No asistió', cancelada: 'Cancelada' })[s2]}</option>)}</select></Field>
        <Field label="Responsable comercial"><select className="select" value={f.ownerId} onChange={e => setF({ ...f, ownerId: e.target.value })}>{d.staff.map(s2 => <option key={s2.id} value={s2.id}>{s2.name}</option>)}</select></Field>
        {!editing && <Field label="Origen"><select className="select" value={f.origin} onChange={e => setF({ ...f, origin: e.target.value as Origin })}><option value="humano">Asesor / recepción</option><option value="pedro">Pedro IA</option><option value="web">Web</option><option value="integracion">Integración</option></select></Field>}
        <Field label="Observaciones administrativas" full><input className="input" value={f.notes} onChange={e => setF({ ...f, notes: e.target.value })} /></Field>
        <div className="full">
          {conflict && <Notice tone="warn" icon="CircleAlert">Conflicto de horario: {L.resource.get(conflict.resourceId)?.name} ya tiene una {conflict.serviceId === 'mesa' ? 'reserva' : cfg.terms.booking.toLowerCase()} de {L.client.get(conflict.clientId)?.name} a las {time(conflict.start)} ({conflict.durationMin} min){conflict.resourceId !== f.resourceId ? ' que usa el mismo recurso físico' : ''}. Elige otro horario o {cfg.terms.resource.toLowerCase()}.</Notice>}
          {outOfHours && <Notice tone="warn" icon="Clock">Fuera del horario habilitado ({hourLabel(h0)} – {hourLabel(h1)}).</Notice>}
          {!capOk && <Notice tone="warn" icon="Users">La mesa no tiene capacidad para {f.guests} personas.</Notice>}
          {valid && <Notice icon="CircleCheck">Horario disponible. Al guardar se registra en la agenda y en la ficha del cliente.{f.status === 'realizada' && f.price ? ' Al marcarla como realizada se genera el ingreso y, si aplica, la comisión.' : ''}</Notice>}
        </div>
      </div>
    </Modal>
  );
}

function BookingDetail({ id, onClose, onEdit }: { id: string; onClose: () => void; onEdit: (b: Booking) => void }) {
  const d = useData(); const cfg = useCfg(); const L = useLookup(); const dispatch = useStore(s => s.dispatch); const can = useCan();
  const b = d.bookings.find(x => x.id === id); if (!b) return null;
  const cl = L.client.get(b.clientId); const res = L.resource.get(b.resourceId); const svc = L.catalog.get(b.serviceId);
  const incs = d.incomes.filter(i => i.refId === b.id);
  const comm = d.commissions.filter(c => incs.some(i => i.id === c.incomeId));
  const rule = d.commissionRules.find(r => r.active);
  const est = rule && b.price ? (rule.type === 'porcentaje' ? b.price * rule.value / 100 : rule.value) : 0;
  const set = (patch: Partial<Booking>, msg: string) => { dispatch({ t: 'booking.update', id: b.id, patch }); toast(msg); };
  const end = new Date(new Date(b.start).getTime() + b.durationMin * 60000);
  const rows: [string, ReactNode][] = [
    ['Cliente', cl?.name], [b.serviceId === 'mesa' ? 'Mesa' : cfg.terms.resource, res?.name], ...(svc ? [[cfg.terms.service, svc.name] as [string, ReactNode]] : []),
    ['Fecha', dateLong(b.start)], ['Horario', `${time(b.start)} – ${time(end)} · ${b.durationMin} min`],
    ...(b.guests ? [['Comensales', `${b.guests} personas`] as [string, ReactNode]] : []),
    ...(b.price ? [['Precio', money(b.price)], ['Anticipo', money(b.deposit)], ['Saldo pendiente', money(Math.max(0, b.price - incs.reduce((s, i) => s + i.paid, 0)))]] as [string, ReactNode][] : []),
    ['Estado', <Status s={b.status} />], ...(b.price ? [['Pago', <Status s={b.payStatus} />] as [string, ReactNode]] : []),
    ['Responsable comercial', L.staff.get(b.ownerId)?.name], ['Origen', <OriginBadge o={b.origin} />], ['Sucursal', L.branch.get(b.branchId)?.name],
    ...(b.price ? [['Comisión asociada', comm.length ? comm.map(c => `${money(c.amount)} · ${L.staff.get(c.staffId)?.name} (${c.status})`).join(' · ') : rule ? `Estimada ${money(est)} según «${rule.name}»${b.origin === 'pedro' && !rule.pedroGeneratesHuman ? ' · no aplica: gestionada por Pedro' : ''}` : 'Comisiones desactivadas'] as [string, ReactNode]] : []),
    ...(b.notes ? [['Observaciones', b.notes] as [string, ReactNode]] : []),
  ];
  const editable = can('agenda', 'e') && b.status !== 'realizada' && b.status !== 'cancelada';
  return (
    <Drawer onClose={onClose} title={<h3 style={{ fontSize: 16 }}>{b.serviceId === 'mesa' ? 'Reserva de mesa' : cfg.terms.booking} · {cl?.name}</h3>} sub={`${dateShort(b.start)} · ${time(b.start)}`}>
      <div>{rows.map(([k, v]) => <div className="list-row" key={k}><span className="faint small" style={{ width: 170 }}>{k}</span><span className="small" style={{ flex: 1 }}>{v}</span></div>)}</div>
      {editable && <div className="row mt">
        {b.status === 'pendiente' && <Btn kind="primary" icon="Check" onClick={() => set({ status: 'confirmada' }, 'Confirmada')}>Confirmar</Btn>}
        {new Date(b.start).getTime() <= Date.now() + DAY && <Btn icon="CircleCheck" onClick={() => set({ status: 'realizada' }, 'Marcada como realizada')}>Marcar realizada</Btn>}
        <Btn icon="Pencil" onClick={() => onEdit(b)}>Reprogramar / editar</Btn>
        {new Date(b.start).getTime() < Date.now() && <Btn onClick={() => set({ status: 'no_asistio' }, 'Registrada inasistencia')}>No asistió</Btn>}
        <Btn kind="danger" icon="X" onClick={() => { if (confirm('¿Cancelar este registro?')) set({ status: 'cancelada' }, 'Cancelada'); }}>Cancelar</Btn>
      </div>}
      {b.origin === 'pedro' && <div className="mt"><Notice icon="Bot">Pedro creó este registro, envió la confirmación y programó un recordatorio{cfg.id === 'beauty-health' ? ' 24 horas antes' : ' 3 horas antes'} (simulado).</Notice></div>}
    </Drawer>
  );
}
