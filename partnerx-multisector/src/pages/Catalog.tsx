import { useMemo, useState } from 'react';
import { useCan, useCfg, useData, useLookup } from '../core/hooks';
import { useStore } from '../core/store';
import type { CatalogItem } from '../core/types';
import { Badge, Btn, Field, Modal, Notice, PageHead, Panel, Table, Toggle, toast } from '../components/ui';
import { money, n, uid } from '../core/format';

export function Catalog() {
  const d = useData(); const cfg = useCfg(); const L = useLookup(); const can = useCan(); const dispatch = useStore(s => s.dispatch);
  const [edit, setEdit] = useState<CatalogItem | null>(null);
  const usage = useMemo(() => { const m = new Map<string, number>(); for (const i of d.incomes) if (i.serviceId && i.status === 'activo') m.set(i.serviceId, (m.get(i.serviceId) ?? 0) + 1); return m; }, [d]);
  const rule = (it: CatalogItem) => d.commissionRules.find(r => r.active && r.scope === 'servicio' && r.targetId === it.id) ?? d.commissionRules.find(r => r.active && r.scope !== 'servicio' && !r.targetId);
  const isSports = cfg.id === 'sports';
  return (
    <>
      <PageHead eyebrow="Operación" title={isSports ? 'Canchas y tarifas' : cfg.id === 'digital-business' ? 'Productos' : cfg.id === 'construction' ? 'Inventario de inmuebles' : 'Catálogo de servicios'}
        sub={isSports ? 'Tarifas por deporte y duración, espacios habilitados y políticas de cancelación.' : cfg.id === 'construction' ? 'Tipologías por proyecto, precio publicado y valor de separación que Pedro y los asesores pueden ofrecer.' : cfg.id === 'digital-business' ? 'Cursos, programas, membresías y mentorías que Pedro y el equipo pueden ofrecer.' : 'Servicios, categorías, precios, duración, profesionales autorizados, recursos, anticipos, cancelación y comisiones.'}
        actions={can('agenda', 'c') && <Btn kind="primary" icon="Plus" onClick={() => setEdit({ id: uid('c'), name: '', category: '', price: 0, durationMin: 60, active: true })}>Nuevo</Btn>} />
      {isSports && <Panel title="Espacios" desc="Canchas por sucursal" className="">
        <Table rows={d.resources} pageSize={10} cols={[
          { h: 'Espacio', c: r => r.name }, { h: 'Deporte', c: r => r.kind }, { h: 'Sucursal', c: r => L.branch.get(r.branchId)?.name },
          { h: 'Tarifa por hora', c: r => money(r.pricePerHour ?? 0), num: true }, { h: 'Horario', c: () => `${cfg.hours[0]}:00 – ${cfg.hours[1]}:00` },
        ]} />
      </Panel>}
      <div className={isSports ? 'mt' : ''}>
        <Panel flush title={isSports ? 'Tarifas' : undefined}>
          <Table rows={d.catalog} pageSize={15} onRow={can('agenda', 'e') ? r => setEdit(r) : undefined} cols={[
            { h: cfg.terms.service, c: r => <div><div>{r.name}</div>{r.description && <div className="faint xs">{r.description}</div>}</div> },
            { h: 'Categoría', c: r => <Badge>{r.category}</Badge> },
            ...(!(cfg.id === 'digital-business' || cfg.id === 'construction') ? [{ h: 'Duración', c: (r: CatalogItem) => `${r.durationMin ?? 60} min` }] : []),
            { h: 'Precio', c: r => money(r.price), num: true },
            ...(cfg.id === 'construction' ? [{ h: 'Separación', c: (r: CatalogItem) => (r.deposit ? money(r.deposit) : '—'), num: true }] : []),
            ...(cfg.id === 'beauty-health' ? [
              { h: 'Anticipo', c: (r: CatalogItem) => (r.deposit ? money(r.deposit) : '—'), num: true },
              { h: 'Profesionales', c: (r: CatalogItem) => <span className="faint">{(r.staffIds ?? []).map(id => L.staff.get(id)?.name.split(' ')[0]).join(', ')}</span> },
              { h: 'Recurso', c: (r: CatalogItem) => <span className="faint">{r.resourceKinds?.join(', ')}</span> },
            ] : []),
            { h: 'Comisión', c: r => { const ru = rule(r); return ru ? <span className="faint">{ru.type === 'porcentaje' ? `${ru.value} %` : money(ru.value)}</span> : <span className="faint">—</span>; } },
            { h: 'Ventas registradas', c: r => n(usage.get(r.id) ?? 0), num: true },
            { h: 'Activo', c: r => <span onClick={e => e.stopPropagation()}><Toggle on={r.active} label="Activo" onChange={v => { if (!can('agenda', 'e')) return; dispatch({ t: 'catalog.upsert', item: { ...r, active: v } }); toast(v ? 'Activado' : 'Desactivado: Pedro deja de ofrecerlo'); }} /></span> },
          ]} />
        </Panel>
      </div>
      {edit && <CatalogForm item={edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function CatalogForm({ item, onClose }: { item: CatalogItem; onClose: () => void }) {
  const d = useData(); const cfg = useCfg(); const dispatch = useStore(s => s.dispatch);
  const [f, setF] = useState<CatalogItem>({ ...item });
  const isNew = !d.catalog.some(c => c.id === item.id);
  const cats = [...new Set(d.catalog.map(c => c.category))];
  const valid = f.name.trim().length > 2 && f.price > 0 && f.category.trim();
  return (
    <Modal wide title={isNew ? `Nuevo ${cfg.terms.service.toLowerCase()}` : `Editar · ${item.name}`} onClose={onClose} footer={<><Btn onClick={onClose}>Cancelar</Btn><Btn kind="primary" disabled={!valid} onClick={() => { dispatch({ t: 'catalog.upsert', item: f }); toast('Guardado. Pedro usará la información actualizada.'); onClose(); }}>Guardar</Btn></>}>
      <div className="form">
        <Field label="Nombre"><input className="input" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Categoría"><input className="input" list="cats" value={f.category} onChange={e => setF({ ...f, category: e.target.value })} /><datalist id="cats">{cats.map(c => <option key={c} value={c} />)}</datalist></Field>
        <Field label="Precio (COP)"><input className="input" type="number" value={f.price} onChange={e => setF({ ...f, price: +e.target.value })} /></Field>
        {!(cfg.id === 'digital-business' || cfg.id === 'construction') && <Field label="Duración (min)"><input className="input" type="number" step={15} value={f.durationMin ?? 60} onChange={e => setF({ ...f, durationMin: +e.target.value })} /></Field>}
        {cfg.id === 'beauty-health' && <>
          <Field label="Anticipo (COP)"><input className="input" type="number" value={f.deposit ?? 0} onChange={e => setF({ ...f, deposit: +e.target.value })} /></Field>
          <Field label="Recurso necesario" help="Cabina, consultorio o puesto"><input className="input" value={f.resourceKinds?.[0] ?? ''} onChange={e => setF({ ...f, resourceKinds: [e.target.value] })} /></Field>
          <Field label="Profesionales autorizados" full><div className="row">{d.staff.filter(s => s.serves).map(s => { const on = f.staffIds?.includes(s.id); return <button key={s.id} className={`chip ${on ? 'on' : ''}`} onClick={() => setF({ ...f, staffIds: on ? f.staffIds!.filter(x => x !== s.id) : [...(f.staffIds ?? []), s.id] })}>{s.name}</button>; })}</div></Field>
        </>}
        {cfg.id === 'sports' && <Field label="Tipo de espacio"><select className="select" value={f.resourceKinds?.[0] ?? ''} onChange={e => setF({ ...f, resourceKinds: [e.target.value] })}>{[...new Set(d.resources.map(r => r.kind))].map(k => <option key={k}>{k}</option>)}</select></Field>}
        <Field label="Descripción" full><input className="input" value={f.description ?? ''} onChange={e => setF({ ...f, description: e.target.value })} /></Field>
        <Field label="Política de cancelación" full><input className="input" value={f.cancellationPolicy ?? ''} onChange={e => setF({ ...f, cancellationPolicy: e.target.value })} /></Field>
        <div className="full"><Notice>Las comisiones de este {cfg.terms.service.toLowerCase()} se configuran en Administración → Comisiones (regla por servicio).</Notice></div>
      </div>
    </Modal>
  );
}
