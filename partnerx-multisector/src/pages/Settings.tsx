import { useState } from 'react';
import { useCan, useCfg, useData } from '../core/hooks';
import { useStore } from '../core/store';
import { SEGMENT_RULES } from '../core/metrics';
import { Btn, Field, Icon, Notice, PageHead, Panel, toast } from '../components/ui';
import { hourLabel } from '../core/format';

export function Settings() {
  const d = useData(); const cfg = useCfg(); const can = useCan(); const dispatch = useStore(s => s.dispatch); const reset = useStore(s => s.reset);
  const [stages, setStages] = useState([...d.pipeline]); const [nw, setNw] = useState('');
  const [fields, setFields] = useState<string[]>(cfg.id === 'sports' ? ['Nivel de juego', 'Deporte favorito'] : cfg.id === 'beauty-health' ? ['Servicio de interés', 'Profesional preferido'] : cfg.id === 'restaurants' ? ['Dirección frecuente', 'Preferencias'] : ['Programa de interés', 'Ciudad']);
  const [nf, setNf] = useState('');
  const editable = can('configuracion', 'e');
  const move = (i: number, dir: -1 | 1) => { const s = [...stages]; const j = i + dir; if (j < 0 || j >= s.length) return; [s[i], s[j]] = [s[j], s[i]]; setStages(s); };
  const dirty = stages.join('|') !== d.pipeline.join('|');
  return (
    <>
      <PageHead eyebrow="Empresa" title="Configuración" sub={`Parámetros de ${cfg.company}. Cada empresa adapta etapas, campos y reglas sin desarrollo adicional.`} />
      <div className="grid g2">
        <Panel title="Etapas del tablero comercial" desc="Orden en que avanza un cliente">
          <div className="col" style={{ gap: 0 }}>
            {stages.map((s, i) => (
              <div className="list-row small" key={s + i}><span className="faint" style={{ width: 18 }}>{i + 1}</span><input className="input" disabled={!editable} value={s} onChange={e => setStages(stages.map((x, k) => (k === i ? e.target.value : x)))} />
                <button className="icon-btn" aria-label="Subir" onClick={() => move(i, -1)}><Icon name="ChevronUp" size={14} /></button><button className="icon-btn" aria-label="Bajar" onClick={() => move(i, 1)}><Icon name="ChevronDown" size={14} /></button>
                <button className="icon-btn" aria-label="Quitar" disabled={stages.length <= 3 || d.clients.some(c => c.stage === s)} title={d.clients.some(c => c.stage === s) ? 'Hay clientes en esta etapa' : ''} onClick={() => setStages(stages.filter((_, k) => k !== i))}><Icon name="X" size={14} /></button></div>
            ))}
          </div>
          {editable && <div className="row mt"><input className="input" style={{ flex: 1 }} placeholder="Nueva etapa" value={nw} onChange={e => setNw(e.target.value)} /><Btn size="sm" icon="Plus" disabled={!nw.trim()} onClick={() => { setStages([...stages, nw.trim()]); setNw(''); }}>Agregar</Btn></div>}
          <div className="row mt" style={{ justifyContent: 'flex-end' }}><Btn disabled={!dirty} onClick={() => setStages([...d.pipeline])}>Descartar</Btn><Btn kind="primary" disabled={!dirty || stages.some(s => !s.trim())} onClick={() => { dispatch({ t: 'pipeline.set', stages: stages.map(s => s.trim()) }); toast('Etapas guardadas'); }}>Guardar etapas</Btn></div>
          <p className="faint xs">No se puede quitar una etapa con clientes; primero muévelos en el tablero.</p>
        </Panel>
        <Panel title="Campos personalizados del cliente">
          <div className="col" style={{ gap: 0 }}>{fields.map((f, i) => <div className="list-row small" key={f}><Icon name="TextCursorInput" size={14} /><span style={{ flex: 1 }}>{f}</span><span className="faint xs">Texto</span><button className="icon-btn" aria-label="Quitar" onClick={() => setFields(fields.filter((_, k) => k !== i))}><Icon name="X" size={13} /></button></div>)}</div>
          {editable && <div className="row mt"><input className="input" style={{ flex: 1 }} placeholder="Nuevo campo" value={nf} onChange={e => setNf(e.target.value)} /><Btn size="sm" icon="Plus" disabled={!nf.trim()} onClick={() => { setFields([...fields, nf.trim()]); setNf(''); toast('Campo agregado (vista previa)'); }}>Agregar</Btn></div>}
          <div className="mt"><Notice icon="ShieldCheck">{cfg.id === 'beauty-health' ? 'No se crean campos de información clínica en el CRM comercial: la historia clínica vive en el sistema del profesional.' : 'La fecha de cumpleaños es opcional y sólo se registra si el cliente la suministra.'}</Notice></div>
        </Panel>
        <Panel title="Sucursales y horario">
          {d.branches.map(b => <div className="list-row small" key={b.id}><Icon name="MapPin" size={14} /><span style={{ flex: 1 }}>{b.name}</span><span className="faint">{b.city}</span></div>)}
          <div className="grid g2 mt" style={{ gap: 10 }}>
            <Field label="Apertura"><input className="input" disabled value={hourLabel(cfg.hours[0])} /></Field>
            <Field label="Cierre"><input className="input" disabled value={hourLabel(cfg.hours[1])} /></Field>
          </div>
        </Panel>
        <Panel title="Reglas de segmentación" desc="Usadas por clientes, campañas y Pedro">
          <div className="col small" style={{ gap: 8 }}>
            <div className="row between"><span>Cliente VIP</span><span className="faint">{SEGMENT_RULES.vipMin} o más compras</span></div>
            <div className="row between"><span>Cliente inactivo</span><span className="faint">Sin compras en {SEGMENT_RULES.inactiveDays} días</span></div>
            <div className="row between"><span>Cliente nuevo</span><span className="faint">Una compra o creado en los últimos 30 días</span></div>
            <div className="row between"><span>Seguimientos automáticos</span><span className="faint">24 h · 3 días · 7 días · 1 mes</span></div>
          </div>
        </Panel>
        <Panel title="Datos de la demostración">
          <p className="small faint" style={{ marginTop: 0 }}>Los cambios se guardan sólo en este navegador. Restablecer vuelve a los datos ficticios iniciales de {cfg.company}.</p>
          <Btn kind="danger" icon="RotateCcw" onClick={() => { if (confirm('¿Restablecer los datos de esta demostración?')) { reset(); toast('Demostración restablecida'); } }}>Restablecer demostración</Btn>
        </Panel>
      </div>
    </>
  );
}
