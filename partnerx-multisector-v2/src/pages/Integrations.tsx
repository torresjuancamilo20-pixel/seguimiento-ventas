import { useState } from 'react';
import { useCan, useData } from '../core/hooks';
import { useStore } from '../core/store';
import type { Integration } from '../core/types';
import { Badge, Btn, Drawer, Icon, Notice, PageHead, Seg } from '../components/ui';
import { dateTime, relative } from '../core/format';

const LABEL: Record<Integration['status'], [string, 'ok' | 'warn' | 'bad' | 'info' | 'outline' | undefined]> = {
  conectada: ['Conectada', 'ok'], propuesta: ['Propuesta', 'info'], requiere_implementacion: ['Requiere implementación', 'warn'], desconectada: ['Desconectada', undefined], error: ['Con error', 'bad'],
};

export function Integrations() {
  const d = useData(); const [f, setF] = useState<'all' | 'existing' | 'proposed'>('all'); const [sel, setSel] = useState<string | null>(null);
  const list = d.integrations.filter(i => f === 'all' || (f === 'existing' ? i.existing : !i.existing));
  const it = d.integrations.find(i => i.id === sel);
  return (
    <>
      <PageHead eyebrow="Empresa" title="Centro de integraciones" sub="Conectores con sistemas externos. Sólo WhatsApp Business existe hoy en Partner X; las demás son propuestas sujetas a disponibilidad de API, permisos, acuerdos y validación técnica." />
      <div className="row between" style={{ marginBottom: 14 }}>
        <Seg value={f} onChange={setF} options={[['all', 'Todas'], ['existing', 'Disponibles hoy'], ['proposed', 'Propuestas']]} />
        <span className="faint small">Arquitectura propuesta: un adaptador por proveedor, cola de eventos y reintentos.</span>
      </div>
      <div className="grid g3">
        {list.map(i => (
          <button key={i.id} className="panel int-card" style={{ padding: 16, textAlign: 'left', cursor: 'pointer', color: 'inherit' }} onClick={() => setSel(i.id)}>
            <div className="row between"><div className="row"><Icon name="Plug" size={16} /><b>{i.name}</b></div><Badge tone={LABEL[i.status][1]}>{LABEL[i.status][0]}</Badge></div>
            <div className="faint small">{i.category} · {i.existing ? 'Disponible en Partner X' : 'Propuesta de producto'}</div>
            <div className="small" style={{ color: 'var(--text-2)' }}>{i.note}</div>
            <div className="faint xs">{i.lastSync ? `Última sincronización: ${relative(i.lastSync)}` : 'Sin sincronizaciones'}</div>
          </button>
        ))}
      </div>
      {it && <Detail it={it} onClose={() => setSel(null)} />}
    </>
  );
}

function Detail({ it, onClose }: { it: Integration; onClose: () => void }) {
  const dispatch = useStore(s => s.dispatch); const can = useCan();
  const toggleable = it.existing && (it.status === 'conectada' || it.status === 'desconectada');
  return (
    <Drawer title={it.name} sub={`${it.category} · ${LABEL[it.status][0]}`} onClose={onClose} actions={toggleable && can('integraciones', 'e') ? <Btn kind={it.status === 'conectada' ? 'danger' : 'primary'} onClick={() => dispatch({ t: 'integration.toggle', id: it.id, at: new Date().toISOString() })}>{it.status === 'conectada' ? 'Desconectar (simulado)' : 'Reconectar (simulado)'}</Btn> : undefined}>
      <div className="col" style={{ gap: 16 }}>
        {!it.existing && <Notice tone="warn" icon="FlaskConical">Integración propuesta. No existe hoy ni está certificada: requiere API del proveedor, permisos, acuerdo comercial y validación técnica. En esta fase no se conectan servicios ni se solicitan credenciales.</Notice>}
        <div className="small" style={{ color: 'var(--text-2)' }}>{it.note}</div>
        <Section t="Permisos que se solicitarían">{it.permissions.map(p => <li key={p}>{p}</li>)}</Section>
        <Section t="Datos que se sincronizan">{it.syncs.map(p => <li key={p}>{p}</li>)}</Section>
        <div className="grid g2" style={{ gap: 10 }}>
          <div><div className="faint xs">Última sincronización</div><div className="small">{it.lastSync ? dateTime(it.lastSync) : '—'}</div></div>
          <div><div className="faint xs">Estado</div><div className="small"><Badge tone={LABEL[it.status][1]}>{LABEL[it.status][0]}</Badge></div></div>
        </div>
        <Section t="Historial de errores">{it.errors.length ? it.errors.map((e, k) => <li key={k}>{dateTime(e.at)} · {e.text}</li>) : <li className="faint">Sin errores registrados</li>}</Section>
        <Section t="Configuración">
          <li>Credenciales: {it.existing ? 'gestionadas por FACTECH (no se muestran)' : 'se solicitarán por un canal seguro en la fase de implementación'}</li>
          <li>Reintentos automáticos ante fallos y registro en auditoría</li>
        </Section>
      </div>
    </Drawer>
  );
}
function Section({ t, children }: { t: string; children: React.ReactNode }) { return <div><div className="small" style={{ fontWeight: 600, marginBottom: 6 }}>{t}</div><ul className="small" style={{ margin: 0, paddingLeft: 18, color: 'var(--text-2)', display: 'grid', gap: 4 }}>{children}</ul></div>; }
