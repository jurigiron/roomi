// Identidad simulada de la sesión: quién actúa, sobre qué unidad y qué unidades puede elegir.
import type { CatalogIndex } from '@/stores/catalogStore';
import { roleDef } from './roles';
import type { Resident, RoleId, Session, Unit } from './types';
import type { AppData } from './seed';

export interface Actor { key: string; name: string; residentId: string; customerId: string | null; label: string }

export function isUnitDelivered(unit: Unit, data: Pick<AppData, 'deliveries'>): boolean {
  return !!unit.deliveredDate || data.deliveries[unit.unitId]?.status === 'firmada';
}
export function residentOfUnit(data: Pick<AppData, 'residents'>, unitId: string | null): Resident | undefined {
  return unitId ? data.residents.find((r) => r.unitId === unitId) : undefined;
}
export function selectableUnits(role: RoleId, projectId: string, data: AppData, index: CatalogIndex): Unit[] {
  const need = roleDef(role).needsUnit;
  const all = index.unitsByProject.get(projectId) ?? [];
  if (need === 'buyer') return all.filter((u) => index.buyerByUnit.has(u.unitId) && !isUnitDelivered(u, data));
  if (need === 'resident') {
    return all.filter((u) => {
      const r = residentOfUnit(data, u.unitId);
      if (!r) return false;
      return role === 'inquilino' ? r.tenure === 'inquilino' : role === 'propietario' ? r.tenure === 'propietario' : true;
    });
  }
  return [];
}
export function defaultUnitFor(role: RoleId, projectId: string, data: AppData, index: CatalogIndex): string | null {
  const need = roleDef(role).needsUnit;
  if (!need) return role === 'superadmin' ? 'P01-TN-704' : null;
  const persona = index.persona.get(role);
  const list = selectableUnits(role, projectId, data, index);
  if (persona?.unitId && persona.projectId === projectId && list.some((u) => u.unitId === persona.unitId)) return persona.unitId;
  return list[0]?.unitId ?? null;
}
export function getActor(session: Session, data: AppData, index: CatalogIndex): Actor {
  const def = roleDef(session.roleId);
  const persona = index.persona.get(session.roleId);
  if (def.needsUnit && session.unitId) {
    const r = residentOfUnit(data, session.unitId);
    const buyer = index.buyerByUnit.get(session.unitId);
    const cid = r?.customerId ?? buyer?.customerId ?? null;
    const name = (cid && index.person.get(cid)?.fullName) || persona?.fullName || def.label;
    return { key: `u:${session.unitId}`, name, residentId: r?.residentId ?? `B-${cid ?? session.unitId}`, customerId: cid, label: `${name} · Apto. ${index.unit.get(session.unitId)?.number}` };
  }
  if (session.roleId === 'superadmin' && session.unitId) {
    const r = residentOfUnit(data, session.unitId);
    return { key: `r:superadmin`, name: 'Equipo ROOMI', residentId: r?.residentId ?? 'R-0000', customerId: r?.customerId ?? null, label: 'Equipo ROOMI' };
  }
  const name = persona?.fullName ?? def.label;
  return { key: `r:${session.roleId}`, name, residentId: persona?.residentId ?? 'R-0000', customerId: persona?.customerId ?? null, label: `${name} · ${def.short}` };
}
export function unitLabel(unitId: string | null, index: CatalogIndex): string {
  if (!unitId) return '—';
  const u = index.unit.get(unitId);
  return u ? `Apto. ${u.number} · ${index.tower.get(u.towerId)?.name}` : unitId;
}
