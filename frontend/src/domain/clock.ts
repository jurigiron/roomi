// Reloj de demostración: avanza solo mientras la app está abierta, a partir del último instante guardado.
import { toDay, toIso } from './format';

let baseMs = Date.parse('2026-12-29T11:42:00');
let bootReal = Date.now();

export function setClock(baseIso: string, frozen = false): void {
  baseMs = new Date(baseIso).getTime();
  bootReal = frozen ? Number.POSITIVE_INFINITY : Date.now();
}
export function nowDate(): Date {
  const elapsed = bootReal === Number.POSITIVE_INFINITY ? 0 : Date.now() - bootReal;
  return new Date(baseMs + elapsed);
}
export function nowIso(): string {
  return toIso(nowDate());
}
export function todayIso(): string {
  return toDay(nowDate());
}
