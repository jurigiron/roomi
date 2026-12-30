import { describe, expect, it } from 'vitest';
import { setClock } from '@/domain/clock';
import { weightedProgress } from '@/domain/construction';
import { BUILDING_REQUIREMENTS } from '@/domain/moves';
import { freshStore } from '@/test/helpers';
import { createAppStore, memoryStorage, STORAGE_KEY } from './appStore';
import { getIndex } from './catalogStore';

const moveInput = (over = {}) => ({
  projectId: 'P01', unitId: 'P01-TN-704', requestedDate: '2027-01-12', startTime: '08:00', endTime: '11:00', company: 'Mudanzas El Sol',
  vehicle: 'Camión 3 ton', crewSize: 3, requirements: [...BUILDING_REQUIREMENTS], ...over,
});

describe('sesión y roles', () => {
  it('cambia de rol conservando las operaciones simuladas', async () => {
    const { store } = await freshStore();
    store.getState().setRole('propietario');
    expect(store.getState().session.unitId).toBe('P01-TN-704');
    const r = store.getState().requestMove(moveInput());
    expect(r.ok).toBe(true);
    store.getState().setRole('administracion');
    expect(store.getState().moves.some((m) => m.moveId === r.value!.moveId)).toBe(true);
    store.getState().setRole('inquilino');
    expect(store.getState().session.unitId).toBe('P01-TN-302');
    expect(store.getState().moves.some((m) => m.moveId === r.value!.moveId)).toBe(true);
  });
  it('el comprador en pre-entrega arranca en la unidad 804', async () => {
    const { store } = await freshStore();
    expect(store.getState().session.unitId).toBe('P01-TN-804');
  });
});

describe('01 mudanzas', () => {
  it('crea, aprueba, genera pase y cierra', async () => {
    const { store } = await freshStore();
    store.getState().setRole('propietario');
    const r = store.getState().requestMove(moveInput());
    expect(r.ok).toBe(true);
    expect(r.value!.status).toBe('solicitada');
    store.getState().setRole('administracion');
    expect(store.getState().decideMove(r.value!.moveId, 'aprobada').ok).toBe(true);
    const m = store.getState().moves.find((x) => x.moveId === r.value!.moveId)!;
    expect(m.status).toBe('aprobada');
    expect(store.getState().passes.some((p) => p.kind === 'mudanza' && p.unitId === 'P01-TN-704')).toBe(true);
    expect(store.getState().closeMove(m.moveId).ok).toBe(true);
    expect(store.getState().moves.find((x) => x.moveId === m.moveId)!.status).toBe('cerrada');
  });
  it('rechaza solicitudes inválidas (domingo, anticipación, requisitos)', async () => {
    const { store } = await freshStore();
    store.getState().setRole('propietario');
    expect(store.getState().requestMove(moveInput({ requestedDate: '2027-01-10' })).errors.join()).toContain('domingos');
    expect(store.getState().requestMove(moveInput({ requestedDate: '2026-12-30' })).errors.join()).toContain('anticipación');
    expect(store.getState().requestMove(moveInput({ requirements: [] })).ok).toBe(false);
  });
  it('reprograma y rechaza', async () => {
    const { store } = await freshStore();
    store.getState().setRole('propietario');
    const r = store.getState().requestMove(moveInput());
    store.getState().setRole('administracion');
    expect(store.getState().rescheduleMove(r.value!.moveId, '2027-01-13', '13:00', '16:00').ok).toBe(true);
    expect(store.getState().moves.find((m) => m.moveId === r.value!.moveId)!.requestedDate).toBe('2027-01-13');
    expect(store.getState().decideMove(r.value!.moveId, 'rechazada', 'Sin cupo').ok).toBe(true);
  });
});

describe('03 amenidades', () => {
  it('reserva, evita sobreocupación y cancela', async () => {
    const { store } = await freshStore();
    store.getState().setRole('propietario');
    const am = getIndex().amenity.get('P01-AM4')!; // salón social (exclusivo)
    const input = { amenityId: am.amenityId, date: '2027-01-20', startTime: '10:00', endTime: '12:00', guests: 10 };
    const r = store.getState().bookAmenity(input);
    expect(r.ok).toBe(true);
    store.getState().setRole('inquilino');
    const dup = store.getState().bookAmenity(input);
    expect(dup.ok).toBe(false);
    expect(dup.errors.join()).toContain('reservado');
    store.getState().setRole('propietario');
    expect(store.getState().cancelBooking(r.value!).ok).toBe(true);
    store.getState().setRole('inquilino');
    expect(store.getState().bookAmenity(input).ok).toBe(true);
  });
  it('respeta aforo de amenidades compartidas y bloqueos', async () => {
    const { store } = await freshStore();
    store.getState().setRole('administracion');
    expect(store.getState().blockSlot({ amenityId: 'P01-AM1', date: '2027-01-21', startTime: '06:00', endTime: '09:00', reason: 'Mantenimiento de equipos' }).ok).toBe(true);
    store.getState().setRole('propietario');
    const r = store.getState().bookAmenity({ amenityId: 'P01-AM1', date: '2027-01-21', startTime: '07:00', endTime: '08:00', guests: 0 });
    expect(r.ok).toBe(false);
    expect(r.errors.join()).toContain('bloqueado');
  });
});

describe('02 accesos QR', () => {
  it('valida entrada y salida; no valida pases revocados ni expirados', async () => {
    const { store } = await freshStore();
    store.getState().setRole('propietario');
    const p = store.getState().createPass({ kind: 'visita', visitorName: 'Visita de prueba', validFrom: '2026-12-29T11:00:00', validUntil: '2026-12-29T15:00:00', vehicle: true });
    expect(p.ok).toBe(true);
    store.getState().setRole('seguridad');
    expect(store.getState().registerAccess(p.value!.passId).value!.action).toBe('entrada');
    expect(store.getState().registerAccess(p.value!.passId).value!.action).toBe('salida');
    expect(store.getState().registerAccess(p.value!.passId).ok).toBe(false); // ya usado
    store.getState().setRole('propietario');
    const p2 = store.getState().createPass({ kind: 'visita', visitorName: 'Otra visita', validFrom: '2026-12-29T11:00:00', validUntil: '2026-12-29T14:00:00', vehicle: false });
    store.getState().revokePass(p2.value!.passId);
    store.getState().setRole('seguridad');
    const res = store.getState().registerAccess(p2.value!.passId);
    expect(res.ok).toBe(false);
    expect(res.value!.state).toBe('revocado');
    expect(store.getState().accessEvents.some((e) => e.passId === p2.value!.passId && e.eventType === 'denegado')).toBe(true);
    const expired = store.getState().passes.find((x) => x.status === 'expirado');
    if (expired) expect(store.getState().registerAccess(expired.passId).ok).toBe(false);
  });
});

describe('08 parqueos', () => {
  it('seguridad actualiza y el residente ve el cambio', async () => {
    const { store } = await freshStore();
    store.getState().setRole('seguridad');
    store.getState().setParking('P01-V01', 'ocupado');
    store.getState().setRole('propietario');
    expect(store.getState().parking.find((p) => p.spaceId === 'P01-V01')!.status).toBe('ocupado');
    expect(store.getState().parking.find((p) => p.spaceId === 'P01-V01')!.updatedBy).toContain('Daniel');
  });
});

describe('14 avance y entrega', () => {
  it('el supervisor actualiza el avance y se recalcula el porcentaje', async () => {
    const { store } = await freshStore();
    store.getState().setRole('supervisor');
    const before = weightedProgress(store.getState().construction['P01-TN-804'].partidas);
    expect(before).toBe(75);
    store.getState().updatePartida('P01-TN-804', 'Acabados', 100, 'Acabados terminados');
    const after = weightedProgress(store.getState().construction['P01-TN-804'].partidas);
    expect(after).toBe(82.5);
    expect(store.getState().construction['P01-TN-804'].log[0].title).toContain('Acabados');
  });
  it('completa checklist, firma el acta y habilita al propietario', async () => {
    const { store } = await freshStore();
    store.getState().setRole('supervisor');
    store.getState().completeConstruction('P01-TN-804');
    store.getState().setRole('inspector');
    store.getState().startChecklist('P01-TN-804');
    const d0 = store.getState().deliveries['P01-TN-804'];
    expect(d0.items.length).toBeGreaterThan(30);
    expect(store.getState().signActa('P01-TN-804', 'Mariana Estrada Cifuentes').ok).toBe(false);
    for (const room of Array.from(new Set(d0.items.map((i) => i.room)))) store.getState().markRoom('P01-TN-804', room, 'conforme');
    const bad = d0.items[3];
    store.getState().setChecklistItem('P01-TN-804', bad.id, { status: 'observacion', comment: 'Fuga en grifo', responsible: 'Subcontratista plomería', addEvidence: 'Foto 1' });
    expect(store.getState().deliveries['P01-TN-804'].status).toBe('con_observaciones');
    store.getState().reinspectItem('P01-TN-804', bad.id, 'conforme', 'Corregido');
    store.getState().setRole('comprador_preentrega');
    expect(store.getState().signActa('P01-TN-804', 'Ma').ok).toBe(false);
    const r = store.getState().signActa('P01-TN-804', 'Mariana Estrada Cifuentes');
    expect(r.ok).toBe(true);
    const s = store.getState();
    expect(s.deliveries['P01-TN-804'].status).toBe('firmada');
    expect(s.documents.some((d) => d.kind === 'acta' && d.unitId === 'P01-TN-804')).toBe(true);
    expect(s.residents.some((x) => x.unitId === 'P01-TN-804')).toBe(true);
  });
});

describe('07 marketplace interno', () => {
  it('crea, reserva, vende y reporta una publicación', async () => {
    const { store } = await freshStore();
    store.getState().setRole('propietario');
    const r = store.getState().createListing({ title: 'Escritorio de pino', description: 'En buen estado', category: 'Muebles', priceGtq: 500, condition: 'Buen estado', motif: 'escritorio' });
    expect(r.ok).toBe(true);
    store.getState().setListingStatus(r.value!.listingId, 'reservado');
    expect(store.getState().listings.find((l) => l.listingId === r.value!.listingId)!.status).toBe('reservado');
    store.getState().setListingStatus(r.value!.listingId, 'vendido');
    store.getState().setRole('inquilino');
    expect(store.getState().reportListing(r.value!.listingId, 'Precio sospechoso').ok).toBe(true);
    expect(store.getState().listings.find((l) => l.listingId === r.value!.listingId)!.reports).toHaveLength(1);
  });
});

describe('06 compras', () => {
  it('compra simulada: descuenta stock, crea orden y comisión para ROOMI', async () => {
    const { store } = await freshStore();
    store.getState().setRole('propietario');
    const p = store.getState().products.find((x) => x.subcategory === 'calentador' && x.fuel === 'electrico')!;
    const stock = p.stock;
    expect(store.getState().addToCart(p.productId, 2).ok).toBe(true);
    const o = store.getState().checkout();
    expect(o.ok).toBe(true);
    const lines = store.getState().orderLines.filter((l) => l.orderId === o.value!.orderId);
    expect(lines).toHaveLength(1);
    expect(lines[0].commissionGtq).toBeGreaterThan(0);
    expect(store.getState().products.find((x) => x.productId === p.productId)!.stock).toBe(stock - 2);
    store.getState().setRole('proveedor');
    store.getState().advanceOrder(o.value!.orderId);
    expect(store.getState().orders.find((x) => x.orderId === o.value!.orderId)!.status).toBe('preparando');
    store.getState().setRole('propietario');
    expect(store.getState().addToCart(p.productId, 9999).ok).toBe(false);
  });
});

describe('05/13 servicios', () => {
  it('flujo completo: solicitud → cotización → asignación → ejecución → cierre', async () => {
    const { store } = await freshStore();
    store.getState().setRole('propietario');
    const r = store.getState().requestService({ serviceCode: 'INS-CAL', description: 'Instalar calentador eléctrico de 40 L en baño principal', preferredDate: '2027-01-05' });
    const id = r.value!.workOrderId;
    store.getState().setRole('coordinador_servicios');
    expect(store.getState().advanceService(id, { type: 'assign', technicianId: 'T01' }).ok).toBe(false);
    expect(store.getState().advanceService(id, { type: 'review' }).ok).toBe(true);
    expect(store.getState().advanceService(id, { type: 'quote', amount: 450 }).ok).toBe(true);
    store.getState().setRole('propietario');
    expect(store.getState().advanceService(id, { type: 'respond', accept: true }).ok).toBe(true);
    store.getState().setRole('coordinador_servicios');
    expect(store.getState().advanceService(id, { type: 'assign', technicianId: 'T01' }).ok).toBe(true);
    expect(store.getState().advanceService(id, { type: 'schedule', start: '2027-01-05T09:00:00' }).ok).toBe(true);
    store.getState().setRole('tecnico');
    expect(store.getState().advanceService(id, { type: 'start' }).ok).toBe(true);
    expect(store.getState().advanceService(id, { type: 'evidence', captions: ['Antes', 'Después'] }).ok).toBe(true);
    store.getState().setRole('propietario');
    expect(store.getState().advanceService(id, { type: 'close', rating: 5, comment: 'Excelente' }).ok).toBe(true);
    const wo = store.getState().workOrders.find((w) => w.workOrderId === id)!;
    expect(wo.status).toBe('cerrada');
    expect(wo.rating).toBe(5);
    expect(wo.finalGtq).toBe(450);
    expect(wo.warrantyUntil).toBeTruthy();
  });
  it('evita dobles reservas del mismo técnico', async () => {
    const { store } = await freshStore();
    store.getState().setRole('propietario');
    const ids = [1, 2].map(() => store.getState().requestService({ serviceCode: 'INS-TV', description: 'Instalar televisión de 55 pulgadas en sala', preferredDate: '' }).value!.workOrderId);
    store.getState().setRole('coordinador_servicios');
    for (const id of ids) {
      store.getState().advanceService(id, { type: 'quote', amount: 250 });
      store.getState().setRole('propietario');
      store.getState().advanceService(id, { type: 'respond', accept: true });
      store.getState().setRole('coordinador_servicios');
      store.getState().advanceService(id, { type: 'assign', technicianId: 'T04' });
    }
    expect(store.getState().advanceService(ids[0], { type: 'schedule', start: '2027-01-07T09:00:00' }).ok).toBe(true);
    const r = store.getState().advanceService(ids[1], { type: 'schedule', start: '2027-01-07T09:30:00' });
    expect(r.ok).toBe(false);
    expect(r.errors[0]).toContain('ya tiene');
  });
});

describe('12 incidentes', () => {
  it('reporta, clasifica, asigna y cierra con línea de tiempo', async () => {
    const { store } = await freshStore();
    store.getState().setRole('inquilino');
    const r = store.getState().reportIncident({ category: 'Plomería', description: 'Fuga debajo del lavamanos del baño', location: 'Apartamento 302', priority: 'media', evidence: ['foto-1'], unitScoped: true });
    expect(r.ok).toBe(true);
    const id = r.value!.incidentId;
    store.getState().setRole('administracion');
    store.getState().classifyIncident(id, 'alta', 'Plomería');
    store.getState().assignIncident(id, 'Técnico ROOMI');
    store.getState().setIncidentStatus(id, 'en_proceso');
    store.getState().setIncidentStatus(id, 'resuelto', 'Se cambió el sifón');
    store.getState().setIncidentStatus(id, 'cerrado');
    const inc = store.getState().incidents.find((i) => i.incidentId === id)!;
    expect(inc.status).toBe('cerrado');
    expect(inc.resolvedAt).toBeTruthy();
    expect(store.getState().incidentEvents.filter((e) => e.incidentId === id).map((e) => e.eventType)).toEqual(['creado', 'clasificado', 'asignado', 'en_proceso', 'resuelto', 'cerrado']);
  });
});

describe('10/11 comunicación', () => {
  it('administración publica un anuncio y el residente lo marca como leído', async () => {
    const { store } = await freshStore();
    store.getState().setRole('administracion');
    const r = store.getState().saveAnnouncement({ title: 'Corte de agua', body: 'Habrá corte el jueves por limpieza de cisternas.', type: 'corte_servicio' }, 'publicar');
    expect(r.ok).toBe(true);
    store.getState().setRole('propietario');
    store.getState().markAnnouncementRead(r.value!.announcementId);
    expect(Object.values(store.getState().announcementReads).flat()).toContain(r.value!.announcementId);
  });
  it('chat: mantiene mensajes entre roles y permite moderar', async () => {
    const { store } = await freshStore();
    store.getState().setRole('propietario');
    store.getState().sendChat('unit:P01-TN-704', 'Hola, ¿pueden confirmar mi mudanza?');
    store.getState().setRole('administracion');
    const m = store.getState().chat.find((x) => x.body.includes('confirmar mi mudanza'))!;
    expect(m).toBeTruthy();
    store.getState().moderateMessage(m.messageId, 'Contenido fuera de reglas');
    expect(store.getState().chat.find((x) => x.messageId === m.messageId)!.moderated).toBe(true);
  });
});

describe('persistencia y reinicio', () => {
  it('persiste y rehidrata el estado', async () => {
    const storage = memoryStorage();
    const { store } = await freshStore(storage);
    store.getState().setRole('propietario');
    const r = store.getState().requestMove(moveInput());
    expect(storage.getItem(STORAGE_KEY)).toBeTruthy();
    setClock('2026-12-29T11:42:00', true);
    const store2 = createAppStore(storage);
    store2.getState().bootstrap((await import('@/test/helpers')).fsRepo ? await (await import('@/test/helpers')).loadSeedOnce() : (undefined as never));
    expect(store2.getState().moves.some((m) => m.moveId === r.value!.moveId)).toBe(true);
    expect(store2.getState().session.roleId).toBe('propietario');
  });
  it('reinicia los datos de demostración', async () => {
    const { store } = await freshStore();
    store.getState().setRole('propietario');
    store.getState().requestMove(moveInput());
    const n = store.getState().moves.length;
    store.getState().resetDemo();
    expect(store.getState().moves.length).toBe(n - 1);
    expect(store.getState().session.roleId).toBe('comprador_preentrega');
  });
});
