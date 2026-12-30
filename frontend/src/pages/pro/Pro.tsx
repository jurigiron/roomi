import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarClock, CheckCheck, ClipboardCheck, HardHat, ParkingSquare, QrCode, ShieldAlert, Truck, X } from 'lucide-react';
import { Bars } from '@/components/charts';
import { Badge, Button, Card, DataTable, Field, Input, Modal, Notice, PageHeader, Section, Segmented, Select, Stat, Textarea, cx, report } from '@/components/ui';
import { AmenityBoard } from '@/features/amenities/AmenityBoard';
import { ScanPanel } from '@/features/access/AccessParts';
import { AnnouncementsBoard } from '@/features/community/AnnouncementsBoard';
import { ChatBoard } from '@/features/community/ChatBoard';
import { IncidentBoard } from '@/features/community/IncidentBoard';
import { useUnitRows } from '@/features/construction/useUnitRows';
import { MoveBadge, MoveCalendar } from '@/features/moves/MoveParts';
import { ParkingBoard } from '@/features/parking/ParkingBoard';
import { effectiveStatus } from '@/domain/access';
import { summarizeChecklist } from '@/domain/construction';
import { dateEs, dateTimeEs, greeting } from '@/domain/format';
import { isOpen } from '@/domain/incidents';
import { MOVE_STATUS_LABEL, suggestSlots } from '@/domain/moves';
import { parkingSummary } from '@/domain/parking';
import { can } from '@/domain/roles';
import type { MoveRequest } from '@/domain/types';
import { useApp } from '@/stores/appStore';
import { useIndex, useNow, useSession } from '@/stores/hooks';

export function ProResumen() {
  const s = useSession();
  const index = useIndex();
  const now = useNow();
  const today = now.slice(0, 10);
  const data = useApp();
  const rows = useUnitRows(s.projectId);
  const month = today.slice(0, 7);
  const moves = data.moves.filter((m) => m.projectId === s.projectId);
  const pendingMoves = moves.filter((m) => m.status === 'solicitada');
  const passesToday = data.passes.filter((p) => p.projectId === s.projectId && p.validFrom.slice(0, 10) === today);
  const openInc = data.incidents.filter((i) => i.projectId === s.projectId && isOpen(i));
  const newInc = openInc.filter((i) => i.status === 'abierto');
  const pk = parkingSummary(data.parking.filter((p) => p.projectId === s.projectId), now);
  const sold = rows.filter((r) => r.sold);
  const ready = sold.filter((r) => !r.delivered && r.actual >= 100);
  const role = s.roleId;
  const towers = Array.from(index.tower.values()).filter((t) => t.projectId === s.projectId);
  const attention: { to: string; icon: typeof Truck; title: string; sub: string; tone: 'sand' | 'terracotta' | 'sage' }[] = [
    ...(can(role, 'moves.manage') ? pendingMoves.map((m) => ({ to: '/pro/mudanzas', icon: Truck, title: `${index.unit.get(m.unitId)?.number} / Mudanza ${dateEs(m.requestedDate, { weekday: true, short: true, year: false })} · ${m.startTime}`, sub: 'Por aprobar', tone: 'sand' as const })) : []),
    ...(can(role, 'incident.manage') || role === 'desarrolladora' ? newInc.slice(0, 4).map((i) => ({ to: '/pro/incidentes', icon: ShieldAlert, title: `${i.unitId ? index.unit.get(i.unitId)?.number : 'Áreas comunes'} / ${i.category}`, sub: `${i.description} · ${i.priority}`, tone: 'terracotta' as const })) : []),
    ...(can(role, 'checklist.inspect') || role === 'desarrolladora' ? ready.slice(0, 3).map((r) => ({ to: `/pro/entregas/${encodeURIComponent(r.unit.unitId)}`, icon: ClipboardCheck, title: `${r.unit.number} / Lista para inspección`, sub: 'Obra al 100%, sin acta firmada', tone: 'sage' as const })) : []),
  ].slice(0, 7);
  const kpis = role === 'supervisor' || role === 'inspector' || role === 'desarrolladora'
    ? [['Avance real', `${Math.round(rows.reduce((a, r) => a + r.actual, 0) / Math.max(1, rows.length))}%`, 'Promedio del proyecto'], ['Listas para entrega', ready.length, 'Al 100%, sin acta'], ['Entregadas', sold.filter((r) => r.delivered).length, `de ${sold.length} vendidas`], ['Con alertas', rows.filter((r) => r.alerts.length && !r.delivered).length, 'Atrasos u observaciones']]
    : role === 'seguridad'
      ? [['Pases de hoy', passesToday.length, 'Visitas y proveedores'], ['Dentro ahora', data.passes.filter((p) => p.projectId === s.projectId && effectiveStatus(p, data.accessEvents, now) === 'dentro').length, 'Con entrada y sin salida'], ['Parqueos libres', `${pk.counts.libre}/${pk.total}`, 'Actualiza el estado'], ['Sin confirmar', pk.counts.no_confirmado, 'Requieren revisión']]
      : [['Mudanzas del mes', moves.filter((m) => m.requestedDate.startsWith(month) && m.status !== 'rechazada' && m.status !== 'cancelada').length, 'Aprobadas y pendientes'], ['Visitas hoy', passesToday.length, 'Pases creados para hoy'], ['Reportes abiertos', openInc.length, `${newInc.length} sin atender`], ['Parqueos libres', `${pk.counts.libre}/${pk.total}`, 'Visitas']];
  const barData = towers.map((t) => { const r = rows.filter((x) => x.unit.towerId === t.towerId); const n = Math.max(1, r.length); return { torre: t.name, Real: Math.round(r.reduce((a, x) => a + x.actual, 0) / n), Planificado: Math.round(r.reduce((a, x) => a + x.planned, 0) / n) }; });
  return (
    <>
      <PageHeader eyebrow={`${s.project.name} · ${s.project.zone}`} title={`${greeting(new Date(now).getHours())}, ${s.role.short.toLowerCase()}`} subtitle={`${s.role.description} · ${dateEs(now, { weekday: true })}`} actions={<Badge tone="sand">Datos sintéticos</Badge>} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="pro-kpis">{kpis.map(([l, v, h]) => <Stat key={l as string} label={l as string} value={v as string} hint={h as string} />)}</div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Section eyebrow="Vista compartida" title="Solicitudes que requieren atención">
          <Card className="divide-y divide-line" data-testid="attention">
            {attention.length === 0 && <p className="p-6 text-center text-sm text-muted">Nada pendiente por ahora.</p>}
            {attention.map((a, i) => <Link key={i} to={a.to} className="flex items-center gap-3 px-4 py-3.5 hover:bg-forest/[.03]"><span className={cx('flex size-10 shrink-0 items-center justify-center rounded-xl', a.tone === 'terracotta' ? 'bg-terracotta-soft' : a.tone === 'sand' ? 'bg-sand-soft' : 'bg-sage-soft')}><a.icon size={18} /></span><span className="min-w-0 flex-1"><b className="block truncate text-sm">{a.title}</b><span className="text-[13px] text-muted">{a.sub}</span></span><ArrowRight size={16} className="text-muted" /></Link>)}
          </Card>
        </Section>
        <Section eyebrow="Obra" title="Avance por torre"><Card className="p-4"><Bars data={barData} x="torre" series={[{ key: 'Real' }, { key: 'Planificado' }]} format={(n) => `${n}%`} height={230} /></Card></Section>
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[[HardHat, 'Mapa de avance', '/pro/avance'], [ClipboardCheck, 'Entregas', '/pro/entregas'], [QrCode, 'Accesos QR', '/pro/accesos'], [ParkingSquare, 'Parqueos', '/pro/parqueos']].map(([I, t, to]) => { const Icon = I as typeof Truck; return <Link key={t as string} to={to as string} className="flex items-center gap-3 rounded-2xl border border-line bg-paper p-4 hover:border-forest/40"><Icon size={20} className="text-sage-ink" /><b className="font-heading text-sm">{t as string}</b><ArrowRight size={14} className="ml-auto text-muted" /></Link>; })}
      </div>
    </>
  );
}

export function ProMudanzas() {
  const s = useSession();
  const index = useIndex();
  const now = useNow();
  const today = now.slice(0, 10);
  const all = useApp((x) => x.moves);
  const decide = useApp((x) => x.decideMove);
  const resched = useApp((x) => x.rescheduleMove);
  const close = useApp((x) => x.closeMove);
  const canManage = can(s.roleId, 'moves.manage');
  const [filter, setFilter] = useState<'pendientes' | 'aprobadas' | 'historial'>('pendientes');
  const [sel, setSel] = useState<MoveRequest | null>(null);
  const [day, setDay] = useState(today);
  const [rs, setRs] = useState<{ date: string; start: string } | null>(null);
  const [note, setNote] = useState('');
  const moves = useMemo(() => all.filter((m) => m.projectId === s.projectId), [all, s.projectId]);
  const list = moves.filter((m) => (filter === 'pendientes' ? m.status === 'solicitada' : filter === 'aprobadas' ? m.status === 'aprobada' : !['solicitada', 'aprobada'].includes(m.status))).sort((a, b) => (filter === 'historial' ? b.requestedDate.localeCompare(a.requestedDate) : a.requestedDate.localeCompare(b.requestedDate)));
  const cur = sel ? moves.find((m) => m.moveId === sel.moveId) ?? null : null;
  const dayMoves = moves.filter((m) => m.requestedDate === day && ['solicitada', 'aprobada'].includes(m.status));
  return (
    <>
      <PageHeader eyebrow="ROOMI Pro · Función 01" title="Mudanzas" subtitle="Calendario del edificio, revisión de requisitos, cupos por día y registro de cierre." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-4">
          <Segmented value={filter} onChange={setFilter} options={[{ value: 'pendientes', label: 'Por aprobar', count: moves.filter((m) => m.status === 'solicitada').length }, { value: 'aprobadas', label: 'Aprobadas', count: moves.filter((m) => m.status === 'aprobada').length }, { value: 'historial', label: 'Historial' }]} />
          <DataTable columns={[{ key: 'u', label: 'Apartamento' }, { key: 'f', label: 'Fecha y hora' }, { key: 'e', label: 'Empresa' }, { key: 's', label: 'Estado' }, { key: 'x', label: '' }]} empty="No hay solicitudes en esta vista."
            rows={list.slice(0, 40).map((m) => ({ u: <b>Apto. {index.unit.get(m.unitId)?.number}</b>, f: `${dateEs(m.requestedDate, { short: true })} · ${m.startTime}–${m.endTime}`, e: `${m.company} · ${m.crewSize} pers.`, s: <MoveBadge status={m.status} />, x: <Button size="sm" variant="secondary" onClick={() => { setSel(m); setNote(''); }} data-move={m.moveId}>Revisar</Button> }))} />
        </div>
        <div className="space-y-4"><Card className="p-5"><MoveCalendar moves={moves} projectId={s.projectId} today={today} selected={day} onSelect={setDay} /></Card>
          <Card className="p-4"><div className="eyebrow">{dateEs(day, { weekday: true, short: true })}</div>{dayMoves.length === 0 ? <p className="mt-1 text-sm text-muted">Sin mudanzas. Horarios libres: {suggestSlots(moves, s.projectId, day).join(', ') || 'ninguno'}.</p> : <ul className="mt-2 space-y-1.5 text-sm">{dayMoves.map((m) => <li key={m.moveId} className="flex justify-between"><span>Apto. {index.unit.get(m.unitId)?.number} · {m.startTime}</span><MoveBadge status={m.status} /></li>)}</ul>}</Card></div>
      </div>
      <Modal open={!!cur} onClose={() => setSel(null)} title={cur ? `Mudanza · Apto. ${index.unit.get(cur.unitId)?.number}` : ''} wide
        footer={cur && canManage ? (<>
          {cur.status === 'solicitada' && <><Button variant="danger" onClick={() => report(decide(cur.moveId, 'rechazada', note || 'No cumple los requisitos del edificio'), 'Solicitud rechazada.') && setSel(null)} data-testid="reject-move">Rechazar</Button><Button variant="secondary" onClick={() => setRs({ date: cur.requestedDate, start: cur.startTime })}>Reprogramar</Button><Button onClick={() => report(decide(cur.moveId, 'aprobada', note || undefined), 'Mudanza aprobada. Se generó el pase.') && setSel(null)} data-testid="approve-move">Aprobar</Button></>}
          {cur.status === 'aprobada' && <><Button variant="secondary" onClick={() => setRs({ date: cur.requestedDate, start: cur.startTime })}>Reprogramar</Button><Button onClick={() => report(close(cur.moveId), 'Mudanza cerrada.') && setSel(null)} data-testid="close-move">Cerrar mudanza</Button></>}
        </>) : undefined}>
        {cur && <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 text-sm"><div><span className="eyebrow">Fecha</span><div className="font-semibold">{dateEs(cur.requestedDate, { weekday: true })}</div></div><div><span className="eyebrow">Horario</span><div className="font-semibold">{cur.startTime} a {cur.endTime}</div></div><div><span className="eyebrow">Empresa y vehículo</span><div className="font-semibold">{cur.company} · {cur.vehicle}</div></div><div><span className="eyebrow">Personal</span><div className="font-semibold">{cur.crewSize} personas</div></div></div>
          <div><span className="eyebrow">Requisitos confirmados por el residente</span><ul className="mt-1 list-disc pl-5 text-sm">{(cur.requirements?.length ? cur.requirements : ['Requisitos del edificio confirmados al solicitar']).map((r) => <li key={r}>{r}</li>)}</ul></div>
          <div><span className="eyebrow">Historial</span><ul className="mt-1 space-y-1 text-sm">{(cur.history ?? [{ at: cur.createdAt, by: 'Residente', action: 'Solicitud enviada' }]).map((h, i) => <li key={i}>{dateTimeEs(h.at)} · <b>{h.action}</b> · {h.by}{h.note ? ` — ${h.note}` : ''}</li>)}</ul></div>
          {canManage && cur.status === 'solicitada' && <Field label="Nota para el residente (opcional)"><Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field>}
          {rs && <div className="rounded-2xl bg-sand-soft p-4"><div className="eyebrow mb-2">Nueva fecha</div><div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]"><Input type="date" value={rs.date} min={today} onChange={(e) => setRs({ ...rs, date: e.target.value })} aria-label="Nueva fecha" /><Select value={rs.start} onChange={(e) => setRs({ ...rs, start: e.target.value })} aria-label="Nuevo horario">{['08:00', '09:00', '10:00', '13:00', '14:00'].map((h) => <option key={h}>{h}</option>)}</Select><Button onClick={() => report(resched(cur.moveId, rs.date, rs.start, `${String(Number(rs.start.slice(0, 2)) + 3).padStart(2, '0')}:00`, note || undefined), 'Mudanza reprogramada.') && (setRs(null), setSel(null))} data-testid="confirm-resched">Confirmar</Button></div></div>}
          {!canManage && <Notice>Solo administración puede decidir sobre las solicitudes. Estado actual: {MOVE_STATUS_LABEL[cur.status]}.</Notice>}
        </div>}
      </Modal>
    </>
  );
}

export const ProAccesos = () => (<><PageHeader eyebrow="ROOMI Pro · Función 02" title="Accesos y recepción" subtitle="Valida pases mediante escaneo simulado o búsqueda manual. Registra entradas y salidas." /><ScanPanel /></>);
export const ProParqueos = () => (<><PageHeader eyebrow="ROOMI Pro · Función 08" title="Parqueos de visita" subtitle="Actualiza el estado de cada espacio. Los residentes ven el cambio de inmediato." /><ParkingBoard editable /></>);
export const ProAmenidades = () => (<><PageHeader eyebrow="ROOMI Pro · Función 03" title="Amenidades" subtitle="Bloquea horarios, gestiona reservas y revisa la ocupación por día." /><AmenityBoard admin /></>);
export const ProIncidentes = () => (<><PageHeader eyebrow="ROOMI Pro · Función 12" title="Incidentes y novedades" subtitle="Clasifica, asigna responsables, actualiza el estado y cierra reportes. Indicadores de atención en tiempo real." /><IncidentBoard admin /></>);
export const ProAnuncios = () => (<><PageHeader eyebrow="ROOMI Pro · Función 10" title="Centro de comunicaciones" subtitle="Crea, edita, publica y programa anuncios oficiales para el proyecto." /><AnnouncementsBoard admin /></>);
export const ProChat = () => (<><PageHeader eyebrow="ROOMI Pro · Función 11" title="Chat y moderación" subtitle="Conversaciones con residentes, búsqueda y moderación. También revisa los reportes del marketplace entre vecinos." /><ChatBoard admin /></>);
