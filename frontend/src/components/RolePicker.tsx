import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building, ClipboardCheck, HardHat, Home, KeyRound, ShieldCheck, ShoppingBag, Store, Truck, UserRound, Wrench, Crown, RotateCcw, type LucideIcon } from 'lucide-react';
import { ROLES, roleDef } from '@/domain/roles';
import { selectableUnits, unitLabel } from '@/domain/session';
import type { RoleId } from '@/domain/types';
import { useApp } from '@/stores/appStore';
import { useIndex, useSession } from '@/stores/hooks';
import { Badge, Button, ConfirmDialog, Field, Select, toast, cx } from './ui';

const ICONS: Record<RoleId, LucideIcon> = {
  comprador_preentrega: KeyRound, propietario: Home, inquilino: UserRound, desarrolladora: Building, supervisor: HardHat, inspector: ClipboardCheck,
  administracion: ShieldCheck, seguridad: ShieldCheck, proveedor: Store, coordinador_servicios: Wrench, tecnico: Truck, superadmin: Crown,
};
export const ROLE_ICON = ICONS;
const GROUPS: { id: string; label: string }[] = [
  { id: 'residente', label: 'Residentes' }, { id: 'obra', label: 'Obra y entrega' }, { id: 'operacion', label: 'Operación del edificio' },
  { id: 'comercio', label: 'Comercio' }, { id: 'servicios', label: 'Servicios técnicos' }, { id: 'plataforma', label: 'Plataforma' },
];

/** Selector de rol, proyecto, torre y apartamento. Es una simulación de permisos, no autenticación. */
export function RolePicker({ onPicked, compact }: { onPicked?: (home: string) => void; compact?: boolean }) {
  const nav = useNavigate();
  const index = useIndex();
  const s = useSession();
  const data = useApp();
  const [confirm, setConfirm] = useState(false);
  const units = useMemo(() => selectableUnits(s.roleId, s.projectId, data, index), [s.roleId, s.projectId, data, index]);
  const towers = useMemo(() => Array.from(new Set(units.map((u) => u.towerId))), [units]);
  const towerId = s.unit?.towerId ?? towers[0] ?? '';
  const needsUnit = !!s.role.needsUnit;

  const pick = (role: RoleId) => {
    data.setRole(role);
    const home = roleDef(role).home;
    onPicked ? onPicked(home) : nav(home);
  };
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Proyecto">
          <Select value={s.projectId} onChange={(e) => data.setProject(e.target.value)} aria-label="Proyecto">
            {index.project.size > 0 && Array.from(index.project.values()).map((p) => <option key={p.projectId} value={p.projectId}>{p.name} · {p.zone}</option>)}
          </Select>
        </Field>
        <Field label="Torre" hint={needsUnit ? undefined : 'Aplica a roles residentes'}>
          <Select disabled={!needsUnit || towers.length === 0} value={towerId} aria-label="Torre"
            onChange={(e) => { const u = units.find((x) => x.towerId === e.target.value); if (u) data.setUnit(u.unitId); }}>
            {towers.length === 0 && <option value="">—</option>}
            {towers.map((t) => <option key={t} value={t}>{index.tower.get(t)?.name}</option>)}
          </Select>
        </Field>
        <Field label="Apartamento" hint={needsUnit && units.length === 0 ? 'No hay unidades para este rol en el proyecto.' : undefined}>
          <Select disabled={!needsUnit || units.length === 0} value={s.unitId ?? ''} aria-label="Apartamento" onChange={(e) => data.setUnit(e.target.value)}>
            {units.length === 0 && <option value="">—</option>}
            {units.filter((u) => u.towerId === towerId).map((u) => <option key={u.unitId} value={u.unitId}>{unitLabel(u.unitId, index).split(' · ')[0]} · {index.type.get(u.unitTypeId)?.areaM2} m²</option>)}
          </Select>
        </Field>
      </div>
      <div className="space-y-5">
        {GROUPS.map((g) => (
          <div key={g.id}>
            <div className="eyebrow mb-2">{g.label}</div>
            <div className={cx('grid gap-2.5', compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3')}>
              {ROLES.filter((r) => r.group === g.id).map((r) => {
                const Icon = ICONS[r.id];
                const active = r.id === s.roleId;
                return (
                  <button key={r.id} type="button" onClick={() => pick(r.id)} aria-pressed={active} data-role={r.id}
                    className={cx('group flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all', active ? 'border-forest bg-forest text-ivory' : 'border-line bg-paper hover:border-forest/40 hover:bg-white')}>
                    <span className={cx('mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl', active ? 'bg-ivory/15' : 'bg-sage-soft')}><Icon size={18} /></span>
                    <span className="min-w-0">
                      <span className="block font-heading text-[15px] font-bold leading-tight">{r.label}</span>
                      <span className={cx('mt-0.5 block text-[13px] leading-snug', active ? 'text-ivory/80' : 'text-muted')}>{r.description}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-sand-soft px-4 py-3 text-sm">
        <div className="flex items-center gap-2"><Badge tone="sand">Modo demostración</Badge><span className="text-muted">Los roles simulan permisos; no hay autenticación real. Tus cambios se conservan al cambiar de rol.</span></div>
        <Button variant="secondary" size="sm" onClick={() => setConfirm(true)}><RotateCcw size={14} /> Reiniciar datos</Button>
      </div>
      <ConfirmDialog open={confirm} danger title="Reiniciar datos de demostración" confirmLabel="Reiniciar todo" onClose={() => setConfirm(false)}
        text="Se borrarán todas las operaciones simuladas de este navegador (mudanzas, reservas, compras, avance, firmas y más) y se restaurarán los datos originales." onConfirm={() => { data.resetDemo(); toast.ok('Datos de demostración restaurados.'); nav('/'); }} />
    </div>
  );
}
export { ShoppingBag };
