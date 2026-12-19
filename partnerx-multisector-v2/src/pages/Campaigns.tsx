import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCan, useCfg, useData } from '../core/hooks';
import { useStore } from '../core/store';
import { campaignAudience, campaignResults } from '../core/metrics';
import type { Campaign } from '../core/types';
import { Badge, Btn, Field, Icon, Modal, Notice, PageHead, Panel, Status, Table, toast } from '../components/ui';
import { addDays, dateShort, money, n, pct } from '../core/format';

const OBJECTIVES = ['Aumentar ocupación', 'Recuperar clientes', 'Fidelización', 'Recuperar ventas', 'Lanzamiento', 'Recompra'];

export function Campaigns() {
  const d = useData(); const cfg = useCfg(); const can = useCan();
  const [params, setParams] = useSearchParams();
  const [edit, setEdit] = useState<Campaign | null>(null);
  const rows = useMemo(() => d.campaigns.map(c => ({ c, aud: campaignAudience(d, c.segment).length, res: campaignResults(d, c) })), [d]);
  const isNew = params.get('new') === '1';
  const blank = (): Campaign => ({ id: `cp_${Date.now()}`, name: '', segment: cfg.segments[0], objective: OBJECTIVES[0], channel: 'WhatsApp', message: 'Hola {nombre}, ', startDate: addDays(new Date(), 1).toISOString().slice(0, 10), endDate: addDays(new Date(), 8).toISOString().slice(0, 10), sendTime: '10:00', promo: { type: 'porcentaje', value: 10, label: '' }, status: 'borrador', audience: 0 });
  const totals = rows.filter(r => r.res).reduce((s, r) => ({ sent: s.sent + r.res!.sent, conv: s.conv + r.res!.conversions, rev: s.rev + r.res!.revenue }), { sent: 0, conv: 0, rev: 0 });
  return (
    <>
      <PageHead eyebrow="Crecimiento" title="Campañas y fidelización" sub="Campañas segmentadas con promociones autorizadas. Sólo se incluyen clientes con consentimiento; las bajas de suscripción se excluyen automáticamente."
        actions={can('campanas', 'c') && <Btn kind="primary" icon="Plus" onClick={() => setEdit(blank())}>Nueva campaña</Btn>} />
      <div className="grid g4 stats" style={{ marginBottom: 18 }}>
        <Mini l="Campañas activas o programadas" v={n(d.campaigns.filter(c => c.status === 'activa' || c.status === 'programada').length)} />
        <Mini l="Mensajes enviados (demo)" v={n(totals.sent)} />
        <Mini l="Conversiones atribuidas" v={n(totals.conv)} />
        <Mini l="Ingresos atribuidos" v={money(totals.rev)} />
      </div>
      <Panel flush>
        <Table rows={rows} pageSize={10} onRow={r => setEdit(r.c)} cols={[
          { h: 'Campaña', c: r => <div><div>{r.c.name}</div><div className="faint xs">{r.c.objective} · {r.c.channel}</div></div> },
          { h: 'Segmento', c: r => <Badge tone="outline">{r.c.segment}</Badge> },
          { h: 'Vigencia', c: r => <span className="faint">{dateShort(r.c.startDate + 'T12:00')} – {dateShort(r.c.endDate + 'T12:00')}</span> },
          { h: 'Promoción', c: r => <span className="faint">{r.c.promo.label || '—'}</span> },
          { h: 'Audiencia', c: r => n(r.aud), num: true },
          { h: 'Enviados', c: r => (r.res ? n(r.res.sent) : '—'), num: true },
          { h: 'Respuestas', c: r => (r.res ? n(r.res.replies) : '—'), num: true },
          { h: 'Conversiones', c: r => (r.res ? `${n(r.res.conversions)} · ${pct(r.res.sent ? r.res.conversions / r.res.sent : 0, 0)}` : '—'), num: true },
          { h: 'Ingresos atribuidos', c: r => (r.res ? money(r.res.revenue) : '—'), num: true },
          { h: 'Estado', c: r => <Status s={r.c.status} /> },
        ]} />
      </Panel>
      <p className="faint xs mt">Audiencia y conversiones calculadas con los registros de la demo: conversión = cliente del segmento con un ingreso durante la vigencia + 7 días. Entregados (96 %) y respuestas (24 %) son supuestos de demostración, no mediciones reales. No se envían mensajes.</p>
      {(edit || isNew) && <CampaignForm init={edit ?? blank()} onClose={() => { setEdit(null); if (isNew) setParams({}); }} />}
    </>
  );
}

function Mini({ l, v }: { l: string; v: string }) { return <div className="panel" style={{ padding: 14 }}><div className="faint small">{l}</div><div style={{ fontSize: 20, fontWeight: 300 }} className="num">{v}</div></div>; }

function CampaignForm({ init, onClose }: { init: Campaign; onClose: () => void }) {
  const d = useData(); const cfg = useCfg(); const dispatch = useStore(s => s.dispatch); const can = useCan();
  const [f, setF] = useState<Campaign>({ ...init, promo: { ...init.promo } });
  const aud = useMemo(() => campaignAudience(d, f.segment), [d, f.segment]);
  const excluded = d.clients.filter(c => !c.consent).length;
  const locked = init.status === 'finalizada';
  const label = f.promo.type === 'porcentaje' ? `${f.promo.value} % de descuento` : f.promo.type === 'fijo' ? `${money(f.promo.value)} de descuento` : f.promo.type === 'beneficio' ? f.promo.label || 'Beneficio' : 'Sin promoción';
  const valid = f.name.trim().length > 3 && f.message.trim().length > 10 && f.startDate <= f.endDate;
  const save = (status: Campaign['status']) => { dispatch({ t: 'campaign.upsert', c: { ...f, status, audience: aud.length, promo: { ...f.promo, label } } }); toast(status === 'programada' ? 'Campaña programada (simulada: no se enviará ningún mensaje)' : 'Borrador guardado'); onClose(); };
  const preview = f.message.replace('{nombre}', aud[0]?.name.split(' ')[0] ?? 'Laura');
  return (
    <Modal wide title={init.name ? init.name : 'Nueva campaña'} onClose={onClose} footer={locked ? <Btn onClick={onClose}>Cerrar</Btn> : <><Btn onClick={onClose}>Cancelar</Btn><Btn disabled={!valid || !can('campanas', 'c')} onClick={() => save('borrador')}>Guardar borrador</Btn><Btn kind="primary" disabled={!valid || !can('campanas', 'a') && !can('campanas', 'c')} onClick={() => save('programada')}>Programar</Btn></>}>
      <div className="grid g-21" style={{ gap: 18 }}>
        <div className="form">
          <Field label="Nombre" full><input className="input" disabled={locked} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Audiencia (segmento)"><select className="select" disabled={locked} value={f.segment} onChange={e => setF({ ...f, segment: e.target.value })}>{cfg.segments.map(s => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Objetivo"><select className="select" disabled={locked} value={f.objective} onChange={e => setF({ ...f, objective: e.target.value })}>{OBJECTIVES.map(o => <option key={o}>{o}</option>)}</select></Field>
          <Field label="Canal"><select className="select" disabled={locked} value={f.channel} onChange={e => setF({ ...f, channel: e.target.value as Campaign['channel'] })}><option>WhatsApp</option><option>Instagram</option><option>Correo</option></select></Field>
          <Field label="Hora de envío"><input className="input" type="time" disabled={locked} value={f.sendTime} onChange={e => setF({ ...f, sendTime: e.target.value })} /></Field>
          <Field label="Inicio"><input className="input" type="date" disabled={locked} value={f.startDate} onChange={e => setF({ ...f, startDate: e.target.value })} /></Field>
          <Field label="Fin de vigencia"><input className="input" type="date" disabled={locked} value={f.endDate} onChange={e => setF({ ...f, endDate: e.target.value })} /></Field>
          <Field label="Tipo de promoción"><select className="select" disabled={locked} value={f.promo.type} onChange={e => setF({ ...f, promo: { ...f.promo, type: e.target.value as Campaign['promo']['type'] } })}><option value="porcentaje">Porcentaje</option><option value="fijo">Valor fijo</option><option value="beneficio">Beneficio / programa de fidelización</option><option value="ninguna">Sin promoción</option></select></Field>
          {f.promo.type === 'beneficio' ? <Field label="Beneficio"><input className="input" disabled={locked} value={f.promo.label} onChange={e => setF({ ...f, promo: { ...f.promo, label: e.target.value } })} placeholder="Ej. bebida de cortesía" /></Field>
            : f.promo.type !== 'ninguna' ? <Field label={f.promo.type === 'porcentaje' ? 'Porcentaje' : 'Valor (COP)'}><input className="input" type="number" disabled={locked} value={f.promo.value} onChange={e => setF({ ...f, promo: { ...f.promo, value: +e.target.value } })} /></Field> : <span />}
          <Field label="Mensaje" full help="Variables: {nombre}. Pedro sólo comunica promociones guardadas aquí."><textarea className="input" disabled={locked} value={f.message} onChange={e => setF({ ...f, message: e.target.value })} /></Field>
        </div>
        <div className="col" style={{ gap: 12 }}>
          <div className="panel" style={{ padding: 14 }}><div className="faint small">Audiencia estimada</div><div style={{ fontSize: 24, fontWeight: 300 }}>{n(aud.length)}</div><div className="faint xs">{n(excluded)} clientes excluidos por no aceptar mensajes comerciales</div></div>
          <div className="chat" style={{ minHeight: 0 }}><div className="msg pedro"><div className="who">Vista previa · {f.channel}</div>{preview}{f.promo.type !== 'ninguna' ? `\n\n${label}. Válido hasta el ${dateShort(f.endDate + 'T12:00')}.` : ''}<div className="at">{f.sendTime}</div></div></div>
          <Notice icon="ShieldCheck">Se respetan consentimiento, bajas de suscripción y plantillas aprobadas por WhatsApp. En el prototipo no se envía ningún mensaje.</Notice>
          {f.segment.toLowerCase().includes('cumplea') && <Notice icon="Cake">Sólo clientes que suministraron voluntariamente su fecha de nacimiento.</Notice>}
          <div className="faint xs row"><Icon name="Info" size={12} />Ejemplos de segmentación disponibles: nuevos, recurrentes, VIP, inactivos, cumpleaños, abandonos, frecuencia, última interacción, servicio de interés y sucursal.</div>
        </div>
      </div>
    </Modal>
  );
}
