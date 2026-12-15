import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Rec } from '../core/metrics';
import { Icon } from './ui';

// Render original de Pedro (generado para esta demo). Se puede reemplazar por el personaje oficial.
const BOT = `${import.meta.env.BASE_URL}img/pedro-bot.webp`;

/** Pedro recomienda: composición tipo hero — título grande detrás del bot y tarjetas con la cifra de cada recomendación. */
export function PedroHero({ recs, base }: { recs: Rec[]; base: string }) {
  const [sel, setSel] = useState(0);
  const r = recs[sel] ?? recs[0];
  const href = (x: Rec) => `${base}/${x.action === 'Crear campaña' ? 'campanas?new=1' : 'configuracion'}`;
  return (
    <section className="ph" aria-label="Pedro recomienda">
      <div className="ph-title" aria-hidden><div className="l1">– pedro –</div><div className="l2">recomienda</div></div>
      <div className="ph-line" aria-hidden />
      <img className="ph-bot" src={BOT} alt="Pedro, el agente de IA (render ilustrativo)" />

      <div className="ph-intro">
        <div className="k"><i />Pedro IA</div>
        {r && <p>{r.text}</p>}
      </div>

      <div className="ph-left">
        <div className="ph-pills">{recs.map((x, i) => <button key={x.title} className={i === sel ? 'on' : ''} onClick={() => setSel(i)}>{x.title}</button>)}</div>
        <div className="ph-actions">
          {r && <Link className="ph-cta" to={href(r)}>{r.action}</Link>}
          <Link className="ph-play" to={`${base}/pedro`}>Centro de control <Icon name="ArrowUpRight" size={14} /></Link>
        </div>
      </div>

      <div className="ph-right">
        <img className="ph-thumb" src={BOT} alt="" aria-hidden />
        <div className="ph-cards">
          {recs.map((x, i) => (
            <button key={x.title} className={`ph-card ${i === sel ? 'on' : ''}`} onClick={() => setSel(i)} aria-pressed={i === sel}>
              <span className="n">{x.stat}</span>
              <span className="t">{x.title}</span>
              <span className="s">{x.statLabel}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="ph-foot">
        <span className="lbl">Pedro analiza</span>
        <span><Icon name="CalendarRange" size={15} />Agenda</span>
        <span><Icon name="Users" size={15} />Clientes</span>
        <span><Icon name="ReceiptText" size={15} />Pagos</span>
        <span><Icon name="Megaphone" size={15} />Campañas</span>
        <span><Icon name="MessagesSquare" size={15} />WhatsApp</span>
        <span className="ph-note">Demostración conceptual · recomendaciones simuladas con datos de la demo · Pedro: render ilustrativo</span>
      </div>
    </section>
  );
}
