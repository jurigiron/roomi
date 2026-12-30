import { Check } from 'lucide-react';
import { STAGE_STYLE, type Stage } from '@/domain/construction';
import type { Tower } from '@/domain/types';
import { cx } from '@/components/ui';
import type { UnitRow } from './useUnitRows';

export const STAGES: Stage[] = ['Listo', 'Acabados', 'En obra', 'Inicial'];
const TW = 108, TH = 62, PAD = 62;

export interface MapFilters { towerId: string; level: number | 'all'; stage: Stage | 'all' }

function TowerSvg({ tower, rows, filters, selectedId, onSelect }: { tower: Tower; rows: UnitRow[]; filters: MapFilters; selectedId: string | null; onSelect: (id: string) => void }) {
  const levels = Array.from({ length: tower.levels }, (_, i) => tower.levels - i);
  const W = PAD + 4 * TW + 16, H = 76 + levels.length * TH + 22;
  const avg = rows.length ? Math.round(rows.reduce((a, r) => a + r.actual, 0) / rows.length) : 0;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="group" aria-label={`${tower.name}: ${avg}% de avance promedio`}>
      <path d={`M${PAD - 6} 62 L${W / 2 + PAD / 2 - 4} 14 L${W - 6} 62 Z`} fill="var(--roomi-forest)" />
      <text x={W / 2 + PAD / 2 - 4} y="52" textAnchor="middle" fontFamily="var(--font-heading)" fontWeight="800" fontSize="15" fill="var(--roomi-ivory)">{tower.name.toUpperCase()}</text>
      <rect x={PAD - 6} y="62" width={W - PAD} height={levels.length * TH + 8} fill="var(--roomi-ivory-deep)" rx="4" />
      {levels.map((lv, ri) => {
        const y = 66 + ri * TH;
        const dim = filters.level !== 'all' && filters.level !== lv;
        return (
          <g key={lv} opacity={dim ? 0.28 : 1}>
            <text x="6" y={y + TH / 2 + 4} fontSize="12" fontWeight="800" fontFamily="var(--font-heading)" fill="var(--roomi-muted)">N{String(lv).padStart(2, '0')}</text>
            {rows.filter((r) => r.unit.level === lv).sort((a, b) => a.unit.number - b.unit.number).map((r, ci) => {
              const x = PAD + ci * TW;
              const st = STAGE_STYLE[r.stage];
              const hidden = filters.stage !== 'all' && filters.stage !== r.stage;
              const sel = selectedId === r.unit.unitId;
              return (
                <g key={r.unit.unitId} role="button" tabIndex={0} aria-pressed={sel} data-unit={r.unit.number} data-stage={r.stage}
                  aria-label={`Apartamento ${r.unit.number}, ${Math.round(r.actual)}% de avance, etapa ${r.stage}${r.delivered ? ', entregado' : ''}`}
                  onClick={() => onSelect(r.unit.unitId)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect(r.unit.unitId))}
                  opacity={hidden ? 0.18 : 1} className="cursor-pointer outline-none [&:focus-visible>rect:first-of-type]:stroke-[3]">
                  <rect x={x} y={y} width={TW - 6} height={TH - 6} rx="10" fill={st.bg} stroke={sel ? 'var(--roomi-terracotta)' : r.stage === 'Inicial' ? 'var(--roomi-forest)' : 'transparent'} strokeOpacity={r.stage === 'Inicial' && !sel ? 0.25 : 1} strokeWidth={sel ? 4 : 1.2} />
                  <text x={x + 10} y={y + 22} fontFamily="var(--font-heading)" fontWeight="800" fontSize="16" fill={st.fg}>{r.unit.number}</text>
                  <text x={x + TW - 16} y={y + 22} textAnchor="end" fontWeight="700" fontSize="14" fill={st.fg} className="num">{Math.round(r.actual)}%</text>
                  <rect x={x + 10} y={y + 33} width={TW - 26} height="5" rx="2.5" fill={st.fg} opacity=".25" />
                  <rect x={x + 10} y={y + 33} width={((TW - 26) * Math.min(100, r.actual)) / 100} height="5" rx="2.5" fill={st.fg} />
                  <text x={x + 10} y={y + 50} fontSize="10" fontWeight="600" fill={st.fg} opacity=".85">{r.delivered ? 'Entregado' : r.stage}</text>
                  {r.delivered && <g transform={`translate(${x + TW - 28} ${y + 42})`} stroke={st.fg} strokeWidth="2" fill="none" strokeLinecap="round"><path d="M0 4 l4 4 l8 -9" /></g>}
                  {(r.alerts.length > 0 && !r.delivered) || r.openObs > 0 ? <circle cx={x + TW - 12} cy={y + 8} r="5.5" fill="var(--roomi-terracotta)" stroke="var(--roomi-ivory)" strokeWidth="1.5"><title>{r.alerts.join(' · ')}</title></circle> : null}
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

export function BuildingMap({ towers, rows, filters, selectedId, onSelect }: { towers: Tower[]; rows: UnitRow[]; filters: MapFilters; selectedId: string | null; onSelect: (id: string) => void }) {
  const list = filters.towerId === 'all' ? towers : towers.filter((t) => t.towerId === filters.towerId);
  return (
    <div className={cx('grid gap-6', list.length > 1 && 'lg:grid-cols-2', list.length > 2 && 'xl:grid-cols-3')}>
      {list.map((t) => <TowerSvg key={t.towerId} tower={t} rows={rows.filter((r) => r.unit.towerId === t.towerId)} filters={filters} selectedId={selectedId} onSelect={onSelect} />)}
    </div>
  );
}

export function StageLegend({ className }: { className?: string }) {
  return (
    <ul className={cx('flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]', className)} aria-label="Leyenda de etapas">
      {STAGES.map((s) => <li key={s} className="flex items-center gap-2"><span className="size-4 rounded-md border border-forest/20" style={{ background: STAGE_STYLE[s].bg }} /><span className="font-semibold">{s}</span><span className="text-muted">{s === 'Listo' ? '100%' : s === 'Acabados' ? '70–99%' : s === 'En obra' ? '35–69%' : '< 35%'}</span></li>)}
      <li className="flex items-center gap-2"><span className="size-3 rounded-full bg-terracotta" /><span className="font-semibold">Alerta o pendiente</span></li>
      <li className="flex items-center gap-1.5"><Check size={14} /><span className="font-semibold">Entregado</span></li>
    </ul>
  );
}
