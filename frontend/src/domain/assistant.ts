// Asistente ROOMI simulado: responde con reglas deterministas sobre los datos ficticios del apartamento. Sin IA externa.
import type { CatalogIndex } from '@/stores/catalogStore';
import { recommend, STYLES } from './commerce';
import { warrantyList, weightedProgress, estimatedDelivery } from './construction';
import { dateEs, gtq, parseIso, addDays } from './format';
import { preDeliverySummary } from './finance';
import { openHours, slotInfo } from './amenities';
import { effectiveStatus, parkingSummary } from './parking';
import { isUnitDelivered } from './session';
import type { AppData } from './seed';
import type { Preferences, Seed } from './types';

export interface AssistantCtx { data: AppData; index: CatalogIndex; seed: Seed; now: string; actorKey: string }
export interface AssistantReply { text: string; sources: string[]; link?: { to: string; label: string } }

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const SUGGESTIONS = [
  '¿Cuándo puedo reservar el salón social?', '¿Qué productos son compatibles con mi apartamento?', '¿Cuánto me falta de enganche?',
  '¿Qué garantías tengo vigentes?', '¿Cómo va el avance de mi apartamento?', '¿Hay parqueos de visita disponibles?',
];

export function answer(q: string, ctx: AssistantCtx): AssistantReply {
  const { data, index, seed, now } = ctx;
  const text = norm(q);
  const unitId = data.session.unitId;
  const unit = unitId ? index.unit.get(unitId) : undefined;
  const type = unit ? index.type.get(unit.unitTypeId) : undefined;
  const has = (...w: string[]) => w.some((x) => text.includes(x));
  const today = now.slice(0, 10);

  if (has('salon', 'rooftop', 'piscina', 'gimnasio', 'coworking', 'infantil', 'amenidad', 'reservar')) {
    const kind = has('rooftop') ? 'rooftop' : has('piscina') ? 'piscina' : has('gimnasio') ? 'gimnasio' : has('coworking') ? 'coworking' : has('infantil') ? 'infantil' : 'salon';
    const am = seed.catalog.amenities.find((a) => a.projectId === data.session.projectId && a.kind === kind);
    if (am) {
      const free: string[] = [];
      for (let d = 0; d < 10 && free.length < 4; d++) {
        const date = addDays(today, d);
        for (const h of openHours(am)) {
          if (`${date}T${String(h).padStart(2, '0')}:00:00` < now) continue;
          const s = slotInfo(am, date, h, data.bookings, data.blocks);
          if (!s.blocked && s.free >= (am.bookingMode === 'exclusive' ? am.capacity : 1)) { free.push(`${dateEs(date, { weekday: true, short: true, year: false })} a las ${String(h).padStart(2, '0')}:00`); break; }
        }
      }
      return {
        text: `El ${am.name.toLowerCase()} abre de ${am.openTime} a ${am.closeTime}, con aforo de ${am.capacity} personas y reservas de hasta ${am.maxHours} h. Próximos espacios libres: ${free.join('; ') || 'sin espacios en los próximos 10 días'}. Regla: ${am.rules}`,
        sources: [`Amenidades · ${am.name}`, 'Reglamento del edificio'], link: { to: '/home/amenidades', label: 'Reservar ahora' },
      };
    }
  }
  if (has('compatible', 'producto', 'recomiend', 'comprar', 'refri', 'lavadora', 'televis', 'cortina', 'calentador', 'microondas', 'mueble')) {
    if (!type) return { text: 'Selecciona un apartamento para revisar la compatibilidad con las medidas reales de tu tipología.', sources: [] };
    const prefs: Preferences = data.preferences[ctx.actorKey] ?? { style: STYLES[1], budget: 6000, priorities: ['cocina', 'sala'] };
    let pool = data.products;
    const filters: [string, string][] = [['refri', 'refrigeradora'], ['lavadora', 'lavadora'], ['televis', 'television'], ['calentador', 'calentador'], ['microondas', 'microondas'], ['cortina', 'cortina']];
    const f = filters.find(([k]) => text.includes(k));
    if (f) pool = pool.filter((p) => p.subcategory === f[1] || (f[1] === 'cortina' && p.subcategory === 'roller'));
    const all = recommend(pool, type, data.session.projectId, prefs, data.offers, data.groupBuys, { includeIncompatible: true });
    const good = all.filter((r) => r.compat.state !== 'incompatible').slice(0, 3);
    const bad = all.filter((r) => r.compat.state === 'incompatible').slice(0, 2);
    const lines = good.map((r) => `• ${r.product.name} (${gtq(r.unitPrice)}): ${r.compat.summary}`);
    const warn = bad.map((r) => `• No cabe: ${r.product.name}. ${r.compat.summary}`);
    return {
      text: `Para tu ${type.name} de ${type.areaM2} m² (nicho de cocina de ${type.kitchenNicheWCm} cm de ancho) te sugiero:\n${lines.join('\n') || 'No encontré productos compatibles con ese criterio.'}${warn.length ? `\n\nTambién revisé estos:\n${warn.join('\n')}` : ''}`,
      sources: ['Ficha técnica de la tipología', 'Catálogo de proveedores'], link: { to: '/market/recomendaciones', label: 'Ver recomendaciones' },
    };
  }
  if (has('enganche', 'cuota', 'pago', 'saldo', 'falta', 'debo')) {
    const buyer = unitId ? index.buyerByUnit.get(unitId) : undefined;
    if (!buyer) return { text: 'No encuentro un plan de pagos asociado a esta unidad. Cambia al rol de comprador en pre-entrega para consultarlo.', sources: [] };
    const s = preDeliverySummary(buyer, data.payments);
    return {
      text: `Llevas pagado ${gtq(s.paid)} de ${gtq(s.engancheTotal)} de enganche. Te faltan ${gtq(s.remainingEnganche)} en ${s.pendingCount} cuotas${s.next ? `; la próxima es de ${gtq(s.next.amountDue)} el ${dateEs(s.next.dueDate)}` : ''}. Son datos del contrato; el saldo oficial lo confirma la desarrolladora.`,
      sources: ['Plan de pagos · contrato', 'Comprobantes de pago'], link: { to: '/home/pre-entrega', label: 'Ver pre-entrega' },
    };
  }
  if (has('garantia', 'vigente')) {
    if (!unit || !isUnitDelivered(unit, data)) return { text: 'Tu apartamento aún no se ha entregado, así que las garantías de la desarrolladora empiezan a contar desde la firma del acta de entrega.', sources: ['Pasaporte digital'] };
    const delivered = unit.deliveredDate ?? data.deliveries[unit.unitId]?.signature?.signedAt.slice(0, 10) ?? today;
    const w = warrantyList(delivered).filter((x) => x.until >= today);
    return { text: `Garantías vigentes en tu apartamento:\n${w.map((x) => `• ${x.item}: hasta ${dateEs(x.until)}`).join('\n')}`, sources: ['Acta de entrega', 'Garantías de la desarrolladora'], link: { to: '/home/posventa', label: 'Ver posventa' } };
  }
  if (has('avance', 'obra', 'entrega', 'construccion', 'cuando me entregan')) {
    if (!unit) return { text: 'Selecciona un apartamento para consultar su avance.', sources: [] };
    const c = data.construction[unit.unitId];
    const a = weightedProgress(c.partidas), p = weightedProgress(c.partidas, 'planned');
    return {
      text: `El apartamento ${unit.number} lleva ${a}% de avance real frente a ${p}% planificado. Fecha estimada de entrega: ${dateEs(estimatedDelivery(unit.plannedDeliveryDate, a, p))} (planificada: ${dateEs(unit.plannedDeliveryDate)}). Esta es una estimación con base en el avance actual.`,
      sources: ['Mapa de avance de obra'], link: { to: '/home/pre-entrega', label: 'Ver cronograma' },
    };
  }
  if (has('parqueo', 'estacionamiento')) {
    const sp = data.parking.filter((x) => x.projectId === data.session.projectId);
    const s = parkingSummary(sp, now);
    return { text: `Hay ${s.counts.libre} parqueos de visita disponibles de ${s.total}. ${s.counts.no_confirmado} están sin confirmar. Última actualización: ${s.lastUpdated.slice(11, 16)}. Ver disponibilidad no equivale a reservar un espacio.`, sources: ['Parqueos de visita'], link: { to: '/home/parqueos', label: 'Ver mapa' } };
  }
  if (has('mudanza')) {
    const mine = data.moves.filter((m) => m.unitId === unitId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    return { text: mine ? `Tu mudanza para el ${dateEs(mine.requestedDate)} (${mine.startTime}) está ${mine.status}.` : 'No tienes una mudanza solicitada. Puedes pedirla con al menos 2 días de anticipación, de lunes a sábado entre 08:00 y 17:00.', sources: ['Reglamento de mudanzas'], link: { to: '/home/mudanza', label: 'Gestionar mudanza' } };
  }
  if (has('documento', 'plano', 'contrato', 'manual', 'reglamento', 'acta')) {
    return { text: 'En tu pasaporte digital encuentras planos, contrato, garantías, acta de entrega, manuales, reglamento, inventario y fichas técnicas. Todos son documentos ficticios de demostración.', sources: ['Pasaporte digital'], link: { to: '/home/pasaporte', label: 'Abrir pasaporte' } };
  }
  if (has('visita', 'qr', 'pase', 'invitar')) {
    const act = data.passes.filter((p) => p.unitId === unitId && p.status === 'activo' && p.validUntil > now);
    return { text: `Tienes ${act.length} pases activos. Puedes crear uno con vigencia máxima de 8 horas para visitas y 12 para proveedores. Los pases revocados o vencidos no se validan.`, sources: ['Accesos QR'], link: { to: '/home/accesos', label: 'Crear pase' } };
  }
  if (has('servicio', 'tecnico', 'instal', 'repar', 'plomer', 'electric')) {
    const mine = data.workOrders.filter((w) => w.unitId === unitId && w.status !== 'cerrada' && w.status !== 'cancelada');
    return { text: `Tienes ${mine.length} servicios en curso. ROOMI Services tiene técnicos propios para instalaciones (calentadores, microondas, TV, cortinas) y reparaciones. Si el problema está cubierto por la garantía de la desarrolladora, repórtalo como posventa sin costo.`, sources: ['ROOMI Services'], link: { to: '/services', label: 'Contratar servicio' } };
  }
  void parseIso; void effectiveStatus;
  return {
    text: 'Soy el asistente simulado de ROOMI. Respondo con reglas sobre los datos ficticios de tu apartamento, sin conectarme a servicios externos. Prueba con una de las sugerencias o pregunta por amenidades, enganche, garantías, avance, parqueos, mudanza o documentos.',
    sources: [],
  };
}
