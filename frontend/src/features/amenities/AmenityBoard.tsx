import { useMemo, useState } from 'react';
import { Ban, ChevronLeft, ChevronRight, Lock, Users, X } from 'lucide-react';
import { Illustration } from '@/components/svg';
import { Badge, Button, Card, Field, Input, Notice, Section, Select, cx, report, toast, DataTable } from '@/components/ui';
import { canCancel, dayOccupancy, openHours, slotInfo, validateBooking } from '@/domain/amenities';
import { dateEs, dateTimeEs, monthName, parseIso, toDay } from '@/domain/format';
import { can } from '@/domain/roles';
import type { Amenity, AmenityBooking } from '@/domain/types';
import { useApp } from '@/stores/appStore';
import { useIndex, useNow, useSession } from '@/stores/hooks';

const STATUS: Record<string, { label: string; tone: 'sage' | 'neutral' | 'terracotta' | 'sand' }> = { confirmada: { label: 'Confirmada', tone: 'sage' }, completada: { label: 'Completada', tone: 'neutral' }, cancelada: { label: 'Cancelada', tone: 'terracotta' }, no_show: { label: 'No asistió', tone: 'sand' } };

function MonthGrid({ amenity, month, setMonth, selected, onSelect, today }: { amenity: Amenity; month: string; setMonth: (m: string) => void; selected: string; onSelect: (d: string) => void; today: string }) {
  const bookings = useApp((x) => x.bookings);
  const blocks = useApp((x) => x.blocks);
  const [y, m] = month.split('-').map(Number);
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const days = new Date(y, m, 0).getDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => toDay(new Date(y, m - 1, i + 1)))] as (string | null)[];
  const shift = (n: number) => setMonth(toDay(new Date(y, m - 1 + n, 1)).slice(0, 7));
  return (
    <div>
      <div className="mb-3 flex items-center justify-between"><h3 className="font-heading text-lg font-bold capitalize">{monthName(m)} {y}</h3><div className="flex"><button aria-label="Mes anterior" className="rounded-full p-2 hover:bg-forest/8" onClick={() => shift(-1)}><ChevronLeft size={18} /></button><button aria-label="Mes siguiente" className="rounded-full p-2 hover:bg-forest/8" onClick={() => shift(1)}><ChevronRight size={18} /></button></div></div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-muted">{['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => <div key={d}>{d}</div>)}</div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <div key={i} />;
          const occ = dayOccupancy(amenity, d, bookings, blocks);
          const past = d < today;
          return (
            <button key={d} type="button" disabled={past} onClick={() => onSelect(d)} aria-pressed={selected === d} aria-label={`${dateEs(d)}, ocupación ${Math.round(occ * 100)}%`} data-day={d}
              className={cx('relative flex aspect-square min-h-10 items-center justify-center rounded-xl text-sm font-semibold', selected === d ? 'bg-forest text-ivory' : 'hover:bg-forest/8', past && 'opacity-30')}>
              {Number(d.slice(8))}
              {!past && <span className="absolute inset-x-2 bottom-1 h-1 overflow-hidden rounded-full bg-forest/10"><span className={cx('block h-full rounded-full', selected === d ? 'bg-sand' : occ > 0.7 ? 'bg-terracotta' : 'bg-sage')} style={{ width: `${Math.max(occ * 100, occ > 0 ? 12 : 0)}%` }} /></span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function AmenityBoard({ admin }: { admin?: boolean }) {
  const s = useSession();
  const index = useIndex();
  const now = useNow();
  const today = now.slice(0, 10);
  const amenities = useMemo(() => Array.from(index.amenity.values()).filter((a) => a.projectId === s.projectId), [index, s.projectId]);
  const bookings = useApp((x) => x.bookings);
  const blocks = useApp((x) => x.blocks);
  const book = useApp((x) => x.bookAmenity);
  const cancel = useApp((x) => x.cancelBooking);
  const mark = useApp((x) => x.markBooking);
  const block = useApp((x) => x.blockSlot);
  const unblock = useApp((x) => x.unblockSlot);
  const [aid, setAid] = useState(amenities[0]?.amenityId);
  const amenity = amenities.find((a) => a.amenityId === aid) ?? amenities[0];
  const [date, setDate] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [start, setStart] = useState<number | null>(null);
  const [hours, setHours] = useState(1);
  const [guests, setGuests] = useState(0);
  const [reason, setReason] = useState('');
  if (!amenity) return null;
  const residentId = s.actor.residentId;
  const canBook = can(s.roleId, 'amenity.book') && s.delivered;
  const hrs = openHours(amenity);
  const info = hrs.map((h) => slotInfo(amenity, date, h, bookings, blocks, residentId));
  const mine = bookings.filter((b) => b.unitId === s.unitId).sort((a, b) => `${b.bookingDate}${b.startTime}`.localeCompare(`${a.bookingDate}${a.startTime}`));
  const sel = start !== null ? { amenityId: amenity.amenityId, date, startTime: `${String(start).padStart(2, '0')}:00`, endTime: `${String(start + hours).padStart(2, '0')}:00`, guests: amenity.bookingMode === 'exclusive' ? guests : 0, residentId } : null;
  const errors = sel ? validateBooking(amenity, sel, bookings, blocks, now) : [];
  const dayBookings = bookings.filter((b) => b.amenityId === amenity.amenityId && b.bookingDate === date && b.status !== 'cancelada');
  const dayBlocks = blocks.filter((b) => b.amenityId === amenity.amenityId && b.date === date);

  return (
    <div className="space-y-6">
      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 scroll-thin sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-6" role="tablist" aria-label="Amenidades">
        {amenities.map((a) => (
          <button key={a.amenityId} role="tab" aria-selected={a.amenityId === amenity.amenityId} onClick={() => { setAid(a.amenityId); setStart(null); }} data-amenity={a.kind}
            className={cx('w-40 shrink-0 overflow-hidden rounded-2xl border text-left transition-all sm:w-auto', a.amenityId === amenity.amenityId ? 'border-forest ring-2 ring-forest' : 'border-line hover:border-forest/40')}>
            <Illustration motif={a.kind} tone={({ gimnasio: 'sage', piscina: 'sage', rooftop: 'sand', salon: 'terracotta', coworking: 'ivory', infantil: 'sand' } as const)[a.kind as 'gimnasio'] ?? 'sage'} className="h-24 w-full" />
            <div className="bg-paper p-2.5"><b className="block font-heading text-sm">{a.name}</b><span className="flex items-center gap-1 text-[11px] text-muted"><Users size={11} />{a.capacity} personas</span></div>
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)_minmax(0,18rem)]">
        <Card className="h-fit p-5"><MonthGrid amenity={amenity} month={month} setMonth={setMonth} selected={date} onSelect={(d) => { setDate(d); setStart(null); }} today={today} />
          <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted"><span className="flex items-center gap-1.5"><span className="h-1 w-4 rounded bg-sage" />Libre</span><span className="flex items-center gap-1.5"><span className="h-1 w-4 rounded bg-terracotta" />Alta ocupación</span></div></Card>

        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><div className="eyebrow">{amenity.name} · {amenity.bookingMode === 'exclusive' ? 'Uso exclusivo' : 'Uso compartido'}</div><h3 className="font-heading text-lg font-bold capitalize">{dateEs(date, { weekday: true })}</h3></div><Badge tone="outline">Abre {amenity.openTime}–{amenity.closeTime}</Badge></div>
          <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4" role="group" aria-label="Horarios">
            {info.map((i) => {
              const past = `${date}T${String(i.hour).padStart(2, '0')}:00:00` < now;
              const chosen = start !== null && i.hour >= start && i.hour < start + hours;
              const disabled = past || i.blocked || (amenity.bookingMode === 'exclusive' ? i.used > 0 : i.full) || !canBook && !admin;
              return (
                <button key={i.hour} type="button" disabled={admin ? false : disabled && !i.mine} onClick={() => setStart(i.hour)} data-hour={i.hour} data-state={i.blocked ? 'bloqueado' : i.full || (amenity.bookingMode === 'exclusive' && i.used > 0) ? 'ocupado' : 'libre'} aria-pressed={chosen}
                  className={cx('flex min-h-14 flex-col items-center justify-center rounded-xl border px-1 py-2 text-sm font-semibold transition-colors', chosen ? 'border-forest bg-forest text-ivory' : i.blocked ? 'stripes border-forest/20 text-muted' : i.mine ? 'border-sage bg-sage-soft' : disabled ? 'border-line bg-ivory-deep/60 text-muted' : 'border-line bg-paper hover:border-forest')}>
                  <span className="num">{String(i.hour).padStart(2, '0')}:00</span>
                  <span className="text-[10px] font-medium opacity-80">{i.blocked ? 'Bloqueado' : i.mine ? 'Tu reserva' : amenity.bookingMode === 'exclusive' ? (i.used ? 'Reservado' : 'Libre') : `${i.free}/${i.capacity} libres`}</span>
                </button>
              );
            })}
          </div>
          {!admin && (
            <div className="mt-5 space-y-3 border-t border-line pt-4">
              {start === null ? <p className="text-sm text-muted">{canBook ? 'Elige un horario para reservar.' : s.delivered ? 'Tu rol no puede reservar amenidades.' : 'Podrás reservar cuando recibas tu apartamento.'}</p> : (
                <>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label={`Duración: ${hours} h`} hint={`Máximo ${amenity.maxHours} h`}><input type="range" min={1} max={amenity.maxHours} value={hours} onChange={(e) => setHours(Number(e.target.value))} className="w-full accent-[var(--roomi-forest)]" aria-label="Duración" /></Field>
                    {amenity.bookingMode === 'exclusive' && <Field label="Invitados" hint={`Aforo máximo ${amenity.capacity}`}><Input type="number" min={0} max={amenity.capacity - 1} value={guests} onChange={(e) => setGuests(Number(e.target.value))} /></Field>}
                  </div>
                  <p className="text-sm font-semibold">{sel!.startTime} a {sel!.endTime}</p>
                  {errors.length > 0 && <Notice tone="warn"><ul className="list-disc pl-4">{errors.map((e) => <li key={e}>{e}</li>)}</ul></Notice>}
                  <Button disabled={errors.length > 0} onClick={() => { if (report(book(sel!), 'Reserva confirmada. Ya cuenta en la disponibilidad.')) setStart(null); }} data-testid="confirm-booking">Confirmar reserva</Button>
                </>
              )}
            </div>
          )}
          {admin && (
            <div className="mt-5 space-y-3 border-t border-line pt-4">
              <div className="eyebrow">Bloquear horario</div>
              <div className="grid gap-2 sm:grid-cols-[1fr_1fr_2fr_auto]"><Select aria-label="Desde" value={start ?? ''} onChange={(e) => setStart(Number(e.target.value))}><option value="">Desde…</option>{hrs.map((h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}</Select><Select aria-label="Duración del bloqueo" value={hours} onChange={(e) => setHours(Number(e.target.value))}>{[1, 2, 3, 4, 6, 8].map((h) => <option key={h} value={h}>{h} h</option>)}</Select><Input aria-label="Motivo" placeholder="Motivo (mantenimiento, evento…)" value={reason} onChange={(e) => setReason(e.target.value)} /><Button disabled={start === null} onClick={() => { if (report(block({ amenityId: amenity.amenityId, date, startTime: `${String(start).padStart(2, '0')}:00`, endTime: `${String(Math.min(24, (start ?? 0) + hours)).padStart(2, '0')}:00`, reason }), 'Horario bloqueado.')) { setReason(''); setStart(null); } }}><Lock size={14} /> Bloquear</Button></div>
              {dayBlocks.map((b) => <div key={b.blockId} className="flex items-center justify-between rounded-xl bg-ivory-deep px-3 py-2 text-sm"><span><b>{b.startTime}–{b.endTime}</b> · {b.reason}</span><button aria-label="Quitar bloqueo" onClick={() => unblock(b.blockId)}><X size={16} /></button></div>)}
            </div>
          )}
        </Card>

        <div className="space-y-4">
          <Card className="p-5"><div className="eyebrow">Reglas y cupo</div><p className="mt-2 text-sm">{amenity.rules}</p><dl className="mt-3 space-y-1 text-sm"><div className="flex justify-between"><dt className="text-muted">Aforo</dt><dd className="font-semibold">{amenity.capacity} personas</dd></div><div className="flex justify-between"><dt className="text-muted">Máximo por reserva</dt><dd className="font-semibold">{amenity.maxHours} h</dd></div><div className="flex justify-between"><dt className="text-muted">Anticipación</dt><dd className="font-semibold">hasta {amenity.advanceDays} días</dd></div><div className="flex justify-between"><dt className="text-muted">Depósito</dt><dd className="font-semibold">{amenity.requiresDeposit ? 'Sí (simulado)' : 'No'}</dd></div></dl></Card>
          {admin && <Card className="p-5"><div className="eyebrow">Reservas del día</div><ul className="mt-2 space-y-2 text-sm">{dayBookings.length === 0 && <li className="text-muted">Sin reservas.</li>}{dayBookings.map((b) => <li key={b.bookingId} className="flex items-center justify-between gap-2"><span>{b.startTime}–{b.endTime} · Apto. {index.unit.get(b.unitId)?.number}</span><Button size="sm" variant="ghost" onClick={() => report(cancel(b.bookingId, true, 'Cancelada por administración'), 'Reserva cancelada.')}><Ban size={13} /></Button></li>)}</ul></Card>}
        </div>
      </div>

      {admin ? (
        <Section eyebrow="Gestión" title="Reservas del proyecto">
          <DataTable columns={[{ key: 'a', label: 'Amenidad' }, { key: 'd', label: 'Fecha' }, { key: 'h', label: 'Horario' }, { key: 'u', label: 'Apartamento' }, { key: 'n', label: 'Personas', align: 'right' }, { key: 's', label: 'Estado' }, { key: 'x', label: '' }]}
            rows={bookings.filter((b) => b.projectId === s.projectId && b.bookingDate >= today).sort((a, b) => `${a.bookingDate}${a.startTime}`.localeCompare(`${b.bookingDate}${b.startTime}`)).slice(0, 40).map((b) => ({
              a: index.amenity.get(b.amenityId)?.name, d: dateEs(b.bookingDate, { short: true }), h: `${b.startTime}–${b.endTime}`, u: `Apto. ${index.unit.get(b.unitId)?.number}`, n: b.guests + 1, s: <Badge tone={STATUS[b.status].tone}>{STATUS[b.status].label}</Badge>,
              x: b.status === 'confirmada' ? <Button size="sm" variant="secondary" onClick={() => report(cancel(b.bookingId, true, 'Cancelada por administración'), 'Reserva cancelada.')}>Cancelar</Button> : null,
            }))} empty="No hay reservas próximas." />
        </Section>
      ) : (
        <Section eyebrow="Historial" title="Mis reservas">
          <Card className="divide-y divide-line">
            {mine.slice(0, 12).map((b) => <MyBooking key={b.bookingId} b={b} name={index.amenity.get(b.amenityId)?.name ?? ''} now={now} onCancel={() => report(cancel(b.bookingId), 'Reserva cancelada.')} />)}
            {mine.length === 0 && <p className="p-6 text-center text-sm text-muted">Aún no tienes reservas.</p>}
          </Card>
        </Section>
      )}
    </div>
  );
}
function MyBooking({ b, name, now, onCancel }: { b: AmenityBooking; name: string; now: string; onCancel: () => void }) {
  const c = canCancel(b, now);
  return (
    <div className="flex items-center gap-3 px-4 py-3" data-booking={b.bookingId} data-status={b.status}>
      <div className="min-w-0 flex-1"><b className="block text-sm">{name}</b><span className="text-[13px] text-muted">{dateEs(b.bookingDate, { weekday: true, short: true })} · {b.startTime}–{b.endTime}</span></div>
      <Badge tone={STATUS[b.status].tone}>{STATUS[b.status].label}</Badge>
      {b.status === 'confirmada' && <Button size="sm" variant="secondary" disabled={!c.ok} title={c.reason} onClick={onCancel}>Cancelar</Button>}
    </div>
  );
}
export { parseIso, toast };
