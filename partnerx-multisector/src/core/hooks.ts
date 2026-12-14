import { useMemo } from 'react';
import { useStore } from './store';
import { Ctx, resolveRange } from './metrics';
import { INDUSTRIES } from '../industries';

export function useData() { return useStore(s => s.data); }
export function useCfg() { const i = useStore(s => s.industry); return INDUSTRIES[i]; }
export function useRange() {
  const preset = useStore(s => s.preset); const custom = useStore(s => s.custom);
  return useMemo(() => resolveRange(preset, custom), [preset, custom]);
}
/** Contexto de cálculo (datos + rango + sucursal). Se recalcula cuando cambian los datos. */
export function useCtx() {
  const data = useData(); const rev = useStore(s => s.rev); const branch = useStore(s => s.branch); const range = useRange();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => new Ctx(data, range, branch), [data, rev, branch, range]);
}
export function useLookup() {
  const d = useData();
  return useMemo(() => ({
    client: new Map(d.clients.map(c => [c.id, c])),
    staff: new Map(d.staff.map(s => [s.id, s])),
    resource: new Map(d.resources.map(r => [r.id, r])),
    catalog: new Map(d.catalog.map(c => [c.id, c])),
    branch: new Map(d.branches.map(b => [b.id, b])),
  }), [d]);
}
/** El rol activo puede ver/crear/editar/aprobar/exportar/eliminar en un módulo. */
export function useCan() {
  const d = useData(); const role = useStore(s => s.role);
  const r = d.roles.find(x => x.id === role);
  return (module: string, perm: 'v' | 'c' | 'e' | 'a' | 'x' | 'd' = 'v') => !!r && (r.perms[module] ?? '').includes(perm);
}
