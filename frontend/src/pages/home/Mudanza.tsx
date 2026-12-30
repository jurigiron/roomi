import { useMemo, useState } from 'react';
import { CheckCircle2, Clock, QrCode, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button, Card, Checkbox, EmptyState, Field, Input, Notice, PageHeader, Section, Select, report, cx } from '@/components/ui';
import { MoveBadge, MoveCalendar } from '@/features/moves/MoveParts';
import { BUILDING_REQUIREMENTS, MOVE_COMPANIES, MOVE_VEHICLES, validateMove, suggestSlots, nextBusinessDay, type MoveInput } from '@/domain/moves';
import { dateEs, dateTimeEs } from '@/domain/format';
import { can } from '@/domain/roles';
import { useApp } from '@/stores/appStore';
import { useNow, useSession } from '@/stores/hooks';

export default function Mudanza() {
  const s = useSession();
  const now = useNow();
  const today = now.slice(0, 10);
  const moves = useApp((x) => x.moves);
  const passes = useApp((x) => x.passes);
  const request = useApp((x) => x.requestMove);
  const cancel = useApp((x) => x.cancelMove);
  const mine = useMemo(() => moves.filter((m) => m.unitId === s.unitId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [moves, s.unitId]);
  const active = mine.find((m) => m.status === 'solicitada' || m.status === 'aprobada');
  const [date, setDate] = useState(nextBusinessDay(today, 7));
  const [start, setStart] = useState('09:00');
  const [company, setCompany] = useState(MOVE_COMPANIES[0]);
  const [vehicle, setVehicle] = useState(MOVE_VEHICLES[1]);
  const [crew, setCrew] = useState(3);
  const [reqs, setReqs] = useState<string[]>([]);
  const slots = suggestSlots(moves, s.projectId, date);
  const endTime = `${String(Math.min(17, Number(start.slice(0, 2)) + 3)).padStart(2, '0')}:00`;
  const input: MoveInput = { projectId: s.projectId, unitId: s.unitId ?? '', requestedDate: date, startTime: start, endTime, company, vehicle, crewSize: crew, requirements: reqs };
  const errors = useMemo(() => validateMove(input, moves, today), [input.requestedDate, input.startTime, input.company, input.vehicle, input.crewSize, reqs.length, moves, today]); // eslint-disable-line
  const pass = active?.status === 'aprobada' ? passes.find((p) => p.kind === 'mudanza' && p.unitId === s.unitId && p.status === 'activo') : undefined;
  const allowed = can(s.roleId, 'moves.request');

  if (!s.unitId || !s.delivered) return <><PageHeader eyebrow="Función 01" title="Mi mudanza" /><EmptyState icon={<Truck />} title="La mudanza se habilita con la entrega" text="Cuando firmes el acta de entrega de tu apartamento podrás agendar tu mudanza desde aquí." action={<Link to="/home/entrega"><Button variant="secondary">Ver entrega</Button></Link>} /></>;
  return (
    <>
      <PageHeader eyebrow="Función 01 · Mudanza" title="Mudarte sin coordinar por múltiples chats" subtitle={`Solicitud para el apartamento ${s.unit?.number}. Administración valida reglas, elevador y horarios.`} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          {active ? (
            <Card className="p-6" data-testid="move-status">
              <div className="flex items-start justify-between gap-3"><div><div className="eyebrow">Estado de tu solicitud</div><h2 className="font-heading mt-1 text-2xl font-extrabold">{dateEs(active.requestedDate, { weekday: true })}</h2><p className="text-muted">{active.startTime} a {active.endTime} · {active.company} · {active.vehicle} · {active.crewSize} personas</p></div><MoveBadge status={active.status} /></div>
              <ol className="mt-5 grid grid-cols-4 gap-2 text-center text-xs">
                {['Solicita', 'Valida', 'Autoriza', 'Finaliza'].map((t, i) => { const at = active.status === 'solicitada' ? 1 : 3; return <li key={t}><span className={cx('mx-auto flex size-8 items-center justify-center rounded-full font-bold', i < at ? 'bg-forest text-ivory' : 'bg-forest/10')}>{i < at ? <CheckCircle2 size={16} /> : i + 1}</span><span className="mt-1 block font-semibold">{t}</span></li>; })}
              </ol>
              {active.notes && <div className="mt-4"><Notice>{active.notes}</Notice></div>}
              {pass && (<div className="mt-5 flex items-center gap-4 rounded-2xl bg-sand-soft p-4"><QrCode size={28} /><div className="flex-1"><b className="block">Pase de mudanza listo</b><span className="text-sm text-muted">Válido el {dateEs(pass.validFrom, { short: true })}, {pass.validFrom.slice(11, 16)}–{pass.validUntil.slice(11, 16)}. Seguridad lo valida en recepción.</span></div><Link to="/home/accesos"><Button size="sm" variant="secondary">Ver pase</Button></Link></div>)}
              {active.status === 'solicitada' && <Button className="mt-4" variant="secondary" onClick={() => report(cancel(active.moveId), 'Solicitud cancelada.')}>Cancelar solicitud</Button>}
            </Card>
          ) : (
            <Card className="space-y-4 p-6">
              <h2 className="font-heading text-xl font-bold">Solicitar mudanza</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Fecha" hint="Lunes a sábado, con 2 días de anticipación"><Input type="date" value={date} min={today} onChange={(e) => setDate(e.target.value)} aria-label="Fecha de mudanza" data-testid="move-date" /></Field>
                <Field label="Horario" hint={slots.length ? `Disponibles: ${slots.join(', ')}` : 'Sin horarios libres ese día'}><Select value={start} onChange={(e) => setStart(e.target.value)} aria-label="Hora de inicio">{['08:00', '09:00', '10:00', '13:00', '14:00'].map((h) => <option key={h} value={h}>{h} a {String(Math.min(17, Number(h.slice(0, 2)) + 3)).padStart(2, '0')}:00</option>)}</Select></Field>
                <Field label="Empresa de mudanza"><Select value={company} onChange={(e) => setCompany(e.target.value)} aria-label="Empresa">{MOVE_COMPANIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
                <Field label="Vehículo"><Select value={vehicle} onChange={(e) => setVehicle(e.target.value)} aria-label="Vehículo">{MOVE_VEHICLES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
                <Field label="Personal"><Input type="number" min={1} max={8} value={crew} onChange={(e) => setCrew(Number(e.target.value))} aria-label="Personal" /></Field>
              </div>
              <fieldset className="space-y-2 rounded-2xl bg-ivory-deep/60 p-4"><legend className="eyebrow px-1">Reglas del edificio</legend>
                {BUILDING_REQUIREMENTS.map((r) => <Checkbox key={r} checked={reqs.includes(r)} onChange={(v) => setReqs(v ? [...reqs, r] : reqs.filter((x) => x !== r))} label={r} />)}
              </fieldset>
              {errors.length > 0 && reqs.length > 0 && <Notice tone="warn" title="Revisa antes de enviar"><ul className="list-disc pl-4">{errors.map((e) => <li key={e}>{e}</li>)}</ul></Notice>}
              <Button size="lg" disabled={!allowed} onClick={() => report(request(input), 'Solicitud enviada. Administración la revisará.')} data-testid="move-submit">Enviar solicitud</Button>
              {!allowed && <p className="text-xs text-muted">Tu rol no puede solicitar mudanzas.</p>}
            </Card>
          )}
          <Section eyebrow="Historial" title="Mis solicitudes">
            {mine.length === 0 ? <p className="text-sm text-muted">Aún no has solicitado una mudanza.</p> : (
              <Card className="divide-y divide-line">{mine.map((m) => <div key={m.moveId} className="flex items-center gap-3 px-4 py-3"><Clock size={16} className="shrink-0 text-muted" /><div className="min-w-0 flex-1"><b className="block text-sm">{dateEs(m.requestedDate, { weekday: true, short: true })} · {m.startTime}</b><span className="text-xs text-muted">{m.company} · enviada {dateTimeEs(m.createdAt)}</span></div><MoveBadge status={m.status} /></div>)}</Card>
            )}
          </Section>
        </div>
        <Card className="h-fit p-5"><MoveCalendar moves={moves} projectId={s.projectId} today={today} selected={date} onSelect={setDate} unitId={s.unitId} /></Card>
      </div>
    </>
  );
}
