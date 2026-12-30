import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarCheck, CalendarDays, Hammer, KeyRound, Megaphone, ParkingSquare, QrCode, ShieldAlert, ShoppingBag, Sparkles, Truck, Wrench } from 'lucide-react';
import { Badge, Button, Card, Progress, Section, cx } from '@/components/ui';
import { Ring } from '@/components/svg';
import { weightedProgress, nextMilestone, estimatedDelivery } from '@/domain/construction';
import { dateEs, dateTimeEs, gtq, timeEs } from '@/domain/format';
import { preDeliverySummary } from '@/domain/finance';
import { isOpen } from '@/domain/incidents';
import { parkingSummary } from '@/domain/parking';
import { effectiveStatus } from '@/domain/access';
import { useApp } from '@/stores/appStore';
import { useIndex, useNow, useSession } from '@/stores/hooks';

const JOURNEY = [['Antes de recibir', 'Pagos, enganche y fotos'], ['Entrega', 'Acta, planos y garantías'], ['Mudanza', 'Fechas, permisos y QR'], ['Equipar', 'Proveedores e instalación'], ['Habitar', 'Amenidades y comunidad'], ['Cuidar', 'Servicios y mantenimiento']];

function greeting(h: number) { return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'; }

export default function Dashboard() {
  const s = useSession();
  const index = useIndex();
  const now = useNow();
  const data = useApp();
  const first = s.actor.name.split(' ')[0];
  const preBuyer = s.roleId === 'comprador_preentrega' && !s.delivered;
  const buyer = s.unitId ? index.buyerByUnit.get(s.unitId) : undefined;
  const c = s.unitId ? data.construction[s.unitId] : undefined;

  const agenda = useMemo(() => {
    const items: { at: string; icon: typeof CalendarDays; title: string; sub: string; to: string; tone: 'sage' | 'sand' | 'terracotta' }[] = [];
    if (!s.unitId) return items;
    data.bookings.filter((b) => b.unitId === s.unitId && b.status === 'confirmada' && `${b.bookingDate}T${b.endTime}:00` > now).forEach((b) => items.push({ at: `${b.bookingDate}T${b.startTime}:00`, icon: CalendarDays, title: index.amenity.get(b.amenityId)?.name ?? 'Amenidad', sub: `Reserva ${b.startTime}–${b.endTime}`, to: '/home/amenidades', tone: 'sage' }));
    data.moves.filter((m) => m.unitId === s.unitId && ['solicitada', 'aprobada'].includes(m.status)).forEach((m) => items.push({ at: `${m.requestedDate}T${m.startTime}:00`, icon: Truck, title: 'Mudanza', sub: m.status === 'aprobada' ? 'Aprobada · tu pase está listo' : 'Pendiente de aprobación', to: '/home/mudanza', tone: m.status === 'aprobada' ? 'sage' : 'sand' }));
    data.passes.filter((p) => p.unitId === s.unitId && effectiveStatus(p, data.accessEvents, now) === 'activo' || p.unitId === s.unitId && effectiveStatus(p, data.accessEvents, now) === 'programado').forEach((p) => items.push({ at: p.validFrom, icon: QrCode, title: `${p.kind === 'mudanza' ? 'Pase de mudanza' : 'Visita'}: ${p.visitorName}`, sub: `Válido hasta ${timeEs(p.validUntil)}`, to: '/home/accesos', tone: 'sand' }));
    data.workOrders.filter((w) => w.unitId === s.unitId && w.scheduledStart && !['cerrada', 'cancelada', 'rechazada'].includes(w.status) && w.scheduledStart > now).forEach((w) => items.push({ at: w.scheduledStart!, icon: Wrench, title: getName(w.serviceCode), sub: 'Visita técnica programada', to: '/services/solicitudes', tone: 'sage' }));
    return items.sort((a, b) => a.at.localeCompare(b.at)).slice(0, 6);
    function getName(code: string) { return (servicesOf().find((x) => x.serviceCode === code)?.name) ?? code; }
  }, [data.bookings, data.moves, data.passes, data.accessEvents, data.workOrders, s.unitId, now, index]);

  const projectParking = data.parking.filter((p) => p.projectId === s.projectId);
  const pk = parkingSummary(projectParking, now);
  const unread = data.announcements.filter((a) => a.projectId === s.projectId && a.status === 'publicado' && !(data.announcementReads[s.actor.key] ?? []).includes(a.announcementId));
  const myIncidents = data.incidents.filter((i) => i.unitId === s.unitId && isOpen(i));
  const pending = buyer ? preDeliverySummary(buyer, data.payments.filter((p) => p.saleId === buyer.saleId)) : null;
  const stageIdx = preBuyer ? 0 : s.delivered && !data.residents.find((r) => r.unitId === s.unitId)?.moveInDate ? 2 : 4;

  return (
    <div className="space-y-8">
      <header className="anim-rise">
        <div className="eyebrow">{dateEs(now, { weekday: true })}</div>
        <h1 className="mt-1 text-[30px] font-extrabold leading-tight sm:text-[40px]">{greeting(new Date(now).getHours())}, {first}.</h1>
        <p className="mt-1 text-muted">{s.unit ? <>Apartamento {s.unit.number} · {s.tower?.name} · {s.project.name}</> : s.project.name}{s.unit && !s.delivered && ' · en pre-entrega'}</p>
      </header>

      {preBuyer && buyer && c && pending && (
        <Card className="overflow-hidden bg-forest p-0 text-ivory anim-rise" data-testid="hero-prebuy">
          <div className="grid gap-6 p-6 md:grid-cols-[auto_1fr] md:items-center md:p-8">
            <div className="flex justify-center"><div className="rounded-full bg-ivory p-2"><Ring value={weightedProgress(c.partidas)} planned={weightedProgress(c.partidas, 'planned')} size={150} stroke={14} sub="avance" /></div></div>
            <div>
              <div className="eyebrow !text-ivory/60">Tu apartamento · {s.type?.name} · {s.type?.areaM2} m²</div>
              <div className="font-heading mt-1 text-2xl font-extrabold sm:text-[28px]">Llevas {gtq(pending.paid)} de {gtq(pending.engancheTotal)} de enganche</div>
              <div className="mt-3 max-w-lg"><div className="h-2.5 overflow-hidden rounded-full bg-ivory/15"><div className="h-full rounded-full bg-sand" style={{ width: `${pending.paidPct}%` }} /></div></div>
              <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                <div><div className="eyebrow !text-ivory/60">Próximo aporte</div><b className="num">{pending.next ? `${gtq(pending.next.amountDue)} · ${dateEs(pending.next.dueDate, { short: true, year: false })}` : '—'}</b></div>
                <div><div className="eyebrow !text-ivory/60">Próximo hito</div><b>{nextMilestone(c.partidas)}</b></div>
                <div><div className="eyebrow !text-ivory/60">Entrega estimada</div><b>{dateEs(estimatedDelivery(s.unit!.plannedDeliveryDate, weightedProgress(c.partidas), weightedProgress(c.partidas, 'planned')), { short: true })}</b></div>
              </div>
              <Link to="/home/pre-entrega"><Button variant="inverse" className="mt-5">Ver mi pre-entrega <ArrowRight size={16} /></Button></Link>
            </div>
          </div>
        </Card>
      )}

      <Section eyebrow="Tu camino con ROOMI" title="Del primer pago al día a día">
        <ol className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3 lg:grid-cols-6">
          {JOURNEY.map(([t, d], i) => (
            <li key={t} className={cx('p-3.5', i === stageIdx ? 'bg-sand' : i < stageIdx ? 'bg-sage-soft' : 'bg-paper')}>
              <div className="flex items-center gap-2"><span className={cx('flex size-6 items-center justify-center rounded-full text-xs font-bold', i === stageIdx ? 'bg-forest text-ivory' : 'bg-forest/10')}>{i + 1}</span>{i === stageIdx && <Badge tone="forest">Estás aquí</Badge>}</div>
              <div className="font-heading mt-2 text-sm font-bold">{t}</div><div className="text-xs text-muted">{d}</div>
            </li>
          ))}
        </ol>
      </Section>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Section eyebrow="Agenda" title={preBuyer ? 'Lo que viene' : 'Hoy y próximos días'}>
          {preBuyer ? (
            <Card className="divide-y divide-line">
              {[{ icon: KeyRound, t: 'Próxima cuota de enganche', d: pending?.next ? `${gtq(pending.next.amountDue)} · ${dateEs(pending.next.dueDate)}` : 'Sin pendientes', to: '/home/pre-entrega' }, { icon: Hammer, t: 'Inspección interna de tu unidad', d: 'Control de calidad previo a la entrega', to: '/home/entrega' }, { icon: Sparkles, t: 'Equipa tu hogar con tiempo', d: 'Recomendaciones según las medidas reales de tu unidad', to: '/market/recomendaciones' }].map((a) => (
                <Link key={a.t} to={a.to} className="flex items-center gap-3 px-4 py-3.5 hover:bg-forest/[.03]"><span className="flex size-10 items-center justify-center rounded-xl bg-sage-soft"><a.icon size={18} /></span><span className="min-w-0 flex-1"><b className="block text-sm">{a.t}</b><span className="text-[13px] text-muted">{a.d}</span></span><ArrowRight size={16} className="text-muted" /></Link>
              ))}
            </Card>
          ) : agenda.length === 0 ? (
            <Card className="p-6 text-center text-sm text-muted"><CalendarCheck className="mx-auto mb-2" />No tienes reservas, visitas ni servicios próximos. <Link to="/home/amenidades" className="font-bold text-forest underline">Reserva una amenidad</Link></Card>
          ) : (
            <Card className="divide-y divide-line" data-testid="agenda">
              {agenda.map((a, i) => <Link key={i} to={a.to} className="flex items-center gap-3 px-4 py-3.5 hover:bg-forest/[.03]"><span className={cx('flex size-10 shrink-0 items-center justify-center rounded-xl', a.tone === 'sage' ? 'bg-sage-soft' : a.tone === 'sand' ? 'bg-sand-soft' : 'bg-terracotta-soft')}><a.icon size={18} /></span><span className="min-w-0 flex-1"><b className="block truncate text-sm">{a.title}</b><span className="text-[13px] text-muted">{dateTimeEs(a.at)} · {a.sub}</span></span><ArrowRight size={16} className="text-muted" /></Link>)}
            </Card>
          )}
        </Section>

        <div className="space-y-6">
          {!preBuyer && (
            <Link to="/home/parqueos" className="block">
              <Card className="p-5 transition-colors hover:border-forest/40">
                <div className="flex items-center justify-between"><span className="eyebrow flex items-center gap-1.5"><ParkingSquare size={14} />Parqueos de visita</span><ArrowRight size={16} className="text-muted" /></div>
                <div className="font-heading mt-1 text-3xl font-extrabold num">{pk.counts.libre}<span className="text-base font-bold text-muted"> de {pk.total} disponibles</span></div>
                <div className="mt-3 flex h-2.5 overflow-hidden rounded-full">{(['libre', 'reservado', 'ocupado', 'no_confirmado'] as const).map((k) => <div key={k} style={{ width: `${(pk.counts[k] / Math.max(1, pk.total)) * 100}%`, background: { libre: 'var(--roomi-sage)', reservado: 'var(--roomi-sand)', ocupado: 'var(--roomi-forest)', no_confirmado: 'var(--roomi-ivory-deep)' }[k] }} />)}</div>
              </Card>
            </Link>
          )}
          <Link to="/home/anuncios" className="block"><Card className="flex items-center gap-3 p-4 hover:border-forest/40"><span className="flex size-10 items-center justify-center rounded-xl bg-sand-soft"><Megaphone size={18} /></span><span className="flex-1"><b className="block text-sm">Anuncios oficiales</b><span className="text-[13px] text-muted">{unread.length ? `${unread.length} sin leer` : 'Estás al día'}</span></span>{unread.length > 0 && <Badge tone="terracotta">{unread.length}</Badge>}</Card></Link>
          {!preBuyer && <Link to="/home/incidentes" className="block"><Card className="flex items-center gap-3 p-4 hover:border-forest/40"><span className="flex size-10 items-center justify-center rounded-xl bg-terracotta-soft"><ShieldAlert size={18} /></span><span className="flex-1"><b className="block text-sm">Mis incidentes</b><span className="text-[13px] text-muted">{myIncidents.length ? `${myIncidents.length} abiertos` : 'Sin incidentes abiertos'}</span></span></Card></Link>}
          <Link to="/home/asistente" className="block"><Card className="flex items-center gap-3 border-0 bg-sand-soft p-4"><span className="flex size-10 items-center justify-center rounded-xl bg-sand"><Sparkles size={18} /></span><span className="flex-1"><b className="block text-sm">Pregúntale a ROOMI</b><span className="text-[13px] text-muted">«¿Cuánto me falta de enganche?»</span></span></Card></Link>
        </div>
      </div>

      <Section eyebrow="Atajos" title="¿Qué necesitas hoy?">
        <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 scroll-thin sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0">
          {(preBuyer
            ? [[KeyRound, 'Pre-entrega', '/home/pre-entrega'], [ShoppingBag, 'Equipar', '/market/recomendaciones'], [Wrench, 'Instalaciones', '/services'], [Sparkles, 'Asistente', '/home/asistente']]
            : [[Truck, 'Mudanza', '/home/mudanza'], [QrCode, 'Invitar visita', '/home/accesos'], [CalendarDays, 'Amenidades', '/home/amenidades'], [Wrench, 'Servicios', '/services']]
          ).map(([I, label, to]) => { const Icon = I as typeof Truck; return <Link key={label as string} to={to as string} className="flex w-36 shrink-0 flex-col gap-3 rounded-2xl border border-line bg-paper p-4 hover:border-forest/40 sm:w-auto"><Icon size={22} className="text-sage-ink" /><b className="font-heading text-sm">{label as string}</b></Link>; })}
        </div>
      </Section>
    </div>
  );
}
import { useCatalog } from '@/stores/catalogStore';
function servicesOf() { return useCatalog.getState().seed?.catalog.services ?? []; }
