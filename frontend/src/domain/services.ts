// Motor operativo de ROOMI Services: flujo de órdenes, agenda técnica y cobertura de garantía.
import { addDays, diffDays, hhmmToMin, minToHhmm, parseIso, toIso, weekday } from './format';
import type { RoleId, ServiceDef, Technician, WorkOrder, WorkStatus } from './types';
import { warrantyList } from './construction';

export const WORKFLOW: { status: WorkStatus; label: string; actor: string }[] = [
  { status: 'solicitada', label: 'Solicitud', actor: 'Residente' },
  { status: 'en_revision', label: 'Revisión', actor: 'ROOMI' },
  { status: 'cotizada', label: 'Cotización', actor: 'ROOMI' },
  { status: 'aceptada', label: 'Aceptación', actor: 'Residente' },
  { status: 'asignada', label: 'Asignación', actor: 'ROOMI' },
  { status: 'programada', label: 'Programación', actor: 'ROOMI' },
  { status: 'en_ejecucion', label: 'Ejecución', actor: 'Técnico' },
  { status: 'evidencia', label: 'Evidencia', actor: 'Técnico' },
  { status: 'cerrada', label: 'Cierre y calificación', actor: 'Residente' },
];
export const STATUS_LABEL: Record<WorkStatus, string> = {
  solicitada: 'Solicitada', en_revision: 'En revisión', cotizada: 'Cotizada', aceptada: 'Aceptada', asignada: 'Asignada', programada: 'Programada',
  en_ejecucion: 'En ejecución', evidencia: 'Evidencia cargada', cerrada: 'Cerrada', rechazada: 'Rechazada', cancelada: 'Cancelada',
};
export function stageIndex(s: WorkStatus): number {
  return WORKFLOW.findIndex((w) => w.status === s);
}
export function nextAction(s: WorkStatus): { role: RoleId[]; label: string } | null {
  const m: Partial<Record<WorkStatus, { role: RoleId[]; label: string }>> = {
    solicitada: { role: ['coordinador_servicios', 'superadmin'], label: 'Iniciar revisión' },
    en_revision: { role: ['coordinador_servicios', 'superadmin'], label: 'Enviar cotización' },
    cotizada: { role: ['propietario', 'inquilino', 'comprador_preentrega', 'superadmin'], label: 'Aceptar cotización' },
    aceptada: { role: ['coordinador_servicios', 'superadmin'], label: 'Asignar técnico' },
    asignada: { role: ['coordinador_servicios', 'superadmin'], label: 'Programar visita' },
    programada: { role: ['tecnico', 'superadmin'], label: 'Iniciar ejecución' },
    en_ejecucion: { role: ['tecnico', 'superadmin'], label: 'Subir evidencia' },
    evidencia: { role: ['propietario', 'inquilino', 'comprador_preentrega', 'superadmin'], label: 'Cerrar y calificar' },
  };
  return m[s] ?? null;
}
export function skillFor(sv: ServiceDef): string {
  return sv.subcategory;
}
export function techHasSkill(t: Technician, sv: ServiceDef): boolean {
  return t.skills.split('|').includes(skillFor(sv));
}
export const WORK_START = 8 * 60;
export const WORK_END = 17 * 60;

export function techOrders(orders: WorkOrder[], techId: string): WorkOrder[] {
  return orders.filter((o) => o.technicianId === techId && o.scheduledStart && !['cerrada', 'cancelada', 'rechazada'].includes(o.status));
}
export function hasConflict(orders: WorkOrder[], techId: string, start: string, end: string, ignoreId?: string): WorkOrder | undefined {
  return orders.find((o) => o.technicianId === techId && o.workOrderId !== ignoreId && o.scheduledStart && o.scheduledEnd &&
    !['cancelada', 'rechazada'].includes(o.status) && o.scheduledStart < end && start < o.scheduledEnd);
}
export function freeSlots(orders: WorkOrder[], techId: string, date: string, hours: number): string[] {
  if (weekday(date) === 0) return [];
  const out: string[] = [];
  for (let m = WORK_START; m + hours * 60 <= WORK_END; m += 60) {
    const s = `${date}T${minToHhmm(m)}:00`;
    const e = toIso(new Date(parseIso(s).getTime() + hours * 3600000));
    if (!hasConflict(orders, techId, s, e)) out.push(minToHhmm(m));
  }
  return out;
}
export function scheduledEnd(start: string, hours: number): string {
  return toIso(new Date(parseIso(start).getTime() + hours * 3600000));
}
export function techLoad(orders: WorkOrder[], techId: string, from: string, days = 7): { date: string; hours: number }[] {
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(from, i);
    const hours = orders.filter((o) => o.technicianId === techId && o.scheduledStart?.slice(0, 10) === date && !['cancelada', 'rechazada'].includes(o.status))
      .reduce((s, o) => s + o.hoursPlanned, 0);
    return { date, hours };
  });
}
export function marginOf(o: WorkOrder): number | null {
  return o.finalGtq !== null && o.directCostGtq !== null ? o.finalGtq - o.directCostGtq : null;
}

// ───── Garantías de la desarrolladora vs servicio contratado ─────
const CATEGORY_TO_WARRANTY: Record<string, string> = { Plomería: 'Plomería', Eléctrica: 'Eléctrica', Acabados: 'Acabados', 'Áreas comunes': '' };
export function warrantyCoverage(deliveredDate: string | null, category: string, today: string): { covered: boolean; item?: string; until?: string; reason: string } {
  if (!deliveredDate) return { covered: false, reason: 'La unidad todavía no ha sido entregada.' };
  const scope = CATEGORY_TO_WARRANTY[category];
  if (!scope) return { covered: false, reason: 'Esta categoría no está cubierta por la garantía de la desarrolladora.' };
  const w = warrantyList(deliveredDate).filter((x) => x.scope === scope).sort((a, b) => b.until.localeCompare(a.until))[0];
  if (!w) return { covered: false, reason: 'Sin garantía registrada.' };
  return diffDays(w.until, today) >= 0
    ? { covered: true, item: w.item, until: w.until, reason: `Cubierto por la garantía de la desarrolladora: ${w.item}, vigente hasta ${w.until}.` }
    : { covered: false, item: w.item, until: w.until, reason: `La garantía (${w.item}) venció el ${w.until}.` };
}
export function categoryForService(sv: ServiceDef): string {
  if (sv.subcategory === 'plomeria') return 'Plomería';
  if (sv.subcategory === 'electricidad') return 'Eléctrica';
  if (sv.subcategory === 'carpinteria') return 'Acabados';
  return 'Otros';
}
export { hhmmToMin };
