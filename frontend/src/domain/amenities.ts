// Reglas de reserva de amenidades: disponibilidad por hora, aforo, bloqueos y duplicidades.
import { diffDays, diffMinutes, hhmmToMin, minToHhmm } from './format';
import type { Amenity, AmenityBlock, AmenityBooking } from './types';

const ACTIVE = (b: AmenityBooking) => b.status === 'confirmada' || b.status === 'completada';

export function openHours(a: Amenity): number[] {
  const out: number[] = [];
  for (let h = Math.floor(hhmmToMin(a.openTime) / 60); h < Math.floor(hhmmToMin(a.closeTime) / 60); h++) out.push(h);
  return out;
}
export interface SlotInfo { hour: number; used: number; capacity: number; free: number; blocked: boolean; blockReason?: string; mine: boolean; full: boolean }

export function slotInfo(a: Amenity, date: string, hour: number, bookings: AmenityBooking[], blocks: AmenityBlock[], residentId?: string): SlotInfo {
  const start = minToHhmm(hour * 60);
  const inSlot = bookings.filter((b) => b.amenityId === a.amenityId && b.bookingDate === date && ACTIVE(b) &&
    hhmmToMin(b.startTime) <= hour * 60 && hhmmToMin(b.endTime) > hour * 60);
  const used = a.bookingMode === 'exclusive' ? (inSlot.length ? a.capacity : 0) : inSlot.reduce((s, b) => s + b.guests + 1, 0);
  const blk = blocks.find((x) => x.amenityId === a.amenityId && x.date === date && hhmmToMin(x.startTime) <= hour * 60 && hhmmToMin(x.endTime) > hour * 60);
  void start;
  return {
    hour, used, capacity: a.capacity, free: Math.max(0, a.capacity - used), blocked: !!blk, blockReason: blk?.reason,
    mine: !!residentId && inSlot.some((b) => b.residentId === residentId), full: used >= a.capacity,
  };
}
export interface BookingInput { amenityId: string; date: string; startTime: string; endTime: string; guests: number; residentId: string }

export function validateBooking(a: Amenity, i: BookingInput, bookings: AmenityBooking[], blocks: AmenityBlock[], now: string): string[] {
  const e: string[] = [];
  const s = hhmmToMin(i.startTime), en = hhmmToMin(i.endTime);
  if (en <= s) return ['La hora de fin debe ser posterior al inicio.'];
  const hours = (en - s) / 60;
  if (s < hhmmToMin(a.openTime) || en > hhmmToMin(a.closeTime)) e.push(`Horario disponible: ${a.openTime} a ${a.closeTime}.`);
  if (hours > a.maxHours) e.push(`Máximo ${a.maxHours} ${a.maxHours === 1 ? 'hora' : 'horas'} por reserva.`);
  if (diffMinutes(`${i.date}T${i.startTime}:00`, now) < 30) e.push('No puedes reservar un horario que ya comenzó o está por comenzar.');
  if (diffDays(i.date, now) > a.advanceDays) e.push(`Puedes reservar con hasta ${a.advanceDays} días de anticipación.`);
  const need = 1 + (a.bookingMode === 'exclusive' ? i.guests : 0);
  if (a.bookingMode === 'exclusive' && i.guests + 1 > a.capacity) e.push(`El aforo máximo es de ${a.capacity} personas.`);
  for (let h = Math.floor(s / 60); h < Math.ceil(en / 60); h++) {
    const info = slotInfo(a, i.date, h, bookings, blocks, i.residentId);
    if (info.blocked) { e.push(`Horario bloqueado por administración (${info.blockReason ?? 'mantenimiento'}).`); break; }
    if (a.bookingMode === 'exclusive' && info.used > 0) { e.push('El espacio ya está reservado en ese horario.'); break; }
    if (a.bookingMode === 'shared' && info.used + need > a.capacity) { e.push('El aforo de ese horario está completo.'); break; }
  }
  const mine = bookings.filter((b) => b.residentId === i.residentId && b.bookingDate === i.date && ACTIVE(b));
  if (mine.some((b) => hhmmToMin(b.startTime) < en && hhmmToMin(b.endTime) > s)) e.push('Ya tienes otra reserva que se cruza con ese horario.');
  if (mine.filter((b) => b.amenityId === a.amenityId).length >= 2) e.push('Máximo 2 reservas por día en la misma amenidad.');
  return e;
}
export function canCancel(b: AmenityBooking, now: string): { ok: boolean; reason?: string } {
  if (b.status !== 'confirmada') return { ok: false, reason: 'Solo se cancelan reservas confirmadas.' };
  if (diffMinutes(`${b.bookingDate}T${b.startTime}:00`, now) < 120) return { ok: false, reason: 'Cancela con al menos 2 horas de anticipación.' };
  return { ok: true };
}
export function dayOccupancy(a: Amenity, date: string, bookings: AmenityBooking[], blocks: AmenityBlock[]): number {
  const hrs = openHours(a);
  if (!hrs.length) return 0;
  const used = hrs.reduce((s, h) => { const i = slotInfo(a, date, h, bookings, blocks); return s + (i.blocked ? 1 : i.used / a.capacity); }, 0);
  return used / hrs.length;
}
