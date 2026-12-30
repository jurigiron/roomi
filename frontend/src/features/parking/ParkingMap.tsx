import { useMemo } from 'react';
import { effectiveStatus, PARKING_FILL, PARKING_LABEL } from '@/domain/parking';
import type { ParkingSpace, ParkingStatus } from '@/domain/types';
import { cx } from '@/components/ui';

const TEXT_ON: Record<ParkingStatus, string> = { libre: '#fff', ocupado: 'var(--roomi-ivory)', reservado: 'var(--roomi-forest)', no_confirmado: 'var(--roomi-forest)' };

function Car({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g transform={`translate(${x} ${y})`} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" opacity=".9">
      <path d="M-15 12 v-14 q0 -9 7 -11 l3 -8 q2 -5 6 -5 h2 q4 0 6 5 l3 8 q7 2 7 11 v14 q0 4 -4 4 h-26 q-4 0 -4 -4 z" />
      <path d="M-9 -9 h18" /><circle cx="-8" cy="8" r="1.8" fill={color} /><circle cx="8" cy="8" r="1.8" fill={color} />
    </g>
  );
}

/** Mapa esquemático interactivo de parqueos de visita (SVG). */
export function ParkingMap({ spaces, now, selectedId, onSelect, unitLabelOf }: { spaces: ParkingSpace[]; now: string; selectedId?: string | null; onSelect: (id: string) => void; unitLabelOf?: (u: string | null) => string }) {
  const sorted = useMemo(() => [...spaces].sort((a, b) => a.code.localeCompare(b.code)), [spaces]);
  const perRow = Math.ceil(sorted.length / 2);
  const W = Math.max(640, perRow * 104 + 80);
  const slotW = 88, slotH = 118, gap = (W - 80 - perRow * slotW) / Math.max(1, perRow - 1);
  const topY = 56, laneY = topY + slotH + 14, botY = laneY + 76;
  const H = botY + slotH + 56;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="group" aria-label="Mapa esquemático de parqueos de visita">
      <defs>
        <pattern id="pk-stripes" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="10" height="10" fill="var(--roomi-ivory-deep)" /><rect width="4" height="10" fill="color-mix(in srgb, var(--roomi-forest) 22%, transparent)" />
        </pattern>
      </defs>
      <rect x="6" y="6" width={W - 12} height={H - 12} rx="26" fill="var(--roomi-paper)" stroke="var(--roomi-line)" />
      <rect x="28" y={laneY} width={W - 56} height="62" rx="10" fill="color-mix(in srgb, var(--roomi-forest) 8%, var(--roomi-ivory))" />
      <line x1="48" x2={W - 140} y1={laneY + 31} y2={laneY + 31} stroke="var(--roomi-muted)" strokeDasharray="12 10" strokeWidth="2" opacity=".55" />
      <path d={`M${W - 120} ${laneY + 31} h46 m-10 -10 l10 10 l-10 10`} fill="none" stroke="var(--roomi-forest)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <text x="40" y="34" className="eyebrow" fill="var(--roomi-muted)" fontSize="11">ENTRADA VEHICULAR</text>
      <text x={W - 40} y={H - 22} textAnchor="end" className="eyebrow" fill="var(--roomi-muted)" fontSize="11">VISTA ESQUEMÁTICA · NO A ESCALA</text>
      {sorted.map((sp, i) => {
        const row = i < perRow ? 0 : 1;
        const col = row === 0 ? i : i - perRow;
        const x = 40 + col * (slotW + gap);
        const y = row === 0 ? topY : botY;
        const st = effectiveStatus(sp, now);
        const sel = selectedId === sp.spaceId;
        return (
          <g key={sp.spaceId} role="button" tabIndex={0} aria-label={`Espacio ${sp.code}: ${PARKING_LABEL[st]}`} aria-pressed={sel} data-space={sp.code} data-status={st}
            onClick={() => onSelect(sp.spaceId)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect(sp.spaceId))} className="cursor-pointer outline-none [&:focus-visible>rect:first-of-type]:stroke-[3]" style={{ transition: 'transform .15s' }}>
            <rect x={x} y={y} width={slotW} height={slotH} rx="12" fill={st === 'no_confirmado' ? 'url(#pk-stripes)' : PARKING_FILL[st]} stroke={sel ? 'var(--roomi-terracotta)' : st === 'no_confirmado' ? 'var(--roomi-muted)' : 'transparent'} strokeWidth={sel ? 4 : 1.5} strokeDasharray={st === 'no_confirmado' && !sel ? '5 4' : undefined} />
            <text x={x + slotW / 2} y={y + 24} textAnchor="middle" fontFamily="var(--font-heading)" fontWeight="800" fontSize="15" fill={TEXT_ON[st]}>{sp.code}</text>
            {st === 'libre' && <text x={x + slotW / 2} y={y + 80} textAnchor="middle" fontFamily="var(--font-heading)" fontWeight="800" fontSize="44" fill="#fff" opacity=".95">P</text>}
            {st === 'ocupado' && <Car x={x + slotW / 2} y={y + 72} color="var(--roomi-ivory)" />}
            {st === 'reservado' && (<g fill="none" stroke="var(--roomi-forest)" strokeWidth="2.6" strokeLinecap="round"><circle cx={x + slotW / 2} cy={y + 70} r="20" /><path d={`M${x + slotW / 2} ${y + 58} v13 l9 5`} /></g>)}
            {st === 'no_confirmado' && <text x={x + slotW / 2} y={y + 80} textAnchor="middle" fontFamily="var(--font-heading)" fontWeight="800" fontSize="34" fill="var(--roomi-muted)">?</text>}
            <text x={x + slotW / 2} y={y + slotH - 10} textAnchor="middle" fontSize="10.5" fontWeight="700" fill={TEXT_ON[st]} opacity=".85">{PARKING_LABEL[st].toUpperCase()}</text>
            {sp.reservedForUnit && st === 'reservado' && <text x={x + slotW / 2} y={y + slotH - 24} textAnchor="middle" fontSize="10" fill="var(--roomi-forest)">{unitLabelOf?.(sp.reservedForUnit).split(' · ')[0]}</text>}
          </g>
        );
      })}
    </svg>
  );
}

export function ParkingLegend({ counts, className }: { counts?: Record<ParkingStatus, number>; className?: string }) {
  return (
    <ul className={cx('flex flex-wrap gap-x-5 gap-y-2 text-[13px]', className)} aria-label="Leyenda">
      {(Object.keys(PARKING_LABEL) as ParkingStatus[]).map((k) => (
        <li key={k} className="flex items-center gap-2">
          <span className={cx('size-4 rounded-md border', k === 'no_confirmado' ? 'stripes border-forest/30' : 'border-transparent')} style={k === 'no_confirmado' ? undefined : { background: PARKING_FILL[k] }} />
          <span className="font-semibold">{PARKING_LABEL[k]}</span>{counts && <span className="num text-muted">{counts[k]}</span>}
        </li>
      ))}
    </ul>
  );
}
