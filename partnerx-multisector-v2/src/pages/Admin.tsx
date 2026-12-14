import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCan, useCfg, useCtx, useData, useLookup } from '../core/hooks';
import { useStore } from '../core/store';
import { finance, monthly } from '../core/metrics';
import type { Commission, CommissionRule, CommissionScope, CommissionStatus, Expense, Income, PaymentMethod, Role, Staff } from '../core/types';
import { Badge, Btn, Field, Icon, KpiGrid, Modal, Notice, OriginBadge, PageHead, Panel, Seg, Status, Table, Tabs, Toggle, toast } from '../components/ui';
import { Bars, C, Donut } from '../components/charts';
import { dateShort, dateTime, money, n, uid } from '../core/format';
import { MODULE_KEYS, MODULE_LABELS } from '../industries/common';
import { downloadCsv } from '../core/csv';

type Tab = 'finanzas' | 'ingresos' | 'gastos' | 'comisiones' | 'colaboradores' | 'modulos' | 'reportes' | 'auditoria';
const TABS: [Tab, string][] = [['finanzas', 'Dashboard financiero'], ['ingresos', 'Ingresos y pagos'], ['gastos', 'Gastos'], ['comisiones', 'Comisiones'], ['colaboradores', 'Colaboradores y roles'], ['modulos', 'Módulos'], ['reportes', 'Reportes'], ['auditoria', 'Auditoría']];
const METHODS: PaymentMethod[] = ['Efectivo', 'Transferencia', 'Tarjeta', 'Pasarela', 'Otro'];

export function Admin() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'finanzas';
  return (
    <>
      <PageHead eyebrow="Administración" title="Panel administrativo" sub="Ingresos, gastos, comisiones, colaboradores y permisos. Las cifras salen de los mismos registros que usan los paneles comercial y operacional." />
      <Tabs value={tab} onChange={t => setParams({ tab: t })} options={TABS} />
      {tab === 'finanzas' && <Finance />}
      {tab === 'ingresos' && <Incomes />}
      {tab === 'gastos' && <Expenses />}
      {tab === 'comisiones' && <Commissions />}
      {tab === 'colaboradores' && <People />}
      {tab === 'modulos' && <Modules />}
      {tab === 'reportes' && <Reports />}
      {tab === 'auditoria' && <Audit />}
    </>
  );
}

// ---------------- Finanzas ----------------
function Finance() {
  const c = useCtx(); const compare = useStore(s => s.compare); const branch = useStore(s => s.branch);
  const f = useMemo(() => finance(c), [c]); const m = useMemo(() => monthly(c.d, branch), [c, branch]);
  return (
    <>
      <KpiGrid kpis={f.kpis} compare={compare} />
      <Notice icon="Info">El resultado operativo estimado no es utilidad neta contable: no incluye impuestos, depreciaciones, intereses ni otras obligaciones. Los pagos en verificación no cuentan como cobrados.</Notice>
      <div className="grid g-21 mt">
        <Panel title="Ingresos vs. gastos por mes" desc="Últimos 4 meses · mes en curso parcial"><Bars data={m} keys={[['ingresos', 'Ingresos', C.orange], ['cobrado', 'Cobrado', C.brown], ['gastos', 'Gastos', C.light], ['comisiones', 'Comisiones', C.grey]]} fmt="money" height={280} /></Panel>
        <Panel title="Gastos por categoría"><Donut data={f.byCategory} /></Panel>
      </div>
      <div className="grid g2 mt">
        <Panel title="Ingresos por método de pago"><Donut data={f.byMethod} /></Panel>
        <Panel title="Ingresos y gastos por sucursal"><Bars data={f.byBranch} xKey="name" keys={[['ingresos', 'Ingresos', C.orange], ['gastos', 'Gastos', C.light]]} fmt="money" height={220} /></Panel>
      </div>
    </>
  );
}

// ---------------- Ingresos ----------------
function Incomes() {
  const c = useCtx(); const L = useLookup(); const dispatch = useStore(s => s.dispatch); const can = useCan();
  const [rec, setRec] = useState<'all' | 'verificacion' | 'pendiente' | 'conciliado'>('all');
  const [sel, setSel] = useState<Income | null>(null); const [creating, setCreating] = useState(false);
  const rows = useMemo(() => c.d.incomes.filter(i => c.bOk(i.branchId) && c.inR(i.date) && (rec === 'all' || i.reconciliation === rec)).sort((a, b) => b.date.localeCompare(a.date)), [c, rec]);
  const verif = c.d.incomes.filter(i => i.status === 'activo' && i.reconciliation === 'verificacion' && c.bOk(i.branchId)).length;
  return (
    <>
      <div className="row between" style={{ marginBottom: 12 }}>
        <Seg value={rec} onChange={setRec} options={[['all', 'Todos'], ['verificacion', `En verificación (${verif})`], ['pendiente', 'Pendientes'], ['conciliado', 'Conciliados']]} />
        <div className="row">
          <Btn icon="Download" onClick={() => downloadCsv('ingresos-demo.csv', ['Fecha', 'Concepto', 'Cliente', 'Total', 'Pagado', 'Saldo', 'Método', 'Origen', 'Conciliación', 'Estado'], rows.map(i => [dateTime(i.date), i.concept, L.client.get(i.clientId)?.name, i.total, i.paid, i.total - i.paid, i.method, i.origin, i.reconciliation, i.status]))}>Exportar</Btn>
          {can('admin', 'c') && <Btn kind="primary" icon="Plus" onClick={() => setCreating(true)}>Registrar ingreso</Btn>}
        </div>
      </div>
      <Panel flush>
        <Table rows={rows} onRow={setSel} cols={[
          { h: 'Fecha', c: i => dateShort(i.date) }, { h: 'Concepto', c: i => i.concept }, { h: 'Cliente', c: i => L.client.get(i.clientId)?.name },
          { h: 'Método', c: i => <span className="faint">{i.method}</span> }, { h: 'Origen', c: i => <OriginBadge o={i.origin} /> },
          { h: 'Total', c: i => money(i.total), num: true }, { h: 'Saldo', c: i => (i.total - i.paid > 0 ? money(i.total - i.paid) : '—'), num: true },
          { h: 'Conciliación', c: i => <Status s={i.reconciliation} /> }, { h: 'Estado', c: i => (i.status === 'activo' ? <span className="faint">Activo</span> : <Status s={i.status} />) },
        ]} />
      </Panel>
      {sel && <IncomeDetail i={c.d.incomes.find(x => x.id === sel.id)!} onClose={() => setSel(null)} dispatch={dispatch} can={can} />}
      {creating && <NewIncome onClose={() => setCreating(false)} />}
    </>
  );
}

function IncomeDetail({ i, onClose, dispatch, can }: { i: Income; onClose: () => void; dispatch: ReturnType<typeof useStore.getState>['dispatch']; can: ReturnType<typeof useCan> }) {
  const L = useLookup(); const d = useData();
  const [abono, setAbono] = useState(0);
  const coms = d.commissions.filter(x => x.incomeId === i.id);
  const act = i.status === 'activo';
  return (
    <Modal title={i.concept} onClose={onClose} footer={<>
      {act && i.reconciliation !== 'conciliado' && can('admin', 'a') && <Btn kind="primary" icon="CircleCheck" onClick={() => { dispatch({ t: 'income.update', id: i.id, patch: { reconciliation: 'conciliado' } }); toast('Pago conciliado por usuario autorizado'); }}>Conciliar pago</Btn>}
      {act && can('admin', 'a') && <Btn onClick={() => { dispatch({ t: 'income.update', id: i.id, patch: { status: 'devuelto' } }); toast('Devolución registrada; comisiones no pagadas anuladas'); onClose(); }}>Registrar devolución</Btn>}
      {act && can('admin', 'd') && <Btn kind="danger" onClick={() => { dispatch({ t: 'income.update', id: i.id, patch: { status: 'anulado' } }); toast('Ingreso anulado; comisiones no pagadas anuladas'); onClose(); }}>Anular</Btn>}
      <Btn onClick={onClose}>Cerrar</Btn></>}>
      <div className="grid g2" style={{ gap: 10 }}>
        <KV l="Cliente" v={L.client.get(i.clientId)?.name} /><KV l="Fecha" v={dateTime(i.date)} />
        <KV l="Total" v={money(i.total)} /><KV l="Pagado" v={money(i.paid)} />
        <KV l="Descuento" v={i.discount ? money(i.discount) : '—'} /><KV l="Saldo" v={money(i.total - i.paid)} />
        <KV l="Método" v={i.method} /><KV l="Responsable" v={L.staff.get(i.ownerId)?.name} />
        <KV l="Sucursal" v={L.branch.get(i.branchId)?.name} /><KV l="Origen" v={<OriginBadge o={i.origin} />} />
        <KV l="Conciliación" v={<Status s={i.reconciliation} />} /><KV l="Soporte" v={i.voucher ? 'Comprobante adjunto' : 'Sin adjunto'} />
      </div>
      {i.reconciliation === 'verificacion' && <div className="mt"><Notice tone="warn" icon="ShieldAlert">Comprobante recibido. El pago permanece en verificación hasta conciliación bancaria, confirmación de pasarela o aprobación de un usuario autorizado.</Notice></div>}
      {act && i.total - i.paid > 0 && can('admin', 'e') && (
        <div className="row mt"><input className="input" type="number" style={{ width: 160 }} value={abono || ''} placeholder="Valor del abono" onChange={e => setAbono(Math.max(0, Math.min(i.total - i.paid, +e.target.value)))} /><Btn disabled={!abono} onClick={() => { dispatch({ t: 'income.update', id: i.id, patch: { paid: i.paid + abono } }); toast('Abono registrado'); setAbono(0); }}>Registrar abono parcial</Btn></div>
      )}
      <div className="mt small"><b>Comisiones asociadas</b></div>
      {coms.length ? coms.map(x => <div className="list-row small" key={x.id}><span style={{ flex: 1 }}>{L.staff.get(x.staffId)?.name} · {x.rule.name} v{x.rule.version}</span><span>{money(x.amount)}</span><Status s={x.status} /></div>) : <div className="faint small">Sin comisión (regla no aplica, origen Pedro sin comisión humana o módulo desactivado).</div>}
    </Modal>
  );
}
function KV({ l, v }: { l: string; v: React.ReactNode }) { return <div><div className="faint xs">{l}</div><div className="small">{v ?? '—'}</div></div>; }

function NewIncome({ onClose }: { onClose: () => void }) {
  const d = useData(); const dispatch = useStore(s => s.dispatch); const branch = useStore(s => s.branch);
  const [q, setQ] = useState(''); const [clientId, setClient] = useState('');
  const [f, setF] = useState({ concept: '', total: 0, paid: 0, discount: 0, method: 'Efectivo' as PaymentMethod, kind: 'pago' as 'pago' | 'anticipo', voucher: false, ownerId: d.staff[0].id, branchId: branch === 'all' ? d.branches[0].id : branch });
  const matches = q.length > 1 ? d.clients.filter(c => c.name.toLowerCase().includes(q.toLowerCase()) || c.phone.includes(q)).slice(0, 6) : [];
  const transfer = f.method === 'Transferencia';
  const ok = clientId && f.concept.trim() && f.total > 0 && f.paid >= 0 && f.paid <= f.total;
  const save = () => {
    dispatch({ t: 'income.create', i: { id: uid('in'), clientId, concept: f.kind === 'anticipo' ? `Anticipo · ${f.concept}` : f.concept, refType: 'manual', total: f.total, paid: f.paid, discount: f.discount, date: new Date().toISOString(), method: f.method, ownerId: f.ownerId, branchId: f.branchId, origin: 'humano', reconciliation: transfer ? 'verificacion' : f.method === 'Efectivo' ? 'conciliado' : 'pendiente', voucher: f.voucher, status: 'activo', auto: false } });
    toast(transfer ? 'Ingreso registrado en verificación' : 'Ingreso registrado'); onClose();
  };
  return (
    <Modal title="Registrar ingreso" onClose={onClose} footer={<><Btn onClick={onClose}>Cancelar</Btn><Btn kind="primary" disabled={!ok} onClick={save}>Guardar</Btn></>}>
      <div className="form">
        <Field label="Cliente" full>{clientId ? <div className="row"><span>{d.clients.find(c => c.id === clientId)?.name}</span><Btn size="sm" kind="ghost" onClick={() => setClient('')}>Cambiar</Btn></div> : <><input className="input" placeholder="Buscar por nombre o teléfono" value={q} onChange={e => setQ(e.target.value)} />{matches.map(m => <div key={m.id} className="list-row small click" style={{ cursor: 'pointer' }} onClick={() => setClient(m.id)}>{m.name}<span className="faint">{m.phone}</span></div>)}</>}</Field>
        <Field label="Tipo"><Seg value={f.kind} onChange={k => setF({ ...f, kind: k })} options={[['pago', 'Pago'], ['anticipo', 'Anticipo']]} /></Field>
        <Field label="Concepto"><input className="input" value={f.concept} onChange={e => setF({ ...f, concept: e.target.value })} /></Field>
        <Field label="Valor total"><input className="input" type="number" value={f.total || ''} onChange={e => setF({ ...f, total: +e.target.value })} /></Field>
        <Field label="Valor pagado" help="Menor al total = pago parcial"><input className="input" type="number" value={f.paid || ''} onChange={e => setF({ ...f, paid: +e.target.value })} /></Field>
        <Field label="Descuento"><input className="input" type="number" value={f.discount || ''} onChange={e => setF({ ...f, discount: +e.target.value })} /></Field>
        <Field label="Método"><select className="select" value={f.method} onChange={e => setF({ ...f, method: e.target.value as PaymentMethod })}>{METHODS.map(m => <option key={m}>{m}</option>)}</select></Field>
        <Field label="Responsable"><select className="select" value={f.ownerId} onChange={e => setF({ ...f, ownerId: e.target.value })}>{d.staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        <Field label="Sucursal"><select className="select" value={f.branchId} onChange={e => setF({ ...f, branchId: e.target.value })}>{d.branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
        <Field label="Soporte" full><label className="row small"><input type="checkbox" checked={f.voucher} onChange={e => setF({ ...f, voucher: e.target.checked })} />Adjuntar comprobante (simulado, no se sube ningún archivo)</label></Field>
      </div>
      {transfer && <div className="mt"><Notice tone="warn" icon="ShieldAlert">Las transferencias se registran como "pendiente de verificación" aunque tengan comprobante.</Notice></div>}
    </Modal>
  );
}

// ---------------- Gastos ----------------
function Expenses() {
  const c = useCtx(); const cfg = useCfg(); const L = useLookup(); const can = useCan(); const dispatch = useStore(s => s.dispatch); const branch = useStore(s => s.branch);
  const [cat, setCat] = useState('all'); const [open, setOpen] = useState(false);
  const rows = c.expensesIn().filter(e => cat === 'all' || e.category === cat).sort((a, b) => b.date.localeCompare(a.date));
  const [f, setF] = useState<Expense>({ id: '', category: cfg.expenseCategories[0], concept: '', amount: 0, date: new Date().toISOString().slice(0, 10), branchId: branch === 'all' ? c.d.branches[0].id : branch, ownerId: c.d.staff[0].id, supplier: '', attachment: false, status: 'pagado' });
  return (
    <>
      <div className="row between" style={{ marginBottom: 12 }}>
        <select className="select" style={{ width: 220 }} value={cat} onChange={e => setCat(e.target.value)} aria-label="Categoría"><option value="all">Todas las categorías</option>{cfg.expenseCategories.map(x => <option key={x}>{x}</option>)}</select>
        <div className="row"><span className="faint small">Total: {money(rows.reduce((s, e) => s + e.amount, 0))}</span>
          <Btn icon="Download" onClick={() => downloadCsv('gastos-demo.csv', ['Fecha', 'Categoría', 'Concepto', 'Proveedor', 'Valor', 'Sucursal', 'Estado', 'Soporte'], rows.map(e => [dateShort(e.date), e.category, e.concept, e.supplier, e.amount, L.branch.get(e.branchId)?.name, e.status, e.attachment ? 'Sí' : 'No']))}>Exportar</Btn>
          {can('admin', 'c') && <Btn kind="primary" icon="Plus" onClick={() => setOpen(true)}>Registrar gasto</Btn>}</div>
      </div>
      <Panel flush>
        <Table rows={rows} cols={[
          { h: 'Fecha', c: e => dateShort(e.date) }, { h: 'Categoría', c: e => <Badge tone="outline">{e.category}</Badge> }, { h: 'Concepto', c: e => e.concept },
          { h: 'Proveedor', c: e => <span className="faint">{e.supplier || '—'}</span> }, { h: 'Sucursal', c: e => L.branch.get(e.branchId)?.name },
          { h: 'Soporte', c: e => (e.attachment ? <Icon name="Paperclip" size={13} /> : <span className="faint">—</span>) },
          { h: 'Estado', c: e => <Status s={e.status} /> }, { h: 'Valor', c: e => money(e.amount), num: true },
        ]} />
      </Panel>
      {open && (
        <Modal title="Registrar gasto" onClose={() => setOpen(false)} footer={<><Btn onClick={() => setOpen(false)}>Cancelar</Btn><Btn kind="primary" disabled={!f.concept.trim() || f.amount <= 0} onClick={() => { dispatch({ t: 'expense.create', e: { ...f, id: uid('ex'), date: new Date(f.date + 'T12:00').toISOString() } }); toast('Gasto registrado'); setOpen(false); }}>Guardar</Btn></>}>
          <div className="form">
            <Field label="Categoría"><select className="select" value={f.category} onChange={e => setF({ ...f, category: e.target.value })}>{cfg.expenseCategories.map(x => <option key={x}>{x}</option>)}</select></Field>
            <Field label="Fecha"><input className="input" type="date" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} /></Field>
            <Field label="Concepto" full><input className="input" value={f.concept} onChange={e => setF({ ...f, concept: e.target.value })} /></Field>
            <Field label="Valor"><input className="input" type="number" value={f.amount || ''} onChange={e => setF({ ...f, amount: +e.target.value })} /></Field>
            <Field label="Proveedor"><input className="input" value={f.supplier} onChange={e => setF({ ...f, supplier: e.target.value })} /></Field>
            <Field label="Sucursal"><select className="select" value={f.branchId} onChange={e => setF({ ...f, branchId: e.target.value })}>{c.d.branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
            <Field label="Estado"><select className="select" value={f.status} onChange={e => setF({ ...f, status: e.target.value as Expense['status'] })}><option value="pagado">Pagado</option><option value="por_pagar">Por pagar</option></select></Field>
            <Field label="Soporte" full><label className="row small"><input type="checkbox" checked={f.attachment} onChange={e => setF({ ...f, attachment: e.target.checked })} />Adjuntar factura o soporte (simulado)</label></Field>
          </div>
        </Modal>
      )}
    </>
  );
}

// ---------------- Comisiones ----------------
const SCOPES: [CommissionScope, string][] = [['general', 'General'], ['servicio', 'Por servicio'], ['producto', 'Por producto'], ['reserva', 'Por reserva'], ['ejecutivo', 'Por ejecutivo'], ['profesional', 'Por profesional'], ['sucursal', 'Por sucursal']];

function Commissions() {
  const d = useData(); const L = useLookup(); const can = useCan(); const dispatch = useStore(s => s.dispatch);
  const enabled = !!d.modules.comisiones;
  const [st, setSt] = useState<CommissionStatus | 'all'>('pendiente');
  const [who, setWho] = useState('all'); const [picked, setPicked] = useState<Set<string>>(new Set());
  const [rule, setRule] = useState<CommissionRule | null>(null);
  const rows = useMemo(() => d.commissions.filter(x => (st === 'all' || x.status === st) && (who === 'all' || x.staffId === who)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [d, st, who]);
  const totals = (s: CommissionStatus) => d.commissions.filter(x => x.status === s).reduce((a, x) => a + x.amount, 0);
  const batch = (status: CommissionStatus) => { dispatch({ t: 'commission.status', ids: [...picked], status }); toast(`${picked.size} comisión(es) marcadas como ${status}`); setPicked(new Set()); };
  const toggle = (id: string) => { const s = new Set(picked); if (s.has(id)) s.delete(id); else s.add(id); setPicked(s); };
  const blank: CommissionRule = { id: uid('cr'), name: '', scope: 'general', type: 'porcentaje', value: 10, pedroGeneratesHuman: false, trigger: 'al_pagar', payCycle: 'quincenal', active: true, version: 0, updatedAt: '' };
  return (
    <>
      <Panel title="Motor de comisiones" desc="Puede desactivarse por completo si la empresa no paga comisiones" actions={<div className="row"><span className="small faint">{enabled ? 'Activo' : 'Desactivado'}</span><Toggle on={enabled} onChange={() => { if (!can('configuracion', 'e')) return toast('Tu rol no puede cambiar módulos'); dispatch({ t: 'module.toggle', key: 'comisiones' }); toast(enabled ? 'Comisiones desactivadas: no se generarán nuevas' : 'Comisiones activadas'); }} /></div>}>
        {!enabled ? <Notice icon="PowerOff">El motor está desactivado. Los ingresos nuevos no generan comisiones y el módulo se oculta para los colaboradores. El historial se conserva.</Notice> : (
          <div className="grid g-21">
            <div>
              <Table rows={d.commissionRules} pageSize={8} onRow={r => can('comisiones', 'e') && setRule(r)} cols={[
                { h: 'Regla', c: r => r.name }, { h: 'Alcance', c: r => <span className="faint">{SCOPES.find(s => s[0] === r.scope)?.[1]}{r.targetId ? ` · ${L.catalog.get(r.targetId)?.name ?? L.staff.get(r.targetId)?.name ?? r.targetId}` : ''}</span> },
                { h: 'Valor', c: r => (r.type === 'porcentaje' ? `${r.value} %` : money(r.value)), num: true }, { h: 'Si vende Pedro', c: r => (r.pedroGeneratesHuman ? 'Sí' : 'No') },
                { h: 'Se genera', c: r => (r.trigger === 'al_pagar' ? 'Al pagar' : 'Al realizar') }, { h: 'Ciclo', c: r => r.payCycle }, { h: 'Versión', c: r => `v${r.version}` },
                { h: 'Estado', c: r => (r.active ? <Badge tone="ok">Activa</Badge> : <Badge>Inactiva</Badge>) },
              ]} />
              {can('comisiones', 'c') && <div className="mt"><Btn icon="Plus" onClick={() => setRule(blank)}>Nueva regla</Btn></div>}
              <p className="faint xs mt">Cada comisión guarda una copia de la regla vigente cuando se generó: editar una regla crea una nueva versión y no cambia comisiones anteriores.</p>
            </div>
            <Simulator rules={d.commissionRules.filter(r => r.active)} />
          </div>
        )}
      </Panel>
      <div className="grid g4 mt stats">
        {(['pendiente', 'aprobada', 'pagada', 'anulada'] as CommissionStatus[]).map(s => <div key={s} className="panel" style={{ padding: 14 }}><div className="faint small"><Status s={s} /></div><div style={{ fontSize: 20, fontWeight: 300 }} className="num mt-s">{money(totals(s))}</div></div>)}
      </div>
      <Panel className="mt" flush title="Liquidación" actions={<div className="row">
        <Seg value={st} onChange={v => { setSt(v); setPicked(new Set()); }} options={[['pendiente', 'Pendientes'], ['aprobada', 'Aprobadas'], ['pagada', 'Pagadas'], ['anulada', 'Anuladas'], ['all', 'Todas']]} />
        <select className="select" style={{ width: 190 }} value={who} onChange={e => setWho(e.target.value)} aria-label="Colaborador"><option value="all">Todos los colaboradores</option>{d.staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        {picked.size > 0 && can('comisiones', 'a') && <>{st === 'pendiente' && <Btn kind="primary" onClick={() => batch('aprobada')}>Aprobar {picked.size}</Btn>}{st === 'aprobada' && <Btn kind="primary" onClick={() => batch('pagada')}>Marcar pagadas {picked.size}</Btn>}<Btn kind="danger" onClick={() => batch('anulada')}>Anular</Btn></>}
        <Btn icon="Download" onClick={() => downloadCsv('comisiones-demo.csv', ['Fecha', 'Colaborador', 'Regla', 'Versión', 'Base', 'Comisión', 'Estado'], rows.map(x => [dateShort(x.createdAt), L.staff.get(x.staffId)?.name, x.rule.name, x.rule.version, x.base, x.amount, x.status]))}>Exportar</Btn>
      </div>}>
        <Table<Commission> rows={rows} cols={[
          { h: <input type="checkbox" aria-label="Seleccionar página" checked={rows.length > 0 && rows.slice(0, 12).every(x => picked.has(x.id))} onChange={e => setPicked(e.target.checked ? new Set(rows.slice(0, 12).map(x => x.id)) : new Set())} />, c: x => (x.status === 'pagada' || x.status === 'anulada') ? null : <input type="checkbox" aria-label="Seleccionar" checked={picked.has(x.id)} onChange={() => toggle(x.id)} />, w: 32 },
          { h: 'Fecha', c: x => dateShort(x.createdAt) }, { h: 'Colaborador', c: x => L.staff.get(x.staffId)?.name },
          { h: 'Origen', c: x => <span className="faint">{d.incomes.find(i => i.id === x.incomeId)?.concept}</span> },
          { h: 'Regla (snapshot)', c: x => <span className="faint">{x.rule.name} · {x.rule.type === 'porcentaje' ? `${x.rule.value} %` : money(x.rule.value)} · v{x.rule.version}</span> },
          { h: 'Base', c: x => money(x.base), num: true }, { h: 'Comisión', c: x => money(x.amount), num: true }, { h: 'Estado', c: x => <Status s={x.status} /> },
        ]} />
      </Panel>
      {rule && <RuleForm init={rule} onClose={() => setRule(null)} />}
    </>
  );
}

function Simulator({ rules }: { rules: CommissionRule[] }) {
  const [base, setBase] = useState(100000);
  const [rid, setRid] = useState(rules[0]?.id ?? 'custom');
  const [type, setType] = useState<'porcentaje' | 'fijo'>('porcentaje'); const [val, setVal] = useState(10);
  const r = rules.find(x => x.id === rid);
  const t = r ? r.type : type; const v = r ? r.value : val;
  const out = t === 'porcentaje' ? Math.round(base * v / 100) : v;
  return (
    <div className="panel" style={{ padding: 14 }}>
      <div className="small" style={{ fontWeight: 600 }}>Simulador</div>
      <div className="col mt" style={{ gap: 10 }}>
        <Field label="Valor de la venta o servicio"><input className="input" type="number" value={base} onChange={e => setBase(Math.max(0, +e.target.value))} /></Field>
        <Field label="Regla"><select className="select" value={rid} onChange={e => setRid(e.target.value)}>{rules.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}<option value="custom">Personalizada</option></select></Field>
        {!r && <div className="row"><Seg value={type} onChange={setType} options={[['porcentaje', '%'], ['fijo', 'Fijo']]} /><input className="input" type="number" style={{ width: 110 }} value={val} onChange={e => setVal(+e.target.value)} /></div>}
        <div className="faint small">{money(base)} × {t === 'porcentaje' ? `${v} %` : `valor fijo ${money(v)}`} =</div>
        <div className="sim-out num">{money(out)}</div>
        <div className="faint xs">Simulación: no crea registros.</div>
      </div>
    </div>
  );
}

function RuleForm({ init, onClose }: { init: CommissionRule; onClose: () => void }) {
  const d = useData(); const dispatch = useStore(s => s.dispatch);
  const [f, setF] = useState<CommissionRule>({ ...init });
  const targets = f.scope === 'servicio' || f.scope === 'producto' ? d.catalog.map(x => [x.id, x.name]) : f.scope === 'ejecutivo' || f.scope === 'profesional' ? d.staff.filter(s => s.serves).map(x => [x.id, x.name]) : f.scope === 'sucursal' ? d.branches.map(x => [x.id, x.name]) : [];
  const save = () => { dispatch({ t: 'rule.upsert', rule: { ...f, version: init.version + 1, updatedAt: new Date().toISOString() } }); toast(init.version ? `Regla actualizada a v${init.version + 1}` : 'Regla creada'); onClose(); };
  return (
    <Modal title={init.version ? `Editar regla · v${init.version}` : 'Nueva regla de comisión'} onClose={onClose} footer={<><Btn onClick={onClose}>Cancelar</Btn><Btn kind="primary" disabled={!f.name.trim() || f.value <= 0} onClick={save}>Guardar{init.version ? ` como v${init.version + 1}` : ''}</Btn></>}>
      <div className="form">
        <Field label="Nombre" full><input className="input" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Alcance"><select className="select" value={f.scope} onChange={e => setF({ ...f, scope: e.target.value as CommissionScope, targetId: undefined })}>{SCOPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="Aplica a">{targets.length ? <select className="select" value={f.targetId ?? ''} onChange={e => setF({ ...f, targetId: e.target.value || undefined })}><option value="">Todos</option>{targets.map(([id, nm]) => <option key={id} value={id}>{nm}</option>)}</select> : <input className="input" disabled value="Todos" />}</Field>
        <Field label="Tipo"><Seg value={f.type} onChange={t => setF({ ...f, type: t })} options={[['porcentaje', 'Porcentaje'], ['fijo', 'Valor fijo']]} /></Field>
        <Field label={f.type === 'porcentaje' ? 'Porcentaje' : 'Valor (COP)'}><input className="input" type="number" value={f.value} onChange={e => setF({ ...f, value: +e.target.value })} /></Field>
        <Field label="Se genera"><select className="select" value={f.trigger} onChange={e => setF({ ...f, trigger: e.target.value as CommissionRule['trigger'] })}><option value="al_pagar">Al confirmar el pago</option><option value="al_realizar">Al realizar el servicio</option></select></Field>
        <Field label="Ciclo de pago"><select className="select" value={f.payCycle} onChange={e => setF({ ...f, payCycle: e.target.value as CommissionRule['payCycle'] })}><option value="inmediato">Inmediato</option><option value="quincenal">Quincenal</option><option value="mensual">Mensual</option></select></Field>
        <Field label="Ventas o reservas creadas por Pedro" full><label className="row small"><input type="checkbox" checked={f.pedroGeneratesHuman} onChange={e => setF({ ...f, pedroGeneratesHuman: e.target.checked })} />Generan comisión para el colaborador asignado</label></Field>
        <Field label="Estado" full><label className="row small"><input type="checkbox" checked={f.active} onChange={e => setF({ ...f, active: e.target.checked })} />Regla activa</label></Field>
      </div>
      {init.version > 0 && <div className="mt"><Notice icon="History">Las comisiones ya generadas conservan la versión v{init.version}. Los cambios aplican desde ahora.</Notice></div>}
    </Modal>
  );
}

// ---------------- Colaboradores y roles ----------------
const PERMS: [string, string][] = [['v', 'Ver'], ['c', 'Crear'], ['e', 'Editar'], ['a', 'Aprobar'], ['x', 'Exportar'], ['d', 'Eliminar']];
const MOD_NAMES: Record<string, string> = { comercial: 'Panel comercial', operacional: 'Panel operacional', clientes: 'Clientes', conversaciones: 'Conversaciones', agenda: 'Agenda / operación', campanas: 'Campañas', pedro: 'Pedro IA', admin: 'Administración', finanzas: 'Finanzas', comisiones: 'Comisiones', integraciones: 'Integraciones', configuracion: 'Configuración', reportes: 'Reportes' };

function People() {
  const d = useData(); const L = useLookup(); const can = useCan(); const dispatch = useStore(s => s.dispatch);
  const [rid, setRid] = useState(d.roles[0].id); const [draft, setDraft] = useState<Role | null>(null); const [staff, setStaff] = useState<Staff | null>(null);
  const role = draft ?? d.roles.find(r => r.id === rid)!;
  const editable = !role.system && can('configuracion', 'e');
  const flip = (m: string, p: string) => { const cur = role.perms[m] ?? ''; setDraft({ ...role, perms: { ...role.perms, [m]: cur.includes(p) ? cur.replace(p, '') : cur + p } }); };
  return (
    <div className="grid g2">
      <Panel title={`Colaboradores · ${d.staff.length}`} flush actions={can('configuracion', 'e') && <Btn size="sm" icon="Plus" onClick={() => setStaff({ id: uid('s'), name: '', roleId: 'exec', branchId: d.branches[0].id, active: true, serves: true })}>Agregar</Btn>}>
        <Table rows={d.staff} pageSize={12} onRow={s => can('configuracion', 'e') && setStaff(s)} cols={[
          { h: 'Nombre', c: s => s.name }, { h: 'Rol', c: s => d.roles.find(r => r.id === s.roleId)?.name }, { h: 'Sucursal', c: s => <span className="faint">{L.branch.get(s.branchId)?.name}</span> },
          { h: 'Estado', c: s => (s.active ? <Badge tone="ok">Activo</Badge> : <Badge>Inactivo</Badge>) },
        ]} />
      </Panel>
      <Panel title="Roles y permisos" actions={<div className="row">
        <select className="select" style={{ width: 200 }} value={role.id} onChange={e => { setDraft(null); setRid(e.target.value); }} aria-label="Rol">{d.roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}{draft && !d.roles.some(r => r.id === draft.id) && <option value={draft.id}>{draft.name}</option>}</select>
        {can('configuracion', 'e') && <Btn size="sm" icon="Copy" onClick={() => { const id = uid('role'); setDraft({ id, name: `${role.name} (personalizado)`, perms: { ...role.perms } }); setRid(id); }}>Duplicar</Btn>}
      </div>}>
        {role.system && <Notice icon="Lock">Rol del sistema: duplícalo para crear un rol personalizado.</Notice>}
        {draft && <div className="row mt"><input className="input" value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} /></div>}
        <div className="table-wrap mt"><table className="t perm-grid"><thead><tr><th>Módulo</th>{PERMS.map(([, l]) => <th key={l}>{l}</th>)}</tr></thead><tbody>
          {MODULE_KEYS.map(m => <tr key={m}><td>{MOD_NAMES[m] ?? m}</td>{PERMS.map(([p]) => <td key={p}><input type="checkbox" aria-label={`${m} ${p}`} disabled={!editable} checked={(role.perms[m] ?? '').includes(p)} onChange={() => flip(m, p)} /></td>)}</tr>)}
        </tbody></table></div>
        {draft && <div className="row mt" style={{ justifyContent: 'flex-end' }}><Btn onClick={() => { setDraft(null); setRid(d.roles[0].id); }}>Descartar</Btn><Btn kind="primary" onClick={() => { dispatch({ t: 'role.upsert', role: draft }); setRid(draft.id); setDraft(null); toast('Rol guardado'); }}>Guardar rol</Btn></div>}
        <p className="faint xs mt">Usa «Ver la demo como» en la barra lateral para comprobar qué ve cada rol.</p>
      </Panel>
      {staff && (
        <Modal title={staff.name || 'Nuevo colaborador'} onClose={() => setStaff(null)} footer={<><Btn onClick={() => setStaff(null)}>Cancelar</Btn><Btn kind="primary" disabled={!staff.name.trim()} onClick={() => { dispatch({ t: 'staff.upsert', s: staff }); toast('Colaborador guardado'); setStaff(null); }}>Guardar</Btn></>}>
          <div className="form">
            <Field label="Nombre" full><input className="input" value={staff.name} onChange={e => setStaff({ ...staff, name: e.target.value })} /></Field>
            <Field label="Rol"><select className="select" value={staff.roleId} onChange={e => setStaff({ ...staff, roleId: e.target.value })}>{d.roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
            <Field label="Sucursal"><select className="select" value={staff.branchId} onChange={e => setStaff({ ...staff, branchId: e.target.value })}>{d.branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
            <Field label="Atiende clientes" full><label className="row small"><input type="checkbox" checked={staff.serves} onChange={e => setStaff({ ...staff, serves: e.target.checked })} />Aparece en agendas, rankings y comisiones</label></Field>
            <Field label="Estado" full><label className="row small"><input type="checkbox" checked={staff.active} onChange={e => setStaff({ ...staff, active: e.target.checked })} />Activo</label></Field>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ---------------- Módulos ----------------
function Modules() {
  const d = useData(); const can = useCan(); const dispatch = useStore(s => s.dispatch);
  return (
    <>
      <p className="faint small" style={{ marginTop: 0 }}>Cada empresa activa sólo lo que necesita. Desactivar un módulo lo oculta del menú y detiene sus automatizaciones; los datos se conservan.</p>
      <div className="grid g3">
        {Object.entries(MODULE_LABELS).map(([k, [l, desc]]) => (
          <div className="panel" key={k} style={{ padding: 14 }}>
            <div className="row between"><b>{l}</b><Toggle on={!!d.modules[k]} onChange={() => { if (!can('configuracion', 'e')) return toast('Tu rol no puede cambiar módulos'); dispatch({ t: 'module.toggle', key: k }); }} /></div>
            <div className="faint small mt-s">{desc}</div>
          </div>
        ))}
      </div>
    </>
  );
}

// ---------------- Reportes ----------------
function Reports() {
  const c = useCtx(); const L = useLookup(); const can = useCan(); const cfg = useCfg();
  const reports: { id: string; name: string; desc: string; run: () => void }[] = [
    { id: 'ing', name: 'Ingresos del período', desc: 'Detalle con método, origen, conciliación y estado.', run: () => downloadCsv('reporte-ingresos.csv', ['Fecha', 'Concepto', 'Cliente', 'Total', 'Pagado', 'Método', 'Origen', 'Responsable', 'Sucursal', 'Conciliación', 'Estado'], c.d.incomes.filter(i => c.bOk(i.branchId) && c.inR(i.date)).map(i => [dateTime(i.date), i.concept, L.client.get(i.clientId)?.name, i.total, i.paid, i.method, i.origin, L.staff.get(i.ownerId)?.name, L.branch.get(i.branchId)?.name, i.reconciliation, i.status])) },
    { id: 'gas', name: 'Gastos del período', desc: 'Por categoría, proveedor y sucursal.', run: () => downloadCsv('reporte-gastos.csv', ['Fecha', 'Categoría', 'Concepto', 'Proveedor', 'Valor', 'Sucursal', 'Estado'], c.expensesIn().map(e => [dateShort(e.date), e.category, e.concept, e.supplier, e.amount, L.branch.get(e.branchId)?.name, e.status])) },
    { id: 'com', name: 'Comisiones del período', desc: 'Con la regla y versión aplicada a cada comisión.', run: () => downloadCsv('reporte-comisiones.csv', ['Fecha', 'Colaborador', 'Regla', 'Versión', 'Base', 'Comisión', 'Estado'], c.commissionsIn().map(x => [dateShort(x.createdAt), L.staff.get(x.staffId)?.name, x.rule.name, x.rule.version, x.base, x.amount, x.status])) },
    { id: 'ops', name: `${cfg.terms.bookings} / operaciones`, desc: 'Operaciones del período con estado, origen y responsable.', run: () => downloadCsv('reporte-operaciones.csv', ['Fecha', 'Cliente', 'Estado', 'Valor', 'Origen', 'Responsable', 'Sucursal'], c.opsIn().map(o => [dateTime(o.date), L.client.get(o.clientId)?.name, o.status, o.value, o.origin, L.staff.get(o.ownerId)?.name, L.branch.get(o.branchId)?.name])) },
    { id: 'cli', name: 'Clientes nuevos', desc: 'Contactos creados en el período con canal y etapa.', run: () => downloadCsv('reporte-clientes.csv', ['Creado', 'Nombre', 'Teléfono', 'Canal', 'Etapa', 'Consentimiento'], c.leadsIn().map(x => [dateShort(x.createdAt), x.name, x.phone, x.channel, x.stage, x.consent ? 'Sí' : 'No'])) },
    { id: 'aud', name: 'Auditoría', desc: 'Historial completo de cambios.', run: () => downloadCsv('reporte-auditoria.csv', ['Fecha', 'Usuario', 'Módulo', 'Acción', 'Detalle'], c.d.audit.map(a => [dateTime(a.at), a.user, a.module, a.action, a.detail])) },
  ];
  return (
    <>
      <p className="faint small" style={{ marginTop: 0 }}>Los reportes respetan el período y la sucursal seleccionados arriba. Se exportan en CSV, que abre directamente en Excel.</p>
      <div className="grid g3">
        {reports.map(r => <div className="panel" key={r.id} style={{ padding: 14 }}><b>{r.name}</b><div className="faint small mt-s">{r.desc}</div><div className="mt"><Btn size="sm" icon="Download" disabled={!can('reportes', 'x') && !can('finanzas', 'x')} onClick={() => { r.run(); toast('Archivo CSV generado'); }}>Exportar CSV</Btn></div></div>)}
      </div>
    </>
  );
}

// ---------------- Auditoría ----------------
function Audit() {
  const d = useData(); const [mod, setMod] = useState('all');
  const mods = [...new Set(d.audit.map(a => a.module))];
  const rows = d.audit.filter(a => mod === 'all' || a.module === mod).slice().sort((a, b) => b.at.localeCompare(a.at));
  return (
    <Panel flush title={`Registro de auditoría · ${n(rows.length)}`} actions={<select className="select" style={{ width: 200 }} value={mod} onChange={e => setMod(e.target.value)} aria-label="Módulo"><option value="all">Todos los módulos</option>{mods.map(m => <option key={m}>{m}</option>)}</select>}>
      <Table rows={rows} pageSize={15} cols={[
        { h: 'Fecha', c: a => <span className="faint">{dateTime(a.at)}</span> }, { h: 'Usuario', c: a => a.user }, { h: 'Módulo', c: a => <Badge tone="outline">{a.module}</Badge> },
        { h: 'Acción', c: a => a.action }, { h: 'Detalle', c: a => <span className="faint">{a.detail}</span> },
      ]} />
    </Panel>
  );
}
