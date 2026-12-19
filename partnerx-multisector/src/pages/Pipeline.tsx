import { useMemo, useState } from 'react';
import { useCan, useCfg, useData, useLookup } from '../core/hooks';
import { useStore } from '../core/store';
import { lastPurchaseMap } from '../core/metrics';
import { Avatar, Badge, Btn, Icon, PageHead, toast } from '../components/ui';
import { money, n, relative } from '../core/format';
import { ClientDrawer, NewClient } from './Clients';

const PER_COL = 30;

export function Pipeline() {
  const d = useData(); const cfg = useCfg(); const L = useLookup(); const dispatch = useStore(s => s.dispatch); const branch = useStore(s => s.branch); const can = useCan();
  const [owner, setOwner] = useState('all'); const [q, setQ] = useState('');
  const [drag, setDrag] = useState<string | null>(null); const [over, setOver] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null); const [creating, setCreating] = useState(false);
  const [more, setMore] = useState<Record<string, number>>({});
  const lp = useMemo(() => lastPurchaseMap(d), [d]);
  const cols = useMemo(() => {
    const s = q.toLowerCase();
    const list = d.clients.filter(c => (branch === 'all' || c.branchId === branch) && (owner === 'all' || c.ownerId === owner) && (!s || c.name.toLowerCase().includes(s)));
    return d.pipeline.map(stage => ({ stage, items: list.filter(c => c.stage === stage).sort((a, b) => (lp.get(b.id)?.last ?? b.createdAt).localeCompare(lp.get(a.id)?.last ?? a.createdAt)) }));
  }, [d, branch, owner, q, lp]);
  const move = (id: string, stage: string) => {
    const c = L.client.get(id); if (!c || c.stage === stage) return;
    if (!can('clientes', 'e')) { toast('El rol seleccionado no puede editar clientes'); return; }
    dispatch({ t: 'client.update', id, patch: { stage } }); toast(`${c.name} → ${stage}`);
  };
  return (
    <>
      <PageHead eyebrow="Gestión comercial" title={cfg.id === 'digital-business' ? 'Tablero' : 'Tablero comercial'} sub="Arrastra una tarjeta para cambiar de etapa. Las etapas se editan en Configuración; cada movimiento queda en la auditoría."
        actions={<>
          <div className="search" style={{ width: 220, height: 32 }}><Icon name="Search" size={14} /><input placeholder="Buscar" value={q} onChange={e => setQ(e.target.value)} aria-label="Buscar en el tablero" /></div>
          <select className="select" style={{ width: 200 }} value={owner} onChange={e => setOwner(e.target.value)} aria-label="Responsable"><option value="all">Todos los responsables</option>{d.staff.filter(s => s.serves).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          {can('clientes', 'c') && <Btn kind="primary" icon="Plus" onClick={() => setCreating(true)}>Nuevo lead</Btn>}
        </>} />
      <div className="kanban">
        {cols.map(col => {
          const lim = more[col.stage] ?? PER_COL;
          return (
            <section key={col.stage} className={`kcol ${over === col.stage ? 'over' : ''}`} onDragOver={e => { e.preventDefault(); setOver(col.stage); }} onDragLeave={() => setOver(null)} onDrop={e => { e.preventDefault(); const id = e.dataTransfer.getData('text/plain'); setOver(null); setDrag(null); move(id, col.stage); }}>
              <div className="kcol-h"><h4>{col.stage}</h4><Badge>{n(col.items.length)}</Badge></div>
              <div className="kcol-b">
                {col.items.slice(0, lim).map(c => {
                  const info = lp.get(c.id);
                  return (
                    <article key={c.id} className={`kcard ${drag === c.id ? 'dragging' : ''}`} draggable onDragStart={e => { e.dataTransfer.setData('text/plain', c.id); setDrag(c.id); }} onDragEnd={() => setDrag(null)} onClick={() => setOpen(c.id)}>
                      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}><b className="small ellipsis">{c.name}</b>{info && <span className="num xs muted">{money(info.value)}</span>}</div>
                      <div className="faint xs" style={{ marginTop: 3 }}>{c.channel} · {relative(info?.last ?? c.createdAt)}</div>
                      <div className="row" style={{ marginTop: 8, justifyContent: 'space-between' }}>
                        <span className="row" style={{ gap: 4 }}>{c.tags.slice(0, 2).map(t => <Badge key={t} tone="outline">{t}</Badge>)}</span>
                        <Avatar name={L.staff.get(c.ownerId)?.name ?? ''} size="sm" />
                      </div>
                      <label className="mobile-only" style={{ marginTop: 8 }} onClick={e => e.stopPropagation()}>
                        <select className="select" value={c.stage} onChange={e => move(c.id, e.target.value)} aria-label="Mover a etapa">{d.pipeline.map(p => <option key={p}>{p}</option>)}</select>
                      </label>
                    </article>
                  );
                })}
                {col.items.length > lim && <button className="btn sm ghost" onClick={() => setMore({ ...more, [col.stage]: lim + PER_COL })}>Ver {Math.min(PER_COL, col.items.length - lim)} más</button>}
              </div>
            </section>
          );
        })}
      </div>
      {open && L.client.get(open) && <ClientDrawer client={L.client.get(open)!} onClose={() => setOpen(null)} />}
      {creating && <NewClient onClose={() => setCreating(false)} onCreated={id => { setCreating(false); setOpen(id); }} />}
    </>
  );
}
