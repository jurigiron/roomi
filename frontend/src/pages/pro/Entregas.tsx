import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, FileText } from 'lucide-react';
import { Badge, Card, DataTable, PageHeader, Progress, Segmented, Stat } from '@/components/ui';
import { summarizeChecklist } from '@/domain/construction';
import { dateEs } from '@/domain/format';
import { ActaDocument } from '@/features/delivery/ActaDocument';
import { ChecklistEditor, SignPanel } from '@/features/delivery/Checklist';
import { useUnitRows } from '@/features/construction/useUnitRows';
import { useApp } from '@/stores/appStore';
import { useIndex, useSession } from '@/stores/hooks';

export default function Entregas() {
  const s = useSession();
  const rows = useUnitRows(s.projectId);
  const deliveries = useApp((x) => x.deliveries);
  const index = useIndex();
  const [tab, setTab] = useState<'proceso' | 'listas' | 'entregadas'>('proceso');
  const list = useMemo(() => {
    const sold = rows.filter((r) => r.sold);
    if (tab === 'entregadas') return sold.filter((r) => r.delivered).sort((a, b) => (b.unit.deliveredDate ?? deliveries[b.unit.unitId]?.signature?.signedAt ?? '').localeCompare(a.unit.deliveredDate ?? deliveries[a.unit.unitId]?.signature?.signedAt ?? ''));
    if (tab === 'listas') return sold.filter((r) => !r.delivered && r.actual >= 100);
    return sold.filter((r) => !r.delivered && (r.actual >= 70 || deliveries[r.unit.unitId])).sort((a, b) => b.actual - a.actual);
  }, [rows, tab, deliveries]);
  const total = rows.filter((r) => r.sold);
  return (
    <>
      <PageHeader eyebrow="ROOMI Pro · Función 14" title="Entregas y checklist digital" subtitle="Revisión por ambiente, observaciones con responsable, reinspecciones y acta de entrega en el expediente del apartamento." />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Vendidas" value={total.length} hint={`de ${rows.length} unidades`} />
        <Stat label="Entregadas" value={total.filter((r) => r.delivered).length} hint="Con acta o entrega registrada" />
        <Stat label="Pendientes de entrega" value={total.filter((r) => !r.delivered).length} hint="Vendidas y aún sin acta" />
        <Stat label="Con observaciones" value={total.filter((r) => r.openObs > 0).length} tone="alert" hint="Seguimiento abierto" />
      </div>
      <div className="mb-4"><Segmented value={tab} onChange={setTab} ariaLabel="Estado de entrega" options={[{ value: 'proceso', label: 'En proceso' }, { value: 'listas', label: 'Listas para entrega' }, { value: 'entregadas', label: 'Entregadas' }]} /></div>
      <DataTable
        columns={[{ key: 'u', label: 'Apartamento' }, { key: 't', label: 'Torre' }, { key: 'ty', label: 'Tipología' }, { key: 'a', label: 'Avance', className: 'min-w-40' }, { key: 'ck', label: 'Checklist' }, { key: 'o', label: 'Observaciones' }, { key: 'f', label: 'Entrega' }, { key: 'x', label: '' }]}
        empty="No hay unidades en esta vista."
        rows={list.slice(0, 60).map((r) => {
          const d = deliveries[r.unit.unitId];
          const sum = d ? summarizeChecklist(d.items) : null;
          return {
            u: <b>Apto. {r.unit.number}</b>, t: r.tower.name, ty: `${r.type.name} · ${r.type.areaM2} m²`,
            a: <div className="flex items-center gap-2"><div className="w-24"><Progress value={r.actual} /></div><span className="num text-xs">{r.actual}%</span></div>,
            ck: sum ? <Badge tone={d!.status === 'firmada' ? 'forest' : sum.observacion ? 'terracotta' : 'sage'}>{d!.status === 'firmada' ? 'Firmada' : `${sum.reviewed}/${sum.total}`}</Badge> : <span className="text-muted">—</span>,
            o: r.openObs ? <Badge tone="terracotta">{r.openObs}</Badge> : <span className="text-muted">0</span>,
            f: r.delivered ? dateEs(r.unit.deliveredDate ?? d?.signature?.signedAt ?? null, { short: true }) : dateEs(r.unit.plannedDeliveryDate, { short: true }),
            x: <Link className="inline-flex items-center gap-1 text-sm font-bold underline-offset-2 hover:underline" to={`/pro/entregas/${encodeURIComponent(r.unit.unitId)}`}>Abrir</Link>,
          };
        })} />
      {list.length > 60 && <p className="mt-2 text-xs text-muted">Mostrando 60 de {list.length}.</p>}
    </>
  );
}

export function EntregaUnit() {
  const { unitId } = useParams();
  const id = decodeURIComponent(unitId ?? '');
  const index = useIndex();
  const u = index.unit.get(id);
  const d = useApp((x) => x.deliveries[id]);
  const [tab, setTab] = useState<'checklist' | 'acta'>('checklist');
  if (!u) return <Card className="p-8 text-center">Unidad no encontrada.</Card>;
  return (
    <>
      <Link to="/pro/entregas" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-forest"><ArrowLeft size={16} /> Entregas</Link>
      <PageHeader eyebrow="Entrega digital" title={`Apartamento ${u.number}`} subtitle={`${index.tower.get(u.towerId)?.name} · ${index.type.get(u.unitTypeId)?.name} · Comprador: ${index.person.get(index.buyerByUnit.get(id)?.customerId ?? '')?.fullName ?? 'sin comprador'}`}
        actions={<Link to={`/pro/avance/${encodeURIComponent(id)}`} className="text-sm font-bold underline">Ver ficha de avance</Link>} />
      <div className="mb-4"><Segmented value={tab} onChange={setTab} options={[{ value: 'checklist', label: 'Checklist' }, { value: 'acta', label: <span className="inline-flex items-center gap-1"><FileText size={13} /> Acta</span> }]} /></div>
      {tab === 'checklist' ? <div className="space-y-4"><ChecklistEditor unitId={id} />{d && <SignPanel unitId={id} />}</div> : <ActaDocument unitId={id} />}
    </>
  );
}
