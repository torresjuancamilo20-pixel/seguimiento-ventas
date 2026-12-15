import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Rec } from '../core/metrics';
import { Icon } from './ui';

const BOT = `${import.meta.env.BASE_URL}img/pedro-bot.webp`;

/** "Pedro recomienda": composición tipo hero (render ilustrativo + tarjetas de cifras). */
export function PedroHero({ recs, base }: { recs: Rec[]; base: string }) {
  const [sel, setSel] = useState(0);
  if (!recs.length) return null;
  const r = recs[sel] ?? recs[0];
  const other = recs.length > 1 ? (sel + 1) % recs.length : -1;
  const cards = other >= 0 ? [sel, other] : [sel];
  const href = (x: Rec) => `${base}/${x.action === 'Crear campaña' ? 'campanas?new=1' : 'configuracion'}`;
  const short = (t: string) => t === 'Clientes para reactivar' ? 'Reactivar' : (t.replace(/^Franja de /, '').replace(/^./, c => c.toUpperCase()));
  const words = (s: string) => { const w = s.split(' '); const h = Math.ceil(w.length / 2); return <>{w.slice(0, h).join(' ')}<br />{w.slice(h).join(' ')}</>; };
  return (
    <section className="ph" aria-label="Pedro recomienda">
      <nav className="ph-nav">
        <span className="ph-logo">pedro<i>ia</i></span>
        <span className="ph-links">
          <span className="on">Recomienda</span>
          <Link to={`${base}/clientes`}>Clientes</Link>
          <Link to={`${base}/campanas`}>Campañas</Link>
          <Link to={`${base}/conversaciones`}>WhatsApp</Link>
        </span>
        <Link className="ph-try" to={`${base}/pedro`}>Centro de control</Link>
      </nav>

      <div className="ph-l1" aria-hidden>- pedro -</div>
      <div className="ph-l2" aria-hidden>recomienda</div>
      <img className="ph-bot" src={BOT} alt="Pedro, el agente de IA (render ilustrativo)" />

      <span className="ph-rate">Pedro IA</span>
      <div className="ph-desc"><p>{r.text}</p><small>Demostración conceptual · cifras de la demo · render ilustrativo</small></div>
      <div className="ph-line" aria-hidden />

      <div className="ph-pills">
        {recs.map((x, i) => <button key={x.title} className={i === sel ? 'on' : ''} onClick={() => setSel(i)}>{short(x.title)}</button>)}
      </div>
      <div className="ph-actions">
        <Link className="ph-cta" to={href(r)}>{r.action}</Link>
        <Link className="ph-play" to={`${base}/pedro`}>Ver Pedro <Icon name="Play" size={13} /></Link>
      </div>

      <img className="ph-thumb" src={BOT} alt="" aria-hidden />
      <div className="ph-cards">
        {cards.map(i => (
          <button key={i} className={`ph-card ${i === sel ? 'on' : ''}`} onClick={() => setSel(i)} aria-pressed={i === sel}>
            <span className="n">{recs[i].stat}</span>
            <span className="t">{words(recs[i].title)}</span>
          </button>
        ))}
      </div>

      <div className="ph-foot">
        <span className="lbl">PEDRO ANALIZA</span>
        <span className="ph-logos">
          <span><Icon name="CalendarRange" size={16} />Agenda</span>
          <span><Icon name="Users" size={16} />Clientes</span>
          <span><Icon name="ReceiptText" size={16} />Pagos</span>
          <span><Icon name="Megaphone" size={16} />Campañas</span>
          <span><Icon name="MessagesSquare" size={16} />WhatsApp</span>
        </span>
      </div>
    </section>
  );
}
