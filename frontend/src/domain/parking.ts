// Parqueos de visita: estado efectivo con control de frescura de la información.
import { diffMinutes } from './format';
import type { ParkingSpace, ParkingStatus } from './types';

export const STALE_MINUTES = 240;
export const PARKING_LABEL: Record<ParkingStatus, string> = { libre: 'Disponible', ocupado: 'Ocupado', reservado: 'Reservado', no_confirmado: 'No confirmado' };
export const PARKING_FILL: Record<ParkingStatus, string> = {
  libre: 'var(--roomi-sage)', ocupado: 'var(--roomi-forest)', reservado: 'var(--roomi-sand)', no_confirmado: 'var(--roomi-ivory-deep)',
};

export function effectiveStatus(s: ParkingSpace, now: string): ParkingStatus {
  if (s.status === 'no_confirmado') return 'no_confirmado';
  return diffMinutes(now, s.lastUpdated) > STALE_MINUTES ? 'no_confirmado' : s.status;
}
export function parkingSummary(spaces: ParkingSpace[], now: string) {
  const c: Record<ParkingStatus, number> = { libre: 0, ocupado: 0, reservado: 0, no_confirmado: 0 };
  for (const s of spaces) c[effectiveStatus(s, now)] += 1;
  const last = spaces.reduce((m, s) => (s.lastUpdated > m ? s.lastUpdated : m), '');
  return { counts: c, total: spaces.length, lastUpdated: last };
}
