import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { Button, Card, Checkbox, EmptyState, Field, Input, Modal, Notice, PageHeader, Section, Segmented, Select, report } from '@/components/ui';
import { PassCard, PassModal } from '@/features/access/AccessParts';
import { effectiveStatus, PASS_KIND_LABEL, PASS_MAX_HOURS, validateNewPass } from '@/domain/access';
import { addMinutes, toIso } from '@/domain/format';
import { can } from '@/domain/roles';
import type { AccessPass, PassKind } from '@/domain/types';
import { useApp } from '@/stores/appStore';
import { useNow, useSession } from '@/stores/hooks';

export default function Accesos() {
  const s = useSession();
  const now = useNow();
  const passes = useApp((x) => x.passes);
  const events = useApp((x) => x.accessEvents);
  const create = useApp((x) => x.createPass);
  const revoke = useApp((x) => x.revokePass);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<AccessPass | null>(null);
  const [tab, setTab] = useState<'vigentes' | 'historial'>('vigentes');
  const [kind, setKind] = useState<PassKind>('visita');
  const [name, setName] = useState('');
  const [from, setFrom] = useState(now.slice(0, 16));
  const [hours, setHours] = useState(4);
  const [vehicle, setVehicle] = useState(false);
  const mine = useMemo(() => passes.filter((p) => p.unitId === s.unitId).sort((a, b) => b.validFrom.localeCompare(a.validFrom)), [passes, s.unitId]);
  const live = mine.filter((p) => ['activo', 'programado', 'dentro'].includes(effectiveStatus(p, events, now)));
  const validFrom = `${from}:00`;
  const validUntil = addMinutes(validFrom, hours * 60);
  const errors = validateNewPass({ visitorName: name, validFrom, validUntil, kind }, now);
  const allowed = can(s.roleId, 'access.create') && !!s.unitId;

  if (!s.delivered) return <><PageHeader eyebrow="Función 02" title="Accesos con QR" /><EmptyState title="Disponible cuando recibas tu apartamento" text="Podrás invitar visitas y proveedores una vez entregada la unidad." /></>;
  return (
    <>
      <PageHeader eyebrow="Función 02 · Accesos" title="Invita sin llamadas" subtitle="Crea un pase con vigencia. Seguridad lo valida a la entrada. Puedes revocarlo en cualquier momento." actions={<Button disabled={!allowed} onClick={() => { setName(''); setFrom(now.slice(0, 16)); setOpen(true); }} data-testid="new-pass"><Plus size={16} /> Nuevo pase</Button>} />
      <div className="mb-4"><Segmented value={tab} onChange={setTab} options={[{ value: 'vigentes', label: 'Vigentes', count: live.length }, { value: 'historial', label: 'Historial', count: mine.length - live.length }]} /></div>
      <div className="space-y-3">
        {(tab === 'vigentes' ? live : mine.filter((p) => !live.includes(p))).slice(0, 30).map((p) => <PassCard key={p.passId} pass={p} onOpen={() => setView(p)} onRevoke={() => report(revoke(p.passId), 'Pase revocado.')} />)}
        {(tab === 'vigentes' ? live : mine).length === 0 && <EmptyState title="No hay pases aquí" text="Crea un pase de visita para que seguridad pueda validarlo." />}
      </div>
      <div className="mt-6"><Notice title="Seguridad desde el diseño">Pase revocable, permisos por rol, registro de validación y alternativa manual ante fallas. Los pases expirados o revocados no se validan.</Notice></div>
      <Modal open={open} onClose={() => setOpen(false)} title="Nuevo pase de acceso" footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button><Button disabled={errors.length > 0} data-testid="create-pass" onClick={() => { const r = create({ kind, visitorName: name, validFrom, validUntil, vehicle }); if (report(r, 'Pase creado.')) { setOpen(false); setView(r.value!); } }}>Crear pase</Button></>}>
        <div className="space-y-3">
          <Field label="Tipo"><Select value={kind} onChange={(e) => { setKind(e.target.value as PassKind); setHours(Math.min(hours, PASS_MAX_HOURS[e.target.value as PassKind])); }}>{(['visita', 'proveedor'] as PassKind[]).map((k) => <option key={k} value={k}>{PASS_KIND_LABEL[k]}</option>)}</Select></Field>
          <Field label="Nombre del visitante (ficticio)"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej. Lucía Fernández" data-testid="visitor-name" /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Desde"><Input type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} /></Field><Field label={`Vigencia: ${hours} h`} hint={`Máximo ${PASS_MAX_HOURS[kind]} h`}><input type="range" min={1} max={PASS_MAX_HOURS[kind]} value={hours} onChange={(e) => setHours(Number(e.target.value))} className="mt-3 w-full accent-[var(--roomi-forest)]" /></Field></div>
          <Checkbox checked={vehicle} onChange={setVehicle} label="Llega en vehículo (usará parqueo de visitas)" />
          {errors.length > 0 && name.length > 0 && <Notice tone="warn"><ul className="list-disc pl-4">{errors.map((e) => <li key={e}>{e}</li>)}</ul></Notice>}
          <p className="text-xs text-muted">Hasta {toIso(new Date(validUntil)).replace('T', ' ').slice(0, 16)}</p>
        </div>
      </Modal>
      <PassModal pass={view} onClose={() => setView(null)} />
    </>
  );
}
