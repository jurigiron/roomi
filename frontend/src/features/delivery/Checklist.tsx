import { useState } from 'react';
import { Camera, Check, ChevronDown, CircleSlash, Eye, FileSignature, MessageSquare, RotateCcw, TriangleAlert } from 'lucide-react';
import { Badge, Button, Card, Input, Notice, Progress, Select, cx, toast } from '@/components/ui';
import { canSign, summarizeChecklist } from '@/domain/construction';
import { groupBy } from '@/domain/format';
import { can } from '@/domain/roles';
import type { ChecklistItem, ItemStatus } from '@/domain/types';
import { useApp } from '@/stores/appStore';
import { useSession } from '@/stores/hooks';

const RESPONSIBLES = ['Cuadrilla de acabados', 'Subcontratista plomería', 'Subcontratista eléctrico', 'Carpintería de obra', 'Supervisor de obra'];
const OPTIONS: { v: ItemStatus; label: string; icon: typeof Check; cls: string }[] = [
  { v: 'conforme', label: 'Conforme', icon: Check, cls: 'data-[on=true]:bg-sage data-[on=true]:text-white' },
  { v: 'observacion', label: 'Observación', icon: TriangleAlert, cls: 'data-[on=true]:bg-terracotta data-[on=true]:text-white' },
  { v: 'no_aplica', label: 'N/A', icon: CircleSlash, cls: 'data-[on=true]:bg-forest data-[on=true]:text-ivory' },
  { v: 'no_revisado', label: 'Sin revisar', icon: Eye, cls: 'data-[on=true]:bg-ivory-deep' },
];

function ItemRow({ unitId, item, canEdit, signed }: { unitId: string; item: ChecklistItem; canEdit: boolean; signed: boolean }) {
  const set = useApp((s) => s.setChecklistItem);
  const reinspect = useApp((s) => s.reinspectItem);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const obs = item.status === 'observacion';
  return (
    <li className={cx('rounded-xl border px-3 py-2.5', obs ? 'border-terracotta/40 bg-terracotta-soft/50' : 'border-line bg-paper')} data-item={item.id}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="min-w-44 flex-1"><div className="text-sm font-semibold">{item.element}</div><div className="text-xs text-muted">{item.category}{item.evidence.length ? ` · ${item.evidence.length} evidencia(s)` : ''}</div></div>
        <div role="group" aria-label={`Estado de ${item.element}`} className="inline-flex overflow-hidden rounded-full border border-forest/20">
          {OPTIONS.map((o) => (
            <button key={o.v} type="button" data-on={item.status === o.v} disabled={!canEdit || signed} title={o.label} aria-pressed={item.status === o.v}
              onClick={() => { set(unitId, item.id, { status: o.v }); if (o.v === 'observacion') setOpen(true); }}
              className={cx('inline-flex h-8 items-center gap-1 px-2.5 text-xs font-semibold transition-colors hover:bg-forest/8 disabled:cursor-not-allowed', o.cls)}>
              <o.icon size={13} /><span className="hidden sm:inline">{o.label}</span>
            </button>
          ))}
        </div>
        <button type="button" aria-label="Detalles" onClick={() => setOpen((v) => !v)} className="rounded-full p-1.5 hover:bg-forest/8"><ChevronDown size={16} className={cx('transition-transform', open && 'rotate-180')} /></button>
      </div>
      {(open || obs) && (
        <div className="mt-3 grid gap-2 border-t border-line/70 pt-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><Input disabled={!canEdit || signed} value={item.comment} onChange={(e) => set(unitId, item.id, { comment: e.target.value })} placeholder="Comentario u observación" aria-label="Comentario" /></div>
          <Select disabled={!canEdit || signed} value={item.responsible} onChange={(e) => set(unitId, item.id, { responsible: e.target.value })} aria-label="Responsable de corrección"><option value="">Responsable de corrección…</option>{RESPONSIBLES.map((r) => <option key={r}>{r}</option>)}</Select>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" disabled={!canEdit || signed} onClick={() => set(unitId, item.id, { addEvidence: `Foto ${item.evidence.length + 1}: ${item.element}` })}><Camera size={14} /> Agregar evidencia</Button>
            <span className="text-xs text-muted">{item.evidence.join(' · ')}</span>
          </div>
          {obs && (
            <div className="rounded-xl bg-white/70 p-2.5 sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-bold">Seguimiento: <Badge tone={item.correction === 'corregida' ? 'sage' : 'terracotta'}>{item.correction === 'corregida' ? 'Corregida' : 'Pendiente de corrección'}</Badge></span>
                {canEdit && (<div className="flex flex-wrap gap-2"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Nota de reinspección" className="!h-8 !w-44" aria-label="Nota de reinspección" /><Button size="sm" variant="secondary" onClick={() => { reinspect(unitId, item.id, 'persiste', note || 'La observación persiste'); setNote(''); }}>Persiste</Button><Button size="sm" onClick={() => { reinspect(unitId, item.id, 'conforme', note || 'Corrección verificada'); setNote(''); toast.ok('Reinspección registrada: observación corregida.'); }}><RotateCcw size={13} /> Corregida</Button></div>)}
              </div>
              {item.reinspections.length > 0 && <ul className="mt-2 space-y-0.5 text-xs text-muted">{item.reinspections.map((r, i) => <li key={i}>• Reinspección {i + 1}: {r.result === 'conforme' ? 'corregida' : 'persiste'} — {r.note} ({r.by})</li>)}</ul>}
            </div>
          )}
        </div>
      )}
    </li>
  );
}

export function ChecklistEditor({ unitId }: { unitId: string }) {
  const s = useSession();
  const d = useApp((x) => x.deliveries[unitId]);
  const start = useApp((x) => x.startChecklist);
  const markRoom = useApp((x) => x.markRoom);
  const construction = useApp((x) => x.construction[unitId]);
  const canEdit = can(s.roleId, 'checklist.inspect');
  const [filter, setFilter] = useState<'todos' | 'pendientes' | 'observaciones'>('todos');
  const ready = construction ? construction.partidas.every((p) => p.actual >= 100) : false;
  if (!d) {
    return (
      <Card className="p-6">
        <h3 className="font-heading text-lg font-bold">Checklist digital de entrega</h3>
        <p className="mt-1 max-w-xl text-sm text-muted">Se genera por tipología e incluye pisos, muros, ventanas, puertas, grifos, sanitarios, iluminación, tomacorrientes, gabinetes y acabados, agrupados por ambiente.</p>
        {!ready && <div className="mt-3"><Notice tone="warn">La obra de esta unidad aún no está al 100%. Pide al supervisor que complete el avance antes de iniciar la inspección.</Notice></div>}
        <Button className="mt-4" disabled={!canEdit || !ready} onClick={() => start(unitId)} data-testid="start-checklist">Iniciar inspección de entrega</Button>
        {!canEdit && <p className="mt-2 text-xs text-muted">Solo inspección de calidad o supervisión pueden iniciar el checklist.</p>}
      </Card>
    );
  }
  const sum = summarizeChecklist(d.items);
  const rooms = groupBy(d.items, (i) => i.room);
  const visible = (i: ChecklistItem) => filter === 'todos' ? true : filter === 'pendientes' ? i.status === 'no_revisado' : i.status === 'observacion';
  return (
    <div className="space-y-4" data-testid="checklist">
      <Card className="p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div><div className="eyebrow">Inspección de entrega · v{d.version.replace('v', '')}</div><div className="font-heading text-3xl font-extrabold num">{sum.conforme} <span className="text-lg text-muted">de {sum.total} conformes</span></div></div>
          <div className="flex flex-wrap gap-2"><Badge tone="sage">{sum.conforme} conformes</Badge><Badge tone="terracotta">{sum.observacion} con observación</Badge><Badge tone="neutral">{sum.noRevisado} sin revisar</Badge><Badge tone="outline">{sum.noAplica} N/A</Badge></div>
        </div>
        <div className="mt-3"><Progress value={(sum.reviewed / sum.total) * 100} tone="sage" label="Elementos revisados" /></div>
        <div className="mt-3 flex flex-wrap gap-2">{(['todos', 'pendientes', 'observaciones'] as const).map((f) => <button key={f} type="button" onClick={() => setFilter(f)} className={cx('rounded-full px-3 py-1 text-xs font-bold capitalize', filter === f ? 'bg-forest text-ivory' : 'bg-forest/8')}>{f === 'pendientes' ? `Sin revisar (${sum.noRevisado})` : f === 'observaciones' ? `Observaciones (${sum.observacion})` : 'Todos'}</button>)}</div>
      </Card>
      {Object.entries(rooms).map(([room, items]) => {
        const shown = items.filter(visible);
        if (!shown.length) return null;
        const pend = items.filter((i) => i.status === 'no_revisado').length;
        return (
          <section key={room} aria-label={room}>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h3 className="font-heading text-base font-bold">{room}</h3>
              {canEdit && !d.signature && pend > 0 && <Button size="sm" variant="ghost" onClick={() => markRoom(unitId, room, 'conforme')} data-testid={`room-ok-${room}`}><Check size={14} /> Marcar {pend} como conformes</Button>}</div>
            <ul className="space-y-2">{shown.map((i) => <ItemRow key={i.id} unitId={unitId} item={i} canEdit={canEdit} signed={!!d.signature} />)}</ul>
          </section>
        );
      })}
    </div>
  );
}

export function SignPanel({ unitId }: { unitId: string }) {
  const s = useSession();
  const d = useApp((x) => x.deliveries[unitId]);
  const sign = useApp((x) => x.signActa);
  const [name, setName] = useState(s.actor.name);
  const [ok, setOk] = useState(false);
  if (!d) return null;
  const c = canSign(d);
  const sum = summarizeChecklist(d.items);
  if (d.signature) return <Notice tone="good" title="Acta firmada (simulada)">El acta quedó guardada en el pasaporte digital del apartamento. Las {sum.pendingCorrection} observaciones pendientes conservan seguimiento.</Notice>;
  const allowed = can(s.roleId, 'checklist.sign');
  return (
    <Card className="p-5" data-testid="sign-panel">
      <div className="flex items-center gap-2"><FileSignature size={18} /><h3 className="font-heading text-lg font-bold">Firma del comprador</h3></div>
      <p className="mt-1 text-sm text-muted">Revisión en conjunto: el acta detalla elementos conformes, observaciones pendientes y compromisos de corrección.</p>
      {!c.ok && <div className="mt-3"><Notice tone="warn">{c.reason}</Notice></div>}
      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <label className="block text-[13px] font-semibold">Nombre completo para la firma simulada<Input value={name} onChange={(e) => setName(e.target.value)} disabled={!allowed || !c.ok} className="mt-1.5" /></label>
        <Button disabled={!allowed || !c.ok || !ok} onClick={() => { const r = sign(unitId, name); r.ok ? toast.ok('Acta firmada. Ya está en tu expediente digital.') : toast.warn(r.errors[0]); }} data-testid="sign-button"><FileSignature size={16} /> Firmar acta</Button>
      </div>
      <label className="mt-3 flex items-start gap-2 text-sm"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-1 accent-[var(--roomi-forest)]" data-testid="sign-consent" /><span>Entiendo que esta firma es <b>simulada</b>, no tiene efecto jurídico real y que firmar no implica renunciar a mis garantías.</span></label>
      {!allowed && <p className="mt-2 flex items-center gap-1 text-xs text-muted"><MessageSquare size={12} />Solo el comprador firma el acta. Cambia a su rol para completar el proceso.</p>}
    </Card>
  );
}
