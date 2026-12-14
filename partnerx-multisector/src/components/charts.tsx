import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { money, moneyShort, n, pct, WEEKDAYS, hourLabel } from '../core/format';

/* Tema Partner X (claro): dorado + negro, acentos lavanda y verde como en la plataforma */
export const C = { orange: '#E0B021', brown: '#1E1E1E', grey: '#A9A39A', light: '#7C83C9', cream: '#F7F2EE', ok: '#2FA36B', warn: '#D99A1E', bad: '#D9534F', grid: 'rgba(0,0,0,0.06)' };
export const PALETTE = ['#E0B021', '#1E1E1E', '#7C83C9', '#2FA36B', '#C7BFB2', '#B4762C', '#5B5B5B'];

const axis = { stroke: 'transparent', tick: { fill: '#8E8A84', fontSize: 11 }, tickLine: false };
type TipFmt = 'money' | 'n' | 'pct';

function Tip({ active, payload, label, fmt }: { active?: boolean; payload?: { name: string; value: number; color: string; dataKey: string }[]; label?: string; fmt: Record<string, TipFmt> }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: '#FFFFFF', border: '1px solid rgba(0,0,0,.08)', borderRadius: 12, padding: '8px 12px', fontSize: 12, boxShadow: '0 10px 30px rgba(0,0,0,.08)', color: '#1B1B1B' }}>
      <div style={{ color: '#8E8A84', marginBottom: 4 }}>{label}</div>
      {payload.map(p => {
        const f = fmt[p.dataKey] ?? 'n';
        return <div key={p.dataKey} style={{ display: 'flex', gap: 8, alignItems: 'center' }}><i style={{ width: 8, height: 8, borderRadius: 2, background: p.color }} /><span style={{ color: '#55524D' }}>{p.name}</span><b style={{ marginLeft: 'auto', fontWeight: 600 }}>{f === 'money' ? money(p.value) : f === 'pct' ? pct(p.value) : n(p.value)}</b></div>;
      })}
    </div>
  );
}

/** Ingresos (área) + operaciones (línea) en doble eje, con período anterior opcional. */
export function RevenueChart({ data, opsLabel, compare }: { data: { label: string; ingresos: number; ops: number; prevIngresos?: number }[]; opsLabel: string; compare?: boolean }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <ComposedChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
        <defs>
          <linearGradient id="gRev" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={C.orange} stopOpacity={0.35} /><stop offset="100%" stopColor={C.orange} stopOpacity={0} /></linearGradient>
        </defs>
        <CartesianGrid stroke={C.grid} vertical={false} />
        <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={24} />
        <YAxis yAxisId="m" {...axis} tickFormatter={v => moneyShort(v)} width={64} />
        <YAxis yAxisId="o" orientation="right" {...axis} width={34} allowDecimals={false} />
        <Tooltip content={<Tip fmt={{ ingresos: 'money', prevIngresos: 'money', ops: 'n' }} />} cursor={{ stroke: 'rgba(0,0,0,.12)' }} />
        {compare && <Line yAxisId="m" type="monotone" dataKey="prevIngresos" name="Ingresos período anterior" stroke={C.grey} strokeDasharray="4 4" dot={false} strokeWidth={1.5} />}
        <Area yAxisId="m" type="monotone" dataKey="ingresos" name="Ingresos" stroke={C.orange} strokeWidth={2} fill="url(#gRev)" />
        <Line yAxisId="o" type="monotone" dataKey="ops" name={opsLabel} stroke={C.light} strokeWidth={1.5} dot={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export function Bars({ data, keys, height = 240, stacked, horizontal, fmt = 'n', xKey = 'label' }: { data: Record<string, unknown>[]; keys: [string, string, string][]; height?: number; stacked?: boolean; horizontal?: boolean; fmt?: TipFmt; xKey?: string }) {
  const f = (v: number) => (fmt === 'money' ? moneyShort(v) : fmt === 'pct' ? pct(v, 0) : n(v));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ top: 8, right: 8, left: 4, bottom: 0 }} barCategoryGap={horizontal ? 6 : '22%'}>
        <CartesianGrid stroke={C.grid} vertical={!!horizontal} horizontal={!horizontal} />
        {horizontal ? <><XAxis type="number" {...axis} tickFormatter={f} /><YAxis type="category" dataKey={xKey} {...axis} width={130} /></> : <><XAxis dataKey={xKey} {...axis} interval="preserveStartEnd" minTickGap={10} /><YAxis {...axis} tickFormatter={f} width={56} /></>}
        <Tooltip content={<Tip fmt={Object.fromEntries(keys.map(k => [k[0], fmt]))} />} cursor={{ fill: 'rgba(0,0,0,.03)' }} />
        {keys.map(([k, name, color], i) => <Bar key={k} dataKey={k} name={name} fill={color} stackId={stacked ? 's' : undefined} radius={stacked ? (i === keys.length - 1 ? (horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]) : 0) : horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={36} />)}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function Donut({ data, fmt = 'money', height = 200 }: { data: { name: string; value: number }[]; fmt?: TipFmt; height?: number }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <div className="row" style={{ alignItems: 'center', flexWrap: 'nowrap', gap: 16 }}>
      <div style={{ width: height, height, flex: 'none', position: 'relative' }}>
        <ResponsiveContainer>
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="96%" stroke="none" paddingAngle={1.5}>
              {data.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
            </Pie>
            <Tooltip content={<Tip fmt={{ value: fmt }} />} />
          </PieChart>
        </ResponsiveContainer>
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center', pointerEvents: 'none' }}>
          <div><div className="faint xs">Total</div><div style={{ fontWeight: 600 }}>{fmt === 'money' ? moneyShort(total) : n(total)}</div></div>
        </div>
      </div>
      <div className="col" style={{ flex: 1, gap: 7, minWidth: 0 }}>
        {data.slice(0, 7).map((d, i) => (
          <div key={d.name} className="row small" style={{ flexWrap: 'nowrap' }}>
            <i style={{ width: 8, height: 8, borderRadius: 2, background: PALETTE[i % PALETTE.length], flex: 'none' }} />
            <span className="muted ellipsis" style={{ flex: 1 }}>{d.name}</span>
            <span className="num">{fmt === 'money' ? moneyShort(d.value) : n(d.value)}</span>
            <span className="faint num" style={{ width: 42, textAlign: 'right' }}>{total ? Math.round(d.value / total * 100) : 0} %</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Spark({ data, k = 'v', color = C.orange }: { data: Record<string, number>[]; k?: string; color?: string }) {
  return (
    <ResponsiveContainer width="100%" height={36}>
      <AreaChart data={data} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
        <Area type="monotone" dataKey={k} stroke={color} fill={color} fillOpacity={0.12} strokeWidth={1.5} dot={false} isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function Funnel({ steps }: { steps: { stage: string; count: number }[] }) {
  const max = Math.max(1, steps[0]?.count ?? 1);
  return (
    <div>
      {steps.map((s, i) => (
        <div className="fn-row" key={s.stage}>
          <span className="muted ellipsis">{s.stage}</span>
          <div className="fn-bar"><i style={{ width: `${(s.count / max) * 100}%`, opacity: 1 - i * 0.07 }} /></div>
          <span className="num right">{n(s.count)}</span>
          <span className="faint num right small">{i === 0 ? '100 %' : `${Math.round((s.count / max) * 100)} %`}</span>
        </div>
      ))}
    </div>
  );
}

function heatColor(v: number) {
  if (v < 0) return '';
  const stops: [number, [number, number, number]][] = [[0, [246, 243, 236]], [0.35, [247, 228, 160]], [0.7, [236, 192, 52]], [1, [30, 30, 30]]];
  for (let i = 1; i < stops.length; i++) {
    if (v <= stops[i][0]) {
      const [a, ca] = stops[i - 1]; const [b, cb] = stops[i]; const t = (v - a) / (b - a);
      const c = ca.map((x, k) => Math.round(x + (cb[k] - x) * t));
      return `rgb(${c[0]},${c[1]},${c[2]})`;
    }
  }
  return 'rgb(30,30,30)';
}

export function Heatmap({ hours, cells, mode }: { hours: number[]; cells: number[][]; mode: 'ocupacion' | 'demanda' }) {
  return (
    <div>
      <div className="heat" style={{ gridTemplateColumns: `44px repeat(${hours.length}, minmax(22px, 1fr))` }}>
        <span />
        {hours.map(h => <span className="hl" key={h}>{h % 2 === 0 ? hourLabel(h).replace(' a. m.', 'a').replace(' p. m.', 'p') : ''}</span>)}
        {cells.map((row, wd) => [
          <span className="dl" key={`d${wd}`}>{WEEKDAYS[wd]}</span>,
          ...row.map((v, i) => (
            <span key={`${wd}-${i}`} className={`c ${v < 0 ? 'closed' : ''}`} style={{ background: heatColor(v), color: v > 0.76 ? '#FFFFFF' : '#3A3732' }} title={v < 0 ? 'Cerrado' : `${WEEKDAYS[wd]} ${hourLabel(hours[i])}: ${Math.round(v * 100)} % ${mode === 'demanda' ? 'de la demanda máxima' : 'de ocupación'}`}>
              {v >= 0 && v >= 0.995 ? '' : v >= 0 ? Math.round(v * 100) : ''}
            </span>
          )),
        ])}
      </div>
      <div className="row mt" style={{ justifyContent: 'space-between' }}>
        <div className="heat-scale"><span>0 %</span><span className="g" /><span>100 %</span></div>
        <span className="faint xs">{mode === 'demanda' ? 'Pedidos por franja, relativo a la franja de mayor demanda' : 'Horas reservadas ÷ horas habilitadas por franja'}</span>
      </div>
    </div>
  );
}
