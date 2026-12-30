// Pases QR de demostración: vigencia, validación y matriz visual (no escaneable).
import { diffMinutes, hash } from './format';
import type { AccessEvent, AccessPass, PassKind } from './types';

export const PASS_MAX_HOURS: Record<PassKind, number> = { visita: 8, proveedor: 12, mudanza: 12 };
export const PASS_KIND_LABEL: Record<PassKind, string> = { visita: 'Visita', proveedor: 'Proveedor', mudanza: 'Mudanza' };

export type Validity = 'valido' | 'dentro' | 'no_vigente_aun' | 'expirado' | 'revocado' | 'usado' | 'no_encontrado';
export interface ValidationResult { state: Validity; ok: boolean; reason: string; action: 'entrada' | 'salida' | null }

export function passCode(p: Pick<AccessPass, 'passId' | 'unitId'>): string {
  return `RM-${p.passId.replace(/^QR-/, '').slice(-6)}`;
}
export function isInside(passId: string, events: AccessEvent[]): boolean {
  const mine = events.filter((e) => e.passId === passId && e.eventType !== 'denegado').sort((a, b) => a.eventTime.localeCompare(b.eventTime));
  return mine.length > 0 && mine[mine.length - 1].eventType === 'entrada';
}
export function validatePass(pass: AccessPass | undefined, events: AccessEvent[], now: string): ValidationResult {
  if (!pass) return { state: 'no_encontrado', ok: false, reason: 'No existe un pase con ese código.', action: null };
  if (pass.status === 'revocado') return { state: 'revocado', ok: false, reason: 'El pase fue revocado por el residente o la administración.', action: null };
  if (isInside(pass.passId, events)) return { state: 'dentro', ok: true, reason: 'La persona está dentro. Registra la salida.', action: 'salida' };
  if (pass.status === 'usado') return { state: 'usado', ok: false, reason: 'El pase ya fue utilizado (entrada y salida registradas).', action: null };
  if (diffMinutes(now, pass.validUntil) > 0 || pass.status === 'expirado') return { state: 'expirado', ok: false, reason: 'El pase está fuera de su vigencia.', action: null };
  if (diffMinutes(pass.validFrom, now) > 15) return { state: 'no_vigente_aun', ok: false, reason: 'El pase todavía no está vigente.', action: null };
  return { state: 'valido', ok: true, reason: 'Pase vigente. Registra la entrada.', action: 'entrada' };
}
export function effectiveStatus(pass: AccessPass, events: AccessEvent[], now: string): 'activo' | 'dentro' | 'usado' | 'expirado' | 'revocado' | 'programado' {
  if (pass.status === 'revocado') return 'revocado';
  if (isInside(pass.passId, events)) return 'dentro';
  if (pass.status === 'usado') return 'usado';
  if (pass.status === 'expirado' || diffMinutes(now, pass.validUntil) > 0) return 'expirado';
  if (diffMinutes(pass.validFrom, now) > 15) return 'programado';
  return 'activo';
}
export function validateNewPass(i: { visitorName: string; validFrom: string; validUntil: string; kind: PassKind }, now: string): string[] {
  const e: string[] = [];
  if (i.visitorName.trim().length < 3) e.push('Escribe el nombre del visitante.');
  if (diffMinutes(i.validUntil, i.validFrom) <= 0) e.push('La vigencia debe terminar después del inicio.');
  else if (diffMinutes(i.validUntil, i.validFrom) > PASS_MAX_HOURS[i.kind] * 60) e.push(`La vigencia máxima para ${PASS_KIND_LABEL[i.kind].toLowerCase()} es de ${PASS_MAX_HOURS[i.kind]} horas.`);
  if (diffMinutes(i.validUntil, now) <= 0) e.push('La vigencia ya terminó.');
  if (diffMinutes(i.validFrom, now) > 14 * 24 * 60) e.push('Solo puedes programar pases con hasta 14 días de anticipación.');
  return e;
}
// Matriz 25×25 determinista a partir del código. Incluye marcas de posición para parecer un QR; NO es escaneable.
export function qrMatrix(code: string, size = 25): boolean[][] {
  const m: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  let seed = hash(code) || 1;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) m[y][x] = rnd() > 0.52;
  const finder = (ox: number, oy: number) => {
    for (let y = -1; y <= 7; y++) for (let x = -1; x <= 7; x++) {
      const yy = oy + y, xx = ox + x;
      if (yy < 0 || xx < 0 || yy >= size || xx >= size) continue;
      const ring = x >= 0 && x <= 6 && y >= 0 && y <= 6 && (x === 0 || x === 6 || y === 0 || y === 6 || (x >= 2 && x <= 4 && y >= 2 && y <= 4));
      m[yy][xx] = ring;
    }
  };
  finder(0, 0); finder(size - 7, 0); finder(0, size - 7);
  return m;
}
