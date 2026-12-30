// Incidentes: categorías, SLA y KPIs operativos.
import { diffMinutes } from './format';
import type { Incident, IncidentEvent, IncidentStatus, Priority } from './types';

export const INCIDENT_CATEGORIES = ['Plomería', 'Eléctrica', 'Accesos', 'Acabados', 'Áreas comunes', 'Ascensores', 'Limpieza', 'Ruido', 'Seguridad'];
export const PRIORITIES: Priority[] = ['baja', 'media', 'alta', 'urgente'];
export const STATUS_FLOW: IncidentStatus[] = ['abierto', 'asignado', 'en_proceso', 'resuelto', 'cerrado'];
export const STATUS_LABEL: Record<IncidentStatus, string> = { abierto: 'Abierto', asignado: 'Asignado', en_proceso: 'En proceso', resuelto: 'Resuelto', cerrado: 'Cerrado' };
export const SLA_HOURS: Record<Priority, number> = { urgente: 6, alta: 24, media: 48, baja: 96 };
export const RESPONSIBLES = ['Mantenimiento del edificio', 'Técnico ROOMI', 'Contratista de la desarrolladora', 'Seguridad', 'Limpieza'];
export const isOpen = (i: Incident) => i.status === 'abierto' || i.status === 'asignado' || i.status === 'en_proceso';

export function slaState(i: Incident, now: string): 'ok' | 'en_riesgo' | 'vencido' | 'cumplido' {
  const limit = SLA_HOURS[i.priority] * 60;
  if (!isOpen(i)) return i.resolvedAt && diffMinutes(i.resolvedAt, i.createdAt) <= limit ? 'cumplido' : 'vencido';
  const el = diffMinutes(now, i.createdAt);
  return el > limit ? 'vencido' : el > limit * 0.75 ? 'en_riesgo' : 'ok';
}
export function incidentKpis(list: Incident[]) {
  const open = list.filter(isOpen).length;
  const resolved = list.length - open;
  const hrs = (f: (i: Incident) => string | null) => {
    const v = list.map((i) => (f(i) ? diffMinutes(f(i)!, i.createdAt) / 60 : null)).filter((x): x is number => x !== null);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  return { total: list.length, open, resolved, avgFirstResponseH: hrs((i) => i.firstResponseAt), avgResolveH: hrs((i) => i.resolvedAt) };
}
export function byCategory(list: Incident[]) {
  const m: Record<string, number> = {};
  for (const i of list) m[i.category] = (m[i.category] || 0) + 1;
  return Object.entries(m).map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count);
}
export function timeline(events: IncidentEvent[], id: string) {
  return events.filter((e) => e.incidentId === id).sort((a, b) => a.eventTime.localeCompare(b.eventTime));
}
