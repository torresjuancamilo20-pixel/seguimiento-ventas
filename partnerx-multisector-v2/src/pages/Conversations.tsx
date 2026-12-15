import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCfg, useData, useLookup } from '../core/hooks';
import { useNow } from '../core/store';
import type { Client, Conversation } from '../core/types';
import { Avatar, Icon, Toggle, toast } from '../components/ui';
import { dateShort, sameDay, time } from '../core/format';
import { ClientDrawer } from './Clients';

const BOT = `${import.meta.env.BASE_URL}img/pedro-bot.webp`;
const H24 = 24 * 3600000;
type Filter = 'todos' | 'hoy' | 'pedro' | 'tu' | 'transferidas';

/** Tiempo restante de la ventana de 24 h de WhatsApp desde el último mensaje del cliente. */
function windowLeft(c: Conversation, now: number) {
  const lastIn = [...c.messages].reverse().find(m => m.from === 'cliente');
  if (!lastIn) return 0;
  return Math.max(0, new Date(lastIn.at).getTime() + H24 - now);
}
const fmtLeft = (ms: number) => { const m = Math.floor(ms / 60000); return `${Math.floor(m / 60)} h ${m % 60} min`; };
const listTime = (iso: string, now: Date) => sameDay(new Date(iso), now) ? time(iso) : dateShort(iso);
/** No leídos: mensajes del cliente al final de la conversación sin respuesta (dato de la demo). */
const unread = (c: Conversation) => { let k = 0; for (let i = c.messages.length - 1; i >= 0 && c.messages[i].from === 'cliente'; i--) k++; return k; };

export function Conversations() {
  const d = useData(); const L = useLookup(); const cfg = useCfg(); const anchor = useNow();
  const now = useMemo(() => new Date(anchor), [anchor]);
  const base = `/demo/${cfg.id}`;
  const [filter, setFilter] = useState<Filter>('todos');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const [side, setSide] = useState(() => typeof window === 'undefined' || window.innerWidth > 1280);
  const [menu, setMenu] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [pedroOn, setPedroOn] = useState<Record<string, boolean>>({});

  const isPedro = (c: Conversation) => pedroOn[c.id] ?? (c.handler === 'pedro' && c.status !== 'transferida');
  const counts = useMemo(() => ({
    hoy: d.conversations.filter(c => sameDay(new Date(c.lastAt), now)).length,
    pedro: d.conversations.filter(c => c.handler === 'pedro' && c.status !== 'transferida').length,
    tu: d.conversations.filter(c => c.handler === 'humano' || c.status === 'transferida').length,
    transferidas: d.conversations.filter(c => c.status === 'transferida').length,
  }), [d, now]);
  const list = useMemo(() => d.conversations.filter(c => {
    const name = L.client.get(c.clientId)?.name ?? '';
    if (q && !name.toLowerCase().includes(q.toLowerCase())) return false;
    if (filter === 'hoy') return sameDay(new Date(c.lastAt), now);
    if (filter === 'pedro') return c.handler === 'pedro' && c.status !== 'transferida';
    if (filter === 'tu') return c.handler === 'humano' || c.status === 'transferida';
    if (filter === 'transferidas') return c.status === 'transferida';
    return true;
  }), [d, L, q, filter, now]);

  const conv = sel ? d.conversations.find(c => c.id === sel) : undefined;
  const client = conv ? L.client.get(conv.clientId) : undefined;
  const chips: [Filter, string, number?][] = [['todos', 'Todos'], ['hoy', 'Hoy', counts.hoy], ['pedro', 'Pedro', counts.pedro], ['tu', 'Asesores', counts.tu], ['transferidas', 'Transferidas', counts.transferidas]];

  return (
    <div className={`wa ${conv ? 'has-chat' : ''} ${conv && side ? 'has-side' : ''}`}>
      {/* ---------- Bandeja ---------- */}
      <aside className="wa-list">
        <div className="wa-lh">
          <h2>Bandeja de WhatsApp</h2>
          <button className="wa-ib blue" title="Etiquetas" onClick={() => toast('Etiquetas de chats (simulado en la demo)')}><Icon name="Tag" size={17} /></button>
        </div>
        <button className="wa-notif" onClick={() => toast('Notificaciones del navegador: no se activan en la demo')}>
          <Icon name="Bell" size={17} />
          <span><b>Activa las notificaciones</b><small>Te avisa al instante cuando te escriban, aunque tengas el chat cerrado.</small></span>
        </button>
        <label className="wa-search"><Icon name="Search" size={15} /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar" aria-label="Buscar conversación" /></label>
        <div className="wa-chips">
          {chips.map(([k, l, n]) => <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}{k === 'todos' ? <i>·</i> : <em>{n}</em>}</button>)}
        </div>
        <div className="wa-rows">
          {list.map(c => {
            const cl = L.client.get(c.clientId); if (!cl) return null;
            const last = c.messages[c.messages.length - 1]; const u = unread(c);
            const owner = isPedro(c) ? 'Pedro IA' : (L.staff.get(cl.ownerId)?.name.split(' ')[0] ?? 'Asesor');
            return (
              <button key={c.id} className={`wa-row ${c.id === sel ? 'on' : ''}`} onClick={() => { setSel(c.id); setMenu(false); }}>
                <span className="wa-av">{cl.name.split(' ').slice(0, 2).map(s => s[0]).join('').toUpperCase()}</span>
                <span className="wa-rb">
                  <span className="wa-r1"><b>{cl.name}</b><span className="wa-stage">{cl.stage}</span><time className={u ? 'new' : ''}>{listTime(c.lastAt, now)}</time></span>
                  <span className="wa-r2">{last.from !== 'cliente' && <Icon name="CheckCheck" size={14} />}<span>{last.text.replace(/\n/g, ' ')}</span></span>
                  <span className="wa-r3"><span>{owner}</span>{u > 0 && <em>{u}</em>}</span>
                </span>
              </button>
            );
          })}
          {!list.length && <div className="wa-none">Sin conversaciones para este filtro.</div>}
        </div>
      </aside>

      {/* ---------- Chat ---------- */}
      {conv && client ? (
        <section className="wa-chat">
          <ChatHead conv={conv} client={client} now={now.getTime()} onBack={() => setSel(null)} onMenu={() => setMenu(m => !m)} onSide={() => setSide(s => !s)} />
          <div className="wa-pedro">
            <i className={isPedro(conv) ? 'on' : ''} />
            <span><b>{isPedro(conv) ? 'Pedro activo' : 'Pedro apagado'}</b><small>{isPedro(conv) ? 'Responde este chat y registra cada acción en el CRM' : 'La atiendes tú hasta que lo actives'}</small></span>
            <button className={isPedro(conv) ? 'off' : ''} onClick={() => { const v = !isPedro(conv); setPedroOn(p => ({ ...p, [conv.id]: v })); toast(v ? 'Pedro activado en este chat (simulado)' : 'Pedro pausado: lo atiendes tú (simulado)'); }}>{isPedro(conv) ? 'Pausar' : 'Activar'}</button>
          </div>
          <div className="wa-msgs">
            {conv.scripted && <div className="wa-sys">Conversación ilustrativa · datos ficticios de la demo</div>}
            {conv.messages.map((m, i) => m.from === 'sistema'
              ? <div className="wa-sys" key={i}>{m.text}</div>
              : <div key={i} className={`wa-b ${m.from === 'cliente' ? 'in' : 'out'}`}>
                  {m.from === 'pedro' && <span className="wa-who">Pedro · IA</span>}
                  {m.from === 'agente' && <span className="wa-who">Asesor</span>}
                  <span className="wa-t">{m.text}</span>
                  <span className="wa-at">{time(m.at)}{m.from !== 'cliente' && <Icon name="CheckCheck" size={14} />}</span>
                  {m.action && <span className="wa-crm"><Icon name="CircleCheck" size={12} />Registrado en el CRM: {m.action}</span>}
                </div>)}
          </div>
          {windowLeft(conv, now.getTime()) > 0 ? (
            <form className="wa-compose" onSubmit={e => { e.preventDefault(); toast('Demostración: no se envían mensajes reales'); }}>
              <button type="button" className="wa-ib" title="Adjuntar" onClick={() => toast('Adjuntos: no disponibles en la demo')}><Icon name="Plus" size={20} /></button>
              <input placeholder="Mensaje" aria-label="Mensaje" />
              <button type="submit" className="wa-ib" title="Nota de voz"><Icon name="Mic" size={19} /></button>
            </form>
          ) : (
            <div className="wa-closed">
              <p>La ventana de 24 h está cerrada: {client.name.split(' ')[0]} tiene que escribir primero, o le mandas una plantilla.</p>
              <Link className="wa-tpl" to={`${base}/campanas?new=1`}><Icon name="FileText" size={16} />Enviar plantilla</Link>
            </div>
          )}
          {menu && <ChatMenu client={client} pedro={isPedro(conv)} base={base}
            onPedro={v => { setPedroOn(p => ({ ...p, [conv.id]: v })); toast(v ? 'Pedro activado en este chat (simulado)' : 'Pedro pausado: lo atiendes tú (simulado)'); }}
            onFicha={() => { setMenu(false); setDrawer(true); }} onClose={() => setMenu(false)} />}
        </section>
      ) : (
        <section className="wa-chat wa-empty">
          <div className="wa-brand"><Icon name="Sparkles" size={12} />PARTNER X · DEMOSTRACIÓN CONCEPTUAL</div>
          <div className="wa-faces">
            <span className="wa-face">AS</span>
            <span className="wa-face bot"><img src={BOT} alt="" /></span>
            <span className="wa-face">EV</span>
          </div>
          <h3>Tú conversas.<span>Tu equipo nunca duerme.</span></h3>
          <p>Selecciona una conversación de la bandeja.</p>
        </section>
      )}

      {/* ---------- Ficha lateral ---------- */}
      {conv && client && side && <ChatSide conv={conv} client={client} pedro={isPedro(conv)} base={base} onFicha={() => setDrawer(true)} onClose={() => setSide(false)} />}
      {drawer && client && <ClientDrawer client={client} onClose={() => setDrawer(false)} />}
    </div>
  );
}

function ChatHead({ conv, client, now, onBack, onMenu, onSide }: { conv: Conversation; client: Client; now: number; onBack: () => void; onMenu: () => void; onSide: () => void }) {
  const left = windowLeft(conv, now);
  return (
    <header className="wa-ch">
      <button className="wa-ib blue" onClick={onBack} title="Volver a la bandeja"><Icon name="ChevronLeft" size={20} /></button>
      <button className="wa-chn" onClick={onSide} title="Ver ficha">
        <span className="wa-av sm">{client.name.split(' ').slice(0, 2).map(s => s[0]).join('').toUpperCase()}</span>
        <span><b>{client.name}</b><small>{left > 0 ? `ventana abierta · ${fmtLeft(left)}` : 'ventana cerrada · solo plantillas'}</small></span>
      </button>
      <button className="wa-ib blue" title="Reasignar" onClick={() => toast('Reasignar conversación (simulado)')}><Icon name="ArrowLeftRight" size={18} /></button>
      <button className="wa-ib blue" title="Etiquetar" onClick={() => toast('Etiquetar chat (simulado)')}><Icon name="Tag" size={18} /></button>
      {left === 0 && <button className="wa-ib blue" title="Llamar" onClick={() => toast('Llamada: no se realizan llamadas reales en la demo')}><Icon name="Phone" size={18} /></button>}
      <button className="wa-ib blue" title="Más opciones" onClick={onMenu}><Icon name="EllipsisVertical" size={18} /></button>
    </header>
  );
}

function useApptInfo(client: Client) {
  const d = useData(); const L = useLookup();
  const b = d.bookings.filter(x => x.clientId === client.id).sort((a, z) => z.start.localeCompare(a.start))[0];
  if (!b) return null;
  const svc = L.catalog.get(b.serviceId)?.name ?? 'Cita';
  return `${dateShort(b.start)}, ${time(b.start)} · ${svc}`;
}

function ChatSide({ conv, client, pedro, base, onFicha, onClose }: { conv: Conversation; client: Client; pedro: boolean; base: string; onFicha: () => void; onClose: () => void }) {
  const L = useLookup(); const cfg = useCfg();
  const appt = useApptInfo(client);
  const owner = L.staff.get(client.ownerId)?.name ?? 'Asesor';
  const agendaKey = cfg.nav.some(n => n.key === 'agenda') ? 'agenda' : cfg.nav.some(n => n.key === 'mesas') ? 'mesas' : 'clientes';
  const agendaLbl = cfg.id === 'restaurants' ? 'Reservar mesa' : cfg.id === 'sports' ? 'Nueva reserva' : 'Agendar cita';
  return (
    <aside className="wa-side">
      <div className="wa-pill"><i className={pedro ? 'on' : ''} /><b>Pedro</b> {pedro ? 'activo · responde este chat' : 'apagado · lo atiendes tú'}</div>
      <button className="wa-card" onClick={onFicha}>
        <span className="wa-av lg">{client.name.split(' ').slice(0, 2).map(s => s[0]).join('').toUpperCase()}</span>
        <span><b>{client.name}</b><small>{client.phone || 'Número oculto'}</small></span>
      </button>
      <div className="wa-sec"><h4>Etapa</h4><p className="wa-stg"><i />{client.stage}</p></div>
      <div className="wa-sec"><h4>Lo que sabe la IA</h4>
        <p>Escribió por primera vez el {dateShort(client.createdAt)} por {conv.channel}.</p>
        {conv.outcome && <p>{conv.outcome}.</p>}
        {client.notes[0] && <p>{client.notes[0]}</p>}
      </div>
      <div className="wa-sec"><h4>Lo atiende</h4><p className="wa-own">{pedro ? <><Avatar name="Pedro" size="sm" pedro />Pedro IA</> : <><Avatar name={owner} size="sm" />{owner}</>}</p></div>
      {appt && <div className="wa-sec"><h4>Última cita</h4><p>{appt}</p></div>}
      <div className="wa-sec"><h4>Acciones</h4>
        <Link className="wa-act" to={`${base}/${agendaKey}`}><Icon name="CalendarPlus" size={17} />{agendaLbl}</Link>
        <Link className="wa-act" to={`${base}/campanas?new=1`}><Icon name="FileText" size={17} />Crear plantilla<small>texto o video</small></Link>
        <button className="wa-act" onClick={() => toast('Llamada: no se realizan llamadas reales en la demo')}><Icon name="Phone" size={17} />Llamar</button>
        <button className="wa-act" onClick={onFicha}><Icon name="Users" size={17} />Ver ficha del cliente</button>
      </div>
      {client.tags.length > 0 && <div className="wa-sec"><h4>Etiquetas</h4><div className="wa-tags">{client.tags.map(t => <span key={t}>{t}</span>)}</div></div>}
      <button className="wa-closep" onClick={onClose}><Icon name="ChevronRight" size={15} />Cerrar panel</button>
    </aside>
  );
}

function ChatMenu({ client, pedro, base, onPedro, onFicha, onClose }: { client: Client; pedro: boolean; base: string; onPedro: (v: boolean) => void; onFicha: () => void; onClose: () => void }) {
  const appt = useApptInfo(client);
  return (
    <>
      <div className="wa-mask" onClick={onClose} />
      <div className="wa-menu" role="dialog" aria-label={`Opciones de ${client.name}`}>
        <h4>{client.name}</h4>
        <div className="wa-mt">
          <span><b>Pedro responde en este chat</b><small>{pedro ? 'Activo: responde y registra en el CRM.' : 'Apagado: no contesta hasta que lo actives.'}</small></span>
          <Toggle on={pedro} onChange={onPedro} label="Pedro responde en este chat" />
        </div>
        {appt && <p className="wa-ma"><Icon name="CalendarRange" size={13} />Última cita: {appt}</p>}
        {client.tags.length > 0 && <div className="wa-tags">{client.tags.map(t => <span key={t}>{t}</span>)}</div>}
        <button onClick={() => { onClose(); toast('Etiquetar chat (simulado)'); }}><b>Etiquetar chat</b><small>Tus etiquetas para ordenar a tus clientes</small></button>
        <button onClick={() => { onClose(); toast('Reasignar conversación (simulado)'); }}><b>Reasignar</b><small>Pasárselo a otra persona de tu equipo</small></button>
        <button onClick={onFicha}><b>Ver ficha del cliente</b><small>Su ficha con el seguimiento de la IA</small></button>
        <Link to={`${base}/clientes`} onClick={onClose}><b>Ver en Clientes</b><small>Listado y segmentos</small></Link>
      </div>
    </>
  );
}
