// Reglas de avance de obra y checklist de entrega.
import type { ChecklistItem, Delivery, ItemStatus, PartidaState, Unit, UnitType } from './types';

export const PARTIDA_ORDER = ['Estructura', 'Instalaciones', 'Acabados', 'Equipamiento', 'Inspección'];
export type Stage = 'Listo' | 'Acabados' | 'En obra' | 'Inicial';

export function weightedProgress(partidas: PartidaState[], key: 'actual' | 'planned' = 'actual'): number {
  const total = partidas.reduce((a, p) => a + p.weight, 0) || 1;
  return Math.round((partidas.reduce((a, p) => a + (p.weight * p[key]) / 100, 0) / total) * 1000) / 10;
}
export function stageOf(progress: number): Stage {
  if (progress >= 100) return 'Listo';
  if (progress >= 70) return 'Acabados';
  if (progress >= 35) return 'En obra';
  return 'Inicial';
}
export const STAGE_STYLE: Record<Stage, { bg: string; fg: string; label: string }> = {
  Listo: { bg: 'var(--roomi-forest)', fg: 'var(--roomi-ivory)', label: 'Listo' },
  Acabados: { bg: 'var(--roomi-sage)', fg: '#fff', label: 'Acabados' },
  'En obra': { bg: 'var(--roomi-sand)', fg: 'var(--roomi-forest)', label: 'En obra' },
  Inicial: { bg: 'var(--roomi-ivory-deep)', fg: 'var(--roomi-forest)', label: 'Inicial' },
};
export function deviation(actual: number, planned: number): number {
  return Math.round((actual - planned) * 10) / 10;
}
export function nextMilestone(partidas: PartidaState[]): string {
  const by = Object.fromEntries(partidas.map((p) => [p.name, p.actual]));
  if (by['Estructura'] < 100) return 'Cierre de estructura';
  if (by['Instalaciones'] < 100) return 'Validación de instalaciones';
  if (by['Acabados'] < 100) return 'Terminación de acabados';
  if (by['Equipamiento'] < 100) return 'Instalación de equipamiento';
  if (by['Inspección'] < 100) return 'Inspección interna';
  return 'Entrega al comprador';
}
export function currentPhase(partidas: PartidaState[]): string {
  const open = partidas.find((p) => p.actual < 100 && p.actual > 0) ?? partidas.find((p) => p.actual < 100);
  return open ? open.name : 'Completado';
}
export function estimatedDelivery(plannedDelivery: string, actual: number, planned: number): string {
  // desviación de avance → días de retraso aproximados (1 pp ≈ 4 días)
  const gap = Math.max(0, planned - actual);
  const d = new Date(plannedDelivery + 'T00:00:00');
  d.setDate(d.getDate() + Math.round(gap * 4));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ───── Checklist de entrega por tipología ─────
const ELEMENTS: Record<string, { element: string; category: string }[]> = {
  sala: [
    { element: 'Pisos y zócalos', category: 'Pisos' }, { element: 'Muros y pintura', category: 'Muros y pintura' },
    { element: 'Ventanas y vidrios', category: 'Ventanas' }, { element: 'Puerta principal y cerradura', category: 'Puertas' },
    { element: 'Iluminación', category: 'Iluminación' }, { element: 'Tomacorrientes', category: 'Tomacorrientes' },
  ],
  cocina: [
    { element: 'Pisos y zócalos', category: 'Pisos' }, { element: 'Muros y pintura', category: 'Muros y pintura' },
    { element: 'Gabinetes y cubierta', category: 'Gabinetes' }, { element: 'Grifo y fregadero', category: 'Grifos y sanitarios' },
    { element: 'Iluminación', category: 'Iluminación' }, { element: 'Tomacorrientes', category: 'Tomacorrientes' },
  ],
  dormitorio: [
    { element: 'Pisos y zócalos', category: 'Pisos' }, { element: 'Muros y pintura', category: 'Muros y pintura' },
    { element: 'Ventana', category: 'Ventanas' }, { element: 'Puerta y cerradura', category: 'Puertas' },
    { element: 'Clóset y gabinetes', category: 'Gabinetes' }, { element: 'Iluminación y tomacorrientes', category: 'Tomacorrientes' },
  ],
  bano: [
    { element: 'Pisos y azulejos', category: 'Acabados' }, { element: 'Grifos y ducha', category: 'Grifos y sanitarios' },
    { element: 'Sanitario y lavamanos', category: 'Grifos y sanitarios' }, { element: 'Puerta y cerradura', category: 'Puertas' },
    { element: 'Iluminación', category: 'Iluminación' }, { element: 'Acabados y silicón', category: 'Acabados' },
  ],
  lavanderia: [
    { element: 'Piso y desagüe', category: 'Pisos' }, { element: 'Conexión de lavadora', category: 'Grifos y sanitarios' },
    { element: 'Tomacorriente 120/220 V', category: 'Tomacorrientes' }, { element: 'Acabados', category: 'Acabados' },
  ],
};

export function buildChecklist(unitId: string, type: UnitType): ChecklistItem[] {
  const rooms: { room: string; key: keyof typeof ELEMENTS }[] = [
    { room: 'Sala-comedor', key: 'sala' }, { room: 'Cocina', key: 'cocina' },
    { room: 'Dormitorio principal', key: 'dormitorio' },
    ...Array.from({ length: Math.max(0, type.bedrooms - 1) }, (_, i) => ({ room: `Dormitorio ${i + 2}`, key: 'dormitorio' as const })),
    { room: 'Baño principal', key: 'bano' },
    ...(type.bathrooms >= 2 ? [{ room: 'Baño de visitas', key: 'bano' as const }] : []),
    { room: 'Lavandería', key: 'lavanderia' },
  ];
  const items: ChecklistItem[] = [];
  for (const r of rooms) {
    ELEMENTS[r.key].forEach((e, i) =>
      items.push({
        id: `${unitId}:${r.room}:${i}`, room: r.room, element: e.element, category: e.category, status: 'no_revisado', comment: '',
        evidence: [], responsible: '', correction: 'na', reinspections: [],
      }),
    );
  }
  return items;
}

export interface ChecklistSummary {
  total: number; conforme: number; observacion: number; noRevisado: number; noAplica: number; reviewed: number;
  pendingCorrection: number; corrected: number; complete: boolean;
}
export function summarizeChecklist(items: ChecklistItem[]): ChecklistSummary {
  const c = (s: ItemStatus) => items.filter((i) => i.status === s).length;
  const pendingCorrection = items.filter((i) => i.status === 'observacion' && i.correction !== 'corregida').length;
  return {
    total: items.length, conforme: c('conforme'), observacion: c('observacion'), noRevisado: c('no_revisado'), noAplica: c('no_aplica'),
    reviewed: items.length - c('no_revisado'), pendingCorrection, corrected: items.filter((i) => i.correction === 'corregida').length,
    complete: c('no_revisado') === 0 && items.length > 0,
  };
}
export function deriveDeliveryStatus(d: Delivery): Delivery['status'] {
  if (d.signature) return 'firmada';
  const s = summarizeChecklist(d.items);
  if (s.reviewed === 0) return 'sin_iniciar';
  if (!s.complete) return 'en_revision';
  return s.observacion > 0 ? 'con_observaciones' : 'lista_para_firma';
}
export function canSign(d: Delivery): { ok: boolean; reason?: string } {
  const s = summarizeChecklist(d.items);
  if (d.signature) return { ok: false, reason: 'El acta ya fue firmada.' };
  if (!s.complete) return { ok: false, reason: `Faltan ${s.noRevisado} elementos por revisar.` };
  return { ok: true };
}
export function unitLabel(u: Unit): string {
  return `Apto. ${u.number}`;
}
export function warrantyList(deliveredDate: string): { item: string; months: number; scope: string; until: string }[] {
  const add = (m: number) => {
    const d = new Date(deliveredDate + 'T00:00:00');
    d.setMonth(d.getMonth() + m);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  return [
    { item: 'Acabados (pintura, pisos, silicones)', months: 12, scope: 'Acabados', until: add(12) },
    { item: 'Instalaciones eléctricas', months: 24, scope: 'Eléctrica', until: add(24) },
    { item: 'Instalaciones hidráulicas y sanitarias', months: 24, scope: 'Plomería', until: add(24) },
    { item: 'Carpintería y gabinetes', months: 12, scope: 'Acabados', until: add(12) },
    { item: 'Impermeabilización', months: 60, scope: 'Estructura', until: add(60) },
    { item: 'Estructura', months: 120, scope: 'Estructura', until: add(120) },
  ];
}
