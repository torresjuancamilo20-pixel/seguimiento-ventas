import { useMemo, useState } from 'react';
import { useCan, useData } from '../core/hooks';
import { useStore } from '../core/store';
import type { CatalogItem } from '../core/types';
import { Badge, Btn, Field, Icon, Modal, Notice, PageHead, Panel, Toggle, toast } from '../components/ui';
import { money, n, uid } from '../core/format';

export function Menu() {
  const d = useData(); const can = useCan(); const dispatch = useStore(s => s.dispatch);
  const cats = useMemo(() => [...new Set(d.catalog.map(c => c.category))], [d.catalog]);
  const [cat, setCat] = useState('all'); const [edit, setEdit] = useState<CatalogItem | null>(null); const [share, setShare] = useState(false);
  const sold = useMemo(() => { const m = new Map<string, number>(); for (const o of d.orders) if (o.status !== 'cancelado') for (const it of o.items) m.set(it.productId, (m.get(it.productId) ?? 0) + it.qty); return m; }, [d.orders]);
  const list = d.catalog.filter(p => cat === 'all' || p.category === cat);
  return (
    <>
      <PageHead eyebrow="Operación" title="Carta digital" sub="Categorías, productos, precios, opciones, disponibilidad y promociones. Pedro comparte esta carta y no ofrece productos agotados."
        actions={<><Btn icon="Link2" onClick={() => setShare(true)}>Compartir carta</Btn>{can('agenda', 'c') && <Btn kind="primary" icon="Plus" onClick={() => setEdit({ id: uid('p'), name: '', category: cats[0], price: 0, active: true, options: [] })}>Nuevo producto</Btn>}</>} />
      <div className="row" style={{ marginBottom: 14 }}><button className={`chip ${cat === 'all' ? 'on' : ''}`} onClick={() => setCat('all')}>Todas</button>{cats.map(c => <button key={c} className={`chip ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>{c} · {d.catalog.filter(p => p.category === c).length}</button>)}</div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))' }}>
        {list.map(p => (
          <Panel key={p.id}>
            <div style={{ height: 120, borderRadius: 10, background: 'repeating-linear-gradient(135deg, var(--surface-2), var(--surface-2) 10px, var(--surface-3) 10px, var(--surface-3) 20px)', display: 'grid', placeItems: 'center', color: 'var(--text-3)', marginBottom: 12 }} className="small"><span className="row"><Icon name="Package" size={15} />Espacio para fotografía</span></div>
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}><b className="ellipsis">{p.name}</b><span className="num">{money(p.price)}</span></div>
            <div className="faint xs" style={{ minHeight: 30, marginTop: 4 }}>{p.description ?? p.category}</div>
            {p.options && p.options.length > 0 && <div className="row" style={{ gap: 4, marginTop: 6 }}>{p.options.map(o => <Badge key={o} tone="outline">{o}</Badge>)}</div>}
            <div className="divider" />
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="row small"><Toggle on={p.active} label="Disponible" onChange={v => { if (!can('agenda', 'e')) return; dispatch({ t: 'catalog.upsert', item: { ...p, active: v, description: v && p.description === 'Agotado hoy' ? undefined : p.description } }); toast(v ? `${p.name} disponible` : `${p.name} marcado como agotado`); }} />{p.active ? 'Disponible' : <span className="bad">Agotado</span>}</span>
              <span className="faint xs">{n(sold.get(p.id) ?? 0)} vendidos</span>
              {can('agenda', 'e') && <Btn size="sm" icon="Pencil" title="Editar" onClick={() => setEdit(p)} />}
            </div>
          </Panel>
        ))}
      </div>
      {edit && <ProductForm item={edit} cats={cats} onClose={() => setEdit(null)} />}
      {share && <Modal title="Compartir carta digital" onClose={() => setShare(false)} footer={<Btn kind="primary" onClick={() => setShare(false)}>Listo</Btn>}>
        <div className="col" style={{ gap: 12 }}>
          <Field label="Enlace de la carta (demostración)"><div className="row" style={{ flexWrap: 'nowrap' }}><input className="input" readOnly value="https://carta.ejemplo-demo.co/fogon21" /><Btn icon="Link2" onClick={() => { navigator.clipboard?.writeText('https://carta.ejemplo-demo.co/fogon21'); toast('Enlace copiado (dominio de ejemplo)'); }}>Copiar</Btn></div></Field>
          <Notice>Dominio ilustrativo. En producción, la carta se publicaría en el dominio del restaurante y Pedro la enviaría al cliente por WhatsApp.</Notice>
          <div className="faint small">Productos visibles: {d.catalog.filter(p => p.active).length} · agotados ocultos: {d.catalog.filter(p => !p.active).length}</div>
        </div>
      </Modal>}
    </>
  );
}

function ProductForm({ item, cats, onClose }: { item: CatalogItem; cats: string[]; onClose: () => void }) {
  const dispatch = useStore(s => s.dispatch);
  const [f, setF] = useState<CatalogItem>({ ...item }); const [opt, setOpt] = useState('');
  const valid = f.name.trim().length > 2 && f.price > 0;
  return (
    <Modal title={item.name ? `Editar · ${item.name}` : 'Nuevo producto'} onClose={onClose} footer={<><Btn onClick={onClose}>Cancelar</Btn><Btn kind="primary" disabled={!valid} onClick={() => { dispatch({ t: 'catalog.upsert', item: f }); toast('Producto guardado'); onClose(); }}>Guardar</Btn></>}>
      <div className="form">
        <Field label="Nombre"><input className="input" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Categoría"><input className="input" list="mcats" value={f.category} onChange={e => setF({ ...f, category: e.target.value })} /><datalist id="mcats">{cats.map(c => <option key={c} value={c} />)}</datalist></Field>
        <Field label="Precio (COP)"><input className="input" type="number" value={f.price} onChange={e => setF({ ...f, price: +e.target.value })} /></Field>
        <Field label="Fotografía"><button className="btn" onClick={() => toast('En la demo no se suben archivos')}><Icon name="Plus" size={14} />Agregar foto</button></Field>
        <Field label="Descripción e ingredientes" full><input className="input" value={f.description ?? ''} onChange={e => setF({ ...f, description: e.target.value })} /></Field>
        <Field label="Opciones adicionales" full>
          <div className="row">{(f.options ?? []).map(o => <button key={o} className="chip on" onClick={() => setF({ ...f, options: f.options!.filter(x => x !== o) })}>{o} ×</button>)}</div>
          <div className="row" style={{ flexWrap: 'nowrap' }}><input className="input" placeholder="Ej. Sin cebolla, Doble queso +$4.000" value={opt} onChange={e => setOpt(e.target.value)} /><Btn onClick={() => { if (opt.trim()) { setF({ ...f, options: [...(f.options ?? []), opt.trim()] }); setOpt(''); } }}>Agregar</Btn></div>
        </Field>
        <label className="chk"><Toggle on={f.active} onChange={v => setF({ ...f, active: v })} label="Disponible" />Disponible hoy</label>
      </div>
    </Modal>
  );
}
