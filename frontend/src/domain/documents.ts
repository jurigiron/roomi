// Pasaporte digital del apartamento: documentos ficticios generados a partir de los datos de la unidad.
import { warrantyList } from './construction';
import { dateEs, gtq } from './format';
import type { Buyer, PassportDoc, Project, Unit, UnitType } from './types';

export interface DocCtx { unit: Unit; type: UnitType; project: Project; towerName: string; buyer?: Buyer; buyerName?: string; deliveredDate: string | null; extra: PassportDoc[] }
export const DOC_KINDS: Record<string, string> = { plano: 'Planos y metrajes', contrato: 'Contrato', acta: 'Acta de entrega', garantia: 'Garantías', manual: 'Manuales', reglamento: 'Reglamento y permisos', inventario: 'Inventario', ficha: 'Fichas técnicas' };

export function passportDocs(c: DocCtx): PassportDoc[] {
  const id = (k: string) => `${c.unit.unitId}:${k}`;
  const base = c.project.launchDate;
  const docs: PassportDoc[] = [
    { docId: id('arq'), unitId: c.unit.unitId, kind: 'plano', title: `Plano arquitectónico · ${c.type.name}`, issuedAt: base, summary: `${c.type.areaM2} m², ${c.type.bedrooms} dormitorios, ${c.type.bathrooms} baños.`, simulated: true },
    { docId: id('inst'), unitId: c.unit.unitId, kind: 'plano', title: 'Planos de instalaciones hidráulicas y eléctricas', issuedAt: base, summary: 'Ubicación de tableros, circuitos y puntos de agua.', simulated: true },
    { docId: id('contrato'), unitId: c.unit.unitId, kind: 'contrato', title: 'Contrato de promesa de compraventa (ficticio)', issuedAt: c.buyer?.saleDate ?? base, summary: c.buyer ? `Precio ${gtq(c.buyer.priceGtq)} · enganche ${gtq(c.buyer.engancheGtq)}.` : 'Documento de demostración.', simulated: true },
    { docId: id('garantias'), unitId: c.unit.unitId, kind: 'garantia', title: 'Garantías de la desarrolladora', issuedAt: c.deliveredDate ?? c.unit.plannedDeliveryDate, summary: c.deliveredDate ? 'Vigentes desde la entrega.' : 'Comienzan a contar con la firma del acta.', simulated: true },
    { docId: id('manual-cal'), unitId: c.unit.unitId, kind: 'manual', title: 'Manual de instalación eléctrica y agua caliente', issuedAt: base, summary: c.type.heaterProvision === 'gas' ? 'Provisión de gas para calentador.' : 'Provisión eléctrica de 220 V.', simulated: true },
    { docId: id('reglamento'), unitId: c.unit.unitId, kind: 'reglamento', title: `Reglamento de convivencia · ${c.project.name}`, issuedAt: base, summary: 'Normas de mudanzas, visitas, amenidades y mascotas.', simulated: true },
    { docId: id('inventario'), unitId: c.unit.unitId, kind: 'inventario', title: 'Inventario de acabados y accesorios', issuedAt: c.unit.plannedDeliveryDate, summary: 'Pisos, griferías, sanitarios, gabinetes y luminarias.', simulated: true },
    { docId: id('ficha'), unitId: c.unit.unitId, kind: 'ficha', title: 'Ficha técnica con medidas reales', issuedAt: base, summary: `Nicho de cocina ${c.type.kitchenNicheWCm}×${c.type.kitchenNicheHCm} cm; muro de sala ${c.type.livingWallCm} cm.`, simulated: true },
  ];
  return [...c.extra.filter((d) => d.unitId === c.unit.unitId), ...docs];
}

export function renderDoc(d: PassportDoc, c: DocCtx): string {
  const head = `ROOMI · PASAPORTE DIGITAL\n${d.title}\nApartamento ${c.unit.number} · ${c.towerName} · ${c.project.name}\nFecha: ${dateEs(d.issuedAt)}\n\n*** DOCUMENTO FICTICIO DE DEMOSTRACIÓN. SIN VALOR LEGAL. ***\n\n`;
  const t = c.type;
  const body: Record<string, string> = {
    plano: `Tipología ${t.name}: ${t.areaM2} m², ${t.bedrooms} dormitorios, ${t.bathrooms} baños, ${t.parkingSpots} parqueo(s).\nAltura de cielo: ${t.ceilingCm} cm.\nMuro principal de sala: ${t.livingWallCm} cm. Ventana de sala: ${t.livingWindowWCm} cm.\nDormitorio: ${t.bedroomWCm} × ${t.bedroomDCm} cm.`,
    contrato: `Comprador: ${c.buyerName ?? '—'}\nPrecio: ${c.buyer ? gtq(c.buyer.priceGtq) : '—'}\nEnganche: ${c.buyer ? gtq(c.buyer.engancheGtq) : '—'}\nReserva: ${c.buyer ? gtq(c.buyer.reservaGtq) : '—'}\nNota: contrato inventado para el prototipo. No utilizar como documento real.`,
    acta: `${d.summary}\nLa firma del acta es simulada y carece de efecto jurídico real.`,
    garantia: c.deliveredDate ? warrantyList(c.deliveredDate).map((w) => `• ${w.item}: ${w.months} meses, hasta ${dateEs(w.until)}`).join('\n') : 'Las garantías inician con la firma del acta de entrega.',
    manual: `Provisión para calentador: ${t.heaterProvision === 'gas' ? 'gas' : 'eléctrica'}.\nCircuito de 220 V: ${t.has220v ? 'sí' : 'no'}.\nDucto de extracción en cocina: ${t.hasVentDuct ? 'sí' : 'no'}.`,
    reglamento: '1. Mudanzas: lunes a sábado, 08:00 a 17:00, con solicitud previa.\n2. Visitas: pase QR con vigencia máxima de 8 horas.\n3. Amenidades: reservas según aforo y horario.\n4. Ruido: silencio entre 22:00 y 07:00.',
    inventario: 'Pisos porcelanato · Muros pintura látex · Grifería cromada · Sanitarios de porcelana · Gabinetes de melamina · Luminarias LED · Tomacorrientes 120 V.',
    ficha: `Nicho de refrigeradora: ${t.kitchenNicheWCm} × ${t.kitchenNicheHCm} × ${t.kitchenNicheDCm} cm.\nNicho de lavandería: ${t.laundryNicheWCm} × ${t.laundryNicheDCm} cm.\nNicho de campana: ${t.hoodNicheWCm} cm.`,
  };
  return head + (body[d.kind] ?? d.summary) + '\n';
}
