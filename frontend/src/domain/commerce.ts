// Motor de compatibilidad y recomendaciones basado en reglas (sin IA). Explica cada resultado.
import type { CartLine, GroupBuy, Preferences, Product, SupplierProject, UnitType } from './types';

export type Compat = 'compatible' | 'observaciones' | 'incompatible' | 'faltan_datos';
export interface CompatCheck { label: string; ok: boolean | null; detail: string }
export interface CompatResult { state: Compat; checks: CompatCheck[]; summary: string }

export const COMPAT_LABEL: Record<Compat, string> = {
  compatible: 'Compatible', observaciones: 'Compatible con observaciones', incompatible: 'No compatible', faltan_datos: 'Faltan datos',
};
const TIGHT_MARGIN_CM = 3;

export function checkCompat(p: Product, t: UnitType): CompatResult {
  const checks: CompatCheck[] = [];
  const add = (label: string, ok: boolean | null, detail: string) => checks.push({ label, ok, detail });
  const fit = (label: string, need: number, have: number, unit = 'cm') => {
    const margin = have - need;
    add(label, margin >= 0, margin >= 0 ? `Necesita ${need} ${unit}, hay ${have} ${unit} (sobran ${margin} ${unit}).` : `Necesita ${need} ${unit}, solo hay ${have} ${unit} (faltan ${-margin} ${unit}).`);
    return margin;
  };
  let tight = false;
  switch (p.subcategory) {
    case 'refrigeradora': {
      const w = fit('Ancho del nicho de cocina (incluye 4 cm de ventilación)', p.widthCm + 4, t.kitchenNicheWCm);
      const h = fit('Altura del nicho (incluye 5 cm de holgura)', p.heightCm + 5, t.kitchenNicheHCm);
      const dm = t.kitchenNicheDCm + 6 - p.depthCm;
      add('Profundidad (puede sobresalir hasta 6 cm)', dm >= 0, dm >= 0 ? `Fondo ${p.depthCm} cm frente a ${t.kitchenNicheDCm} cm de nicho.` : `Fondo ${p.depthCm} cm excede el nicho en ${-dm} cm.`);
      tight = (w >= 0 && w < TIGHT_MARGIN_CM) || (h >= 0 && h < TIGHT_MARGIN_CM);
      break;
    }
    case 'lavadora': {
      const w = fit('Ancho del nicho de lavandería (incluye 4 cm)', p.widthCm + 4, t.laundryNicheWCm);
      const dm = t.laundryNicheDCm - p.depthCm;
      add('Profundidad del nicho', dm >= 0, dm >= 0 ? `Fondo ${p.depthCm} cm, nicho ${t.laundryNicheDCm} cm.` : `Fondo ${p.depthCm} cm excede el nicho ${t.laundryNicheDCm} cm.`);
      tight = w >= 0 && w < TIGHT_MARGIN_CM;
      break;
    }
    case 'television': {
      const maxW = Math.floor(0.35 * t.livingWallCm);
      fit('Ancho máximo recomendado (35% del muro de sala)', p.widthCm, maxW);
      add('Instalación en muro', null, 'Se verifica el muro y el cableado durante la visita técnica.');
      break;
    }
    case 'microondas': {
      fit('Ancho del nicho de campana', p.widthCm, t.hoodNicheWCm);
      add('Ducto de ventilación', t.hasVentDuct, t.hasVentDuct ? 'La unidad cuenta con ducto de extracción.' : 'La unidad no tiene ducto: solo funcionaría en modo recirculación.');
      if (!t.hasVentDuct) tight = true;
      break;
    }
    case 'calentador': {
      if (p.fuel === 'gas') add('Conexión de gas', t.heaterProvision === 'gas', t.heaterProvision === 'gas' ? 'La unidad tiene provisión para gas.' : 'La unidad tiene provisión eléctrica, no de gas.');
      else {
        add('Provisión eléctrica', t.heaterProvision === 'electrico', t.heaterProvision === 'electrico' ? 'La unidad tiene provisión eléctrica.' : 'La unidad está preparada para gas.');
        add('Circuito de 220 V', t.has220v, t.has220v ? 'Hay circuito de 220 V disponible.' : 'No hay circuito de 220 V: requiere obra adicional.');
      }
      if (p.fuel === 'gas' && t.heaterProvision === 'gas') add('Ventilación de gases', t.hasVentDuct, 'Se confirma salida de gases en la visita técnica.');
      break;
    }
    case 'cortina':
    case 'roller': {
      fit('Cobertura del ancho de ventana de sala', t.livingWindowWCm, p.widthCm);
      const dm = t.ceilingCm - p.heightCm;
      add('Altura de caída vs. cielo', dm >= 0, dm >= 0 ? `Cielo ${t.ceilingCm} cm, caída ${p.heightCm} cm.` : `La caída (${p.heightCm} cm) supera el cielo (${t.ceilingCm} cm).`);
      break;
    }
    case 'sofa': {
      const maxW = Math.floor(0.55 * t.livingWallCm);
      fit('Ancho máximo recomendado (55% del muro de sala)', p.widthCm, maxW);
      break;
    }
    case 'cama': {
      fit('Ancho del dormitorio (incluye 2 × 50 cm de paso)', p.widthCm + 100, t.bedroomWCm);
      fit('Largo del dormitorio (incluye 90 cm)', p.depthCm + 90, t.bedroomDCm);
      break;
    }
    case 'comedor': {
      if (p.name.startsWith('Mesa')) fit('Ancho máximo recomendado (45% del muro de sala)', p.widthCm, Math.floor(0.45 * t.livingWallCm));
      break;
    }
    case 'escritorio':
      fit('Ancho máximo (40% del muro de sala)', p.widthCm, Math.floor(0.4 * t.livingWallCm));
      break;
    default:
      if (p.category === 'iluminación' || p.category === 'decoración') add('Compatibilidad', true, 'No requiere medidas específicas de la unidad.');
      else add('Medidas', null, 'No hay una regla para este producto. Verifica las dimensiones antes de comprar.');
  }
  const failed = checks.filter((c) => c.ok === false);
  const unknown = checks.filter((c) => c.ok === null);
  let state: Compat;
  if (failed.length) state = 'incompatible';
  else if (tight) state = 'observaciones';
  else if (unknown.length === checks.length && checks.length) state = 'faltan_datos';
  else if (unknown.length) state = 'observaciones';
  else state = 'compatible';
  if (state === 'incompatible') return { state, checks, summary: failed[0].detail };
  if (state === 'observaciones') {
    const msg = checks.find((c) => c.ok === false || c.ok === null)?.detail ?? 'El ajuste es justo. Confirma la medida real antes de comprar.';
    return { state, checks, summary: tight && !unknown.length && !failed.length && p.subcategory !== 'microondas' ? 'Ajuste justo: queda menos de 3 cm de holgura. Valida la medida real antes de comprar.' : msg };
  }
  return { state, checks, summary: checks.find((c) => c.ok)?.detail ?? 'Cumple los requisitos verificables.' };
}

export interface PricedProduct { product: Product; unitPrice: number; offerPct: number; commissionPct: number }
export function priceFor(p: Product, projectId: string, sps: SupplierProject[], groupBuy?: GroupBuy): PricedProduct {
  const sp = sps.find((x) => x.supplierId === p.supplierId && x.projectId === projectId && x.active);
  const offer = Math.max(sp?.offerPct ?? 0, groupBuy?.discountPct ?? 0);
  return { product: p, offerPct: offer, unitPrice: Math.round(p.priceGtq * (1 - offer / 100) * 100) / 100, commissionPct: sp?.commissionPct ?? 5 };
}
export function availableInProject(p: Product, projectId: string, sps: SupplierProject[]): boolean {
  return p.active && sps.some((x) => x.supplierId === p.supplierId && x.projectId === projectId && x.active);
}

const PRIORITY_SUBS: Record<string, string[]> = {
  cocina: ['refrigeradora', 'estufa', 'microondas', 'lavadora'],
  sala: ['sofa', 'television', 'cortina', 'roller', 'almacenaje'],
  dormitorio: ['cama', 'cortina', 'roller'],
  agua_caliente: ['calentador'],
  ambiente: ['colgante', 'pie', 'aplique', 'panel', 'tira', 'mesa', 'espejo', 'cuadros', 'alfombra', 'textil'],
};
export const PRIORITY_LABEL: Record<string, string> = {
  cocina: 'Cocina y lavandería', sala: 'Sala y comedor', dormitorio: 'Dormitorios', agua_caliente: 'Agua caliente', ambiente: 'Iluminación y decoración',
};
export const STYLES = ['moderno', 'calido', 'minimalista', 'rustico'];
export const STYLE_LABEL: Record<string, string> = { moderno: 'Moderno', calido: 'Cálido', minimalista: 'Minimalista', rustico: 'Rústico' };

export interface Recommendation {
  product: Product; compat: CompatResult; score: number; reasons: string[]; unitPrice: number; offerPct: number; withinBudget: boolean;
}
export function recommend(
  products: Product[], t: UnitType, projectId: string, prefs: Preferences, sps: SupplierProject[], groupBuys: GroupBuy[], opts: { includeIncompatible?: boolean } = {},
): Recommendation[] {
  const out: Recommendation[] = [];
  for (const p of products) {
    if (!availableInProject(p, projectId, sps)) continue;
    const compat = checkCompat(p, t);
    if (compat.state === 'incompatible' && !opts.includeIncompatible) continue;
    const gb = groupBuys.find((g) => g.productId === p.productId && g.projectId === projectId);
    const pr = priceFor(p, projectId, sps, gb);
    const reasons: string[] = [];
    let score = 40;
    if (compat.state === 'compatible') { score += 30; reasons.push(`Compatible con tu ${t.name} de ${t.areaM2} m²: ${compat.summary}`); }
    else if (compat.state === 'observaciones') { score += 8; reasons.push(`Revisar antes de comprar: ${compat.summary}`); }
    else if (compat.state === 'incompatible') { score -= 30; reasons.push(`No recomendado: ${compat.summary}`); }
    const prio = prefs.priorities.some((k) => PRIORITY_SUBS[k]?.includes(p.subcategory));
    if (prio) { score += 12; reasons.push('Coincide con tus prioridades para el hogar.'); }
    if (p.style === prefs.style) { score += 8; reasons.push(`Estilo ${STYLE_LABEL[p.style]?.toLowerCase() ?? p.style}, como indicaste.`); }
    const withinBudget = pr.unitPrice <= prefs.budget;
    if (withinBudget) { score += 8; reasons.push(`Dentro de tu presupuesto por artículo (hasta Q${prefs.budget.toLocaleString('en-US')}).`); } else { score -= 10; reasons.push('Supera tu presupuesto por artículo.'); }
    if (p.stock <= 0) { score -= 25; reasons.push('Sin existencias por ahora.'); }
    if (pr.offerPct > 0) { score += Math.min(8, pr.offerPct / 2); reasons.push(`${pr.offerPct}% de descuento para tu proyecto.`); }
    if (p.serviceCode) reasons.push('Incluye instalación opcional con técnicos ROOMI.');
    score += (p.rating - 4) * 4;
    out.push({ product: p, compat, score: Math.round(score), reasons, unitPrice: pr.unitPrice, offerPct: pr.offerPct, withinBudget });
  }
  return out.sort((a, b) => b.score - a.score);
}

export function lineCommission(lineTotal: number, pct: number, returned = 0, qty = 1): number {
  return Math.round(lineTotal * (pct / 100) * (1 - returned / Math.max(1, qty)) * 100) / 100;
}
export function cartTotals(cart: CartLine[], products: Product[], projectId: string, sps: SupplierProject[], groupBuys: GroupBuy[]) {
  const lines = cart.map((l) => {
    const p = products.find((x) => x.productId === l.productId)!;
    const gb = l.groupBuyId ? groupBuys.find((g) => g.groupbuyId === l.groupBuyId) : undefined;
    const pr = priceFor(p, projectId, sps, gb);
    const total = Math.round(pr.unitPrice * l.qty * 100) / 100;
    return { line: l, product: p, unitPrice: pr.unitPrice, offerPct: pr.offerPct, total, commission: lineCommission(total, pr.commissionPct), commissionPct: pr.commissionPct };
  });
  return { lines, subtotal: Math.round(lines.reduce((a, l) => a + l.total, 0) * 100) / 100, commission: Math.round(lines.reduce((a, l) => a + l.commission, 0) * 100) / 100 };
}
