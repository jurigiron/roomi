// Construye el estado inicial mutable de la simulación a partir de los JSON del pipeline.
import { buildChecklist, deriveDeliveryStatus, PARTIDA_ORDER } from './construction';
import { addDays, groupBy } from './format';
import type {
  AccessEvent, AccessPass, Amenity, AmenityBlock, AmenityBooking, Announcement, AssistantMsg, CartLine, ChatMessage, Delivery, GroupBuy,
  Incident, IncidentEvent, Listing, LogEntry, MoveRequest, Notification, Observation, Order, OrderLine, ParkingSpace, PartidaState, PassportDoc,
  Payment, Preferences, Product, Resident, Seed, Session, SupplierProject, UnitConstruction, WorkOrder,
} from './types';

export const SCHEMA_VERSION = 1;

export interface SavingsPlan { current: number; monthly: number; goal: number; rate: number }
export interface AppData {
  schema: number; initialized: boolean; clockBase: string; session: Session; residents: Resident[];
  moves: MoveRequest[]; passes: AccessPass[]; accessEvents: AccessEvent[]; bookings: AmenityBooking[]; blocks: AmenityBlock[];
  parking: ParkingSpace[]; announcements: Announcement[]; announcementReads: Record<string, string[]>; chat: ChatMessage[];
  listings: Listing[]; listingFavorites: Record<string, string[]>; incidents: Incident[]; incidentEvents: IncidentEvent[];
  payments: Payment[]; workOrders: WorkOrder[]; observations: Observation[];
  construction: Record<string, UnitConstruction>; deliveries: Record<string, Delivery>; documents: PassportDoc[];
  products: Product[]; favorites: Record<string, string[]>; carts: Record<string, CartLine[]>; orders: Order[]; orderLines: OrderLine[];
  offers: SupplierProject[]; groupBuys: GroupBuy[]; groupBuyJoins: Record<string, string[]>; preferences: Record<string, Preferences>;
  notifications: Notification[]; assistant: Record<string, AssistantMsg[]>; savings: Record<string, SavingsPlan>;
}

export const DEFAULT_SESSION: Session = { roleId: 'comprador_preentrega', projectId: 'P01', unitId: 'P01-TN-804', towerId: 'P01-TN' };

export function buildInitialState(seed: Seed): AppData {
  const { catalog, commerce, operations, construction, manifest } = seed;
  const demoNow = manifest.demoNow;

  // Avance de obra por unidad
  const byUnit = groupBy(construction.partidas.rows.map((r) => ({ unitId: r[0] as string, name: r[1] as string, weight: r[2] as number, planned: r[3] as number, actual: r[4] as number })), (r) => r.unitId);
  const eventsByUnit = groupBy(construction.events, (e) => e.unitId);
  const cons: Record<string, UnitConstruction> = {};
  for (const u of catalog.units) {
    const rows = byUnit[u.unitId] ?? [];
    const partidas: PartidaState[] = PARTIDA_ORDER.map((n) => {
      const r = rows.find((x) => x.name === n);
      return { name: n, weight: r?.weight ?? ({ Estructura: 25, Instalaciones: 25, Acabados: 25, Equipamiento: 15, Inspección: 10 } as Record<string, number>)[n], planned: r?.planned ?? 0, actual: r?.actual ?? 0 };
    });
    const log: LogEntry[] = (eventsByUnit[u.unitId] ?? []).map((e) => ({ id: e.eventId, at: `${e.eventDate}T08:00:00`, title: e.title, detail: e.detail, actor: e.actor, partida: e.partida }))
      .sort((a, b) => b.at.localeCompare(a.at));
    cons[u.unitId] = {
      partidas, log, published: true, responsible: 'Ing. Roberto Chávez · Supervisor de obra',
      evidence: log.filter((l) => /completada|validadas|curso/i.test(l.title)).slice(0, 6).map((l) => ({ id: `EVD-${l.id}`, caption: l.title, at: l.at, partida: l.partida ?? 'General' })),
    };
  }

  // Checklist sembrado: unidad 801 (100%) con revisión en curso
  const deliveries: Delivery[] = [];
  const u801 = catalog.units.find((u) => u.unitId === 'P01-TN-801');
  if (u801) {
    const type = catalog.unitTypes.find((t) => t.unitTypeId === u801.unitTypeId)!;
    const items = buildChecklist(u801.unitId, type);
    items.forEach((it, i) => {
      if (i % 5 === 3 && i < 30) { it.status = 'observacion'; it.comment = 'Detalle de acabado por corregir.'; it.responsible = 'Cuadrilla de acabados'; it.correction = 'pendiente'; }
      else if (i < Math.floor(items.length * 0.6)) it.status = 'conforme';
    });
    const d: Delivery = { unitId: u801.unitId, status: 'en_revision', items, startedAt: addDays(demoNow, -1) + 'T09:00:00', inspector: 'Paola Reyes', signature: null, actaId: null, version: 'v1.0' };
    d.status = deriveDeliveryStatus(d);
    deliveries.push(d);
  }

  const orders: Order[] = commerce.orders.map((o) => ({ ...o }));
  const buyers804 = catalog.buyers.find((b) => b.unitId === 'P01-TN-804');
  const notifications: Notification[] = [
    { id: 'N-001', at: addDays(demoNow, -1) + 'T10:00:00', kind: 'pago', title: 'Próximo aporte de enganche', body: 'Tu cuota de Q5,000 vence el 15 de enero.', link: '/home/pre-entrega', audience: { roleIds: ['comprador_preentrega'], unitId: 'P01-TN-804' }, readBy: [] },
    { id: 'N-002', at: demoNow, kind: 'entrega', title: 'Avance de tu apartamento', body: 'Instalaciones validadas en el apartamento 804 (75% de avance).', link: '/home/pre-entrega', audience: { unitId: 'P01-TN-804' }, readBy: [] },
    { id: 'N-003', at: addDays(demoNow, -1) + 'T15:30:00', kind: 'mudanza', title: 'Solicitud de mudanza por aprobar', body: 'Apartamento 703 · sábado 16 de enero, 09:00.', link: '/pro/mudanzas', audience: { roleIds: ['administracion', 'superadmin'], projectId: 'P01' }, readBy: [] },
    { id: 'N-004', at: addDays(demoNow, -1) + 'T11:00:00', kind: 'servicio', title: 'Solicitudes por revisar', body: 'Hay solicitudes de servicio esperando revisión y cotización.', link: '/services/coordinacion', audience: { roleIds: ['coordinador_servicios', 'superadmin'] }, readBy: [] },
    { id: 'N-005', at: addDays(demoNow, -2) + 'T09:00:00', kind: 'anuncio', title: 'Mantenimiento de ascensores', body: 'Martes de 09:00 a 13:00. Mantendremos un ascensor en servicio.', link: '/home/anuncios', audience: { projectId: 'P01' }, readBy: [] },
    { id: 'N-006', at: addDays(demoNow, -1) + 'T18:20:00', kind: 'entrega', title: 'Unidad 801 lista para revisión', body: 'La inspección de entrega está en curso con observaciones pendientes.', link: '/pro/entregas', audience: { roleIds: ['inspector', 'supervisor', 'desarrolladora'], projectId: 'P01' }, readBy: [] },
  ];
  void buyers804;

  return {
    schema: SCHEMA_VERSION, initialized: true, clockBase: demoNow, session: { ...DEFAULT_SESSION }, residents: catalog.residents.map((r) => ({ ...r })),
    moves: operations.moves, passes: operations.passes, accessEvents: operations.accessEvents, bookings: operations.bookings, blocks: [],
    parking: operations.parking, announcements: operations.announcements, announcementReads: {}, chat: operations.chat,
    listings: operations.listings, listingFavorites: {}, incidents: operations.incidents, incidentEvents: operations.incidentEvents,
    payments: operations.payments, workOrders: operations.workOrders, observations: operations.observations,
    construction: cons, deliveries: Object.fromEntries(deliveries.map((d) => [d.unitId, d])), documents: [],
    products: commerce.products, favorites: {}, carts: {}, orders, orderLines: commerce.orderLines, offers: commerce.supplierProjects,
    groupBuys: commerce.groupBuys, groupBuyJoins: {}, preferences: {}, notifications, assistant: {}, savings: {},
  };
}
export type { Amenity };
