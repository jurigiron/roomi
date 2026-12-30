import { Printer } from 'lucide-react';
import { Logo } from '@/components/brand';
import { Button, Notice } from '@/components/ui';
import { summarizeChecklist } from '@/domain/construction';
import { dateEs, dateTimeEs, gtq, groupBy } from '@/domain/format';
import { useApp } from '@/stores/appStore';
import { useIndex } from '@/stores/hooks';

const LABEL = { conforme: 'Conforme', observacion: 'Con observación', no_revisado: 'No revisado', no_aplica: 'No aplica' } as const;

/** Acta de entrega imprimible. La firma es simulada y no tiene efecto jurídico. */
export function ActaDocument({ unitId }: { unitId: string }) {
  const index = useIndex();
  const d = useApp((s) => s.deliveries[unitId]);
  const u = index.unit.get(unitId)!;
  const proj = index.project.get(u.projectId)!;
  const type = index.type.get(u.unitTypeId)!;
  const buyer = index.buyerByUnit.get(unitId);
  const person = buyer ? index.person.get(buyer.customerId) : undefined;
  if (!d) return <Notice>Aún no existe un checklist para esta unidad.</Notice>;
  const sum = summarizeChecklist(d.items);
  const rooms = groupBy(d.items, (i) => i.room);
  const pending = d.items.filter((i) => i.status === 'observacion' && i.correction !== 'corregida');
  return (
    <div>
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">Para guardar como PDF, usa «Imprimir» y elige «Guardar como PDF» en el navegador.</p>
        <Button onClick={() => window.print()} data-testid="print-acta"><Printer size={16} /> Imprimir o guardar PDF</Button>
      </div>
      <article className="card print-sheet mx-auto max-w-3xl space-y-6 p-6 sm:p-10" data-testid="acta">
        <header className="flex items-start justify-between gap-4 border-b border-line pb-5">
          <Logo height={34} />
          <div className="text-right text-xs text-muted"><div className="font-bold text-forest">{d.actaId ?? 'BORRADOR DE ACTA'}</div>Versión de checklist {d.version}<br />Emitida: {d.signature ? dateTimeEs(d.signature.signedAt) : 'pendiente de firma'}</div>
        </header>
        <div className="rounded-xl border-2 border-terracotta px-4 py-2 text-center text-[13px] font-bold uppercase tracking-wide text-terracotta-ink">Documento de demostración · firma simulada sin efecto jurídico real</div>
        <section>
          <h1 className="font-heading text-2xl font-extrabold">Acta de entrega de apartamento</h1>
          <dl className="mt-4 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
            <div><dt className="eyebrow">Proyecto</dt><dd className="font-semibold">{proj.name} · {proj.zone}, {proj.municipality}</dd></div>
            <div><dt className="eyebrow">Unidad</dt><dd className="font-semibold">Apartamento {u.number} · {index.tower.get(u.towerId)?.name} · Nivel {u.level}</dd></div>
            <div><dt className="eyebrow">Tipología</dt><dd className="font-semibold">{type.name} · {type.areaM2} m² · {type.bedrooms} hab.</dd></div>
            <div><dt className="eyebrow">Comprador</dt><dd className="font-semibold">{person?.fullName ?? '—'}</dd></div>
            <div><dt className="eyebrow">Precio de compra (referencia)</dt><dd className="font-semibold">{buyer ? gtq(buyer.priceGtq) : '—'}</dd></div>
            <div><dt className="eyebrow">Inspección realizada por</dt><dd className="font-semibold">{d.inspector ?? '—'} · {d.startedAt ? dateEs(d.startedAt) : '—'}</dd></div>
          </dl>
        </section>
        <section>
          <h2 className="font-heading text-lg font-bold">Resumen de la revisión</h2>
          <p className="mt-1 text-sm">{sum.conforme} elementos conformes · {sum.observacion} con observación ({sum.corrected} corregidos y {sum.pendingCorrection} pendientes) · {sum.noAplica} no aplican · {sum.total} revisados en total.</p>
          <div className="mt-3 space-y-3">
            {Object.entries(rooms).map(([room, items]) => (
              <table key={room} className="w-full text-left text-[13px]">
                <caption className="mb-1 text-left font-heading text-sm font-bold">{room}</caption>
                <tbody>{items.map((i) => (<tr key={i.id} className="border-t border-line"><td className="py-1 pr-2">{i.element}</td><td className="w-36 py-1 font-semibold">{LABEL[i.status]}{i.correction === 'corregida' ? ' (corregida)' : ''}</td><td className="py-1 text-muted">{i.comment}</td></tr>))}</tbody>
              </table>
            ))}
          </div>
        </section>
        <section>
          <h2 className="font-heading text-lg font-bold">Observaciones pendientes y compromisos de corrección</h2>
          {pending.length === 0 ? <p className="mt-1 text-sm">No hay observaciones pendientes al momento de la firma.</p> : (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{pending.map((i) => <li key={i.id}><b>{i.room} · {i.element}:</b> {i.comment || 'Corrección pendiente'} — Responsable: {i.responsible || 'por asignar'}.</li>)}</ul>
          )}
          <p className="mt-3 rounded-xl bg-sand-soft p-3 text-[13px]">Firmar esta acta no equivale a renunciar a garantías. Las observaciones pendientes conservan seguimiento y las garantías de la desarrolladora siguen vigentes.</p>
        </section>
        <section className="grid gap-6 sm:grid-cols-2">
          <div><div className="eyebrow">Firma del comprador (simulada)</div>
            <div className="mt-2 min-h-24 rounded-xl border border-dashed border-forest/40 p-3">
              {d.signature ? (<><div className="font-heading text-xl font-bold italic">{d.signature.name}</div><div className="mt-1 text-xs text-muted">Firmado: {dateTimeEs(d.signature.signedAt)}<br />Huella de demostración: {d.signature.hash}</div></>) : <div className="text-sm text-muted">Pendiente de aceptación.</div>}
            </div></div>
          <div><div className="eyebrow">Entrega por la desarrolladora</div><div className="mt-2 min-h-24 rounded-xl border border-dashed border-forest/40 p-3 text-sm"><b>{proj.developerOrgId === 'ORG-D1' ? 'Altos del Valle Desarrollos' : 'Inmobiliaria Nube Verde'}</b><br /><span className="text-muted">Representante simulado · {d.signature ? dateEs(d.signature.signedAt) : '—'}</span></div></div>
        </section>
        <footer className="border-t border-line pt-3 text-[11px] text-muted">ROOMI V0 · Prototipo con datos sintéticos. Este documento no tiene validez legal. Su firma electrónica es una simulación para demostración de producto.</footer>
      </article>
    </div>
  );
}
