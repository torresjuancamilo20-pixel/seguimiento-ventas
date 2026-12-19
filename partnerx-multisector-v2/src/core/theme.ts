import { create } from 'zustand';
import { applyChartTheme } from '../components/charts';

/** Modo día (estilo Partner X actual) o modo noche (paleta naranja y negro de la primera versión). */
export type ThemeMode = 'day' | 'night';
const KEY = 'px-theme';

function read(): ThemeMode {
  try { return localStorage.getItem(KEY) === 'night' ? 'night' : 'day'; } catch { return 'day'; }
}
function apply(m: ThemeMode) {
  const el = document.documentElement;
  el.classList.toggle('night', m === 'night');
  el.style.colorScheme = m === 'night' ? 'dark' : 'light';
  applyChartTheme(m);
}

const initial = read();
apply(initial);

export const useTheme = create<{ mode: ThemeMode; set: (m: ThemeMode) => void }>(set => ({
  mode: initial,
  set: m => { try { localStorage.setItem(KEY, m); } catch { /* sin almacenamiento */ } apply(m); set({ mode: m }); },
}));
