import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Badge, Button, Card, cx, type Tone } from '@/components/ui';
import { dayLoad, MAX_MOVES_PER_DAY, MOVE_STATUS_LABEL } from '@/domain/moves';
import { addDays, monthName, parseIso, toDay, WEEKDAYS_SHORT } from '@/domain/format';
import type { MoveRequest, MoveStatus } from '@/domain/types';

export const MOVE_TONE: Record<MoveStatus, Tone> = { solicitada: 'sand', aprobada: 'sage', rechazada: 'terracotta', reprogramada: 'sand', cerrada: 'neutral', cancelada: 'neutral' };
export function MoveBadge({ status }: { status: MoveStatus }) { return <Badge tone={MOVE_TONE[status]} dot>{MOVE_STATUS_LABEL[status]}</Badge>; }

/** Calendario mensual con ocupación de mudanzas por día. */
export function MoveCalendar({ moves, projectId, today, selected, onSelect, unitId }: { moves: MoveRequest[]; projectId: string; today: string; selected?: string; onSelect: (d: string) => void; unitId?: string | null }) {
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const cells = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const lead = (first.getDay() + 6) % 7; // semana inicia lunes
    const days = new Date(y, m, 0).getDate();
    return [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => toDay(new Date(y, m - 1, i + 1)))] as (string | null)[];
  }, [month]);
  const shift = (n: number) => { const [y, m] = month.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); setMonth(toDay(d).slice(0, 7)); };
  const [yy, mm] = month.split('-').map(Number);
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-heading text-lg font-bold capitalize">{monthName(mm)} {yy}</h3>
        <div className="flex gap-1"><button aria-label="Mes anterior" className="rounded-full p-2 hover:bg-forest/8" onClick={() => shift(-1)}><ChevronLeft size={18} /></button><button aria-label="Mes siguiente" className="rounded-full p-2 hover:bg-forest/8" onClick={() => shift(1)}><ChevronRight size={18} /></button></div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-muted">{['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => <div key={d} className="py-1">{d}</div>)}</div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <div key={i} />;
          const load = dayLoad(moves, projectId, d);
          const mine = unitId ? moves.some((m) => m.unitId === unitId && m.requestedDate === d && ['solicitada', 'aprobada'].includes(m.status)) : false;
          const past = d < today, sunday = parseIso(d).getDay() === 0;
          const full = load.length >= MAX_MOVES_PER_DAY;
          return (
            <button key={d} type="button" disabled={past || sunday} onClick={() => onSelect(d)} aria-label={`${d}${load.length ? `, ${load.length} mudanzas` : ''}`} aria-pressed={selected === d}
              className={cx('relative flex aspect-square min-h-10 flex-col items-center justify-center rounded-xl text-sm font-semibold transition-colors', selected === d ? 'bg-forest text-ivory' : full ? 'bg-terracotta-soft' : load.length ? 'bg-sand-soft' : 'hover:bg-forest/8', (past || sunday) && 'opacity-30', mine && selected !== d && 'ring-2 ring-sage')}>
              {Number(d.slice(8))}
              {load.length > 0 && <span className="mt-0.5 flex gap-0.5">{load.map((m) => <span key={m.moveId} className={cx('size-1.5 rounded-full', selected === d ? 'bg-ivory' : m.status === 'aprobada' ? 'bg-forest' : 'bg-terracotta')} />)}</span>}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted"><span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-forest" />Aprobada</span><span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-terracotta" />Pendiente</span><span>Cupo: {MAX_MOVES_PER_DAY} por día</span></div>
    </div>
  );
}
export { Card, Button, addDays, WEEKDAYS_SHORT };
