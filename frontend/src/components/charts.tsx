// Envoltorios de Recharts con la paleta de marca, más embudo y matriz de calor propios.
import type { ReactNode } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { cx } from './ui';

export const PALETTE = ['#203D34', '#748567', '#DAB28D', '#BB6D52', '#70452F', '#A9B79C', '#E9D2BC', '#D9A18E'];
const AX = { fontSize: 11, fill: '#5d6f68' };
const TIP = { contentStyle: { borderRadius: 12, border: '1px solid var(--roomi-line)', background: 'var(--roomi-ivory)', fontSize: 12, boxShadow: 'none' }, cursor: { fill: 'rgba(32,61,52,.05)' } };

type Datum = Record<string, string | number | null>;
export function ChartBox({ height = 260, children, label }: { height?: number; children: ReactNode; label?: string }) {
  return <div style={{ height }} role="img" aria-label={label} className="w-full min-w-0"><ResponsiveContainer width="100%" height="100%">{children as never}</ResponsiveContainer></div>;
}

export function Bars({ data, x, series, stacked, horizontal, height = 260, format, colors = PALETTE, label }: { data: Datum[]; x: string; series: { key: string; name?: string }[]; stacked?: boolean; horizontal?: boolean; height?: number; format?: (n: number) => string; colors?: string[]; label?: string }) {
  return (
    <ChartBox height={height} label={label}>
      <BarChart data={data} layout={horizontal ? 'vertical' : 'horizontal'} margin={{ left: horizontal ? 8 : -12, right: 12, top: 6, bottom: 0 }} barCategoryGap="22%">
        <CartesianGrid stroke="var(--roomi-line)" vertical={horizontal} horizontal={!horizontal} />
        {horizontal ? <><XAxis type="number" tick={AX} tickFormatter={format} axisLine={false} tickLine={false} /><YAxis type="category" dataKey={x} tick={AX} width={112} axisLine={false} tickLine={false} /></> : <><XAxis dataKey={x} tick={AX} axisLine={false} tickLine={false} interval={0} /><YAxis tick={AX} tickFormatter={format} axisLine={false} tickLine={false} /></>}
        <Tooltip {...TIP} formatter={(v: number) => (format ? format(v) : v)} />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
        {series.map((s, i) => <Bar key={s.key} dataKey={s.key} name={s.name ?? s.key} fill={colors[i % colors.length]} stackId={stacked ? 'a' : undefined} radius={stacked ? 0 : horizontal ? [0, 6, 6, 0] : [6, 6, 0, 0]} />)}
      </BarChart>
    </ChartBox>
  );
}
export function Lines({ data, x, series, height = 260, format, area, label, dashed }: { data: Datum[]; x: string; series: { key: string; name?: string }[]; height?: number; format?: (n: number) => string; area?: boolean; label?: string; dashed?: string[] }) {
  const Chart = area ? AreaChart : LineChart;
  return (
    <ChartBox height={height} label={label}>
      <Chart data={data} margin={{ left: -12, right: 12, top: 6 }}>
        <CartesianGrid stroke="var(--roomi-line)" vertical={false} />
        <XAxis dataKey={x} tick={AX} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={14} />
        <YAxis tick={AX} tickFormatter={format} axisLine={false} tickLine={false} />
        <Tooltip {...TIP} formatter={(v: number) => (format ? format(v) : v)} />
        {series.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
        {series.map((s, i) => area
          ? <Area key={s.key} type="monotone" dataKey={s.key} name={s.name ?? s.key} stroke={PALETTE[i]} fill={PALETTE[i]} fillOpacity={0.14} strokeWidth={2.5} />
          : <Line key={s.key} type="monotone" dataKey={s.key} name={s.name ?? s.key} stroke={PALETTE[i]} strokeWidth={2.5} dot={false} strokeDasharray={dashed?.includes(s.key) ? '5 4' : undefined} />)}
      </Chart>
    </ChartBox>
  );
}
export function Combo({ data, x, bars, line, height = 260, format, label }: { data: Datum[]; x: string; bars: { key: string; name?: string }[]; line?: { key: string; name?: string; format?: (n: number) => string }; height?: number; format?: (n: number) => string; label?: string }) {
  return (
    <ChartBox height={height} label={label}>
      <ComposedChart data={data} margin={{ left: -12, right: line ? -8 : 12, top: 6 }}>
        <CartesianGrid stroke="var(--roomi-line)" vertical={false} />
        <XAxis dataKey={x} tick={AX} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={14} />
        <YAxis yAxisId="l" tick={AX} tickFormatter={format} axisLine={false} tickLine={false} />
        {line && <YAxis yAxisId="r" orientation="right" tick={AX} tickFormatter={line.format} axisLine={false} tickLine={false} />}
        <Tooltip {...TIP} /><Legend wrapperStyle={{ fontSize: 12 }} />
        {bars.map((b, i) => <Bar key={b.key} yAxisId="l" dataKey={b.key} name={b.name ?? b.key} fill={PALETTE[i]} radius={[6, 6, 0, 0]} />)}
        {line && <Line yAxisId="r" type="monotone" dataKey={line.key} name={line.name ?? line.key} stroke="#BB6D52" strokeWidth={2.5} dot={{ r: 3 }} />}
      </ComposedChart>
    </ChartBox>
  );
}
export function Donut({ data, height = 220, center, format, label }: { data: { name: string; value: number }[]; height?: number; center?: { value: string; label: string }; format?: (n: number) => string; label?: string }) {
  const total = data.reduce((a, d) => a + d.value, 0);
  return (
    <div className="relative" style={{ height }} role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="92%" paddingAngle={2} stroke="none">{data.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}</Pie>
          <Tooltip {...TIP} formatter={(v: number) => `${format ? format(v) : v} (${total ? Math.round((v / total) * 100) : 0}%)`} />
        </PieChart>
      </ResponsiveContainer>
      {center && <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center"><div className="font-heading text-2xl font-extrabold num">{center.value}</div><div className="text-[11px] text-muted">{center.label}</div></div>}
    </div>
  );
}
export function LegendList({ data, format }: { data: { name: string; value: number }[]; format?: (n: number) => string }) {
  const total = data.reduce((a, d) => a + d.value, 0);
  return (
    <ul className="space-y-1.5 text-sm">
      {data.map((d, i) => <li key={d.name} className="flex items-center gap-2"><span className="size-3 rounded-sm" style={{ background: PALETTE[i % PALETTE.length] }} /><span className="flex-1 truncate">{d.name}</span><b className="num">{format ? format(d.value) : d.value}</b><span className="w-10 text-right text-xs text-muted num">{total ? Math.round((d.value / total) * 100) : 0}%</span></li>)}
    </ul>
  );
}

/** Embudo horizontal con tasas de paso entre etapas. */
export function Funnel({ steps }: { steps: { label: string; value: number }[] }) {
  const max = Math.max(...steps.map((s) => s.value), 1);
  return (
    <ol className="space-y-2" aria-label="Embudo de conversión">
      {steps.map((s, i) => {
        const prev = i ? steps[i - 1].value : null;
        return (
          <li key={s.label} className="grid grid-cols-[6.5rem_1fr] items-center gap-3">
            <div className="text-sm font-semibold">{s.label}</div>
            <div className="relative h-11">
              <div className="flex h-full items-center rounded-xl px-3 text-ivory transition-all" style={{ width: `${Math.max(8, (s.value / max) * 100)}%`, background: PALETTE[Math.min(i, 3) === 2 ? 1 : i === 3 ? 3 : i === 1 ? 4 : 0], minWidth: 64 }}>
                <span className="font-heading text-lg font-extrabold num">{s.value.toLocaleString('en-US')}</span>
              </div>
              {prev !== null && prev > 0 && <span className="absolute right-0 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted num">{((s.value / prev) * 100).toFixed(1)}% del paso previo</span>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Matriz de calor con intensidad proporcional al valor (o a la fila). */
export function Heatmap({ rows, cols, values, format = (n) => String(n), rowTotals = true, normalize = 'global', caption, colLabel }: { rows: string[]; cols: string[]; values: number[][]; format?: (n: number) => string; rowTotals?: boolean; normalize?: 'global' | 'row'; caption?: string; colLabel?: (c: string) => string }) {
  const gmax = Math.max(...values.flat(), 1);
  return (
    <div className="overflow-x-auto scroll-thin">
      <table className="w-full min-w-max border-separate border-spacing-1 text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead><tr><th />{cols.map((c) => <th key={c} className="eyebrow px-2 pb-1 text-center">{colLabel ? colLabel(c) : c}</th>)}{rowTotals && <th className="eyebrow px-2 pb-1 text-center">Total</th>}</tr></thead>
        <tbody>
          {rows.map((r, i) => {
            const rmax = Math.max(...values[i], 1);
            const tot = values[i].reduce((a, b) => a + b, 0);
            return (
              <tr key={r}>
                <th scope="row" className="whitespace-nowrap pr-3 text-left text-[13px] font-semibold">{r}</th>
                {values[i].map((v, j) => {
                  const t = v / (normalize === 'row' ? rmax : gmax);
                  return <td key={j} className="rounded-lg px-3 py-2.5 text-center font-semibold num" style={{ background: `color-mix(in srgb, var(--roomi-forest) ${Math.round(t * 88)}%, var(--roomi-ivory))`, color: t > 0.5 ? 'var(--roomi-ivory)' : 'var(--roomi-forest)' }} title={`${r} · ${cols[j]}: ${format(v)}`}>{format(v)}</td>;
                })}
                {rowTotals && <td className="px-3 text-center font-bold num">{format(tot)}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
export function ChartCard({ title, subtitle, children, className, action }: { title: string; subtitle?: string; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={cx('card min-w-0 p-5', className)}>
      <header className="mb-3 flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="font-heading text-base font-bold">{title}</h3>{subtitle && <p className="text-xs text-muted">{subtitle}</p>}</div>{action}</header>
      {children}
    </section>
  );
}
