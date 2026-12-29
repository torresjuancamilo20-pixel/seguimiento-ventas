import { useMemo, useState } from 'react';
import { useCan, useCfg, useCtx, useData } from '../core/hooks';
import { useStore } from '../core/store';
import type { Kpi } from '../core/metrics';
import type { PaymentMethod, PedroConfig } from '../core/types';
import { Avatar, Badge, Btn, Field, Icon, KpiGrid, Notice, PageHead, Panel, Tabs, Toggle, toast } from '../components/ui';
import { dateTime, n, pct, relative } from '../core/format';

type Tab = 'centro' | 'conocimiento' | 'reglas' | 'demo';
const METHODS: PaymentMethod[] = ['Efectivo', 'Transferencia', 'Tarjeta', 'Pasarela'];

export function Pedro() {
  const [tab, setTab] = useState<Tab>('centro');
  const d = useData(); const dispatch = useStore(s => s.dispatch); const can = useCan();
  return (
    <>
      <PageHead eyebrow="Inteligencia artificial" title="Pedro · centro de control" sub="Agente comercial que atiende por WhatsApp, registra cada acción en el CRM y transfiere a una persona cuando corresponde."
        actions={<div className="row"><span className="faint small">{d.pedro.active ? 'Pedro está atendiendo' : 'Pedro está en pausa'}</span><Toggle on={d.pedro.active} onChange={v => { if (!can('pedro', 'e')) return toast('Tu rol no puede modificar a Pedro'); dispatch({ t: 'pedro.update', patch: { active: v } }); toast(v ? 'Pedro activado (demo)' : 'Pedro en pausa: las conversaciones nuevas pasan al equipo'); }} /></div>} />
      <Tabs value={tab} onChange={setTab} options={[['centro', 'Actividad y resultados'], ['conocimiento', 'Conocimiento y FAQ'], ['reglas', 'Reglas, tono y transferencia'], ['demo', 'Conversación de demostración']]} />
      {tab === 'centro' && <Center />}
      {tab === 'conocimiento' && <Knowledge />}
      {tab === 'reglas' && <Rules />}
      {tab === 'demo' && <Demo />}
    </>
  );
}

function Center() {
  const c = useCtx(); const d = c.d; const cfg = useCfg(); const compare = useStore(s => s.compare);
  const stats = useMemo(() => {
    const conv = (r = c.r) => d.conversations.filter(x => c.inR(x.lastAt, r));
    const cur = conv(); const prev = conv(c.p);
    const pedroConv = (l: typeof cur) => l.filter(x => x.handler === 'pedro' || x.messages.some(m => m.from === 'pedro'));
    const ops = c.opsIn(); const opsP = c.opsIn(c.p);
    const byPedro = (l: typeof ops) => l.filter(o => o.origin === 'pedro' && o.status !== 'cancel');
    const value = (l: typeof ops) => l.filter(o => o.status === 'done').reduce((s, o) => s + o.value, 0);
    const transfers = (l: typeof cur) => l.filter(x => x.status === 'transferida').length;
    // tiempo de respuesta: diferencia entre mensaje del cliente y la siguiente respuesta de Pedro
    const gaps: number[] = [];
    for (const x of cur) for (let i = 0; i < x.messages.length - 1; i++) if (x.messages[i].from === 'cliente' && x.messages[i + 1].from === 'pedro') gaps.push((new Date(x.messages[i + 1].at).getTime() - new Date(x.messages[i].at).getTime()) / 1000);
    const avg = gaps.length ? gaps.reduce((s, g) => s + g, 0) / gaps.length : 0;
    const pc = pedroConv(cur);
    const attributed = byPedro(ops);
    const clients = new Set([...pc.map(x => x.clientId), ...attributed.map(o => o.clientId)]);
    const share = (l: typeof ops) => { const all = l.filter(o => o.status !== 'cancel').length; return all ? byPedro(l).length / all : 0; };
    return { cur, prev, pc, pcP: pedroConv(prev), clients, attributed, attributedP: byPedro(opsP), val: value(byPedro(ops)), valP: value(byPedro(opsP)), tr: transfers(cur), trP: transfers(prev), avg, share: share(ops), shareP: share(opsP), gaps: gaps.length };
  }, [c, d]);
  const term = d.industry === 'restaurants' ? 'Pedidos' : d.industry === 'construction' ? 'Separaciones' : d.industry === 'digital-business' ? 'Ventas' : cfg.terms.bookings;
  const kpis: Kpi[] = [
    { id: 'cl', label: 'Clientes atendidos', value: stats.clients.size, fmt: 'n', def: 'Clientes distintos con una operación creada por Pedro o una conversación atendida por Pedro en el período.' },
    { id: 'a', label: `${term} atribuidas a Pedro`, value: stats.attributed.length, prev: stats.attributedP.length, fmt: 'n', def: 'Operaciones no canceladas cuyo origen registrado es Pedro.' },
    { id: 'v', label: 'Ingresos atribuidos', value: stats.val, prev: stats.valP, fmt: 'money', def: 'Valor de operaciones completadas con origen Pedro.' },
    { id: 'sh', label: 'Participación de Pedro', value: stats.share, prev: stats.shareP, fmt: 'pct', def: 'Operaciones no canceladas con origen Pedro ÷ total de operaciones no canceladas del período.' },
    { id: 'c', label: 'Conversaciones atendidas', value: stats.pc.length, prev: stats.pcP.length, fmt: 'n', def: 'Conversaciones de la bandeja de la demo con actividad en el período en las que respondió Pedro (muestra de conversaciones cargada en el prototipo).' },
    { id: 't', label: 'Transferidas a una persona', value: stats.tr, prev: stats.trP, fmt: 'n', def: 'Conversaciones que Pedro pasó al equipo humano según las reglas de transferencia.', invert: true },
    { id: 'r', label: 'Tiempo medio de respuesta', value: Math.round(stats.avg / 6) / 10, fmt: 'min', def: `Promedio entre un mensaje del cliente y la respuesta de Pedro (${n(stats.gaps)} respuestas medidas en la demo).`, invert: true },
    { id: 'ai', label: 'Créditos IA usados', value: d.aiCredits.used, fmt: 'n', def: `Consumo del mes sobre ${n(d.aiCredits.included)} créditos incluidos en el plan de la demo.` },
  ];
  const used = d.aiCredits.used / d.aiCredits.included;
  return (
    <>
      <KpiGrid kpis={kpis} compare={compare} />
      <div className="grid g-21 mt">
        <Panel title="Actividad reciente" desc="Cada acción queda registrada en la ficha del cliente">
          <div className="col" style={{ gap: 0 }}>
            {d.pedroLog.slice(0, 16).map((a, i) => (
              <div className="list-row" key={i}><Avatar name="Pedro" size="sm" pedro /><div style={{ flex: 1 }}>{a.text}</div><Badge tone="outline">{a.kind}</Badge><span className="faint xs" style={{ width: 80, textAlign: 'right' }}>{relative(a.at)}</span></div>
            ))}
          </div>
        </Panel>
        <div className="col" style={{ gap: 14 }}>
          <Panel title="Estado del agente">
            <div className="col" style={{ gap: 10 }}>
              <Row l="Estado" v={d.pedro.active ? <Badge tone="ok">Activo</Badge> : <Badge tone="warn">En pausa</Badge>} />
              <Row l="Canal" v="WhatsApp Business API" />
              <Row l="Horario" v={d.pedro.hours} />
              <Row l="Conversaciones abiertas" v={n(d.conversations.filter(x => x.status === 'abierta').length)} />
              <div><div className="row between small"><span className="faint">Créditos IA del mes</span><span>{pct(used, 0)}</span></div><div className="bar mt-s"><i style={{ width: `${Math.min(100, used * 100)}%` }} /></div><div className="faint xs mt-s">{n(d.aiCredits.used)} de {n(d.aiCredits.included)}</div></div>
            </div>
          </Panel>
          <Panel title="Últimas transferencias">
            {stats.cur.filter(x => x.status === 'transferida').slice(0, 5).map(x => <div className="list-row small" key={x.id}><Icon name="UserRound" size={14} /><span style={{ flex: 1 }}>{x.outcome ?? 'Transferida al equipo'}</span><span className="faint xs">{relative(x.lastAt)}</span></div>)}
            {!stats.tr && <div className="faint small">Sin transferencias en el período.</div>}
          </Panel>
        </div>
      </div>
    </>
  );
}
function Row({ l, v }: { l: string; v: React.ReactNode }) { return <div className="row between small"><span className="faint">{l}</span><span>{v}</span></div>; }

function useEditable() {
  const d = useData(); const dispatch = useStore(s => s.dispatch); const can = useCan();
  const [f, setF] = useState<PedroConfig>(() => JSON.parse(JSON.stringify(d.pedro)));
  const save = () => { if (!can('pedro', 'e')) return toast('Tu rol no puede modificar a Pedro'); dispatch({ t: 'pedro.update', patch: f }); toast('Configuración de Pedro guardada'); };
  return { f, setF, save, dirty: JSON.stringify(f) !== JSON.stringify(d.pedro) };
}

function ListEditor({ items, onChange, placeholder }: { items: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const [v, setV] = useState('');
  return (
    <div className="col" style={{ gap: 6 }}>
      {items.map((it, i) => <div className="list-row small" key={i}><Icon name="Check" size={13} /><span style={{ flex: 1 }}>{it}</span><button className="icon-btn" aria-label="Quitar" onClick={() => onChange(items.filter((_, k) => k !== i))}><Icon name="X" size={13} /></button></div>)}
      <div className="row"><input className="input" value={v} placeholder={placeholder} onChange={e => setV(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && v.trim()) { onChange([...items, v.trim()]); setV(''); } }} /><Btn size="sm" icon="Plus" disabled={!v.trim()} onClick={() => { onChange([...items, v.trim()]); setV(''); }}>Agregar</Btn></div>
    </div>
  );
}

function Knowledge() {
  const { f, setF, save, dirty } = useEditable(); const d = useData(); const cfg = useCfg();
  const [q, setQ] = useState(''); const [a, setA] = useState('');
  return (
    <div className="grid g2">
      <Panel title="Base de conocimiento" desc="Información que Pedro usa para responder">
        <ListEditor items={f.knowledge} onChange={v => setF({ ...f, knowledge: v })} placeholder="Ej. Parqueadero gratuito para clientes" />
        <div className="mt"><Notice icon="Link">Precios y {cfg.terms.services.toLowerCase()} se leen del catálogo ({n(d.catalog.filter(x => x.active).length)} activos). Pedro no comunica precios que no estén registrados.</Notice></div>
      </Panel>
      <Panel title="Preguntas frecuentes">
        <div className="col" style={{ gap: 8 }}>
          {f.faqs.map((x, i) => <div key={i} className="panel" style={{ padding: 10 }}><div className="row between"><b className="small">{x.q}</b><button className="icon-btn" aria-label="Quitar" onClick={() => setF({ ...f, faqs: f.faqs.filter((_, k) => k !== i) })}><Icon name="X" size={13} /></button></div><div className="faint small mt-s">{x.a}</div></div>)}
          <input className="input" placeholder="Pregunta" value={q} onChange={e => setQ(e.target.value)} />
          <textarea className="input" placeholder="Respuesta aprobada" value={a} onChange={e => setA(e.target.value)} />
          <div><Btn size="sm" icon="Plus" disabled={!q.trim() || !a.trim()} onClick={() => { setF({ ...f, faqs: [...f.faqs, { q, a }] }); setQ(''); setA(''); }}>Agregar pregunta</Btn></div>
        </div>
      </Panel>
      <Panel title="Promociones vigentes que Pedro puede comunicar" desc="Sólo promociones autorizadas por la empresa">
        <ListEditor items={f.promos} onChange={v => setF({ ...f, promos: v })} placeholder="Ej. Martes 2–4 p. m.: 15 % en canchas de pádel" />
      </Panel>
      <Panel title="Horario de atención y métodos de pago">
        <div className="form">
          <Field label="Horario" full><input className="input" value={f.hours} onChange={e => setF({ ...f, hours: e.target.value })} /></Field>
          <Field label="Métodos de pago que ofrece" full>
            <div className="row wrap">{METHODS.map(m => <button key={m} className={`chip ${f.paymentMethods.includes(m) ? 'on' : ''}`} onClick={() => setF({ ...f, paymentMethods: f.paymentMethods.includes(m) ? f.paymentMethods.filter(x => x !== m) : [...f.paymentMethods, m] })}>{m}</button>)}</div>
          </Field>
        </div>
        <div className="mt"><Notice icon="ShieldCheck" tone="warn">Un comprobante de transferencia enviado por el cliente deja el pago en "pendiente de verificación" hasta conciliación bancaria, confirmación de pasarela o aprobación de caja.</Notice></div>
      </Panel>
      <div className="row" style={{ gridColumn: '1 / -1', justifyContent: 'flex-end' }}><Btn kind="primary" disabled={!dirty} onClick={save}>Guardar cambios</Btn></div>
    </div>
  );
}

function Rules() {
  const { f, setF, save, dirty } = useEditable(); const d = useData();
  return (
    <div className="grid g2">
      <Panel title="Tono y personalidad">
        <div className="form">
          <Field label="Tono" full><select className="select" value={f.tone} onChange={e => setF({ ...f, tone: e.target.value })}>{[f.tone, 'Cercano y profesional', 'Formal', 'Breve y directo'].filter((x, i, a) => a.indexOf(x) === i).map(x => <option key={x}>{x}</option>)}</select></Field>
          <Field label="Personalidad" full><textarea className="input" value={f.personality} onChange={e => setF({ ...f, personality: e.target.value })} /></Field>
          <Field label="Política de cancelación" full><textarea className="input" value={f.cancellation} onChange={e => setF({ ...f, cancellation: e.target.value })} /></Field>
        </div>
      </Panel>
      <Panel title="Reglas de comportamiento"><ListEditor items={f.rules} onChange={v => setF({ ...f, rules: v })} placeholder="Ej. Nunca confirmar disponibilidad sin consultar la agenda" /></Panel>
      <Panel title="Transferencia a una persona" desc="Pedro pasa la conversación al equipo en estos casos">
        <ListEditor items={f.handoff} onChange={v => setF({ ...f, handoff: v })} placeholder="Ej. El cliente pide hablar con una persona" />
      </Panel>
      <Panel title="Límites de seguridad">
        <div className="col small" style={{ gap: 8 }}>
          {d.industry === 'beauty-health' && <Notice icon="Stethoscope" tone="warn">En salud, Pedro no emite diagnósticos, no prescribe tratamientos ni sustituye al profesional. No se guardan historias clínicas en el CRM comercial: las preguntas clínicas se transfieren al profesional.</Notice>}
          <div className="row"><Icon name="Check" size={13} />Respeta consentimiento y bajas de suscripción.</div>
          <div className="row"><Icon name="Check" size={13} />No ofrece descuentos ni condiciones fuera de las promociones autorizadas.</div>
          <div className="row"><Icon name="Check" size={13} />No marca pagos como confirmados por recibir una imagen.</div>
          <div className="row"><Icon name="Check" size={13} />Toda acción queda en la auditoría y en la ficha del cliente.</div>
        </div>
      </Panel>
      <div className="row" style={{ gridColumn: '1 / -1', justifyContent: 'flex-end' }}><Btn kind="primary" disabled={!dirty} onClick={save}>Guardar cambios</Btn></div>
    </div>
  );
}

function Demo() {
  const cfg = useCfg(); const scripts = [cfg.script, ...cfg.extraScripts];
  const [k, setK] = useState(0); const s = scripts[k];
  const base = new Date(); base.setHours(10, 2, 0, 0);
  return (
    <div className="grid g-21">
      <Panel title={s.title} desc={`Conversación de demostración con datos ficticios · cliente: ${s.client}`} actions={scripts.length > 1 && <select className="select" value={k} onChange={e => setK(+e.target.value)} aria-label="Guion">{scripts.map((x, i) => <option key={i} value={i}>{x.title}</option>)}</select>}>
        <div className="chat">
          <div className="msg-sys">Demostración identificada como tal · no es una conversación real</div>
          {s.lines.map((l, i) => l.from === 'sistema' ? <div key={i} className="msg-sys">{l.text}</div> : (
            <div key={i} style={{ display: 'contents' }}>
              <div className={`msg ${l.from}`}><div className="who">{l.from === 'cliente' ? s.client : l.from === 'pedro' ? 'Pedro' : 'Asesor'}</div>{l.text}<div className="at">{dateTime(new Date(base.getTime() + i * 40000).toISOString()).split(' ').slice(-2).join(' ')}</div></div>
              {l.action && <div className="msg-action"><Icon name="Zap" size={11} />{l.action}</div>}
            </div>
          ))}
        </div>
      </Panel>
      <Panel title="Qué registra Pedro en el CRM">
        <div className="col small" style={{ gap: 8 }}>
          {s.lines.filter(l => l.action).map((l, i) => <div key={i} className="list-row"><Icon name="CircleCheck" size={14} />{l.action}</div>)}
        </div>
      </Panel>
    </div>
  );
}
