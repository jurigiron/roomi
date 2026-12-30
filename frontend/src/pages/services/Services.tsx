import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Camera, ChevronLeft, ChevronRight, ClipboardList, Hammer, MapPin, Plug, Star, Wrench, Zap, Droplets, Tv, Sofa, Settings } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Field, Input, KV, Modal, Notice, PageHeader, Segmented, Select, Stat, Textarea, cx, report, toast } from '@/components/ui';
import { WoBadge, WorkflowSteps } from '@/features/services/WorkOrderParts';
import { addDays, dateEs, dateTimeEs, gtq, timeEs, toDay, parseIso, weekday } from '@/domain/format';
import { can } from '@/domain/roles';
import { freeSlots, nextAction, STATUS_LABEL, techHasSkill, techLoad, techOrders, warrantyCoverage, categoryForService, WORK_END, WORK_START } from '@/domain/services';
import type { ServiceDef, WorkOrder } from '@/domain/types';
import { useApp } from '@/stores/appStore';
import { useIndex, useNow, useSeed, useSession } from '@/stores/hooks';

const ICON: Record<string, typeof Wrench> = { calentador: Zap, microondas: Plug, television: Tv, cortinas: Sofa, electrodomestico: Settings, plomeria: Droplets, electricidad: Zap, carpinteria: Hammer, general: Wrench };

function useSvc() {
  const seed = useSeed();
  return (code: string) => seed.catalog.services.find((x) => x.serviceCode === code);
}

export function Contratar() {
  const seed = useSeed();
  const s = useSession();
  const now = useNow();
  const [params] = useSearchParams();
  const request = useApp((x) => x.requestService);
  const reportIncident = useApp((x) => x.reportIncident);
  const [kind, setKind] = useState<'Instalación' | 'Reparación' | 'Mantenimiento'>('Instalación');
  const [sel, setSel] = useState<ServiceDef | null>(null);
  const [desc, setDesc] = useState('');
  const [date, setDate] = useState(addDays(now, 5));
  const productId = params.get('producto');
  useEffect(() => {
    const code = params.get('servicio');
    const sv = seed.catalog.services.find((x) => x.serviceCode === code);
    if (sv) { setSel(sv); setKind(sv.category); setDesc(`Instalación de producto del catálogo (${productId ?? ''}). `); }
  }, [params, seed, productId]);
  const list = seed.catalog.services.filter((x) => x.category === kind);
  const cov = sel && sel.category === 'Reparación' ? warrantyCoverage(s.unit?.deliveredDate ?? null, categoryForService(sel), now.slice(0, 10)) : null;
  const allowed = can(s.roleId, 'service.request');
  const submit = () => { const r = request({ serviceCode: sel!.serviceCode, description: desc, preferredDate: date, productLineId: productId }); if (report(r, 'Solicitud enviada. El equipo de ROOMI la revisará.')) { setSel(null); setDesc(''); } };
  return (
    <>
      <PageHeader eyebrow="ROOMI Services · Funciones 05 y 13" title="Tu equipo técnico de confianza" subtitle="ROOMI administra el servicio completo: solicitud, cotización, asignación, agenda, ejecución con evidencia, cierre y garantía." />
      <div className="mb-5"><Segmented value={kind} onChange={setKind} options={[{ value: 'Instalación', label: 'Instalaciones' }, { value: 'Reparación', label: 'Reparaciones' }, { value: 'Mantenimiento', label: 'Mantenimiento' }]} /></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((sv) => { const I = ICON[sv.subcategory] ?? Wrench; return (
          <button key={sv.serviceCode} type="button" onClick={() => { setSel(sv); setDesc(''); }} data-service={sv.serviceCode} className="flex gap-4 rounded-2xl border border-line bg-paper p-4 text-left transition-colors hover:border-forest/40">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-sage-soft"><I size={22} /></span>
            <span className="min-w-0 flex-1"><b className="font-heading block leading-snug">{sv.name}</b><span className="mt-1 block text-[13px] text-muted">{sv.requirements}</span><span className="mt-2 flex flex-wrap gap-2 text-xs"><Badge tone="sand">desde {gtq(sv.basePriceGtq)}</Badge><Badge tone="outline">{sv.durationHours} h</Badge><Badge tone="outline">garantía {sv.warrantyDays} d</Badge></span></span>
          </button>); })}
      </div>
      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        {[['Residente', ['Solicita y describe', 'Acepta o reprograma', 'Autoriza acceso', 'Revisa y califica']], ['ROOMI', ['Clasifica y verifica', 'Asigna y cotiza', 'Coordina y monitorea', 'Cobra y da soporte']], ['Técnico', ['Confirma capacidad', 'Revisa requisitos', 'Ejecuta con seguridad', 'Registra evidencia']]].map(([t, items]) => <Card key={t as string} className="p-5"><div className="eyebrow">{t as string}</div><ul className="mt-2 space-y-1.5 text-sm">{(items as string[]).map((i, n) => <li key={i} className="flex gap-2"><span className="font-heading font-bold text-sage-ink">{n + 1}</span>{i}</li>)}</ul></Card>)}
      </div>
      <Modal open={!!sel} onClose={() => setSel(null)} wide title={sel?.name ?? ''} footer={<><Button variant="ghost" onClick={() => setSel(null)}>Cancelar</Button>{cov?.covered && <Button variant="secondary" onClick={() => { const r = reportIncident({ category: categoryForService(sel!), description: desc.length >= 8 ? desc : `Posventa: ${sel!.name}`, location: `Apartamento ${s.unit?.number}`, priority: 'media', evidence: [], unitScoped: true, isWarranty: true }); if (report(r, 'Reporte de posventa creado sin costo.')) setSel(null); }}>Reportar como posventa</Button>}<Button disabled={!allowed || !s.unitId} onClick={submit} data-testid="submit-service">Solicitar cotización</Button></>}>
        {sel && <div className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-3"><Stat label="Precio base" value={gtq(sel.basePriceGtq)} /><Stat label="Duración" value={`${sel.durationHours} h`} /><Stat label="Garantía" value={`${sel.warrantyDays} d`} /></div>
          <Notice title="Requisitos">{sel.requirements}</Notice>
          {cov && (cov.covered ? <Notice tone="good" title="Podría estar cubierto por la garantía de la desarrolladora">{cov.reason} Si lo reportas como posventa no pagas; si prefieres que lo atienda ROOMI, contrátalo aquí.</Notice> : <Notice tone="info" title="Servicio contratado">{cov.reason} ROOMI cotiza y tú apruebas antes de ejecutar.</Notice>)}
          <Field label="Describe lo que necesitas" hint="Incluye ubicación dentro del apartamento y modelo si aplica."><Textarea value={desc} onChange={(e) => setDesc(e.target.value)} data-testid="service-description" /></Field>
          <Field label="Fecha preferida"><Input type="date" min={now.slice(0, 10)} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          {!allowed && <p className="text-xs text-muted">Tu rol no puede solicitar servicios.</p>}
        </div>}
      </Modal>
    </>
  );
}

export function WoCard({ o, perspective }: { o: WorkOrder; perspective: 'resident' | 'coord' | 'tech' }) {
  const index = useIndex();
  const seed = useSeed();
  const svc = useSvc()(o.serviceCode)!;
  const s = useSession();
  const advance = useApp((x) => x.advanceService);
  const orders = useApp((x) => x.workOrders);
  const now = useNow();
  const tech = seed.catalog.technicians.find((t) => t.technicianId === o.technicianId);
  const [modal, setModal] = useState<null | 'quote' | 'assign' | 'schedule' | 'close' | 'evidence'>(null);
  const [amount, setAmount] = useState(svc.basePriceGtq);
  const [techId, setTechId] = useState(o.technicianId ?? '');
  const [day, setDay] = useState(addDays(now, 2));
  const [slot, setSlot] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [caps, setCaps] = useState<string[]>([]);
  const techs = seed.catalog.technicians.filter((t) => t.active);
  const fit = techs.filter((t) => techHasSkill(t, svc));
  const slots = o.technicianId ? freeSlots(orders.filter((x) => x.workOrderId !== o.workOrderId), o.technicianId, day, o.hoursPlanned) : [];
  const na = nextAction(o.status);
  const permitted = na?.role.includes(s.roleId);
  const run = (step: Parameters<typeof advance>[1], msg: string) => { if (report(advance(o.workOrderId, step), msg)) setModal(null); };
  return (
    <Card className="p-4 sm:p-5" data-wo={o.workOrderId} data-status={o.status}>
      <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><div className="flex items-center gap-2"><b className="font-heading">{svc.name}</b></div><div className="text-xs text-muted">{o.workOrderId.slice(-8)} · Apto. {index.unit.get(o.unitId)?.number} · {dateEs(o.requestedAt, { short: true })}{tech && ` · ${tech.fullName}`}</div></div><WoBadge status={o.status} /></div>
      {o.description && <p className="mt-2 text-sm">{o.description}</p>}
      <div className="mt-3"><WorkflowSteps status={o.status} compact={perspective === 'coord'} /></div>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted">{o.quoteGtq !== null && <span>Cotización: <b className="text-forest">{gtq(o.quoteGtq)}</b></span>}{o.scheduledStart && <span>Visita: <b className="text-forest">{dateTimeEs(o.scheduledStart)}</b></span>}{o.warrantyUntil && <span>Garantía hasta <b className="text-forest">{dateEs(o.warrantyUntil, { short: true })}</b></span>}{o.rating && <span className="inline-flex items-center gap-1"><Star size={12} className="fill-sand text-sand" />{o.rating}/5</span>}{perspective !== 'resident' && o.finalGtq !== null && o.directCostGtq !== null && <span>Margen: <b className="text-forest">{gtq(o.finalGtq - o.directCostGtq)}</b></span>}</div>
      {o.evidence && o.evidence.length > 0 && <p className="mt-2 text-xs"><Camera size={12} className="mr-1 inline" />Evidencia: {o.evidence.join(' · ')}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {o.status === 'solicitada' && perspective === 'coord' && <Button size="sm" disabled={!permitted} onClick={() => run({ type: 'review' }, 'Solicitud en revisión.')} data-testid="wo-review">Iniciar revisión</Button>}
        {['solicitada', 'en_revision'].includes(o.status) && perspective === 'coord' && <Button size="sm" disabled={!can(s.roleId, 'service.coordinate')} onClick={() => setModal('quote')} data-testid="wo-quote">Enviar cotización</Button>}
        {o.status === 'cotizada' && perspective === 'resident' && <><Button size="sm" onClick={() => run({ type: 'respond', accept: true }, 'Cotización aceptada.')} data-testid="wo-accept">Aceptar {gtq(o.quoteGtq)}</Button><Button size="sm" variant="secondary" onClick={() => run({ type: 'respond', accept: false }, 'Cotización rechazada.')}>Rechazar</Button></>}
        {o.status === 'aceptada' && perspective === 'coord' && <Button size="sm" onClick={() => setModal('assign')} data-testid="wo-assign">Asignar técnico</Button>}
        {['asignada', 'programada'].includes(o.status) && perspective === 'coord' && <Button size="sm" variant={o.status === 'asignada' ? 'primary' : 'secondary'} onClick={() => setModal('schedule')} data-testid="wo-schedule">{o.status === 'asignada' ? 'Programar visita' : 'Reprogramar'}</Button>}
        {o.status === 'programada' && perspective === 'tech' && <Button size="sm" onClick={() => run({ type: 'start' }, 'Ejecución iniciada.')} data-testid="wo-start">Iniciar ejecución</Button>}
        {o.status === 'en_ejecucion' && perspective === 'tech' && <Button size="sm" onClick={() => { setCaps(['Antes del trabajo', 'Después del trabajo']); setModal('evidence'); }} data-testid="wo-evidence"><Camera size={14} /> Subir evidencia</Button>}
        {o.status === 'evidencia' && perspective === 'resident' && <Button size="sm" onClick={() => setModal('close')} data-testid="wo-close">Cerrar y calificar</Button>}
        {!['cerrada', 'cancelada', 'rechazada', 'en_ejecucion', 'evidencia'].includes(o.status) && perspective !== 'tech' && <Button size="sm" variant="ghost" onClick={() => run({ type: 'cancel' }, 'Orden cancelada.')}>Cancelar</Button>}
      </div>
      {o.history && o.history.length > 1 && <details className="mt-3 text-xs text-muted"><summary className="cursor-pointer font-semibold">Historial</summary><ul className="mt-1 space-y-0.5">{o.history.map((h, i) => <li key={i}>{dateTimeEs(h.at)} · {h.action} · {h.by}</li>)}</ul></details>}

      <Modal open={modal === 'quote'} onClose={() => setModal(null)} title="Enviar cotización" footer={<><Button variant="ghost" onClick={() => setModal(null)}>Cancelar</Button><Button onClick={() => run({ type: 'quote', amount }, 'Cotización enviada al residente.')} data-testid="confirm-quote">Enviar</Button></>}>
        <Field label="Monto (Q)" hint={`Precio base ${gtq(svc.basePriceGtq)} · costo estándar ${gtq(svc.standardCostGtq)}`}><Input type="number" min={0} value={amount} onChange={(e) => setAmount(Number(e.target.value))} data-testid="quote-amount" /></Field>
        <p className="mt-3 text-sm text-muted">Alcance: {svc.requirements} Si cambia el alcance se aprueba una nueva cotización.</p>
      </Modal>
      <Modal open={modal === 'assign'} onClose={() => setModal(null)} title="Asignar técnico" footer={<><Button variant="ghost" onClick={() => setModal(null)}>Cancelar</Button><Button disabled={!techId} onClick={() => run({ type: 'assign', technicianId: techId }, 'Técnico asignado.')} data-testid="confirm-assign">Asignar</Button></>}>
        <ul className="space-y-2">{(fit.length ? fit : techs).map((t) => { const load = techLoad(orders, t.technicianId, now.slice(0, 10), 5).reduce((a, d) => a + d.hours, 0); return <li key={t.technicianId}><button type="button" onClick={() => setTechId(t.technicianId)} aria-pressed={techId === t.technicianId} className={cx('flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left', techId === t.technicianId ? 'border-forest bg-sage-soft' : 'border-line')}><span className="min-w-0 flex-1"><b className="block text-sm">{t.fullName}</b><span className="text-xs text-muted">{t.specialty} · ★ {t.rating} · {load} h próximos 5 días</span></span>{techHasSkill(t, svc) && <Badge tone="sage">Habilitado</Badge>}</button></li>; })}</ul>
      </Modal>
      <Modal open={modal === 'schedule'} onClose={() => setModal(null)} title="Programar visita" footer={<><Button variant="ghost" onClick={() => setModal(null)}>Cancelar</Button><Button disabled={!slot} onClick={() => run({ type: 'schedule', start: `${day}T${slot}:00` }, 'Visita programada.')} data-testid="confirm-schedule">Programar</Button></>}>
        <div className="space-y-3"><Field label="Fecha"><Input type="date" min={now.slice(0, 10)} value={day} onChange={(e) => { setDay(e.target.value); setSlot(''); }} data-testid="schedule-date" /></Field>
          <div><div className="mb-1.5 text-[13px] font-semibold">Horarios libres de {tech?.fullName}</div><div className="flex flex-wrap gap-2">{slots.length === 0 && <span className="text-sm text-muted">Sin horarios disponibles ese día.</span>}{slots.map((h) => <button key={h} type="button" onClick={() => setSlot(h)} aria-pressed={slot === h} data-slot={h} className={cx('rounded-full px-3.5 py-1.5 text-sm font-semibold', slot === h ? 'bg-forest text-ivory' : 'bg-forest/8')}>{h}</button>)}</div></div></div>
      </Modal>
      <Modal open={modal === 'evidence'} onClose={() => setModal(null)} title="Evidencia y cierre técnico" footer={<><Button variant="ghost" onClick={() => setModal(null)}>Cancelar</Button><Button onClick={() => run({ type: 'evidence', captions: caps }, 'Evidencia cargada.')} data-testid="confirm-evidence">Enviar evidencia</Button></>}>
        <ul className="space-y-1 text-sm">{caps.map((c, i) => <li key={i} className="flex items-center gap-2"><Camera size={14} />{c}</li>)}</ul><Button size="sm" variant="secondary" className="mt-3" onClick={() => setCaps([...caps, `Foto ${caps.length + 1}`])}>Agregar otra foto (simulada)</Button>
      </Modal>
      <Modal open={modal === 'close'} onClose={() => setModal(null)} title="Califica el servicio" footer={<><Button variant="ghost" onClick={() => setModal(null)}>Cancelar</Button><Button onClick={() => run({ type: 'close', rating, comment }, 'Servicio cerrado. ¡Gracias por tu calificación!')} data-testid="confirm-close">Cerrar servicio</Button></>}>
        <div className="flex gap-1" role="radiogroup" aria-label="Calificación">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} estrellas`} onClick={() => setRating(n)}><Star size={30} className={n <= rating ? 'fill-sand text-sand' : 'text-forest/25'} /></button>)}</div>
        <Field label="Comentario (opcional)" className="mt-3"><Textarea value={comment} onChange={(e) => setComment(e.target.value)} /></Field>
      </Modal>
    </Card>
  );
}

export function Solicitudes() {
  const s = useSession();
  const orders = useApp((x) => x.workOrders);
  const incidents = useApp((x) => x.incidents);
  const [tab, setTab] = useState<'contratados' | 'posventa' | 'historial'>('contratados');
  const mine = useMemo(() => orders.filter((o) => o.unitId === s.unitId).sort((a, b) => b.requestedAt.localeCompare(a.requestedAt)), [orders, s.unitId]);
  const active = mine.filter((o) => !['cerrada', 'cancelada', 'rechazada'].includes(o.status));
  const done = mine.filter((o) => ['cerrada', 'cancelada', 'rechazada'].includes(o.status));
  const post = incidents.filter((i) => i.unitId === s.unitId && i.isWarranty);
  return (
    <>
      <PageHeader eyebrow="ROOMI Services" title="Mis solicitudes de servicio" subtitle="Distingue los trabajos que contrataste a ROOMI de las solicitudes de posventa cubiertas por la garantía de la desarrolladora." actions={<Link to="/services"><Button>Nuevo servicio</Button></Link>} />
      <div className="mb-4"><Segmented value={tab} onChange={setTab} options={[{ value: 'contratados', label: 'Contratados', count: active.length }, { value: 'posventa', label: 'Posventa (garantía)', count: post.length }, { value: 'historial', label: 'Historial', count: done.length }]} /></div>
      {tab === 'contratados' && <div className="space-y-3">{active.length === 0 ? <EmptyState icon={<ClipboardList />} title="No tienes servicios en curso" action={<Link to="/services"><Button>Contratar un servicio</Button></Link>} /> : active.map((o) => <WoCard key={o.workOrderId} o={o} perspective="resident" />)}</div>}
      {tab === 'posventa' && <div className="space-y-3"><Notice title="Cubiertas por la desarrolladora">Estas solicitudes no tienen costo y las atiende el responsable de posventa del proyecto. No pasan por cotización de ROOMI Services.</Notice>{post.length === 0 ? <EmptyState title="Sin solicitudes de posventa" text="Si el defecto está dentro de garantía, repórtalo desde Servicios o Incidentes." /> : post.map((i) => <Card key={i.incidentId} className="p-4"><div className="flex items-center justify-between"><b>{i.category} · {i.description}</b><Badge tone="sage">{i.status.replace('_', ' ')}</Badge></div><div className="text-xs text-muted">{dateTimeEs(i.createdAt)} · {i.assignedTo ?? 'Por asignar'}</div></Card>)}</div>}
      {tab === 'historial' && <div className="space-y-3">{done.map((o) => <WoCard key={o.workOrderId} o={o} perspective="resident" />)}{done.length === 0 && <EmptyState title="Aún no hay historial" />}</div>}
    </>
  );
}

const COLS: { id: string; label: string; statuses: WorkOrder['status'][] }[] = [
  { id: 'nuevas', label: 'Nuevas', statuses: ['solicitada', 'en_revision'] }, { id: 'cot', label: 'Esperando aceptación', statuses: ['cotizada'] },
  { id: 'asig', label: 'Por asignar', statuses: ['aceptada'] }, { id: 'prog', label: 'Por programar', statuses: ['asignada'] },
  { id: 'agenda', label: 'Programadas', statuses: ['programada'] }, { id: 'ejec', label: 'En ejecución', statuses: ['en_ejecucion', 'evidencia'] },
];
export function Coordinacion() {
  const s = useSession();
  const allOrders = useApp((x) => x.workOrders);
  const orders = useMemo(() => allOrders.filter((o) => o.projectId === s.projectId), [allOrders, s.projectId]);
  const [only, setOnly] = useState<string | null>(null);
  const closed = orders.filter((o) => o.status === 'cerrada').length;
  return (
    <>
      <PageHeader eyebrow="ROOMI Services · Coordinación" title="Órdenes de trabajo" subtitle="Revisa solicitudes, cotiza, asigna técnicos y programa visitas. Cada columna es una etapa del flujo operativo." />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="Por revisar" value={orders.filter((o) => ['solicitada', 'en_revision'].includes(o.status)).length} tone="alert" /><Stat label="En curso" value={orders.filter((o) => !['cerrada', 'cancelada', 'rechazada'].includes(o.status)).length} /><Stat label="Cerradas" value={closed} /><Stat label="Calificación" value={(() => { const r = orders.filter((o) => o.rating); return r.length ? (r.reduce((a, o) => a + o.rating!, 0) / r.length).toFixed(2) : '—'; })()} hint="promedio del proyecto" /></div>
      <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-4 scroll-thin lg:mx-0 lg:px-0" data-testid="kanban">
        {COLS.map((c) => { const list = orders.filter((o) => c.statuses.includes(o.status)).sort((a, b) => b.requestedAt.localeCompare(a.requestedAt)); return (
          <section key={c.id} className="w-[21rem] shrink-0" aria-label={c.label}><header className="mb-2 flex items-center justify-between"><h2 className="font-heading font-bold">{c.label}</h2><Badge tone="neutral">{list.length}</Badge></header>
            <div className="space-y-3">{list.slice(0, only === c.id ? 50 : 6).map((o) => <WoCard key={o.workOrderId} o={o} perspective="coord" />)}{list.length > 6 && only !== c.id && <Button variant="ghost" size="sm" className="w-full" onClick={() => setOnly(c.id)}>Ver {list.length - 6} más</Button>}{list.length === 0 && <p className="rounded-2xl border border-dashed border-forest/20 p-5 text-center text-xs text-muted">Sin órdenes</p>}</div></section>); })}
      </div>
    </>
  );
}

export function Agenda() {
  const s = useSession();
  const seed = useSeed();
  const now = useNow();
  const all = useApp((x) => x.workOrders);
  const index = useIndex();
  const svc = useSvc();
  const [techId, setTechId] = useState<string>('todos');
  const [week, setWeek] = useState(() => { const d = parseIso(now.slice(0, 10)); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return toDay(d); });
  const [pick, setPick] = useState<WorkOrder | null>(null);
  const days = Array.from({ length: 6 }, (_, i) => addDays(week, i));
  const hours = Array.from({ length: (WORK_END - WORK_START) / 60 }, (_, i) => WORK_START / 60 + i);
  const orders = all.filter((o) => o.scheduledStart && !['cancelada', 'rechazada'].includes(o.status) && (techId === 'todos' || o.technicianId === techId));
  const techs = seed.catalog.technicians;
  const colorOf = (id: string | null) => ['var(--roomi-forest)', 'var(--roomi-sage)', 'var(--roomi-sand)', 'var(--roomi-terracotta)', 'var(--roomi-coffee)', '#A9B79C', '#E9D2BC', '#D9A18E'][Math.max(0, techs.findIndex((t) => t.technicianId === id)) % 8];
  const textOn = (id: string | null) => ['var(--roomi-sand)', '#E9D2BC', '#A9B79C'].includes(colorOf(id)) ? 'var(--roomi-forest)' : '#fff';
  return (
    <>
      <PageHeader eyebrow="ROOMI Services · Agenda" title="Calendario del equipo técnico" subtitle="Vista semanal por técnico. Las asignaciones y programaciones de coordinación aparecen aquí al instante." />
      <Card className="mb-4 flex flex-wrap items-center gap-3 p-3">
        <div className="flex items-center gap-1"><Button size="sm" variant="ghost" aria-label="Semana anterior" onClick={() => setWeek(addDays(week, -7))}><ChevronLeft size={16} /></Button><b className="min-w-44 text-center text-sm">{dateEs(days[0], { short: true, year: false })} – {dateEs(days[5], { short: true })}</b><Button size="sm" variant="ghost" aria-label="Semana siguiente" onClick={() => setWeek(addDays(week, 7))}><ChevronRight size={16} /></Button></div>
        <Select className="!w-56" value={techId} onChange={(e) => setTechId(e.target.value)} aria-label="Técnico"><option value="todos">Todos los técnicos</option>{techs.map((t) => <option key={t.technicianId} value={t.technicianId}>{t.fullName}</option>)}</Select>
        <div className="ml-auto flex flex-wrap gap-2 text-xs">{techs.slice(0, 8).map((t) => <span key={t.technicianId} className="inline-flex items-center gap-1.5"><span className="size-3 rounded-sm" style={{ background: colorOf(t.technicianId) }} />{t.fullName.split(' ')[0]}</span>)}</div>
      </Card>
      <Card className="overflow-x-auto p-0 scroll-thin" data-testid="agenda-grid">
        <div className="grid min-w-[44rem]" style={{ gridTemplateColumns: '3.5rem repeat(6, minmax(0, 1fr))' }}>
          <div />{days.map((d) => <div key={d} className={cx('border-b border-l border-line px-2 py-2 text-center text-xs font-bold', d === now.slice(0, 10) && 'bg-sand-soft')}>{['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][weekday(d)]} {Number(d.slice(8))}</div>)}
          {hours.map((h) => (
            <div key={h} className="contents">
              <div className="border-t border-line px-2 py-1 text-right text-[11px] text-muted num">{String(h).padStart(2, '0')}:00</div>
              {days.map((d) => (
                <div key={d + h} className="relative h-16 border-l border-t border-line">
                  {orders.filter((o) => o.scheduledStart!.slice(0, 10) === d && Number(o.scheduledStart!.slice(11, 13)) === h).map((o) => {
                    const m = Number(o.scheduledStart!.slice(14, 16));
                    return <button key={o.workOrderId} type="button" onClick={() => setPick(o)} data-agenda={o.workOrderId} className="absolute inset-x-0.5 z-10 overflow-hidden rounded-lg px-1.5 py-1 text-left text-[10.5px] font-semibold leading-tight shadow-sm hover:brightness-95" style={{ top: `${(m / 60) * 100}%`, height: `calc(${o.hoursPlanned * 100}% - 3px)`, background: colorOf(o.technicianId), color: textOn(o.technicianId) }}>{svc(o.serviceCode)?.name.slice(0, 26)}<span className="block font-normal opacity-80">Apto. {index.unit.get(o.unitId)?.number} · {timeEs(o.scheduledStart)}</span></button>;
                  })}
                </div>
              ))}
            </div>
          ))}
        </div>
      </Card>
      <p className="mt-3 text-xs text-muted">{orders.filter((o) => days.includes(o.scheduledStart!.slice(0, 10))).length} visitas esta semana · Lunes a sábado, 08:00–17:00. Rol actual: {s.role.short}.</p>
      <Modal open={!!pick} onClose={() => setPick(null)} title={pick ? svc(pick.serviceCode)?.name ?? '' : ''} footer={<Button variant="ghost" onClick={() => setPick(null)}>Cerrar</Button>}>
        {pick && <div><KV k="Apartamento" v={`${index.unit.get(pick.unitId)?.number} · ${index.project.get(pick.projectId)?.name}`} /><KV k="Técnico" v={techs.find((t) => t.technicianId === pick.technicianId)?.fullName ?? '—'} /><KV k="Horario" v={`${dateTimeEs(pick.scheduledStart)} – ${timeEs(pick.scheduledEnd)}`} /><KV k="Estado" v={<WoBadge status={pick.status} />} /><KV k="Duración planificada" v={`${pick.hoursPlanned} h`} /></div>}
      </Modal>
    </>
  );
}

export function Jornada() {
  const s = useSession();
  const seed = useSeed();
  const now = useNow();
  const orders = useApp((x) => x.workOrders);
  const [techId, setTechId] = useState('T01');
  const tech = seed.catalog.technicians.find((t) => t.technicianId === techId)!;
  const mine = orders.filter((o) => o.technicianId === techId && !['cerrada', 'cancelada', 'rechazada'].includes(o.status)).sort((a, b) => (a.scheduledStart ?? 'z').localeCompare(b.scheduledStart ?? 'z'));
  const today = now.slice(0, 10);
  const load = techLoad(orders, techId, today, 6);
  const todayList = mine.filter((o) => o.scheduledStart?.slice(0, 10) === today);
  const rest = mine.filter((o) => o.scheduledStart?.slice(0, 10) !== today);
  return (
    <>
      <PageHeader eyebrow="ROOMI Services · Técnico" title={`Jornada de ${tech.fullName.split(' ')[0]}`} subtitle="Órdenes asignadas, requisitos del trabajo y carga de la semana." actions={s.roleId === 'superadmin' ? <Select className="!w-56" value={techId} onChange={(e) => setTechId(e.target.value)} aria-label="Técnico">{seed.catalog.technicians.map((t) => <option key={t.technicianId} value={t.technicianId}>{t.fullName}</option>)}</Select> : <Badge tone="sage">{tech.specialty}</Badge>} />
      <div className="mb-5 grid grid-cols-3 gap-3 sm:grid-cols-6">{load.map((d) => <Card key={d.date} className="p-3 text-center"><div className="eyebrow">{['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][weekday(d.date)]} {Number(d.date.slice(8))}</div><div className="font-heading text-xl font-extrabold num">{d.hours}<span className="text-xs text-muted"> h</span></div><div className="mt-1 h-1.5 overflow-hidden rounded-full bg-forest/10"><div className={cx('h-full', d.hours > 8 ? 'bg-terracotta' : 'bg-sage')} style={{ width: `${Math.min(100, (d.hours / 9) * 100)}%` }} /></div></Card>)}</div>
      <h2 className="font-heading mb-2 text-lg font-bold">Hoy</h2><div className="space-y-3">{todayList.length === 0 && <p className="text-sm text-muted">No tienes visitas programadas hoy.</p>}{todayList.map((o) => <WoCard key={o.workOrderId} o={o} perspective="tech" />)}</div>
      <h2 className="font-heading mb-2 mt-6 text-lg font-bold">Próximas</h2><div className="space-y-3">{rest.length === 0 && <p className="text-sm text-muted">Sin órdenes próximas.</p>}{rest.slice(0, 10).map((o) => <WoCard key={o.workOrderId} o={o} perspective="tech" />)}</div>
    </>
  );
}
