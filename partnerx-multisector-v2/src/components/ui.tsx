import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ICONS } from './icons';
import type { Kpi } from '../core/metrics';
import { money, moneyShort, n, pct, initials } from '../core/format';
import { create } from 'zustand';

export function Icon({ name, size = 16, className }: { name: string; size?: number; className?: string }) {
  const C = ICONS[name] ?? ICONS.CircleDot;
  return <C size={size} strokeWidth={1.75} className={className} aria-hidden />;
}

export function Btn({ children, icon, kind, size, onClick, disabled, title, type = 'button' }: { children?: ReactNode; icon?: string; kind?: 'primary' | 'ghost' | 'danger'; size?: 'sm'; onClick?: () => void; disabled?: boolean; title?: string; type?: 'button' | 'submit' }) {
  return (
    <button type={type} className={`btn ${kind ?? ''} ${size ?? ''} ${!children ? 'icon' : ''}`} onClick={onClick} disabled={disabled} title={title} aria-label={title}>
      {icon && <Icon name={icon} size={size === 'sm' ? 14 : 15} />}{children}
    </button>
  );
}

export function Badge({ children, tone }: { children: ReactNode; tone?: 'ok' | 'warn' | 'bad' | 'info' | 'orange' | 'outline' }) {
  return <span className={`badge ${tone ?? ''}`}>{children}</span>;
}

export function Panel({ title, desc, actions, children, flush, className }: { title?: ReactNode; desc?: ReactNode; actions?: ReactNode; children: ReactNode; flush?: boolean; className?: string }) {
  return (
    <section className={`panel ${className ?? ''}`}>
      {(title || actions) && (
        <div className="panel-h">
          <div>{title && <h3>{title}</h3>}{desc && <div className="d">{desc}</div>}</div>
          {actions && <div className="row">{actions}</div>}
        </div>
      )}
      <div className={`panel-b ${flush ? 'flush' : ''}`}>{children}</div>
    </section>
  );
}

export function PageHead({ eyebrow, title, sub, actions }: { eyebrow?: string; title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{sub && <div className="sub">{sub}</div>}</div>
      {actions && <div className="row">{actions}</div>}
    </div>
  );
}

export const fmtVal = (v: number, f: Kpi['fmt'], short = false) => f === 'money' ? (short ? moneyShort(v) : money(v)) : f === 'pct' ? pct(v) : f === 'min' ? `${n(v)} min` : f === 'h' ? `${n(v)} h` : n(v);

export function Delta({ v, p, invert, fmt }: { v: number; p?: number; invert?: boolean; fmt: Kpi['fmt'] }) {
  if (p == null) return null;
  if (fmt === 'pct') {
    const d = (v - p) * 100; const good = invert ? d < 0 : d > 0;
    if (Math.abs(d) < 0.05) return <span className="delta flat">= vs. período anterior</span>;
    return <span className={`delta ${good ? 'up' : 'down'}`}><Icon name={d > 0 ? 'ArrowUpRight' : 'ArrowDownRight'} size={13} />{Math.abs(d).toFixed(1).replace('.', ',')} pp</span>;
  }
  if (p === 0) return <span className="delta flat">{v === 0 ? '= vs. período anterior' : 'sin base de comparación'}</span>;
  const d = (v - p) / Math.abs(p); const good = invert ? d < 0 : d > 0;
  if (Math.abs(d) < 0.005) return <span className="delta flat">= vs. período anterior</span>;
  return <span className={`delta ${good ? 'up' : 'down'}`}><Icon name={d > 0 ? 'ArrowUpRight' : 'ArrowDownRight'} size={13} />{(Math.abs(d) * 100).toFixed(1).replace('.', ',')} %</span>;
}

export function KpiGrid({ kpis, compare = true, big }: { kpis: Kpi[]; compare?: boolean; big?: boolean }) {
  return (
    <div className="kpis">
      {kpis.map(k => (
        <div className={`kpi ${big ? 'big' : ''}`} key={k.id}>
          <div className="l">{k.label}<span className="info tip" data-tip={k.def} tabIndex={0} aria-label={k.def}><Icon name="Info" size={12} /></span></div>
          <div className="v">{fmtVal(k.value, k.fmt, k.fmt === 'money' && k.value >= 1e8)}</div>
          {compare && <Delta v={k.value} p={k.prev} invert={k.invert} fmt={k.fmt} />}
        </div>
      ))}
    </div>
  );
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return <div className="seg" role="tablist">{options.map(([v, l]) => <button key={v} role="tab" aria-selected={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>)}</div>;
}

export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return <div className="tabs" role="tablist">{options.map(([v, l]) => <button key={v} role="tab" aria-selected={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>)}</div>;
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return <button type="button" className={`toggle ${on ? 'on' : ''}`} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />;
}

export function Avatar({ name, size, pedro }: { name: string; size?: 'sm' | 'lg'; pedro?: boolean }) {
  return <span className={`avatar ${size ?? ''} ${pedro ? 'pedro' : ''}`} aria-hidden>{pedro ? <Icon name="Bot" size={size === 'sm' ? 13 : 15} /> : initials(name)}</span>;
}

export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEsc(onClose);
  return (
    <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal aria-label={title}>
        <div className="modal-h"><h3>{title}</h3><Btn icon="X" kind="ghost" title="Cerrar" onClick={onClose} /></div>
        <div className="modal-b">{children}</div>
        {footer && <div className="modal-f">{footer}</div>}
      </div>
    </div>
  );
}

export function Drawer({ title, sub, onClose, children, actions }: { title: ReactNode; sub?: ReactNode; onClose: () => void; children: ReactNode; actions?: ReactNode }) {
  useEsc(onClose);
  return (
    <>
      <div className="drawer-ov" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal>
        <div className="drawer-h"><div style={{ minWidth: 0 }}>{title}{sub && <div className="faint small" style={{ marginTop: 4 }}>{sub}</div>}</div><div className="row">{actions}<Btn icon="X" kind="ghost" title="Cerrar" onClick={onClose} /></div></div>
        <div className="drawer-b">{children}</div>
      </aside>
    </>
  );
}

function useEsc(f: () => void) {
  const ref = useRef(f); ref.current = f;
  useEffect(() => { const h = (e: KeyboardEvent) => { if (e.key === 'Escape') ref.current(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, []);
}

export function Field({ label, children, help, full }: { label: string; children: ReactNode; help?: string; full?: boolean }) {
  return <div className={`field ${full ? 'full' : ''}`}><label>{label}</label>{children}{help && <span className="help">{help}</span>}</div>;
}

export function Empty({ children }: { children: ReactNode }) { return <div className="empty">{children}</div>; }

export function Notice({ children, tone, icon = 'Info' }: { children: ReactNode; tone?: 'warn'; icon?: string }) {
  return <div className={`notice ${tone ?? ''}`}><Icon name={icon} size={15} /><div>{children}</div></div>;
}

export function Bar({ v, tone }: { v: number; tone?: 'ok' }) {
  return <div className={`bar ${tone ?? ''}`}><i style={{ width: `${Math.max(0, Math.min(1, v)) * 100}%` }} /></div>;
}

export function Table<T>({ rows, cols, onRow, pageSize = 12, empty = 'Sin registros para los filtros seleccionados.' }: {
  rows: T[]; cols: { h: ReactNode; c: (r: T) => ReactNode; num?: boolean; w?: number | string }[]; onRow?: (r: T) => void; pageSize?: number; empty?: string;
}) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  useEffect(() => { if (page >= pages) setPage(0); }, [pages, page]);
  const slice = useMemo(() => rows.slice(page * pageSize, page * pageSize + pageSize), [rows, page, pageSize]);
  return (
    <>
      <div className="table-wrap">
        <table className="t">
          <thead><tr>{cols.map((c, i) => <th key={i} className={c.num ? 'num' : ''} style={{ width: c.w }}>{c.h}</th>)}</tr></thead>
          <tbody>
            {slice.map((r, i) => <tr key={i} className={onRow ? 'click' : ''} onClick={onRow ? () => onRow(r) : undefined}>{cols.map((c, j) => <td key={j} className={c.num ? 'num' : ''}>{c.c(r)}</td>)}</tr>)}
            {!rows.length && <tr><td colSpan={cols.length}><Empty>{empty}</Empty></td></tr>}
          </tbody>
        </table>
      </div>
      {rows.length > pageSize && (
        <div className="pager">
          <span>{page * pageSize + 1}–{Math.min(rows.length, (page + 1) * pageSize)} de {n(rows.length)}</span>
          <div className="row"><Btn size="sm" icon="ChevronLeft" title="Anterior" disabled={page === 0} onClick={() => setPage(page - 1)} /><Btn size="sm" icon="ChevronRight" title="Siguiente" disabled={page >= pages - 1} onClick={() => setPage(page + 1)} /></div>
        </div>
      )}
    </>
  );
}

// ---------- Toasts ----------
const useToastStore = create<{ msg: string | null; show: (m: string) => void }>((set) => ({
  msg: null,
  show: (m) => { set({ msg: m }); window.setTimeout(() => set(s => (s.msg === m ? { msg: null } : s)), 3200); },
}));
export const toast = (m: string) => useToastStore.getState().show(m);
export function Toaster() {
  const msg = useToastStore(s => s.msg);
  return msg ? <div className="toast" role="status"><Icon name="CircleCheck" size={16} className="ok" />{msg}</div> : null;
}

export function Dropdown({ trigger, children, align }: { trigger: (open: () => void) => ReactNode; children: (close: () => void) => ReactNode; align?: 'left' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('mousedown', h); return () => window.removeEventListener('mousedown', h);
  }, [open]);
  return <div className="dropdown" ref={ref}>{trigger(() => setOpen(!open))}{open && <div className={`menu ${align ?? ''}`}>{children(() => setOpen(false))}</div>}</div>;
}

export const STATUS_TONE: Record<string, 'ok' | 'warn' | 'bad' | 'info' | 'orange' | undefined> = {
  confirmada: 'ok', realizada: undefined, pendiente: 'warn', cancelada: 'bad', no_asistio: 'bad', en_atencion: 'info',
  pagado: 'ok', anticipo: 'info', verificacion: 'warn', reembolsado: 'bad',
  conciliado: 'ok', activo: 'ok', anulado: 'bad', devuelto: 'bad',
  aprobada: 'info', pagada: 'ok', anulada: 'bad',
  nuevo: 'orange', pago_pendiente: 'warn', confirmado: 'info', preparacion: 'warn', listo: 'ok', asignado: 'info', en_camino: 'info', despachado: undefined, entregado: undefined, cancelado: 'bad', incidencia: 'bad',
  conectada: 'ok', propuesta: 'info', requiere_implementacion: 'warn', desconectada: undefined, error: 'bad',
  borrador: undefined, programada: 'info', activa: 'ok', finalizada: undefined, por_pagar: 'warn',
};
export const STATUS_LABEL: Record<string, string> = {
  confirmada: 'Confirmada', realizada: 'Realizada', pendiente: 'Pendiente', cancelada: 'Cancelada', no_asistio: 'No asistió', en_atencion: 'En atención',
  pagado: 'Pagado', anticipo: 'Anticipo', verificacion: 'En verificación', reembolsado: 'Reembolsado',
  conciliado: 'Conciliado', activo: 'Activo', anulado: 'Anulado', devuelto: 'Devuelto',
  aprobada: 'Aprobada', pagada: 'Pagada', anulada: 'Anulada',
  nuevo: 'Nuevo', pago_pendiente: 'Pago pendiente', confirmado: 'Confirmado', preparacion: 'En preparación', listo: 'Listo', asignado: 'Asignado', en_camino: 'En camino', despachado: 'Servido', entregado: 'Entregado', cancelado: 'Cancelado', incidencia: 'Incidencia',
  conectada: 'Conectada', propuesta: 'Propuesta', requiere_implementacion: 'Requiere implementación', desconectada: 'Desconectada', error: 'Error',
  borrador: 'Borrador', programada: 'Programada', activa: 'Activa', finalizada: 'Finalizada', por_pagar: 'Por pagar',
  pedro: 'Pedro IA', humano: 'Asesor', integracion: 'Integración', web: 'Web',
  salon: 'Salón', domicilio: 'Domicilio', recoger: 'Recoger',
};
export function Status({ s }: { s: string }) { return <Badge tone={STATUS_TONE[s]}>{STATUS_LABEL[s] ?? s}</Badge>; }
export function OriginBadge({ o }: { o: string }) { return o === 'pedro' ? <Badge tone="orange"><Icon name="Bot" size={12} />Pedro</Badge> : <Badge>{STATUS_LABEL[o] ?? o}</Badge>; }
