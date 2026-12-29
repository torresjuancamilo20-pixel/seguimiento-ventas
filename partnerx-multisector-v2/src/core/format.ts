const cop = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
const num = new Intl.NumberFormat('es-CO');

export const money = (v: number) => cop.format(Math.round(v)).replace(/\s/g, ' ');
export const moneyShort = (v: number) => {
  const a = Math.abs(v);
  if (a >= 1e9) return `$${(v / 1e9).toFixed(1).replace('.', ',')} mil M`;
  if (a >= 1e6) return `$${(v / 1e6).toFixed(1).replace('.', ',')} M`;
  if (a >= 1e3) return `$${Math.round(v / 1e3)} mil`;
  return money(v);
};
export const n = (v: number) => num.format(Math.round(v));
export const pct = (v: number, d = 1) => `${(v * 100).toFixed(d).replace('.', ',')} %`;

const dShort = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short' });
const dLong = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
const tFmt = new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit', hour12: true });

export const dateShort = (iso: string | Date) => dShort.format(new Date(iso)).replace('.', '');
export const dateLong = (iso: string | Date) => dLong.format(new Date(iso));
export const time = (iso: string | Date) => tFmt.format(new Date(iso)).replace(/\s/g, ' ').replace('a. m.', 'a. m.').replace('p. m.', 'p. m.');
export const dateTime = (iso: string) => `${dateShort(iso)} · ${time(iso)}`;

export const DAY = 86400000;
export const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const addDays = (d: Date, k: number) => { const x = new Date(d); x.setDate(x.getDate() + k); return x; };
export const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
export const iso = (d: Date) => d.toISOString();
export const minutesAgo = (isoStr: string, now = Date.now()) => Math.round((now - new Date(isoStr).getTime()) / 60000);
export const relative = (isoStr: string) => {
  const m = minutesAgo(isoStr);
  if (m < 1) return 'ahora';
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return `hace ${d} d`;
};
export const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
/** Lunes = 0 … Domingo = 6 */
export const weekdayIdx = (d: Date) => (d.getDay() + 6) % 7;
export const hourLabel = (h: number) => (h === 12 ? '12 p. m.' : h > 12 ? `${h - 12} p. m.` : `${h} a. m.`);
export const initials = (name: string) => name.split(' ').filter(Boolean).slice(0, 2).map(s => s[0]).join('').toUpperCase();
export const uid = (p = 'id') => `${p}_${Math.random().toString(36).slice(2, 9)}`;
