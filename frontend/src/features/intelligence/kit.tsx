import { useEffect, useState, type ReactNode } from 'react';
import { Download, Lightbulb, TriangleAlert, TrendingUp } from 'lucide-react';
import { Badge, Button, Card, cx } from '@/components/ui';
import { csvOf, type Filter, type Insight } from '@/domain/analytics';
import { downloadText, monthLabel } from '@/domain/format';
import { repository, type CubeName, type Kpi, type Row } from '@/repositories';
import { useIndex } from '@/stores/hooks';

const cache = new Map<string, Row[]>();
/** Carga perezosa de cubos desde el repositorio (cacheados por sesión). */
export function useCubes<K extends CubeName>(names: K[]): Record<K, Row[]> | null {
  const key = names.join('|');
  const [data, setData] = useState<Record<string, Row[]> | null>(() => (names.every((n) => cache.has(n)) ? Object.fromEntries(names.map((n) => [n, cache.get(n)!])) : null));
  useEffect(() => {
    let alive = true;
    Promise.all(names.map(async (n) => { if (!cache.has(n)) cache.set(n, await repository.loadCube(n)); return [n, cache.get(n)!] as const; })).then((e) => alive && setData(Object.fromEntries(e)));
    return () => { alive = false; };
  }, [key]); // eslint-disable-line
  return data as Record<K, Row[]> | null;
}
export function useKpis(): Kpi[] {
  const [k, setK] = useState<Kpi[]>([]);
  useEffect(() => { repository.loadKpis().then(setK); }, []);
  return k;
}

export function monthOptions(from: string, to: string): string[] {
  const out: string[] = [];
  let [y, m] = from.split('-').map(Number);
  const [ey, em] = to.split('-').map(Number);
  while (y < ey || (y === ey && m <= em)) { out.push(`${y}-${String(m).padStart(2, '0')}`); m++; if (m > 12) { m = 1; y++; } }
  return out;
}

export function FilterBar({ filter, onChange, range, children }: { filter: Filter; onChange: (f: Filter) => void; range: [string, string]; children?: ReactNode }) {
  const index = useIndex();
  const opts = monthOptions(range[0], range[1]);
  const projects = Array.from(index.project.values());
  const toggle = (id: string) => onChange({ ...filter, projects: filter.projects.includes(id) ? filter.projects.filter((x) => x !== id) : [...filter.projects, id] });
  return (
    <Card className="mb-6 flex flex-wrap items-end gap-x-6 gap-y-3 p-4" aria-label="Filtros">
      <div><div className="eyebrow mb-1.5">Proyecto</div><div className="flex flex-wrap gap-1.5" role="group" aria-label="Proyecto">
        <button type="button" onClick={() => onChange({ ...filter, projects: [] })} aria-pressed={filter.projects.length === 0} className={cx('rounded-full px-3 py-1.5 text-[13px] font-semibold', filter.projects.length === 0 ? 'bg-forest text-ivory' : 'bg-forest/8')}>Todos</button>
        {projects.map((p) => <button key={p.projectId} type="button" onClick={() => toggle(p.projectId)} aria-pressed={filter.projects.includes(p.projectId)} data-project={p.projectId} className={cx('rounded-full px-3 py-1.5 text-[13px] font-semibold', filter.projects.includes(p.projectId) ? 'bg-forest text-ivory' : 'bg-forest/8')}>{p.name}</button>)}</div></div>
      <div className="flex items-end gap-2"><label className="text-[13px] font-semibold">Desde<select className="mt-1.5 block h-9 rounded-xl border border-forest/20 bg-white/70 px-2 text-sm" value={filter.from ?? opts[0]} onChange={(e) => onChange({ ...filter, from: e.target.value })} aria-label="Desde">{opts.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}</select></label>
        <label className="text-[13px] font-semibold">Hasta<select className="mt-1.5 block h-9 rounded-xl border border-forest/20 bg-white/70 px-2 text-sm" value={filter.to ?? opts[opts.length - 1]} onChange={(e) => onChange({ ...filter, to: e.target.value })} aria-label="Hasta">{opts.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}</select></label></div>
      {children}
    </Card>
  );
}
export const defaultFilter = (range: [string, string]): Filter => ({ projects: [], from: range[0], to: range[1] });

export function CsvButton({ name, rows }: { name: string; rows: Record<string, unknown>[] }) {
  return <Button size="sm" variant="ghost" onClick={() => downloadText(`roomi_${name}.csv`, csvOf(rows), 'text/csv')} aria-label={`Descargar ${name} en CSV`} disabled={!rows.length}><Download size={14} /> CSV</Button>;
}

export function Hero({ eyebrow, title, subtitle, kpis }: { eyebrow: string; title: string; subtitle: string; kpis: { label: string; value: string; hint?: string }[] }) {
  return (
    <section className="mb-6 overflow-hidden rounded-3xl bg-forest p-6 text-ivory sm:p-8" aria-label={title}>
      <div className="eyebrow !text-ivory/60">{eyebrow}</div>
      <h1 className="font-heading mt-1 text-[28px] font-extrabold leading-tight sm:text-4xl">{title}</h1>
      <p className="mt-1 max-w-2xl text-[15px] text-ivory/70">{subtitle}</p>
      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4 xl:grid-cols-6" data-testid="intel-kpis">
        {kpis.map((k) => <div key={k.label} className="min-w-0 border-l border-ivory/20 pl-4"><dt className="eyebrow !text-ivory/55">{k.label}</dt><dd className="font-heading mt-1 text-[28px] font-extrabold leading-none num sm:text-[32px]">{k.value}</dd>{k.hint && <div className="mt-1 text-xs text-ivory/55">{k.hint}</div>}</div>)}
      </dl>
    </section>
  );
}
export function Insights({ items }: { items: Insight[] }) {
  if (!items.length) return null;
  return (
    <Card className="mb-6 p-5" data-testid="insights">
      <div className="mb-3 flex items-center gap-2"><Lightbulb size={18} className="text-sage-ink" /><h2 className="font-heading font-bold">Hallazgos automáticos</h2><Badge tone="outline">Reglas sobre los datos filtrados</Badge></div>
      <ul className="grid gap-3 md:grid-cols-2">{items.map((i) => (
        <li key={i.id} className={cx('flex gap-3 rounded-2xl p-3.5', i.tone === 'warn' ? 'bg-terracotta-soft' : i.tone === 'good' ? 'bg-sage-soft' : 'bg-sand-soft')}>
          <span className="mt-0.5 shrink-0">{i.tone === 'warn' ? <TriangleAlert size={17} /> : <TrendingUp size={17} />}</span><span className="min-w-0"><b className="block text-sm">{i.title}</b><span className="text-[13px] text-forest/85">{i.detail}</span></span>
        </li>))}</ul>
    </Card>
  );
}
export function Loading() { return <div className="flex h-60 items-center justify-center text-sm text-muted" role="status">Cargando datos analíticos…</div>; }
export function Denominator({ children }: { children: ReactNode }) { return <p className="mt-2 text-[11px] text-muted">{children}</p>; }
