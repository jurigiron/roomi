// Tipos del dominio ROOMI. Las formas de los datos provienen del pipeline (camelCase de las columnas SQL).

export type RoleId =
  | 'comprador_preentrega' | 'propietario' | 'inquilino' | 'desarrolladora' | 'supervisor' | 'inspector'
  | 'administracion' | 'seguridad' | 'proveedor' | 'coordinador_servicios' | 'tecnico' | 'superadmin';
export type ProductLine = 'home' | 'pro' | 'market' | 'services' | 'intelligence';

// ───── Catálogo estático ─────
export interface Organization { orgId: string; name: string; orgType: string }
export interface Project {
  projectId: string; name: string; developerOrgId: string; adminOrgId: string; municipality: string; zone: string;
  address: string; launchDate: string; plannedFinalDelivery: string; visitorParkingSpaces: number;
}
export interface Tower { towerId: string; projectId: string; code: string; name: string; levels: number; unitsPerLevel: number }
export interface UnitType {
  unitTypeId: string; name: string; areaM2: number; bedrooms: number; bathrooms: number; parkingSpots: number;
  kitchenNicheWCm: number; kitchenNicheHCm: number; kitchenNicheDCm: number; hoodNicheWCm: number;
  laundryNicheWCm: number; laundryNicheDCm: number; livingWallCm: number; livingWindowWCm: number;
  bedroomWCm: number; bedroomDCm: number; ceilingCm: number; hasVentDuct: boolean; heaterProvision: 'electrico' | 'gas'; has220v: boolean;
}
export interface Unit {
  unitId: string; projectId: string; towerId: string; unitTypeId: string; level: number; number: number; listPriceGtq: number;
  orientation: string; plannedDeliveryDate: string; deliveredDate: string | null; commercialStatus: 'vendido' | 'disponible';
}
export interface Person { customerId: string; fullName: string; email: string; phone: string }
export interface Resident {
  residentId: string; customerId: string; unitId: string; projectId: string; tenure: 'propietario' | 'inquilino';
  moveInDate: string | null; householdSize: number; hasPet: boolean; hasVehicle: boolean; worksFromHome: boolean;
  preferredAmenity: string; appActive: boolean;
}
export interface Buyer { saleId: string; unitId: string; customerId: string; saleDate: string; priceGtq: number; engancheGtq: number; reservaGtq: number }
export interface Persona {
  personaId: string; roleId: RoleId; fullName: string; orgId: string; projectId: string; unitId: string | null;
  customerId: string | null; residentId: string | null;
}
export interface Amenity {
  amenityId: string; projectId: string; name: string; kind: string; bookingMode: 'shared' | 'exclusive'; capacity: number;
  openTime: string; closeTime: string; slotMinutes: number; maxHours: number; advanceDays: number; requiresDeposit: boolean; rules: string;
}
export interface ServiceDef {
  serviceCode: string; name: string; category: 'Instalación' | 'Reparación' | 'Mantenimiento'; subcategory: string;
  basePriceGtq: number; durationHours: number; standardCostGtq: number; warrantyDays: number; requirements: string;
}
export interface Technician {
  technicianId: string; fullName: string; specialty: string; skills: string; hourlyCostGtq: number; rating: number;
  weeklyCapacityHours: number; active: boolean;
}
export interface Catalog {
  organizations: Organization[]; projects: Project[]; towers: Tower[]; unitTypes: UnitType[]; units: Unit[]; people: Person[];
  residents: Resident[]; buyers: Buyer[]; personas: Persona[]; amenities: Amenity[]; services: ServiceDef[]; technicians: Technician[];
}

// ───── Comercio ─────
export interface Supplier {
  supplierId: string; orgId: string; name: string; categories: string; description: string; commissionPct: number;
  deliveryDays: number; paymentTerms: string; warrantyMonths: number; city: string; rating: number; contactEmail: string;
}
export interface Product {
  productId: string; supplierId: string; category: string; subcategory: string; name: string; description: string; priceGtq: number;
  stock: number; widthCm: number; heightCm: number; depthCm: number; powerW: number; voltage: number; fuel: 'electrico' | 'gas' | 'na';
  needsVentDuct: boolean; serviceCode: string | null; style: string; energyClass: string | null; imageMotif: string; rating: number;
  warrantyMonths: number; active: boolean;
}
export interface SupplierProject { supplierId: string; projectId: string; commissionPct: number; offerPct: number; offerLabel: string | null; active: boolean }
export interface GroupBuy {
  groupbuyId: string; projectId: string; productId: string; title: string; minParticipants: number; currentParticipants: number;
  discountPct: number; deadline: string; status: string;
}
export interface OrderRow { orderId: string; projectId: string; unitId: string; customerId: string; orderDate: string; status: OrderStatus; totalGtq: number }
export type OrderStatus = 'confirmada' | 'preparando' | 'en_camino' | 'entregada' | 'devuelta';
export interface OrderLine {
  lineId: string; orderId: string; lineNo: number; productId: string; supplierId: string; qty: number; unitPrice: number;
  discountPct: number; lineTotal: number; commissionPct: number; commissionGtq: number; returnedQty: number; deliveredDate: string | null;
}
export interface Commerce {
  suppliers: Supplier[]; products: Product[]; supplierProjects: SupplierProject[]; groupBuys: GroupBuy[];
  orders: OrderRow[]; orderLines: OrderLine[];
}
export interface Order extends OrderRow { simulated?: boolean; history?: { at: string; status: OrderStatus }[] }

// ───── Operación (estado mutable) ─────
export interface HistoryEntry { at: string; by: string; action: string; note?: string }
export type MoveStatus = 'solicitada' | 'aprobada' | 'rechazada' | 'reprogramada' | 'cerrada' | 'cancelada';
export interface MoveRequest {
  moveId: string; projectId: string; unitId: string; residentId: string; requestedDate: string; startTime: string; endTime: string;
  company: string; vehicle: string; crewSize: number; status: MoveStatus; createdAt: string; decidedAt: string | null;
  closedAt: string | null; decidedBy: string | null; notes: string | null; history?: HistoryEntry[]; requirements?: string[];
}
export type PassKind = 'visita' | 'proveedor' | 'mudanza';
export type PassStatus = 'activo' | 'usado' | 'expirado' | 'revocado';
export interface AccessPass {
  passId: string; projectId: string; unitId: string; residentId: string; kind: PassKind; visitorName: string; docHint: string;
  createdAt: string; validFrom: string; validUntil: string; status: PassStatus; vehicle: boolean;
}
export interface AccessEvent { eventId: string; passId: string; projectId: string; eventTime: string; eventType: 'entrada' | 'salida' | 'denegado'; gateUser: string; usedParking: boolean; note?: string }
export type BookingStatus = 'confirmada' | 'cancelada' | 'completada' | 'no_show';
export interface AmenityBooking {
  bookingId: string; amenityId: string; projectId: string; unitId: string; residentId: string; bookingDate: string; startTime: string;
  endTime: string; guests: number; status: BookingStatus; createdAt: string;
}
export interface AmenityBlock { blockId: string; amenityId: string; date: string; startTime: string; endTime: string; reason: string; createdAt: string }
export type ParkingStatus = 'libre' | 'ocupado' | 'reservado' | 'no_confirmado';
export interface ParkingSpace { spaceId: string; projectId: string; code: string; zone: string; status: ParkingStatus; lastUpdated: string; updatedBy: string; reservedForUnit: string | null }
export type AnnouncementType = 'mantenimiento' | 'corte_servicio' | 'reunion' | 'evento' | 'asamblea' | 'reglamento';
export interface Announcement {
  announcementId: string; projectId: string; type: AnnouncementType; title: string; body: string; publishAt: string;
  status: 'publicado' | 'programado' | 'borrador' | 'archivado'; author: string; pinned: boolean;
}
export interface ChatMessage {
  messageId: string; projectId: string; channelId: string; senderType: 'admin' | 'resident'; senderId: string; senderName: string;
  body: string; sentAt: string; moderated: boolean; moderationNote?: string;
}
export interface Listing {
  listingId: string; projectId: string; sellerResidentId: string; unitId: string; title: string; description: string; category: string;
  priceGtq: number; condition: string; status: 'disponible' | 'reservado' | 'vendido' | 'retirado'; createdAt: string; motif: string;
  reports?: { by: string; reason: string; at: string; resolved?: boolean }[]; contacts?: { by: string; at: string; message: string }[];
}
export type IncidentStatus = 'abierto' | 'asignado' | 'en_proceso' | 'resuelto' | 'cerrado';
export type Priority = 'baja' | 'media' | 'alta' | 'urgente';
export interface Incident {
  incidentId: string; projectId: string; unitId: string | null; residentId: string; category: string; location: string; description: string;
  priority: Priority; status: IncidentStatus; createdAt: string; assignedTo: string | null; firstResponseAt: string | null;
  resolvedAt: string | null; isWarranty: boolean; evidence?: string[];
}
export interface IncidentEvent { eventId: string; incidentId: string; eventTime: string; eventType: string; actor: string; note: string }
export interface Payment {
  paymentId: string; saleId: string; unitId: string; seq: number; kind: 'reserva' | 'cuota'; dueDate: string; paidDate: string | null;
  amountDue: number; amountPaid: number; status: 'pagado' | 'pendiente' | 'vencido'; receiptNo: string | null;
}
export type WorkStatus = 'solicitada' | 'en_revision' | 'cotizada' | 'aceptada' | 'asignada' | 'programada' | 'en_ejecucion' | 'evidencia' | 'cerrada' | 'rechazada' | 'cancelada';
export interface WorkOrder {
  workOrderId: string; projectId: string; unitId: string; residentId: string; serviceCode: string; technicianId: string | null;
  requestedAt: string; quotedAt: string | null; acceptedAt: string | null; assignedAt: string | null; scheduledStart: string | null;
  scheduledEnd: string | null; startedAt: string | null; completedAt: string | null; closedAt: string | null; status: WorkStatus;
  quoteGtq: number | null; finalGtq: number | null; directCostGtq: number | null; hoursPlanned: number; hoursActual: number | null;
  rating: number | null; warrantyUntil: string | null; origin: string; productLineId: string | null;
  description?: string; evidence?: string[]; history?: HistoryEntry[]; comment?: string;
}
export interface Observation {
  observationId: string; inspectionId: string; unitId: string; category: string; room: string; description: string; severity: string;
  openedDate: string; closedDate: string | null; status: string; responsible: string;
}
export interface Operations {
  moves: MoveRequest[]; passes: AccessPass[]; accessEvents: AccessEvent[]; bookings: AmenityBooking[]; parking: ParkingSpace[];
  announcements: Announcement[]; chat: ChatMessage[]; listings: Listing[]; incidents: Incident[]; incidentEvents: IncidentEvent[];
  payments: Payment[]; workOrders: WorkOrder[]; observations: Observation[];
}

// ───── Construcción y entrega ─────
export interface PartidaState { name: string; weight: number; planned: number; actual: number }
export interface LogEntry { id: string; at: string; title: string; detail: string; actor: string; partida?: string; simulated?: boolean }
export interface UnitConstruction { partidas: PartidaState[]; log: LogEntry[]; published: boolean; responsible: string; evidence: { id: string; caption: string; at: string; partida: string }[] }
export type ItemStatus = 'no_revisado' | 'conforme' | 'observacion' | 'no_aplica';
export interface ChecklistItem {
  id: string; room: string; element: string; category: string; status: ItemStatus; comment: string; evidence: string[];
  responsible: string; correction: 'na' | 'pendiente' | 'corregida'; reinspections: { at: string; by: string; result: 'conforme' | 'persiste'; note: string }[];
}
export interface Delivery {
  unitId: string; status: 'sin_iniciar' | 'en_revision' | 'con_observaciones' | 'lista_para_firma' | 'firmada'; items: ChecklistItem[];
  startedAt: string | null; inspector: string | null; signature: { name: string; signedAt: string; hash: string } | null; actaId: string | null;
  version: string;
}
export interface PassportDoc { docId: string; unitId: string; kind: string; title: string; issuedAt: string; summary: string; simulated: true; custom?: boolean }

// ───── Mercado, servicios, notificaciones, sesión ─────
export interface CartLine { productId: string; qty: number; groupBuyId?: string }
export interface Notification {
  id: string; at: string; kind: 'reserva' | 'mudanza' | 'acceso' | 'pago' | 'incidente' | 'anuncio' | 'servicio' | 'entrega' | 'compra' | 'sistema';
  title: string; body: string; link?: string; audience: { roleIds?: RoleId[]; unitId?: string; projectId?: string }; readBy: string[];
}
export interface Session { roleId: RoleId; projectId: string; unitId: string | null; towerId: string | null }
export interface AssistantMsg { id: string; from: 'user' | 'bot'; text: string; at: string; sources?: string[]; link?: { to: string; label: string } }
export interface Preferences { style: string; budget: number; priorities: string[] }

export interface Seed {
  catalog: Catalog; commerce: Commerce; operations: Operations;
  construction: {
    partidas: { columns: string[]; rows: (string | number)[][] };
    history804: { snapshotDate: string; partida: string; plannedPct: number; actualPct: number }[];
    events: { eventId: string; unitId: string; eventDate: string; title: string; detail: string; actor: string; partida: string }[];
  };
  manifest: { schemaVersion: number; seed: number; demoToday: string; demoNow: string; generator: string; rowCounts: Record<string, number>; dataQuality: { checks: number; failed: number } };
}
