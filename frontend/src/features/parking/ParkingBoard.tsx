import { useMemo, useState } from 'react';
import { Clock, Info, RefreshCw } from 'lucide-react';
import { Badge, Button, Card, Notice, Select, cx, toast } from '@/components/ui';
import { dateTimeEs, relativeTime } from '@/domain/format';
import { effectiveStatus, PARKING_LABEL, parkingSummary, STALE_MINUTES } from '@/domain/parking';
import { unitLabel } from '@/domain/session';
import type { ParkingStatus } from '@/domain/types';
import { useApp } from '@/stores/appStore';
import { useIndex, useNow, useSession } from '@/stores/hooks';
import { ParkingLegend, ParkingMap } from './ParkingMap';

export function ParkingBoard({ editable }: { editable?: boolean }) {
  const s = useSession();
  const now = useNow();
  const index = useIndex();
  const all = useApp((x) => x.parking);
  const setParking = useApp((x) => x.setParking);
  const spaces = useMemo(() => all.filter((p) => p.projectId === s.projectId), [all, s.projectId]);
  const sum = useMemo(() => parkingSummary(spaces, now), [spaces, now]);
  const [sel, setSel] = useState<string | null>(null);
  const cur = spaces.find((x) => x.spaceId === sel) ?? null;
  const [forUnit, setForUnit] = useState('');
  const st = cur ? effectiveStatus(cur, now) : null;
  const units = index.unitsByProject.get(s.projectId) ?? [];

  const update = (status: ParkingStatus) => {
    if (!cur) return;
    if (status === 'reservado' && !forUnit) { toast.warn('Elige el apartamento para el que se reserva el espacio.'); return; }
    setParking(cur.spaceId, status, status === 'reservado' ? forUnit : null);
    toast.ok(`Espacio ${cur.code}: ${PARKING_LABEL[status].toLowerCase()}.`);
  };
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="space-y-4">
        <Card className="p-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="eyebrow">Parqueos de visita · {s.project.name}</div>
              <div className="font-heading mt-1 text-[34px] font-extrabold leading-none num" data-testid="parking-free">{sum.counts.libre} <span className="text-lg font-bold text-muted">disponibles de {sum.total}</span></div>
            </div>
            <div className="text-right text-[13px] text-muted"><Clock size={14} className="mr-1 inline" />Última actualización: <b className="text-forest">{sum.lastUpdated ? dateTimeEs(sum.lastUpdated) : '—'}</b><br />Fuente: actualización manual de seguridad</div>
          </div>
          <div className="mt-4"><ParkingMap spaces={spaces} now={now} selectedId={sel} onSelect={setSel} unitLabelOf={(u) => unitLabel(u, index)} /></div>
          <ParkingLegend counts={sum.counts} className="mt-3" />
        </Card>
        <Notice tone="info" title="Evita falsas certezas">Si un espacio lleva más de {STALE_MINUTES / 60} horas sin actualizarse se muestra como «no confirmado». Ver la disponibilidad no equivale a reservar ni garantiza un cupo.</Notice>
      </div>
      <aside className="space-y-3">
        <Card className="p-5" aria-live="polite">
          {!cur ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center text-sm text-muted"><Info size={22} />Selecciona un espacio del mapa para ver su detalle{editable ? ' y actualizar su estado' : ''}.</div>
          ) : (
            <div data-testid="parking-detail">
              <div className="eyebrow">Espacio</div>
              <div className="flex items-center justify-between"><h3 className="font-heading text-3xl font-extrabold">{cur.code}</h3><Badge tone={st === 'libre' ? 'sage' : st === 'ocupado' ? 'forest' : st === 'reservado' ? 'sand' : 'neutral'}>{PARKING_LABEL[st!]}</Badge></div>
              <dl className="mt-3 space-y-1.5 text-sm">
                <div className="flex justify-between"><dt className="text-muted">Zona</dt><dd className="font-semibold">{cur.zone}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Actualizado</dt><dd className="font-semibold">{relativeTime(cur.lastUpdated, now)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Por</dt><dd className="font-semibold">{cur.updatedBy}</dd></div>
                {cur.reservedForUnit && st === 'reservado' && <div className="flex justify-between"><dt className="text-muted">Reservado para</dt><dd className="font-semibold">{unitLabel(cur.reservedForUnit, index).split(' · ')[0]}</dd></div>}
                {cur.status !== st && <p className="rounded-xl bg-sand-soft p-2 text-xs text-coffee">Último estado registrado: {PARKING_LABEL[cur.status].toLowerCase()}. Se muestra «no confirmado» por falta de actualización reciente.</p>}
              </dl>
              {editable && (
                <div className="mt-4 space-y-2 border-t border-line pt-4">
                  <div className="eyebrow">Actualizar estado</div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="secondary" size="sm" onClick={() => update('libre')} className={cx(cur.status === 'libre' && '!bg-sage !text-white')}>Disponible</Button>
                    <Button variant="secondary" size="sm" onClick={() => update('ocupado')}>Ocupado</Button>
                    <Button variant="secondary" size="sm" onClick={() => update('reservado')}>Reservado</Button>
                    <Button variant="secondary" size="sm" onClick={() => update('no_confirmado')}>Sin confirmar</Button>
                  </div>
                  <Select aria-label="Apartamento para reserva" value={forUnit} onChange={(e) => setForUnit(e.target.value)}><option value="">Reservar para…</option>{units.filter((u) => !!u.deliveredDate).map((u) => <option key={u.unitId} value={u.unitId}>Apto. {u.number} · {index.tower.get(u.towerId)?.name}</option>)}</Select>
                  <Button variant="ghost" size="sm" className="w-full" onClick={() => update(cur.status)}><RefreshCw size={14} /> Confirmar sin cambios</Button>
                </div>
              )}
            </div>
          )}
        </Card>
      </aside>
    </div>
  );
}
