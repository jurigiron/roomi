import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Card, PageHeader, Select, Stat } from '@/components/ui';
import { BuildingMap, StageLegend, STAGES, type MapFilters } from '@/features/construction/BuildingMap';
import { UnitPreview, UnitSheet } from '@/features/construction/UnitSheet';
import { useUnitRows } from '@/features/construction/useUnitRows';
import { useIndex, useSession } from '@/stores/hooks';

export default function Avance() {
  const s = useSession();
  const index = useIndex();
  const rows = useUnitRows(s.projectId);
  const towers = useMemo(() => Array.from(index.tower.values()).filter((t) => t.projectId === s.projectId), [index, s.projectId]);
  const [filters, setFilters] = useState<MapFilters>({ towerId: towers[0]?.towerId ?? 'all', level: 'all', stage: 'all' });
  const [sel, setSel] = useState<string | null>(s.unit && s.unit.projectId === s.projectId && rows.some((r) => r.unit.unitId === s.unit!.unitId) ? s.unit.unitId : 'P01-TN-804');
  const towerId = towers.some((t) => t.towerId === filters.towerId) || filters.towerId === 'all' ? filters.towerId : towers[0]?.towerId ?? 'all';
  const f = { ...filters, towerId };
  const scoped = rows.filter((r) => (towerId === 'all' || r.unit.towerId === towerId));
  const avg = (k: 'actual' | 'planned') => (scoped.length ? Math.round((scoped.reduce((a, r) => a + r[k], 0) / scoped.length) * 10) / 10 : 0);
  const selected = sel && rows.some((r) => r.unit.unitId === sel) ? sel : scoped[0]?.unit.unitId ?? null;
  const levels = Math.max(...towers.map((t) => t.levels), 1);
  return (
    <>
      <PageHeader eyebrow="ROOMI Pro · Función 14" title="Mapa de avance de construcción" subtitle="Cada apartamento por torre y nivel. El porcentaje se recalcula cuando el supervisor actualiza las partidas." />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Avance real" value={`${avg('actual')}%`} hint="Promedio de las unidades visibles" />
        <Stat label="Avance planificado" value={`${avg('planned')}%`} hint={`Desviación ${(avg('actual') - avg('planned')).toFixed(1)} pp`} tone={avg('actual') < avg('planned') - 3 ? 'alert' : 'default'} />
        <Stat label="Listas para entrega" value={scoped.filter((r) => r.actual >= 100 && !r.delivered).length} hint="Al 100% y sin acta firmada" />
        <Stat label="Con alertas" value={scoped.filter((r) => r.alerts.length && !r.delivered).length} hint="Atrasos u observaciones" tone="alert" />
      </div>
      <Card className="mb-5 flex flex-wrap items-end gap-3 p-4">
        <label className="text-[13px] font-semibold">Torre<Select className="mt-1 min-w-40" value={towerId} onChange={(e) => setFilters({ ...f, towerId: e.target.value })} aria-label="Filtrar por torre">{towers.map((t) => <option key={t.towerId} value={t.towerId}>{t.name}</option>)}<option value="all">Todas las torres</option></Select></label>
        <label className="text-[13px] font-semibold">Nivel<Select className="mt-1 min-w-36" value={String(f.level)} onChange={(e) => setFilters({ ...f, level: e.target.value === 'all' ? 'all' : Number(e.target.value) })} aria-label="Filtrar por nivel"><option value="all">Todos los niveles</option>{Array.from({ length: levels }, (_, i) => levels - i).map((l) => <option key={l} value={l}>Nivel {l}</option>)}</Select></label>
        <label className="text-[13px] font-semibold">Estado<Select className="mt-1 min-w-36" value={f.stage} onChange={(e) => setFilters({ ...f, stage: e.target.value as MapFilters['stage'] })} aria-label="Filtrar por estado"><option value="all">Todos los estados</option>{STAGES.map((st) => <option key={st}>{st}</option>)}</Select></label>
        <StageLegend className="ml-auto" />
      </Card>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Card className="p-4 sm:p-6"><BuildingMap towers={towers} rows={rows} filters={f} selectedId={selected} onSelect={setSel} />
          <p className="mt-4 text-xs text-muted">Vista esquemática por nivel. Los porcentajes provienen de los datos sintéticos y de los cambios de esta sesión; no representan un plano ejecutado.</p></Card>
        <div className="xl:sticky xl:top-20">{selected && <UnitPreview unitId={selected} />}</div>
      </div>
    </>
  );
}

export function AvanceUnit() {
  const { unitId } = useParams();
  const index = useIndex();
  const id = decodeURIComponent(unitId ?? '');
  if (!index.unit.has(id)) return <Card className="p-8 text-center">No encontramos esa unidad. <Link className="font-bold underline" to="/pro/avance">Volver al mapa</Link></Card>;
  return (
    <>
      <Link to="/pro/avance" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-forest"><ArrowLeft size={16} /> Mapa de avance</Link>
      <PageHeader eyebrow="Ficha de unidad" title={`Apartamento ${index.unit.get(id)!.number}`} subtitle={`${index.tower.get(index.unit.get(id)!.towerId)?.name} · ${index.project.get(index.unit.get(id)!.projectId)?.name}`} />
      <UnitSheet unitId={id} />
    </>
  );
}
