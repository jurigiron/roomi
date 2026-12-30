import { useMemo } from 'react';
import { deviation, stageOf, summarizeChecklist, weightedProgress, type Stage } from '@/domain/construction';
import { isUnitDelivered } from '@/domain/session';
import type { Tower, Unit, UnitType } from '@/domain/types';
import { useApp } from '@/stores/appStore';
import { useIndex } from '@/stores/hooks';

export interface UnitRow {
  unit: Unit; tower: Tower; type: UnitType; actual: number; planned: number; dev: number; stage: Stage; delivered: boolean;
  openObs: number; alerts: string[]; sold: boolean;
}
/** Une catálogo + estado simulado de avance para pintar el mapa del edificio. Recalcula cuando el supervisor actualiza partidas. */
export function useUnitRows(projectId: string): UnitRow[] {
  const index = useIndex();
  const construction = useApp((s) => s.construction);
  const deliveries = useApp((s) => s.deliveries);
  const observations = useApp((s) => s.observations);
  return useMemo(() => {
    const open = new Map<string, number>();
    for (const o of observations) if (o.status === 'abierta') open.set(o.unitId, (open.get(o.unitId) ?? 0) + 1);
    return (index.unitsByProject.get(projectId) ?? []).map((unit) => {
      const c = construction[unit.unitId];
      const actual = c ? weightedProgress(c.partidas) : 0;
      const planned = c ? weightedProgress(c.partidas, 'planned') : 0;
      const delivered = isUnitDelivered(unit, { deliveries });
      const d = deliveries[unit.unitId];
      const openObs = (open.get(unit.unitId) ?? 0) + (d ? summarizeChecklist(d.items).pendingCorrection : 0);
      const dev = deviation(actual, planned);
      const alerts: string[] = [];
      if (!delivered && dev <= -8) alerts.push(`Atraso de ${Math.abs(dev)} pp frente al plan`);
      if (openObs > 0) alerts.push(`${openObs} observaciones pendientes`);
      if (!delivered && actual >= 100) alerts.push('Lista para entrega');
      return { unit, tower: index.tower.get(unit.towerId)!, type: index.type.get(unit.unitTypeId)!, actual, planned, dev, stage: stageOf(actual), delivered, openObs, alerts, sold: unit.commercialStatus === 'vendido' || !!index.buyerByUnit.get(unit.unitId) };
    });
  }, [index, projectId, construction, deliveries, observations]);
}
