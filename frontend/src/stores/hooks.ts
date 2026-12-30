import { useEffect, useMemo, useState } from 'react';
import { nowIso } from '@/domain/clock';
import { roleDef } from '@/domain/roles';
import { getActor, isUnitDelivered } from '@/domain/session';
import { useApp } from './appStore';
import { useCatalog } from './catalogStore';

/** Hora de demostración, actualizada cada 20 s. */
export function useNow(): string {
  const [n, setN] = useState(nowIso());
  useEffect(() => {
    const t = setInterval(() => setN(nowIso()), 20000);
    return () => clearInterval(t);
  }, []);
  return n;
}
export function useIndex() {
  return useCatalog((s) => s.index)!;
}
export function useSeed() {
  return useCatalog((s) => s.seed)!;
}
/** Contexto de la sesión simulada: rol, proyecto, unidad, tipología y actor. */
export function useSession() {
  const session = useApp((s) => s.session);
  const residents = useApp((s) => s.residents);
  const deliveries = useApp((s) => s.deliveries);
  const index = useIndex();
  return useMemo(() => {
    const role = roleDef(session.roleId);
    const project = index.project.get(session.projectId)!;
    const unit = session.unitId ? index.unit.get(session.unitId) ?? null : null;
    const type = unit ? index.type.get(unit.unitTypeId) ?? null : null;
    const tower = unit ? index.tower.get(unit.towerId) ?? null : null;
    const actor = getActor(session, { residents } as never, index);
    const delivered = unit ? isUnitDelivered(unit, { deliveries }) : false;
    return { session, role, project, unit, type, tower, actor, delivered, roleId: session.roleId, projectId: session.projectId, unitId: session.unitId };
  }, [session, residents, deliveries, index]);
}
export function useUnreadCount(): number {
  const notifications = useApp((s) => s.notifications);
  const s = useSession();
  return useMemo(() => visibleNotifications(notifications, s).filter((n) => !n.readBy.includes(s.actor.key)).length, [notifications, s]);
}
export function visibleNotifications<T extends { audience: { roleIds?: string[]; unitId?: string; projectId?: string } }>(list: T[], s: { roleId: string; projectId: string; unitId: string | null }): T[] {
  return list.filter((n) => {
    const a = n.audience;
    if (a.projectId && a.projectId !== s.projectId) return false;
    if (a.unitId) return a.unitId === s.unitId || s.roleId === 'superadmin';
    if (a.roleIds) return a.roleIds.includes(s.roleId);
    return true;
  });
}
