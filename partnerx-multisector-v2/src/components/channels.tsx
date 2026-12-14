// Logos de los canales de origen (íconos de marca de simple-icons, colores oficiales).
// Canales sin red social asociada (Referido, Sitio web, Integración) usan un ícono genérico.
import { siWhatsapp, siInstagram, siMeta, siGoogle, siFacebook, siTiktok } from 'simple-icons';
import { Icon } from './ui';

type SI = { path: string; hex: string; title: string };
const BRAND: Record<string, SI> = {
  WhatsApp: siWhatsapp, Instagram: siInstagram, 'Meta Ads': siMeta, Google: siGoogle, Facebook: siFacebook, TikTok: siTiktok,
};
const GENERIC: Record<string, string> = { Referido: 'UserPlus', 'Sitio web': 'Globe', Integración: 'Plug' };

export function ChannelLogo({ name }: { name: string }) {
  const b = BRAND[name];
  if (b) return <span className="ch-ic" style={{ background: `#${b.hex}` }} title={b.title}><svg viewBox="0 0 24 24" aria-hidden><path d={b.path} /></svg></span>;
  return <span className="ch-ic gen" title={name}><Icon name={GENERIC[name] ?? 'Link2'} size={13} /></span>;
}

export function Channel({ name }: { name: string }) {
  return <span className="ch"><ChannelLogo name={name} />{name}</span>;
}
