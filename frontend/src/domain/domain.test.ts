import { describe, expect, it } from 'vitest';
import { qrMatrix, validatePass } from './access';
import { checkCompat, recommend } from './commerce';
import { buildChecklist, canSign, stageOf, weightedProgress } from './construction';
import { simulateSavings } from './finance';
import { gtq, dateEs } from './format';
import { effectiveStatus, parkingSummary } from './parking';
import { warrantyCoverage } from './services';
import type { AccessPass, Product, UnitType } from './types';

const typeA: UnitType = { unitTypeId: 'A', name: 'Tipo A', areaM2: 55, bedrooms: 1, bathrooms: 1, parkingSpots: 1, kitchenNicheWCm: 62, kitchenNicheHCm: 175, kitchenNicheDCm: 64, hoodNicheWCm: 60, laundryNicheWCm: 60, laundryNicheDCm: 60, livingWallCm: 380, livingWindowWCm: 180, bedroomWCm: 300, bedroomDCm: 300, ceilingCm: 245, hasVentDuct: false, heaterProvision: 'electrico', has220v: false };
const fridge = (w: number, h: number): Product => ({ productId: 'X', supplierId: 'S04', category: 'electrodomésticos', subcategory: 'refrigeradora', name: 'Refri', description: '', priceGtq: 5000, stock: 5, widthCm: w, heightCm: h, depthCm: 60, powerW: 100, voltage: 120, fuel: 'na', needsVentDuct: false, serviceCode: null, style: 'moderno', energyClass: 'A', imageMotif: 'refri', rating: 4.5, warrantyMonths: 12, active: true });

describe('compatibilidad por dimensiones reales', () => {
  it('una refrigeradora ancha no cabe aunque el metraje sea suficiente', () => {
    const r = checkCompat(fridge(70, 177), typeA);
    expect(r.state).toBe('incompatible');
    expect(r.summary).toContain('faltan');
  });
  it('una refrigeradora compacta sí cabe', () => expect(checkCompat(fridge(54, 143), typeA).state).toBe('compatible'));
  it('ajuste justo produce observaciones', () => expect(checkCompat(fridge(57, 160), typeA).state).toBe('observaciones'));
  it('el recomendador excluye incompatibles y explica', () => {
    const recs = recommend([fridge(70, 177), fridge(54, 143)], typeA, 'P01', { style: 'moderno', budget: 6000, priorities: ['cocina'] }, [{ supplierId: 'S04', projectId: 'P01', commissionPct: 4, offerPct: 0, offerLabel: null, active: true }], []);
    expect(recs).toHaveLength(1);
    expect(recs[0].reasons.join(' ')).toContain('Compatible');
  });
});

describe('avance y entrega', () => {
  it('pondera partidas', () => {
    expect(weightedProgress([{ name: 'Estructura', weight: 25, planned: 100, actual: 100 }, { name: 'Instalaciones', weight: 25, planned: 100, actual: 100 }, { name: 'Acabados', weight: 25, planned: 90, actual: 70 }, { name: 'Equipamiento', weight: 15, planned: 60, actual: 50 }, { name: 'Inspección', weight: 10, planned: 0, actual: 0 }])).toBe(75);
    expect(stageOf(75)).toBe('Acabados');
  });
  it('no permite firmar con elementos sin revisar', () => {
    const items = buildChecklist('U', typeA);
    expect(canSign({ unitId: 'U', status: 'sin_iniciar', items, startedAt: null, inspector: null, signature: null, actaId: null, version: 'v1' }).ok).toBe(false);
  });
});

describe('accesos y parqueos', () => {
  const base: AccessPass = { passId: 'QR-1', projectId: 'P01', unitId: 'U', residentId: 'R', kind: 'visita', visitorName: 'Ana', docHint: 'Doc. ****1', createdAt: '2026-12-29T08:00:00', validFrom: '2026-12-29T09:00:00', validUntil: '2026-12-29T13:00:00', status: 'activo', vehicle: false };
  it('rechaza expirados y revocados', () => {
    expect(validatePass(base, [], '2026-12-29T14:00:00').state).toBe('expirado');
    expect(validatePass({ ...base, status: 'revocado' }, [], '2026-12-29T10:00:00').state).toBe('revocado');
    expect(validatePass(base, [], '2026-12-29T10:00:00').action).toBe('entrada');
  });
  it('el QR de demo es determinista', () => expect(qrMatrix('RM-1')).toEqual(qrMatrix('RM-1')));
  it('marca como no confirmado lo desactualizado', () => {
    const sp = { spaceId: 'S', projectId: 'P01', code: 'V01', zone: '', status: 'libre' as const, lastUpdated: '2026-12-29T05:00:00', updatedBy: '' };
    expect(effectiveStatus({ ...sp, reservedForUnit: null }, '2026-12-29T11:42:00')).toBe('no_confirmado');
    expect(parkingSummary([{ ...sp, reservedForUnit: null, lastUpdated: '2026-12-29T11:00:00' }], '2026-12-29T11:42:00').counts.libre).toBe(1);
  });
});

describe('finanzas, garantías y formato', () => {
  it('simulador calcula meses para la meta', () => {
    const r = simulateSavings({ current: 0, monthly: 5000, goal: 40000, start: '2026-12-29', annualRate: 0 });
    expect(r.months).toBe(8);
  });
  it('distingue garantía vigente de vencida', () => {
    expect(warrantyCoverage('2026-06-30', 'Plomería', '2026-12-29').covered).toBe(true);
    expect(warrantyCoverage('2020-01-01', 'Acabados', '2026-12-29').covered).toBe(false);
    expect(warrantyCoverage('2026-06-30', 'Áreas comunes', '2026-12-29').covered).toBe(false);
  });
  it('formatea GTQ y fechas en español', () => {
    expect(gtq(100000)).toBe('Q100,000');
    expect(dateEs('2027-01-15')).toBe('15 de enero de 2027');
  });
});
