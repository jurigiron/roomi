import { Check } from 'lucide-react';
import { Badge, cx, type Tone } from '@/components/ui';
import { STATUS_LABEL, WORKFLOW, stageIndex } from '@/domain/services';
import type { WorkStatus } from '@/domain/types';

export const WO_TONE: Record<WorkStatus, Tone> = {
  solicitada: 'sand', en_revision: 'sand', cotizada: 'terracotta', aceptada: 'sage', asignada: 'sage', programada: 'sage', en_ejecucion: 'forest', evidencia: 'forest', cerrada: 'neutral', rechazada: 'outline', cancelada: 'outline',
};
export function WoBadge({ status }: { status: WorkStatus }) { return <Badge tone={WO_TONE[status]} dot>{STATUS_LABEL[status]}</Badge>; }

/** Línea de flujo: solicitud → revisión → cotización → aceptación → asignación → programación → ejecución → evidencia → cierre. */
export function WorkflowSteps({ status, compact }: { status: WorkStatus; compact?: boolean }) {
  const cur = stageIndex(status);
  return (
    <ol className="flex items-start gap-0.5 overflow-x-auto pb-1 scroll-thin" aria-label="Flujo del servicio">
      {WORKFLOW.map((w, i) => {
        const done = cur > i || status === 'cerrada', active = cur === i && status !== 'cerrada';
        return (
          <li key={w.status} className={cx('flex min-w-[3.6rem] flex-1 flex-col items-center gap-1 text-center', compact && 'min-w-9')}>
            <span className={cx('flex size-6 items-center justify-center rounded-full text-[10px] font-bold', done ? 'bg-forest text-ivory' : active ? 'bg-sand ring-2 ring-forest' : 'bg-forest/10')}>{done ? <Check size={12} /> : i + 1}</span>
            {!compact && <span className={cx('text-[10px] leading-tight', active ? 'font-bold' : 'text-muted')}>{w.label}</span>}
          </li>
        );
      })}
    </ol>
  );
}
