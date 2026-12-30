// Estado compartido y persistente (Zustand + localStorage con esquema versionado). Todas las operaciones simuladas viven aquí.
import { create, type StoreApi, type UseBoundStore } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { nowIso, setClock } from '@/domain/clock';
import { buildChecklist, canSign, deriveDeliveryStatus, summarizeChecklist, weightedProgress } from '@/domain/construction';
import { validatePass } from '@/domain/access';
import { canCancel, validateBooking } from '@/domain/amenities';
import { answer } from '@/domain/assistant';
import { cartTotals, lineCommission } from '@/domain/commerce';
import { addDays, clamp, diffDays, hash, toDay, uid } from '@/domain/format';
import { INCIDENT_CATEGORIES } from '@/domain/incidents';
import { canTransition, validateMove, type MoveInput } from '@/domain/moves';
import { roleDef } from '@/domain/roles';
import { buildInitialState, SCHEMA_VERSION, type AppData, type SavingsPlan } from '@/domain/seed';
import { defaultUnitFor, getActor, isUnitDelivered, residentOfUnit } from '@/domain/session';
import { hasConflict, scheduledEnd } from '@/domain/services';
import type {
  AccessPass, Announcement, BookingStatus, Delivery, Incident, IncidentStatus, ItemStatus, Listing, MoveRequest, Notification, Order,
  OrderStatus, ParkingStatus, PassKind, PassportDoc, Preferences, Priority, Product, RoleId, Seed, WorkOrder,
} from '@/domain/types';
import { getIndex, getSeed } from './catalogStore';

export interface Result<T = undefined> { ok: boolean; errors: string[]; value?: T }
const ok = <T,>(value?: T): Result<T> => ({ ok: true, errors: [], value });
const fail = <T = undefined,>(...errors: string[]): Result<T> => ({ ok: false, errors });

const EMPTY: AppData = {
  schema: SCHEMA_VERSION, initialized: false, clockBase: '2026-12-29T11:42:00', session: { roleId: 'comprador_preentrega', projectId: 'P01', unitId: 'P01-TN-804', towerId: 'P01-TN' },
  residents: [], moves: [], passes: [], accessEvents: [], bookings: [], blocks: [], parking: [], announcements: [], announcementReads: {}, chat: [],
  listings: [], listingFavorites: {}, incidents: [], incidentEvents: [], payments: [], workOrders: [], observations: [], construction: {}, deliveries: {},
  documents: [], products: [], favorites: {}, carts: {}, orders: [], orderLines: [], offers: [], groupBuys: [], groupBuyJoins: {}, preferences: {},
  notifications: [], assistant: {}, savings: {},
};

export interface AppActions {
  bootstrap(seed: Seed): void; resetDemo(): void; syncClock(): void;
  setRole(role: RoleId): void; setProject(projectId: string): void; setUnit(unitId: string): void;
  // mudanzas
  requestMove(input: MoveInput): Result<MoveRequest>; decideMove(id: string, status: 'aprobada' | 'rechazada', note?: string): Result;
  rescheduleMove(id: string, date: string, start: string, end: string, note?: string): Result; closeMove(id: string): Result; cancelMove(id: string): Result;
  // accesos
  createPass(i: { kind: PassKind; visitorName: string; validFrom: string; validUntil: string; vehicle: boolean }): Result<AccessPass>;
  revokePass(id: string): Result; registerAccess(passId: string): Result<{ state: string; reason: string; action: string | null }>;
  // amenidades
  bookAmenity(i: { amenityId: string; date: string; startTime: string; endTime: string; guests: number }): Result<string>;
  cancelBooking(id: string, byAdmin?: boolean, reason?: string): Result; markBooking(id: string, status: BookingStatus): void;
  blockSlot(i: { amenityId: string; date: string; startTime: string; endTime: string; reason: string }): Result; unblockSlot(id: string): void;
  // parqueos
  setParking(spaceId: string, status: ParkingStatus, forUnit?: string | null): void;
  // comunidad
  saveAnnouncement(a: Partial<Announcement> & { title: string; body: string; type: Announcement['type'] }, mode: 'borrador' | 'publicar' | 'programar', at?: string): Result<Announcement>;
  archiveAnnouncement(id: string): void; markAnnouncementRead(id: string): void;
  sendChat(channelId: string, body: string): Result; moderateMessage(id: string, note: string): void; restoreMessage(id: string): void;
  createListing(i: { title: string; description: string; category: string; priceGtq: number; condition: string; motif: string }): Result<Listing>;
  setListingStatus(id: string, status: Listing['status']): void; toggleListingFavorite(id: string): void; reportListing(id: string, reason: string): Result;
  contactSeller(id: string, message: string): Result; resolveListingReport(id: string, remove: boolean): void;
  reportIncident(i: { category: string; description: string; location: string; priority: Priority; evidence: string[]; unitScoped: boolean; isWarranty?: boolean }): Result<Incident>;
  classifyIncident(id: string, priority: Priority, category: string): void; assignIncident(id: string, responsible: string): void;
  setIncidentStatus(id: string, status: IncidentStatus, note?: string): void;
  // obra y entrega
  updatePartida(unitId: string, partida: string, actual: number, note?: string): void; completeConstruction(unitId: string): void;
  addEvidence(unitId: string, caption: string, partida: string): void; setPublished(unitId: string, published: boolean): void;
  startChecklist(unitId: string): void;
  setChecklistItem(unitId: string, itemId: string, patch: { status?: ItemStatus; comment?: string; responsible?: string; addEvidence?: string }): void;
  markRoom(unitId: string, room: string, status: ItemStatus): void; reinspectItem(unitId: string, itemId: string, result: 'conforme' | 'persiste', note: string): void;
  signActa(unitId: string, signerName: string): Result<string>;
  // comercio
  toggleFavorite(productId: string): void; addToCart(productId: string, qty?: number, groupBuyId?: string): Result; setCartQty(productId: string, qty: number): void;
  removeFromCart(productId: string): void; checkout(): Result<Order>; advanceOrder(orderId: string): void;
  saveProduct(p: Partial<Product> & { name: string; supplierId: string }): Result<Product>; joinGroupBuy(id: string): Result;
  setOffer(supplierId: string, projectId: string, offerPct: number, label: string | null): void; setPreferences(p: Preferences): void;
  // servicios
  requestService(i: { serviceCode: string; description: string; preferredDate: string; productLineId?: string | null }): Result<WorkOrder>;
  advanceService(id: string, step: { type: 'review' } | { type: 'quote'; amount: number } | { type: 'respond'; accept: boolean } | { type: 'assign'; technicianId: string }
    | { type: 'schedule'; start: string } | { type: 'start' } | { type: 'evidence'; captions: string[] } | { type: 'close'; rating: number; comment: string } | { type: 'cancel' }): Result;
  // transversal
  markNotificationRead(id: string): void; markAllNotificationsRead(): void; askAssistant(text: string): void; setSavings(p: SavingsPlan): void; addDocument(d: PassportDoc): void;
}
export type AppStore = AppData & AppActions;

export const memoryStorage = (): StateStorage => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};
const safeLocalStorage = (): StateStorage => {
  if (typeof localStorage === 'undefined') return memoryStorage();
  return {
    getItem: (k) => localStorage.getItem(k),
    setItem: (k, v) => { try { localStorage.setItem(k, v); } catch { /* cuota excedida: se conserva en memoria */ } },
    removeItem: (k) => localStorage.removeItem(k),
  };
};
export const STORAGE_KEY = 'roomi.v0.state';

export function createAppStore(storage: StateStorage = safeLocalStorage()): UseBoundStore<StoreApi<AppStore>> {
  return create<AppStore>()(
    persist(
      (set, get) => {
        const idx = () => getIndex();
        const actor = () => getActor(get().session, get(), idx());
        const notify = (n: Omit<Notification, 'id' | 'at' | 'readBy'>) => set((s) => ({ notifications: [{ ...n, id: uid('N'), at: nowIso(), readBy: [] }, ...s.notifications].slice(0, 300) }));
        const project = () => get().session.projectId;
        const hist = (action: string, note?: string) => ({ at: nowIso(), by: actor().name, action, note });

        return {
          ...EMPTY,
          // ───── sesión ─────
          bootstrap(seed) {
            useCatalogSet(seed);
            const s = get();
            if (s.initialized && s.schema === SCHEMA_VERSION) { setClock(s.clockBase); return; }
            const data = buildInitialState(seed);
            setClock(data.clockBase);
            set(data);
          },
          resetDemo() {
            const data = buildInitialState(getSeed());
            setClock(data.clockBase);
            set({ ...EMPTY, ...data });
          },
          syncClock() { set({ clockBase: nowIso() }); setClock(nowIso()); },
          setRole(role) {
            const s = get();
            const persona = idx().persona.get(role);
            let projectId = s.session.projectId;
            if (role !== 'superadmin' && persona && roleDef(role).needsUnit) projectId = persona.projectId === projectId ? projectId : projectId;
            const unitId = defaultUnitFor(role, projectId, s, idx()) ?? (roleDef(role).needsUnit && persona?.unitId ? persona.unitId : null);
            const p2 = unitId ? idx().unit.get(unitId)?.projectId ?? projectId : projectId;
            set({ session: { roleId: role, projectId: p2, unitId, towerId: unitId ? idx().unit.get(unitId)?.towerId ?? null : null } });
          },
          setProject(projectId) {
            const s = get();
            const unitId = defaultUnitFor(s.session.roleId, projectId, s, idx());
            set({ session: { ...s.session, projectId, unitId, towerId: unitId ? idx().unit.get(unitId)?.towerId ?? null : null } });
          },
          setUnit(unitId) {
            const u = idx().unit.get(unitId);
            if (u) set((s) => ({ session: { ...s.session, projectId: u.projectId, unitId, towerId: u.towerId } }));
          },

          // ───── mudanzas ─────
          requestMove(input) {
            const s = get();
            const errors = validateMove(input, s.moves, nowIso().slice(0, 10));
            if (errors.length) return fail(...errors);
            const a = actor();
            const m: MoveRequest = {
              moveId: uid('MV'), projectId: input.projectId, unitId: input.unitId, residentId: a.residentId, requestedDate: input.requestedDate,
              startTime: input.startTime, endTime: input.endTime, company: input.company, vehicle: input.vehicle, crewSize: input.crewSize,
              status: 'solicitada', createdAt: nowIso(), decidedAt: null, closedAt: null, decidedBy: null, notes: null, requirements: input.requirements,
              history: [hist('Solicitud enviada')],
            };
            set({ moves: [m, ...s.moves] });
            notify({ kind: 'mudanza', title: 'Nueva solicitud de mudanza', body: `Apto. ${idx().unit.get(input.unitId)?.number} · ${input.requestedDate} ${input.startTime}`, link: '/pro/mudanzas', audience: { roleIds: ['administracion', 'superadmin'], projectId: input.projectId } });
            return ok(m);
          },
          decideMove(id, status, note) {
            const m = get().moves.find((x) => x.moveId === id);
            if (!m || !canTransition(m.status, status)) return fail('Esta solicitud no admite ese cambio de estado.');
            if (status === 'aprobada') {
              const errs = validateMove({ projectId: m.projectId, unitId: m.unitId, requestedDate: m.requestedDate, startTime: m.startTime, endTime: m.endTime, company: m.company, vehicle: m.vehicle, crewSize: m.crewSize, requirements: m.requirements?.length ? m.requirements : ['x', 'x', 'x', 'x', 'x'] }, get().moves, '1900-01-01', id);
              const conflict = errs.find((e) => e.includes('elevador') || e.includes('cupo'));
              if (conflict) return fail(conflict);
            }
            const decidedBy = actor().name;
            set((s) => ({
              moves: s.moves.map((x) => x.moveId === id ? { ...x, status, decidedAt: nowIso(), decidedBy, notes: note ?? x.notes, history: [...(x.history ?? []), hist(status === 'aprobada' ? 'Aprobada' : 'Rechazada', note)] } : x),
            }));
            if (status === 'aprobada') {
              const pass: AccessPass = {
                passId: uid('QR'), projectId: m.projectId, unitId: m.unitId, residentId: m.residentId, kind: 'mudanza', visitorName: m.company, docHint: 'Doc. ****0000',
                createdAt: nowIso(), validFrom: `${m.requestedDate}T${m.startTime}:00`, validUntil: `${m.requestedDate}T${m.endTime}:00`, status: 'activo', vehicle: true,
              };
              set((s) => ({ passes: [pass, ...s.passes] }));
            }
            notify({ kind: 'mudanza', title: status === 'aprobada' ? 'Tu mudanza fue aprobada' : 'Tu mudanza fue rechazada', body: status === 'aprobada' ? `${m.requestedDate} · ${m.startTime}. Ya tienes tu pase de mudanza.` : note ?? 'Revisa las observaciones de administración.', link: '/home/mudanza', audience: { unitId: m.unitId } });
            return ok();
          },
          rescheduleMove(id, date, start, end, note) {
            const m = get().moves.find((x) => x.moveId === id);
            if (!m) return fail('No existe la solicitud.');
            const errs = validateMove({ ...m, requestedDate: date, startTime: start, endTime: end, requirements: ['x', 'x', 'x', 'x', 'x'] }, get().moves, '1900-01-01', id);
            const blocking = errs.filter((e) => !e.includes('anticipación'));
            if (blocking.length) return fail(...blocking);
            set((s) => ({ moves: s.moves.map((x) => x.moveId === id ? { ...x, requestedDate: date, startTime: start, endTime: end, status: 'aprobada', decidedAt: nowIso(), decidedBy: actor().name, notes: note ?? 'Reprogramada por administración', history: [...(x.history ?? []), hist('Reprogramada', `${date} ${start}-${end}`)] } : x) }));
            set((s) => ({ passes: s.passes.map((p) => p.kind === 'mudanza' && p.unitId === m.unitId && p.status === 'activo' ? { ...p, validFrom: `${date}T${start}:00`, validUntil: `${date}T${end}:00` } : p) }));
            notify({ kind: 'mudanza', title: 'Tu mudanza fue reprogramada', body: `Nueva fecha: ${date}, ${start} a ${end}.`, link: '/home/mudanza', audience: { unitId: m.unitId } });
            return ok();
          },
          closeMove(id) {
            const m = get().moves.find((x) => x.moveId === id);
            if (!m || !canTransition(m.status, 'cerrada')) return fail('Solo se pueden cerrar mudanzas aprobadas.');
            set((s) => ({ moves: s.moves.map((x) => x.moveId === id ? { ...x, status: 'cerrada', closedAt: nowIso(), history: [...(x.history ?? []), hist('Cerrada')] } : x) }));
            set((s) => ({ residents: s.residents.map((r) => r.unitId === m.unitId && !r.moveInDate ? { ...r, moveInDate: m.requestedDate } : r) }));
            return ok();
          },
          cancelMove(id) {
            const m = get().moves.find((x) => x.moveId === id);
            if (!m || !canTransition(m.status, 'cancelada')) return fail('No se puede cancelar esta solicitud.');
            set((s) => ({
              moves: s.moves.map((x) => x.moveId === id ? { ...x, status: 'cancelada', history: [...(x.history ?? []), hist('Cancelada')] } : x),
              passes: s.passes.map((p) => p.kind === 'mudanza' && p.unitId === m.unitId && p.status === 'activo' ? { ...p, status: 'revocado' } : p),
            }));
            return ok();
          },

          // ───── accesos ─────
          createPass(i) {
            const s = get();
            const a = actor();
            const unitId = s.session.unitId!;
            const pass: AccessPass = {
              passId: uid('QR'), projectId: project(), unitId, residentId: a.residentId, kind: i.kind, visitorName: i.visitorName.trim(), docHint: `Doc. ****${String(hash(i.visitorName) % 10000).padStart(4, '0')}`,
              createdAt: nowIso(), validFrom: i.validFrom, validUntil: i.validUntil, status: 'activo', vehicle: i.vehicle,
            };
            set({ passes: [pass, ...s.passes] });
            notify({ kind: 'acceso', title: 'Pase de acceso creado', body: `${pass.visitorName} · ${pass.kind}`, link: '/home/accesos', audience: { unitId } });
            return ok(pass);
          },
          revokePass(id) {
            const p = get().passes.find((x) => x.passId === id);
            if (!p) return fail('No existe el pase.');
            set((s) => ({ passes: s.passes.map((x) => x.passId === id ? { ...x, status: 'revocado' } : x) }));
            return ok();
          },
          registerAccess(passId) {
            const s = get();
            const pass = s.passes.find((p) => p.passId === passId || `RM-${p.passId.replace(/^QR-/, '').slice(-6)}`.toLowerCase() === passId.trim().toLowerCase());
            const res = validatePass(pass, s.accessEvents, nowIso());
            if (pass && pass.projectId !== project()) return fail('El pase pertenece a otro proyecto.');
            const base = { eventId: uid('AE'), passId: pass?.passId ?? passId, projectId: project(), eventTime: nowIso(), gateUser: actor().name };
            if (!res.ok || !res.action) {
              if (pass) set((x) => ({ accessEvents: [...x.accessEvents, { ...base, eventType: 'denegado', usedParking: false, note: res.reason }] }));
              return { ok: false, errors: [res.reason], value: { state: res.state, reason: res.reason, action: null } };
            }
            set((x) => ({
              accessEvents: [...x.accessEvents, { ...base, eventType: res.action as 'entrada' | 'salida', usedParking: pass!.vehicle }],
              passes: x.passes.map((p) => p.passId === pass!.passId ? { ...p, status: res.action === 'salida' ? 'usado' : p.status } : p),
            }));
            notify({ kind: 'acceso', title: res.action === 'entrada' ? 'Tu visita ingresó' : 'Tu visita salió', body: `${pass!.visitorName}`, link: '/home/accesos', audience: { unitId: pass!.unitId } });
            return { ok: true, errors: [], value: { state: res.state, reason: res.reason, action: res.action } };
          },

          // ───── amenidades ─────
          bookAmenity(i) {
            const s = get();
            const am = idx().amenity.get(i.amenityId);
            if (!am) return fail('Amenidad no encontrada.');
            const a = actor();
            const errors = validateBooking(am, { ...i, residentId: a.residentId }, s.bookings, s.blocks, nowIso());
            if (errors.length) return fail(...errors);
            const id = uid('BK');
            set({ bookings: [...s.bookings, { bookingId: id, amenityId: i.amenityId, projectId: am.projectId, unitId: s.session.unitId!, residentId: a.residentId, bookingDate: i.date, startTime: i.startTime, endTime: i.endTime, guests: i.guests, status: 'confirmada', createdAt: nowIso() }] });
            notify({ kind: 'reserva', title: 'Reserva confirmada', body: `${am.name} · ${i.date} ${i.startTime}-${i.endTime}`, link: '/home/amenidades', audience: { unitId: s.session.unitId! } });
            return ok(id);
          },
          cancelBooking(id, byAdmin = false, reason) {
            const b = get().bookings.find((x) => x.bookingId === id);
            if (!b) return fail('Reserva no encontrada.');
            if (!byAdmin) { const c = canCancel(b, nowIso()); if (!c.ok) return fail(c.reason!); }
            set((s) => ({ bookings: s.bookings.map((x) => x.bookingId === id ? { ...x, status: 'cancelada' } : x) }));
            notify({ kind: 'reserva', title: 'Reserva cancelada', body: reason ?? `${b.bookingDate} ${b.startTime}`, link: '/home/amenidades', audience: { unitId: b.unitId } });
            return ok();
          },
          markBooking(id, status) { set((s) => ({ bookings: s.bookings.map((x) => x.bookingId === id ? { ...x, status } : x) })); },
          blockSlot(i) {
            if (!i.reason.trim()) return fail('Indica el motivo del bloqueo.');
            set((s) => ({ blocks: [...s.blocks, { blockId: uid('BL'), ...i, createdAt: nowIso() }] }));
            return ok();
          },
          unblockSlot(id) { set((s) => ({ blocks: s.blocks.filter((b) => b.blockId !== id) })); },

          // ───── parqueos ─────
          setParking(spaceId, status, forUnit = null) {
            set((s) => ({ parking: s.parking.map((p) => p.spaceId === spaceId ? { ...p, status, lastUpdated: nowIso(), updatedBy: actor().name, reservedForUnit: status === 'reservado' ? forUnit : null } : p) }));
          },

          // ───── comunidad ─────
          saveAnnouncement(a, mode, at) {
            const status = mode === 'publicar' ? 'publicado' : mode === 'programar' ? 'programado' : 'borrador';
            const publishAt = mode === 'programar' ? at! : mode === 'publicar' ? nowIso() : a.publishAt ?? nowIso();
            if (mode === 'programar' && (!at || at <= nowIso())) return fail('Elige una fecha futura para programar.');
            if (a.title.trim().length < 4 || a.body.trim().length < 10) return fail('Completa el título y el mensaje.');
            const full: Announcement = { announcementId: a.announcementId ?? uid('AN'), projectId: a.projectId ?? project(), type: a.type, title: a.title.trim(), body: a.body.trim(), publishAt, status, author: actor().name, pinned: a.pinned ?? false };
            set((s) => ({ announcements: s.announcements.some((x) => x.announcementId === full.announcementId) ? s.announcements.map((x) => x.announcementId === full.announcementId ? full : x) : [full, ...s.announcements] }));
            if (status === 'publicado') notify({ kind: 'anuncio', title: full.title, body: full.body.slice(0, 90), link: '/home/anuncios', audience: { projectId: full.projectId } });
            return ok(full);
          },
          archiveAnnouncement(id) { set((s) => ({ announcements: s.announcements.map((x) => x.announcementId === id ? { ...x, status: 'archivado' } : x) })); },
          markAnnouncementRead(id) {
            const k = actor().key;
            set((s) => ({ announcementReads: { ...s.announcementReads, [k]: Array.from(new Set([...(s.announcementReads[k] ?? []), id])) } }));
          },
          sendChat(channelId, body) {
            if (!body.trim()) return fail('Escribe un mensaje.');
            const s = get();
            const isAdmin = roleDef(s.session.roleId).group === 'operacion' || s.session.roleId === 'superadmin' && !s.session.unitId;
            const a = actor();
            set({ chat: [...s.chat, { messageId: uid('MSG'), projectId: project(), channelId, senderType: isAdmin ? 'admin' : 'resident', senderId: isAdmin ? 'admin' : a.residentId, senderName: isAdmin ? 'Administración' : a.name, body: body.trim(), sentAt: nowIso(), moderated: false }] });
            return ok();
          },
          moderateMessage(id, note) { set((s) => ({ chat: s.chat.map((m) => m.messageId === id ? { ...m, moderated: true, moderationNote: note } : m) })); },
          restoreMessage(id) { set((s) => ({ chat: s.chat.map((m) => m.messageId === id ? { ...m, moderated: false, moderationNote: undefined } : m) })); },
          createListing(i) {
            if (i.title.trim().length < 3) return fail('Escribe un título.');
            if (i.priceGtq < 0 || Number.isNaN(i.priceGtq)) return fail('El precio no es válido.');
            const s = get();
            const l: Listing = { listingId: uid('LS'), projectId: project(), sellerResidentId: actor().residentId, unitId: s.session.unitId!, title: i.title.trim(), description: i.description.trim(), category: i.category, priceGtq: i.priceGtq, condition: i.condition, status: 'disponible', createdAt: nowIso(), motif: i.motif, reports: [], contacts: [] };
            set({ listings: [l, ...s.listings] });
            return ok(l);
          },
          setListingStatus(id, status) { set((s) => ({ listings: s.listings.map((l) => l.listingId === id ? { ...l, status } : l) })); },
          toggleListingFavorite(id) {
            const k = actor().key;
            set((s) => { const cur = s.listingFavorites[k] ?? []; return { listingFavorites: { ...s.listingFavorites, [k]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] } }; });
          },
          reportListing(id, reason) {
            if (reason.trim().length < 4) return fail('Describe el motivo del reporte.');
            set((s) => ({ listings: s.listings.map((l) => l.listingId === id ? { ...l, reports: [...(l.reports ?? []), { by: actor().name, reason, at: nowIso() }] } : l) }));
            notify({ kind: 'sistema', title: 'Publicación reportada', body: reason, link: '/pro/chat', audience: { roleIds: ['administracion', 'superadmin'], projectId: project() } });
            return ok();
          },
          contactSeller(id, message) {
            if (message.trim().length < 3) return fail('Escribe un mensaje.');
            set((s) => ({ listings: s.listings.map((l) => l.listingId === id ? { ...l, contacts: [...(l.contacts ?? []), { by: actor().name, at: nowIso(), message }] } : l) }));
            return ok();
          },
          resolveListingReport(id, remove) {
            set((s) => ({ listings: s.listings.map((l) => l.listingId === id ? { ...l, status: remove ? 'retirado' : l.status, reports: (l.reports ?? []).map((r) => ({ ...r, resolved: true })) } : l) }));
          },
          reportIncident(i) {
            if (i.description.trim().length < 8) return fail('Describe el incidente con más detalle.');
            if (!INCIDENT_CATEGORIES.includes(i.category)) return fail('Selecciona una categoría.');
            const s = get();
            const id = uid('INC');
            const inc: Incident = { incidentId: id, projectId: project(), unitId: i.unitScoped ? s.session.unitId : null, residentId: actor().residentId, category: i.category, location: i.location, description: i.description.trim(), priority: i.priority, status: 'abierto', createdAt: nowIso(), assignedTo: null, firstResponseAt: null, resolvedAt: null, isWarranty: !!i.isWarranty, evidence: i.evidence };
            set({ incidents: [inc, ...s.incidents], incidentEvents: [...s.incidentEvents, { eventId: uid('IE'), incidentId: id, eventTime: nowIso(), eventType: 'creado', actor: actor().name, note: i.isWarranty ? 'Reporte de posventa (garantía de la desarrolladora).' : 'Incidente reportado.' }] });
            notify({ kind: 'incidente', title: 'Nuevo incidente reportado', body: `${i.category} · ${i.location}`, link: '/pro/incidentes', audience: { roleIds: ['administracion', 'superadmin'], projectId: project() } });
            return ok(inc);
          },
          classifyIncident(id, priority, category) {
            set((s) => ({
              incidents: s.incidents.map((x) => x.incidentId === id ? { ...x, priority, category } : x),
              incidentEvents: [...s.incidentEvents, { eventId: uid('IE'), incidentId: id, eventTime: nowIso(), eventType: 'clasificado', actor: actor().name, note: `Prioridad ${priority} · ${category}` }],
            }));
          },
          assignIncident(id, responsible) {
            set((s) => ({
              incidents: s.incidents.map((x) => x.incidentId === id ? { ...x, assignedTo: responsible, status: x.status === 'abierto' ? 'asignado' : x.status, firstResponseAt: x.firstResponseAt ?? nowIso() } : x),
              incidentEvents: [...s.incidentEvents, { eventId: uid('IE'), incidentId: id, eventTime: nowIso(), eventType: 'asignado', actor: actor().name, note: `Responsable: ${responsible}` }],
            }));
          },
          setIncidentStatus(id, status, note) {
            const inc = get().incidents.find((x) => x.incidentId === id);
            set((s) => ({
              incidents: s.incidents.map((x) => x.incidentId === id ? { ...x, status, firstResponseAt: x.firstResponseAt ?? nowIso(), resolvedAt: status === 'resuelto' || status === 'cerrado' ? x.resolvedAt ?? nowIso() : null } : x),
              incidentEvents: [...s.incidentEvents, { eventId: uid('IE'), incidentId: id, eventTime: nowIso(), eventType: status, actor: actor().name, note: note ?? `Estado: ${status}` }],
            }));
            if (inc) notify({ kind: 'incidente', title: `Incidente ${status.replace('_', ' ')}`, body: `${inc.category} · ${inc.location}`, link: '/home/incidentes', audience: inc.unitId ? { unitId: inc.unitId } : { projectId: inc.projectId } });
          },

          // ───── obra y entrega ─────
          updatePartida(unitId, partida, actual, note) {
            const c = get().construction[unitId];
            if (!c) return;
            const value = clamp(Math.round(actual), 0, 100);
            const before = weightedProgress(c.partidas);
            const partidas = c.partidas.map((p) => p.name === partida ? { ...p, actual: value } : p);
            const after = weightedProgress(partidas);
            const entry = { id: uid('LG'), at: nowIso(), title: `${partida}: ${value}%`, detail: note || `Avance actualizado (${before}% → ${after}%).`, actor: actor().name, partida, simulated: true };
            set((s) => ({ construction: { ...s.construction, [unitId]: { ...c, partidas, log: [entry, ...c.log] } } }));
            if (after >= 100 && before < 100) notify({ kind: 'entrega', title: 'Unidad lista para entrega', body: `Apto. ${idx().unit.get(unitId)?.number} alcanzó el 100% de avance.`, link: '/pro/entregas', audience: { roleIds: ['inspector', 'desarrolladora', 'supervisor'], projectId: idx().unit.get(unitId)?.projectId } });
            if (c.published) notify({ kind: 'entrega', title: 'Nuevo avance de tu apartamento', body: `${partida} al ${value}%. Avance total: ${after}%.`, link: '/home/pre-entrega', audience: { unitId } });
          },
          completeConstruction(unitId) {
            const c = get().construction[unitId];
            if (!c) return;
            const partidas = c.partidas.map((p) => ({ ...p, actual: 100 }));
            set((s) => ({ construction: { ...s.construction, [unitId]: { ...c, partidas, log: [{ id: uid('LG'), at: nowIso(), title: 'Obra completada', detail: 'Todas las partidas verificadas al 100%.', actor: actor().name, simulated: true }, ...c.log] } } }));
            notify({ kind: 'entrega', title: 'Unidad lista para entrega', body: `Apto. ${idx().unit.get(unitId)?.number} alcanzó el 100% de avance.`, link: '/pro/entregas', audience: { roleIds: ['inspector', 'desarrolladora', 'supervisor'], projectId: idx().unit.get(unitId)?.projectId } });
            notify({ kind: 'entrega', title: '¡Tu apartamento está listo para la entrega!', body: 'Coordina la revisión y firma del acta con el equipo de entrega.', link: '/home/entrega', audience: { unitId } });
          },
          addEvidence(unitId, caption, partida) {
            const c = get().construction[unitId];
            if (!c) return;
            set((s) => ({ construction: { ...s.construction, [unitId]: { ...c, evidence: [{ id: uid('EVD'), caption, at: nowIso(), partida }, ...c.evidence] } } }));
          },
          setPublished(unitId, published) {
            const c = get().construction[unitId];
            if (c) set((s) => ({ construction: { ...s.construction, [unitId]: { ...c, published } } }));
          },
          startChecklist(unitId) {
            const s = get();
            if (s.deliveries[unitId]) return;
            const u = idx().unit.get(unitId)!;
            const d: Delivery = { unitId, status: 'sin_iniciar', items: buildChecklist(unitId, idx().type.get(u.unitTypeId)!), startedAt: nowIso(), inspector: actor().name, signature: null, actaId: null, version: 'v1.0' };
            set({ deliveries: { ...s.deliveries, [unitId]: d } });
          },
          setChecklistItem(unitId, itemId, patch) {
            const d = get().deliveries[unitId];
            if (!d || d.signature) return;
            const items = d.items.map((it) => {
              if (it.id !== itemId) return it;
              const n = { ...it, ...(patch.comment !== undefined ? { comment: patch.comment } : {}), ...(patch.responsible !== undefined ? { responsible: patch.responsible } : {}) };
              if (patch.addEvidence) n.evidence = [...n.evidence, patch.addEvidence];
              if (patch.status) {
                n.status = patch.status;
                n.correction = patch.status === 'observacion' ? (it.correction === 'corregida' ? 'corregida' : 'pendiente') : 'na';
              }
              return n;
            });
            const nd = { ...d, items, inspector: d.inspector ?? actor().name };
            nd.status = deriveDeliveryStatus(nd);
            set((s) => ({ deliveries: { ...s.deliveries, [unitId]: nd } }));
          },
          markRoom(unitId, room, status) {
            const d = get().deliveries[unitId];
            if (!d || d.signature) return;
            const items = d.items.map((it) => it.room === room && it.status === 'no_revisado' ? { ...it, status, correction: 'na' as const } : it);
            const nd = { ...d, items };
            nd.status = deriveDeliveryStatus(nd);
            set((s) => ({ deliveries: { ...s.deliveries, [unitId]: nd } }));
          },
          reinspectItem(unitId, itemId, result, note) {
            const d = get().deliveries[unitId];
            if (!d) return;
            const items = d.items.map((it) => it.id === itemId ? { ...it, correction: result === 'conforme' ? ('corregida' as const) : ('pendiente' as const), reinspections: [...it.reinspections, { at: nowIso(), by: actor().name, result, note }] } : it);
            set((s) => ({ deliveries: { ...s.deliveries, [unitId]: { ...d, items } } }));
          },
          signActa(unitId, signerName) {
            const s = get();
            const d = s.deliveries[unitId];
            if (!d) return fail('Aún no existe un checklist para esta unidad.');
            const c = canSign(d);
            if (!c.ok) return fail(c.reason!);
            if (signerName.trim().length < 5) return fail('Escribe tu nombre completo para firmar.');
            const actaId = `ACTA-${unitId}-${d.version}`;
            const signedAt = nowIso();
            const sum = summarizeChecklist(d.items);
            const nd: Delivery = { ...d, status: 'firmada', actaId, signature: { name: signerName.trim(), signedAt, hash: hash(`${unitId}|${signerName}|${signedAt}`).toString(16).padStart(8, '0') } };
            const doc: PassportDoc = { docId: actaId, unitId, kind: 'acta', title: 'Acta de entrega (firma simulada)', issuedAt: signedAt, summary: `${sum.conforme} conformes, ${sum.pendingCorrection} observaciones con seguimiento.`, simulated: true };
            const u = idx().unit.get(unitId)!;
            const buyer = idx().buyerByUnit.get(unitId);
            const hasRes = s.residents.some((r) => r.unitId === unitId);
            set({
              deliveries: { ...s.deliveries, [unitId]: nd }, documents: [doc, ...s.documents],
              residents: hasRes || !buyer ? s.residents : [...s.residents, { residentId: `R-${unitId}`, customerId: buyer.customerId, unitId, projectId: u.projectId, tenure: 'propietario', moveInDate: null, householdSize: 1, hasPet: false, hasVehicle: true, worksFromHome: false, preferredAmenity: 'Gimnasio', appActive: true }],
            });
            notify({ kind: 'entrega', title: 'Acta de entrega firmada', body: `Apto. ${u.number}. El acta está en tu pasaporte digital.`, link: '/home/pasaporte', audience: { unitId } });
            notify({ kind: 'entrega', title: 'Entrega completada', body: `Apto. ${u.number} fue entregado (firma simulada).`, link: '/pro/entregas', audience: { roleIds: ['desarrolladora', 'inspector', 'administracion', 'superadmin'], projectId: u.projectId } });
            return ok(actaId);
          },

          // ───── comercio ─────
          toggleFavorite(productId) {
            const k = actor().key;
            set((s) => { const cur = s.favorites[k] ?? []; return { favorites: { ...s.favorites, [k]: cur.includes(productId) ? cur.filter((x) => x !== productId) : [...cur, productId] } }; });
          },
          addToCart(productId, qty = 1, groupBuyId) {
            const p = get().products.find((x) => x.productId === productId);
            if (!p) return fail('Producto no encontrado.');
            const k = actor().key;
            const cur = get().carts[k] ?? [];
            const ex = cur.find((l) => l.productId === productId);
            const newQty = (ex?.qty ?? 0) + qty;
            if (newQty > p.stock) return fail(`Solo hay ${p.stock} unidades disponibles.`);
            set((s) => ({ carts: { ...s.carts, [k]: ex ? cur.map((l) => l.productId === productId ? { ...l, qty: newQty } : l) : [...cur, { productId, qty, groupBuyId }] } }));
            return ok();
          },
          setCartQty(productId, qty) {
            const k = actor().key;
            const p = get().products.find((x) => x.productId === productId);
            set((s) => ({ carts: { ...s.carts, [k]: (s.carts[k] ?? []).map((l) => l.productId === productId ? { ...l, qty: clamp(qty, 1, p?.stock ?? 1) } : l) } }));
          },
          removeFromCart(productId) { const k = actor().key; set((s) => ({ carts: { ...s.carts, [k]: (s.carts[k] ?? []).filter((l) => l.productId !== productId) } })); },
          checkout() {
            const s = get();
            const k = actor().key;
            const cart = s.carts[k] ?? [];
            if (!cart.length) return fail('Tu carrito está vacío.');
            const tot = cartTotals(cart, s.products, project(), s.offers, s.groupBuys);
            for (const l of tot.lines) if (l.line.qty > l.product.stock) return fail(`${l.product.name}: solo hay ${l.product.stock} unidades.`);
            const orderId = uid('ORD');
            const at = nowIso();
            const order: Order = { orderId, projectId: project(), unitId: s.session.unitId ?? '', customerId: actor().customerId ?? '', orderDate: at, status: 'confirmada', totalGtq: tot.subtotal, simulated: true, history: [{ at, status: 'confirmada' }] };
            const lines = tot.lines.map((l, n) => ({
              lineId: uid('OL'), orderId, lineNo: n + 1, productId: l.product.productId, supplierId: l.product.supplierId, qty: l.line.qty, unitPrice: l.product.priceGtq, discountPct: l.offerPct,
              lineTotal: l.total, commissionPct: l.commissionPct, commissionGtq: l.commission, returnedQty: 0, deliveredDate: null,
            }));
            set({
              orders: [order, ...s.orders], orderLines: [...lines, ...s.orderLines], carts: { ...s.carts, [k]: [] },
              products: s.products.map((p) => { const l = cart.find((c) => c.productId === p.productId); return l ? { ...p, stock: p.stock - l.qty } : p; }),
            });
            notify({ kind: 'compra', title: 'Compra simulada confirmada', body: `Orden ${orderId} por Q${tot.subtotal.toLocaleString('en-US')}.`, link: '/market/ordenes', audience: { unitId: s.session.unitId ?? undefined } });
            const sup = Array.from(new Set(lines.map((l) => l.supplierId)));
            notify({ kind: 'compra', title: 'Nueva orden de compra', body: `Orden ${orderId} con ${lines.length} línea(s). Comisión ROOMI registrada.`, link: '/market/proveedor', audience: { roleIds: ['proveedor', 'superadmin'] } });
            void sup;
            return ok(order);
          },
          advanceOrder(orderId) {
            const chain: OrderStatus[] = ['confirmada', 'preparando', 'en_camino', 'entregada'];
            const o = get().orders.find((x) => x.orderId === orderId);
            if (!o) return;
            const next = chain[chain.indexOf(o.status) + 1];
            if (!next) return;
            const today = nowIso().slice(0, 10);
            set((s) => ({
              orders: s.orders.map((x) => x.orderId === orderId ? { ...x, status: next, history: [...(x.history ?? []), { at: nowIso(), status: next }] } : x),
              orderLines: next === 'entregada' ? s.orderLines.map((l) => l.orderId === orderId ? { ...l, deliveredDate: today } : l) : s.orderLines,
            }));
            notify({ kind: 'compra', title: `Tu orden está ${next.replace('_', ' ')}`, body: orderId, link: '/market/ordenes', audience: { unitId: o.unitId } });
          },
          saveProduct(p) {
            if (p.name.trim().length < 3) return fail('Escribe el nombre del producto.');
            if (!p.priceGtq || p.priceGtq <= 0) return fail('El precio debe ser mayor que cero.');
            const s = get();
            const exists = p.productId && s.products.some((x) => x.productId === p.productId);
            const full = { productId: p.productId ?? uid('PR'), category: 'decoración', subcategory: 'otros', description: '', stock: 0, widthCm: 0, heightCm: 0, depthCm: 0, powerW: 0, voltage: 0, fuel: 'na', needsVentDuct: false, serviceCode: null, style: 'moderno', energyClass: null, imageMotif: 'cojin', rating: 4.5, warrantyMonths: 12, active: true, ...(exists ? s.products.find((x) => x.productId === p.productId) : {}), ...p } as Product;
            set({ products: exists ? s.products.map((x) => x.productId === full.productId ? full : x) : [full, ...s.products] });
            return ok(full);
          },
          joinGroupBuy(id) {
            const k = actor().key;
            const g = get().groupBuys.find((x) => x.groupbuyId === id);
            if (!g) return fail('Compra colectiva no encontrada.');
            if ((get().groupBuyJoins[id] ?? []).includes(k)) return fail('Ya participas en esta compra colectiva.');
            set((s) => ({ groupBuyJoins: { ...s.groupBuyJoins, [id]: [...(s.groupBuyJoins[id] ?? []), k] }, groupBuys: s.groupBuys.map((x) => x.groupbuyId === id ? { ...x, currentParticipants: x.currentParticipants + 1 } : x) }));
            return ok();
          },
          setOffer(supplierId, projectId, offerPct, label) {
            set((s) => ({ offers: s.offers.map((o) => o.supplierId === supplierId && o.projectId === projectId ? { ...o, offerPct, offerLabel: label } : o) }));
          },
          setPreferences(p) { const k = actor().key; set((s) => ({ preferences: { ...s.preferences, [k]: p } })); },

          // ───── servicios ─────
          requestService(i) {
            const s = get();
            const sv = getSeed().catalog.services.find((x) => x.serviceCode === i.serviceCode);
            if (!sv) return fail('Selecciona un servicio.');
            if (i.description.trim().length < 8) return fail('Describe qué necesitas con más detalle.');
            if (!s.session.unitId) return fail('Selecciona un apartamento.');
            const wo: WorkOrder = {
              workOrderId: uid('WO'), projectId: project(), unitId: s.session.unitId, residentId: actor().residentId, serviceCode: i.serviceCode, technicianId: null, requestedAt: nowIso(),
              quotedAt: null, acceptedAt: null, assignedAt: null, scheduledStart: null, scheduledEnd: null, startedAt: null, completedAt: null, closedAt: null, status: 'solicitada',
              quoteGtq: null, finalGtq: null, directCostGtq: null, hoursPlanned: sv.durationHours, hoursActual: null, rating: null, warrantyUntil: null, origin: 'contratado',
              productLineId: i.productLineId ?? null, description: i.description.trim(), comment: i.preferredDate ? `Fecha preferida: ${i.preferredDate}` : undefined, history: [hist('Solicitud creada')],
            };
            set({ workOrders: [wo, ...s.workOrders] });
            notify({ kind: 'servicio', title: 'Nueva solicitud de servicio', body: `${sv.name} · Apto. ${idx().unit.get(wo.unitId)?.number}`, link: '/services/coordinacion', audience: { roleIds: ['coordinador_servicios', 'superadmin'] } });
            return ok(wo);
          },
          advanceService(id, step) {
            const s = get();
            const o = s.workOrders.find((x) => x.workOrderId === id);
            if (!o) return fail('Orden no encontrada.');
            const sv = getSeed().catalog.services.find((x) => x.serviceCode === o.serviceCode)!;
            const patch = (p: Partial<WorkOrder>, action: string, note?: string) =>
              set((st) => ({ workOrders: st.workOrders.map((x) => x.workOrderId === id ? { ...x, ...p, history: [...(x.history ?? []), hist(action, note)] } : x) }));
            const toResident = (title: string, body: string) => notify({ kind: 'servicio', title, body, link: '/services/solicitudes', audience: { unitId: o.unitId } });
            const t = nowIso();
            switch (step.type) {
              case 'review': if (o.status !== 'solicitada') return fail('Solo se revisan solicitudes nuevas.'); patch({ status: 'en_revision' }, 'En revisión'); toResident('Tu solicitud está en revisión', sv.name); break;
              case 'quote':
                if (!['solicitada', 'en_revision'].includes(o.status)) return fail('La orden ya fue cotizada.');
                if (step.amount <= 0) return fail('Ingresa un monto válido.');
                patch({ status: 'cotizada', quoteGtq: step.amount, quotedAt: t }, 'Cotización enviada', `Q${step.amount}`); toResident('Tienes una cotización', `${sv.name}: Q${step.amount}`); break;
              case 'respond':
                if (o.status !== 'cotizada') return fail('No hay una cotización pendiente.');
                patch(step.accept ? { status: 'aceptada', acceptedAt: t } : { status: 'rechazada' }, step.accept ? 'Cotización aceptada' : 'Cotización rechazada');
                notify({ kind: 'servicio', title: step.accept ? 'Cotización aceptada' : 'Cotización rechazada', body: sv.name, link: '/services/coordinacion', audience: { roleIds: ['coordinador_servicios', 'superadmin'] } }); break;
              case 'assign': {
                if (o.status !== 'aceptada') return fail('Asigna técnico solo después de la aceptación.');
                const tech = getSeed().catalog.technicians.find((x) => x.technicianId === step.technicianId);
                if (!tech) return fail('Técnico no encontrado.');
                patch({ status: 'asignada', technicianId: step.technicianId, assignedAt: t }, 'Técnico asignado', tech.fullName);
                notify({ kind: 'servicio', title: 'Nueva orden asignada', body: `${sv.name} · Apto. ${idx().unit.get(o.unitId)?.number}`, link: '/services/tecnico', audience: { roleIds: ['tecnico', 'superadmin'] } });
                toResident('Técnico asignado', `${tech.fullName} atenderá tu solicitud.`); break;
              }
              case 'schedule': {
                if (o.status !== 'asignada' && o.status !== 'programada') return fail('Primero asigna un técnico.');
                const end = scheduledEnd(step.start, o.hoursPlanned);
                const c = hasConflict(s.workOrders, o.technicianId!, step.start, end, id);
                if (c) return fail(`El técnico ya tiene la orden ${c.workOrderId} en ese horario.`);
                if (step.start < t) return fail('Elige un horario futuro.');
                patch({ status: 'programada', scheduledStart: step.start, scheduledEnd: end }, 'Visita programada', step.start); toResident('Visita programada', step.start.replace('T', ' ').slice(0, 16)); break;
              }
              case 'start': if (o.status !== 'programada') return fail('La visita aún no está programada.'); patch({ status: 'en_ejecucion', startedAt: t }, 'Ejecución iniciada'); break;
              case 'evidence':
                if (o.status !== 'en_ejecucion') return fail('Inicia la ejecución primero.');
                if (!step.captions.length) return fail('Agrega al menos una evidencia.');
                patch({ status: 'evidencia', completedAt: t, hoursActual: o.hoursPlanned, evidence: step.captions }, 'Evidencia cargada'); toResident('Trabajo finalizado', 'Revisa la evidencia y califica el servicio.'); break;
              case 'close': {
                if (o.status !== 'evidencia') return fail('Aún no hay evidencia para cerrar.');
                const tech = getSeed().catalog.technicians.find((x) => x.technicianId === o.technicianId);
                const cost = Math.round(((o.hoursActual ?? o.hoursPlanned) * (tech?.hourlyCostGtq ?? 65) + 45) * 100) / 100;
                patch({ status: 'cerrada', closedAt: t, rating: clamp(step.rating, 1, 5), comment: step.comment || o.comment, finalGtq: o.quoteGtq, directCostGtq: cost, warrantyUntil: addDays(t, sv.warrantyDays) }, 'Cerrada y calificada', `${step.rating}/5`);
                break;
              }
              case 'cancel': if (['cerrada', 'cancelada'].includes(o.status)) return fail('La orden ya terminó.'); patch({ status: 'cancelada' }, 'Cancelada'); break;
            }
            return ok();
          },

          // ───── transversales ─────
          markNotificationRead(id) { const k = actor().key; set((s) => ({ notifications: s.notifications.map((n) => n.id === id && !n.readBy.includes(k) ? { ...n, readBy: [...n.readBy, k] } : n) })); },
          markAllNotificationsRead() { const k = actor().key; set((s) => ({ notifications: s.notifications.map((n) => n.readBy.includes(k) ? n : { ...n, readBy: [...n.readBy, k] }) })); },
          askAssistant(text) {
            const s = get();
            const k = actor().key;
            const now = nowIso();
            const reply = answer(text, { data: s, index: idx(), seed: getSeed(), now, actorKey: k });
            set((st) => ({ assistant: { ...st.assistant, [k]: [...(st.assistant[k] ?? []), { id: uid('M'), from: 'user', text, at: now }, { id: uid('M'), from: 'bot', text: reply.text, at: now, sources: reply.sources, link: reply.link }] } }));
          },
          setSavings(p) { const k = actor().key; set((s) => ({ savings: { ...s.savings, [k]: p } })); },
          addDocument(d) { set((s) => ({ documents: [d, ...s.documents] })); },
        };
      },
      {
        name: STORAGE_KEY, version: SCHEMA_VERSION, storage: createJSONStorage(() => storage),
        partialize: (s) => {
          const data: Partial<AppStore> = { ...s };
          for (const k of Object.keys(data) as (keyof AppStore)[]) if (typeof data[k] === 'function') delete data[k];
          return data as AppData;
        },
        migrate: () => ({ ...EMPTY }) as unknown as AppStore,
      },
    ),
  );
}

import { useCatalog } from './catalogStore';
function useCatalogSet(seed: Seed): void {
  if (useCatalog.getState().seed !== seed) useCatalog.getState().set(seed);
}
export const useApp = createAppStore();
export { isUnitDelivered, residentOfUnit, diffDays, toDay, lineCommission };
