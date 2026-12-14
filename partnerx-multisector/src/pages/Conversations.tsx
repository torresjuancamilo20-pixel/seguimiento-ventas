import { useMemo, useState } from 'react';
import { useCfg, useData, useLookup } from '../core/hooks';
import { useStore } from '../core/store';
import type { Conversation } from '../core/types';
import { Avatar, Badge, Btn, Icon, Notice, PageHead, Panel, Seg, toast } from '../components/ui';
import { relative, time } from '../core/format';
import { ClientDrawer } from './Clients';

export function Conversations() {
  const d = useData(); const L = useLookup(); const cfg = useCfg(); const dispatch = useStore(s => s.dispatch);
  const [filter, setFilter] = useState<'todas' | 'pedro' | 'humano' | 'transferida'>('todas');
  const list = useMemo(() => d.conversations.filter(c => filter === 'todas' || (filter === 'transferida' ? c.status === 'transferida' : c.handler === filter)), [d, filter]);
  const [sel, setSel] = useState<string | null>(list[0]?.id ?? null);
  const [showClient, setShowClient] = useState(false);
  const conv = d.conversations.find(c => c.id === sel) ?? list[0];
  const client = conv ? L.client.get(conv.clientId) : undefined;
  return (
    <>
      <PageHead eyebrow={cfg.id === 'digital-business' ? 'WhatsApp' : 'Gestión comercial'} title="Conversaciones" sub="Bandeja unificada. Pedro atiende, registra cada acción en el CRM y transfiere a una persona cuando se cumple una condición configurada." actions={<Seg value={filter} onChange={setFilter} options={[['todas', 'Todas'], ['pedro', 'Pedro'], ['humano', 'Asesores'], ['transferida', 'Transferidas']]} />} />
      <div className="grid g-12" style={{ gridTemplateColumns: 'minmax(260px, 340px) minmax(0, 1fr)' }}>
        <Panel flush>
          <div style={{ maxHeight: 'calc(100vh - 250px)', overflow: 'auto' }}>
            {list.map(c => <ConvRow key={c.id} c={c} on={c.id === conv?.id} onClick={() => setSel(c.id)} name={L.client.get(c.clientId)?.name ?? ''} />)}
          </div>
        </Panel>
        {conv && client ? (
          <Panel title={<span className="row"><Avatar name={client.name} size="sm" />{client.name}<Badge tone="outline">{conv.channel}</Badge>{conv.scripted && <Badge tone="orange">Conversación ilustrativa</Badge>}</span>}
            desc={conv.outcome ?? `${conv.handler === 'pedro' ? 'Atendida por Pedro' : 'Atendida por asesor'} · ${client.stage}`}
            actions={<><Btn size="sm" icon="Users" onClick={() => setShowClient(true)}>Ficha</Btn>{conv.handler === 'pedro' && conv.status !== 'transferida' && <Btn size="sm" onClick={() => { dispatch({ t: 'client.update', id: client.id, patch: { ownerId: d.staff.find(s => s.serves)!.id } }); toast('Conversación tomada por un asesor (simulado)'); }}>Tomar conversación</Btn>}</>}>
            <div className="chat">
              {conv.messages.map((m, i) => m.from === 'sistema'
                ? <div className="msg-sys" key={i}><Icon name="Clock" size={12} /> {m.text}</div>
                : <div key={i} style={{ display: 'contents' }}>
                    <div className={`msg ${m.from}`}><div className="who">{m.from === 'pedro' ? 'Pedro · IA' : m.from === 'agente' ? 'Asesor' : client.name.split(' ')[0]}</div>{m.text}<div className="at">{time(m.at)}</div></div>
                    {m.action && <div className="msg-action"><Icon name="CircleCheck" size={12} />Registrado en el CRM: {m.action}</div>}
                  </div>)}
            </div>
            <div className="row mt" style={{ flexWrap: 'nowrap' }}>
              <input className="input" disabled placeholder="Responder (deshabilitado en la demo: no se envían mensajes reales)" />
              <Btn icon="Send" disabled title="Enviar" />
            </div>
            <div className="mt"><Notice>Conversación con datos ficticios. En producción, Pedro sólo ejecuta acciones con efecto real (reservas, cobros, campañas) cuando la integración y los permisos están configurados.</Notice></div>
          </Panel>
        ) : <Panel><div className="empty">Sin conversaciones para este filtro.</div></Panel>}
      </div>
      {showClient && client && <ClientDrawer client={client} onClose={() => setShowClient(false)} />}
    </>
  );
}

function ConvRow({ c, on, onClick, name }: { c: Conversation; on: boolean; onClick: () => void; name: string }) {
  const last = c.messages[c.messages.length - 1];
  return (
    <button onClick={onClick} style={{ display: 'flex', gap: 10, width: '100%', padding: '11px 14px', border: 0, borderBottom: '1px solid var(--border)', background: on ? 'var(--surface-2)' : 'transparent', cursor: 'pointer', textAlign: 'left', alignItems: 'flex-start' }}>
      <Avatar name={name} size="sm" />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}><b className="small ellipsis">{name}</b><span className="faint xs">{relative(c.lastAt)}</span></span>
        <span className="faint xs ellipsis" style={{ display: 'block' }}>{last.text.replace(/\n/g, ' ')}</span>
        <span className="row" style={{ marginTop: 5, gap: 5 }}>
          {c.handler === 'pedro' ? <Badge tone="orange"><Icon name="Bot" size={11} />Pedro</Badge> : <Badge>Asesor</Badge>}
          {c.status === 'transferida' && <Badge tone="warn">Transferida</Badge>}
          {c.status === 'abierta' && <Badge tone="info">Abierta</Badge>}
        </span>
      </span>
    </button>
  );
}
