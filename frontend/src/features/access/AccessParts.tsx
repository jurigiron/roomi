import { useMemo, useState } from 'react';
import { Ban, Car, ScanLine, Search, ShieldCheck, ShieldX, LogIn, LogOut } from 'lucide-react';
import { QrCode } from '@/components/svg';
import { Badge, Button, Card, EmptyState, Input, Modal, Notice, Segmented, cx, report, toast, type Tone } from '@/components/ui';
import { effectiveStatus, passCode, PASS_KIND_LABEL, validatePass } from '@/domain/access';
import { dateTimeEs, timeEs } from '@/domain/format';
import type { AccessPass } from '@/domain/types';
import { useApp } from '@/stores/appStore';
import { useIndex, useNow, useSession } from '@/stores/hooks';

export const STATE_TONE: Record<string, Tone> = { activo: 'sage', dentro: 'forest', programado: 'sand', usado: 'neutral', expirado: 'neutral', revocado: 'terracotta' };
export const STATE_LABEL: Record<string, string> = { activo: 'Vigente', dentro: 'Dentro del edificio', programado: 'Programado', usado: 'Utilizado', expirado: 'Expirado', revocado: 'Revocado' };

export function PassCard({ pass, onRevoke, onOpen }: { pass: AccessPass; onRevoke?: () => void; onOpen?: () => void }) {
  const events = useApp((s) => s.accessEvents);
  const now = useNow();
  const st = effectiveStatus(pass, events, now);
  const live = st === 'activo' || st === 'programado' || st === 'dentro';
  return (
    <Card className="flex items-center gap-4 p-4" data-pass={pass.passId} data-state={st}>
      <button type="button" onClick={onOpen} className="shrink-0 rounded-xl" aria-label={`Ver pase de ${pass.visitorName}`}><QrCode code={passCode(pass)} size={64} dim={!live} /></button>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2"><b className="truncate">{pass.visitorName}</b><Badge tone={STATE_TONE[st]} dot>{STATE_LABEL[st]}</Badge></div>
        <div className="mt-0.5 text-[13px] text-muted">{PASS_KIND_LABEL[pass.kind]} · {dateTimeEs(pass.validFrom)} a {timeEs(pass.validUntil)}{pass.vehicle && <> · <Car size={12} className="inline" /> vehículo</>}</div>
        <div className="mt-0.5 font-mono text-xs text-muted">{passCode(pass)}</div>
      </div>
      {onRevoke && live && st !== 'dentro' && <Button size="sm" variant="secondary" onClick={onRevoke}><Ban size={14} /> Revocar</Button>}
    </Card>
  );
}

export function PassModal({ pass, onClose }: { pass: AccessPass | null; onClose: () => void }) {
  const index = useIndex();
  if (!pass) return null;
  return (
    <Modal open onClose={onClose} title={`Pase de ${PASS_KIND_LABEL[pass.kind].toLowerCase()}`} footer={<Button variant="ghost" onClick={onClose}>Cerrar</Button>}>
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="eyebrow">Pase de {PASS_KIND_LABEL[pass.kind].toLowerCase()} · {index.project.get(pass.projectId)?.name}</div>
        <QrCode code={passCode(pass)} size={200} />
        <div className="font-heading text-xl font-extrabold">{pass.visitorName}</div>
        <div className="text-sm text-muted">Válido hasta {timeEs(pass.validUntil)} · {dateTimeEs(pass.validFrom)}</div>
        <div className="rounded-full bg-ivory-deep px-4 py-1.5 font-mono text-sm font-bold tracking-wider">{passCode(pass)}</div>
        <p className="text-xs text-muted">Muestra no escaneable. En la operación real, seguridad valida el pase y registra el ingreso. La app no garantiza el acceso físico por sí sola.</p>
      </div>
    </Modal>
  );
}

/** Pantalla de seguridad: escaneo simulado + búsqueda manual + bitácora. */
export function ScanPanel() {
  const s = useSession();
  const now = useNow();
  const passes = useApp((x) => x.passes);
  const events = useApp((x) => x.accessEvents);
  const register = useApp((x) => x.registerAccess);
  const index = useIndex();
  const [code, setCode] = useState('');
  const [mode, setMode] = useState<'scan' | 'manual'>('scan');
  const [last, setLast] = useState<{ ok: boolean; text: string; pass?: AccessPass } | null>(null);
  const [scanning, setScanning] = useState(false);
  const projectPasses = useMemo(() => passes.filter((p) => p.projectId === s.projectId), [passes, s.projectId]);
  const candidates = useMemo(() => projectPasses.filter((p) => ['activo', 'programado', 'dentro'].includes(effectiveStatus(p, events, now))).slice(0, 8), [projectPasses, events, now]);
  const found = useMemo(() => {
    const q = code.trim().toLowerCase();
    if (!q) return [];
    return projectPasses.filter((p) => passCode(p).toLowerCase().includes(q) || p.visitorName.toLowerCase().includes(q) || (index.unit.get(p.unitId)?.number ?? '').toString() === q).slice(0, 6);
  }, [code, projectPasses, index]);

  const run = (pass: AccessPass) => {
    const pre = validatePass(pass, events, now);
    const r = register(pass.passId);
    setLast({ ok: r.ok, text: r.ok ? (pre.action === 'entrada' ? 'Entrada registrada' : 'Salida registrada') : (r.value?.reason ?? r.errors[0]), pass });
    r.ok ? toast.ok(pre.action === 'entrada' ? `Entrada registrada: ${pass.visitorName}` : `Salida registrada: ${pass.visitorName}`) : toast.warn(r.errors[0]);
  };
  const simulateScan = (pass: AccessPass) => { setScanning(true); setTimeout(() => { setScanning(false); run(pass); }, 700); };
  const log = useMemo(() => events.filter((e) => e.projectId === s.projectId).sort((a, b) => b.eventTime.localeCompare(a.eventTime)).slice(0, 12), [events, s.projectId]);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        <Segmented value={mode} onChange={setMode} options={[{ value: 'scan', label: <span className="inline-flex items-center gap-1.5"><ScanLine size={14} />Escaneo simulado</span> }, { value: 'manual', label: <span className="inline-flex items-center gap-1.5"><Search size={14} />Búsqueda manual</span> }]} />
        {mode === 'scan' ? (
          <Card className="p-5">
            <div className="relative mx-auto flex aspect-square max-w-xs items-center justify-center overflow-hidden rounded-3xl bg-forest text-ivory">
              <div className="absolute inset-6 rounded-2xl border-2 border-dashed border-ivory/40" />
              {scanning && <div className="absolute inset-x-6 h-0.5 bg-sand" style={{ animation: 'scan 0.7s linear infinite alternate' }} />}
              <ScanLine size={56} className="opacity-60" />
              <p className="absolute bottom-4 px-6 text-center text-xs text-ivory/70">Vista previa de cámara (simulada). Elige un pase para «escanearlo».</p>
            </div>
            <div className="mt-4 text-sm font-semibold">Pases para escanear</div>
            <ul className="mt-2 space-y-2">{candidates.map((p) => <li key={p.passId}><button type="button" disabled={scanning} onClick={() => simulateScan(p)} className="flex w-full items-center gap-3 rounded-xl border border-line px-3 py-2 text-left hover:bg-forest/5"><QrCode code={passCode(p)} size={34} /><span className="min-w-0 flex-1"><b className="block truncate text-sm">{p.visitorName}</b><span className="text-xs text-muted">Apto. {index.unit.get(p.unitId)?.number} · {passCode(p)}</span></span><Badge tone={STATE_TONE[effectiveStatus(p, events, now)]}>{STATE_LABEL[effectiveStatus(p, events, now)]}</Badge></button></li>)}</ul>
            {candidates.length === 0 && <p className="mt-2 text-sm text-muted">No hay pases vigentes. Crea uno desde el rol de residente.</p>}
          </Card>
        ) : (
          <Card className="p-5">
            <label className="text-[13px] font-semibold">Código, visitante o número de apartamento<Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Ej. RM-00A1F2, Mario, 704" className="mt-1.5" data-testid="manual-code" /></label>
            <ul className="mt-3 space-y-2">{found.map((p) => { const st = effectiveStatus(p, events, now); return <li key={p.passId} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2"><span className="min-w-0 flex-1"><b className="block truncate text-sm">{p.visitorName}</b><span className="text-xs text-muted">Apto. {index.unit.get(p.unitId)?.number} · {passCode(p)} · {PASS_KIND_LABEL[p.kind]}</span></span><Badge tone={STATE_TONE[st]}>{STATE_LABEL[st]}</Badge><Button size="sm" onClick={() => run(p)} data-testid="manual-register">{st === 'dentro' ? 'Salida' : 'Validar'}</Button></li>; })}</ul>
            {code && found.length === 0 && <EmptyState title="Sin resultados" text="Verifica el código o busca por nombre o apartamento." />}
          </Card>
        )}
      </div>
      <div className="space-y-4">
        {last && (
          <Card className={cx('p-5', last.ok ? 'border-sage bg-sage-soft' : 'border-terracotta bg-terracotta-soft')} data-testid="scan-result" aria-live="polite">
            <div className="flex items-center gap-3">{last.ok ? <ShieldCheck size={30} className="text-sage-ink" /> : <ShieldX size={30} className="text-terracotta-ink" />}<div><div className="font-heading text-xl font-extrabold">{last.ok ? 'Pase válido' : 'Pase no válido'}</div><div className="text-sm">{last.text}</div></div></div>
            {last.pass && <div className="mt-2 text-sm text-muted">{last.pass.visitorName} · Apto. {index.unit.get(last.pass.unitId)?.number} · {passCode(last.pass)}</div>}
          </Card>
        )}
        <Card className="p-5">
          <h3 className="font-heading text-lg font-bold">Bitácora de accesos</h3>
          <ul className="mt-3 divide-y divide-line">{log.map((e) => { const p = passes.find((x) => x.passId === e.passId); const Icon = e.eventType === 'entrada' ? LogIn : e.eventType === 'salida' ? LogOut : Ban; return <li key={e.eventId} className="flex items-center gap-3 py-2.5 text-sm"><Icon size={16} className={e.eventType === 'denegado' ? 'text-terracotta' : 'text-sage-ink'} /><span className="min-w-0 flex-1"><b className="block truncate">{p?.visitorName ?? e.passId}</b><span className="text-xs text-muted">{e.eventType === 'denegado' ? e.note ?? 'Acceso denegado' : `${e.eventType === 'entrada' ? 'Entrada' : 'Salida'}${e.usedParking ? ' · usa parqueo' : ''}`}</span></span><span className="text-xs text-muted">{dateTimeEs(e.eventTime)}</span></li>; })}</ul>
        </Card>
        <Notice>La app no conecta sistemas de acceso físico. Los pases expirados o revocados nunca se validan y quedan registrados como acceso denegado.</Notice>
      </div>
    </div>
  );
}
export { report };
