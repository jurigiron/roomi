// Reglas de mudanzas: validación de solicitudes, cupos del edificio y transiciones de estado.
import { addDays, diffDays, hhmmToMin, weekday } from './format';
import type { MoveRequest, MoveStatus } from './types';

export const MOVE_COMPANIES = ['Mudanzas El Sol', 'Transportes Chapín', 'Mudanzas Express GT', 'Fletes Quetzal', 'Mudanza propia'];
export const MOVE_VEHICLES = ['Pickup', 'Camión 3 ton', 'Camión 5 ton', 'Camión 8 ton'];
export const BUILDING_REQUIREMENTS = [
  'Elevador de carga reservado y protegido',
  'Protección de pisos, muros y esquinas',
  'Seguro vigente de la empresa de mudanza',
  'Listado de personal con documento de identificación',
  'Sin bloqueo de salidas de emergencia',
];
export const MAX_MOVES_PER_DAY = 2;
export const MOVE_STATUS_LABEL: Record<MoveStatus, string> = {
  solicitada: 'Pendiente de aprobación', aprobada: 'Aprobada', rechazada: 'Rechazada', reprogramada: 'Reprogramada', cerrada: 'Cerrada', cancelada: 'Cancelada',
};
const ACTIVE: MoveStatus[] = ['solicitada', 'aprobada'];

export interface MoveInput {
  projectId: string; unitId: string; requestedDate: string; startTime: string; endTime: string; company: string; vehicle: string;
  crewSize: number; requirements: string[];
}

export function overlaps(aS: string, aE: string, bS: string, bE: string): boolean {
  return hhmmToMin(aS) < hhmmToMin(bE) && hhmmToMin(bS) < hhmmToMin(aE);
}
export function dayLoad(moves: MoveRequest[], projectId: string, date: string, ignoreId?: string): MoveRequest[] {
  return moves.filter((m) => m.projectId === projectId && m.requestedDate === date && ACTIVE.includes(m.status) && m.moveId !== ignoreId);
}
export function validateMove(input: MoveInput, moves: MoveRequest[], today: string, ignoreId?: string): string[] {
  const errors: string[] = [];
  if (!input.requestedDate) errors.push('Selecciona una fecha.');
  else {
    if (diffDays(input.requestedDate, today) < 2) errors.push('Solicita con al menos 2 días de anticipación.');
    if (weekday(input.requestedDate) === 0) errors.push('Las mudanzas no se realizan los domingos.');
  }
  const s = hhmmToMin(input.startTime || '00:00');
  const e = hhmmToMin(input.endTime || '00:00');
  if (s < 8 * 60 || e > 17 * 60) errors.push('El horario permitido es de 08:00 a 17:00.');
  if (e <= s) errors.push('La hora de fin debe ser posterior al inicio.');
  else if (e - s > 6 * 60) errors.push('La mudanza no puede exceder 6 horas.');
  if (!input.company) errors.push('Indica la empresa de mudanza.');
  if (!input.vehicle) errors.push('Indica el vehículo.');
  if (input.crewSize < 1 || input.crewSize > 8) errors.push('El personal debe ser entre 1 y 8 personas.');
  if (input.requirements.length < BUILDING_REQUIREMENTS.length) errors.push('Confirma todos los requisitos del edificio.');
  if (input.requestedDate) {
    const load = dayLoad(moves, input.projectId, input.requestedDate, ignoreId);
    if (load.length >= MAX_MOVES_PER_DAY) errors.push('Ese día ya alcanzó el cupo de mudanzas del edificio.');
    else if (load.some((m) => m.status === 'aprobada' && overlaps(input.startTime, input.endTime, m.startTime, m.endTime)))
      errors.push('El elevador de carga ya está reservado en ese horario.');
    const own = moves.filter((m) => m.unitId === input.unitId && ACTIVE.includes(m.status) && m.moveId !== ignoreId);
    if (own.length) errors.push('Este apartamento ya tiene una solicitud activa.');
  }
  return errors;
}
export function suggestSlots(moves: MoveRequest[], projectId: string, date: string): string[] {
  const slots = ['08:00', '10:00', '13:00', '14:00'];
  const approved = dayLoad(moves, projectId, date).filter((m) => m.status === 'aprobada');
  return slots.filter((s) => !approved.some((m) => overlaps(s, `${String(Number(s.slice(0, 2)) + 3).padStart(2, '0')}:00`, m.startTime, m.endTime)));
}
export function nextBusinessDay(from: string, minAhead = 2): string {
  let d = addDays(from, minAhead);
  while (weekday(d) === 0) d = addDays(d, 1);
  return d;
}
export function canTransition(from: MoveStatus, to: MoveStatus): boolean {
  const t: Record<MoveStatus, MoveStatus[]> = {
    solicitada: ['aprobada', 'rechazada', 'reprogramada', 'cancelada'], aprobada: ['cerrada', 'reprogramada', 'cancelada', 'rechazada'],
    rechazada: [], reprogramada: ['aprobada'], cerrada: [], cancelada: [],
  };
  return t[from].includes(to);
}
