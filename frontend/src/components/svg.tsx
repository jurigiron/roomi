// Recursos vectoriales propios: anillo de progreso, foto ilustrativa de obra, código QR de demostración, ilustraciones de producto y amenidad.
import { useMemo } from 'react';
import { hash } from '@/domain/format';
import { qrMatrix } from '@/domain/access';

export function Ring({ value, size = 96, stroke = 10, planned, label, sub }: { value: number; size?: number; stroke?: number; planned?: number; label?: string; sub?: string }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const arc = (v: number) => c * (1 - Math.min(100, Math.max(0, v)) / 100);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label ?? 'Avance'} ${Math.round(value)}%`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--roomi-forest)" strokeOpacity=".1" strokeWidth={stroke} />
      {planned !== undefined && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--roomi-terracotta)" strokeWidth={stroke / 3} strokeDasharray={c} strokeDashoffset={arc(planned)} transform={`rotate(-90 ${size / 2} ${size / 2})`} opacity=".7" />}
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--roomi-forest)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={arc(value)} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: 'stroke-dashoffset .6s ease' }} />
      <text x="50%" y={sub ? '47%' : '53%'} textAnchor="middle" fontFamily="var(--font-heading)" fontWeight="800" fontSize={size * 0.26} fill="var(--roomi-forest)">{Math.round(value)}%</text>
      {sub && <text x="50%" y="66%" textAnchor="middle" fontSize={size * 0.11} fill="var(--roomi-muted)">{sub}</text>}
    </svg>
  );
}

/** Imagen ilustrativa generada (no es una fotografía real). Varía según la semilla. */
export function SitePhoto({ seed, caption, progress = 60, className }: { seed: string; caption?: string; progress?: number; className?: string }) {
  const h = hash(seed);
  const floors = 3 + (h % 4), cols = 3 + ((h >> 3) % 3);
  const tone = [['var(--roomi-sand)', 'var(--roomi-sand-soft)'], ['var(--roomi-sage-soft)', 'var(--roomi-ivory-deep)'], ['var(--roomi-terracotta-soft)', 'var(--roomi-sand-soft)']][h % 3];
  const done = Math.round((progress / 100) * floors);
  return (
    <figure className={className}>
      <svg viewBox="0 0 320 200" className="h-auto w-full rounded-2xl" role="img" aria-label={caption ?? 'Imagen ilustrativa de avance'}>
        <rect width="320" height="200" fill={tone[0]} />
        <rect y="150" width="320" height="50" fill="var(--roomi-coffee)" opacity=".28" />
        <circle cx={250 - (h % 60)} cy="42" r="20" fill={tone[1]} />
        <g transform="translate(70 18)">
          {Array.from({ length: floors }).map((_, f) => (
            <g key={f} transform={`translate(0 ${(floors - 1 - f) * 28 + 44})`}>
              <rect width={cols * 34} height="26" fill={f < done ? 'var(--roomi-ivory)' : 'none'} stroke="var(--roomi-forest)" strokeWidth="2" />
              {Array.from({ length: cols }).map((__, c) => <rect key={c} x={c * 34 + 8} y="6" width="18" height="14" fill={f < done ? 'var(--roomi-sage)' : 'none'} stroke="var(--roomi-forest)" strokeWidth="1.2" opacity={f < done ? 1 : 0.5} />)}
            </g>
          ))}
          {Array.from({ length: cols + 1 }).map((_, c) => <line key={c} x1={c * 34} x2={c * 34} y1="40" y2="150" stroke="var(--roomi-forest)" strokeWidth="1" strokeDasharray="3 4" opacity=".45" />)}
          <path d={`M-6 ${150 - floors * 28 + 40} h${cols * 34 + 12}`} stroke="var(--roomi-terracotta)" strokeWidth="3" />
        </g>
        <path d="M260 150 v-90 h28 M260 60 l-20 20" stroke="var(--roomi-forest)" strokeWidth="3" fill="none" />
      </svg>
      {caption && <figcaption className="mt-1.5 text-xs text-muted">{caption} · <span className="font-semibold">imagen ilustrativa</span></figcaption>}
    </figure>
  );
}

/** QR de demostración: patrón determinista que NO se puede escanear. */
export function QrCode({ code, size = 168, dim }: { code: string; size?: number; dim?: boolean }) {
  const m = useMemo(() => qrMatrix(code), [code]);
  const n = m.length;
  return (
    <div className="inline-block rounded-2xl bg-white p-3" style={{ opacity: dim ? 0.35 : 1 }}>
      <svg width={size} height={size} viewBox={`0 0 ${n} ${n}`} shapeRendering="crispEdges" role="img" aria-label={`Código QR de demostración ${code}`}>
        {m.flatMap((row, y) => row.map((v, x) => (v ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="var(--roomi-forest)" /> : null)))}
      </svg>
      <div className="mt-1 text-center text-[10px] font-bold tracking-widest text-muted">MUESTRA NO ESCANEABLE</div>
    </div>
  );
}

// ───── Ilustraciones de producto y amenidad (estilo plano, paleta de marca) ─────
const F = 'var(--roomi-forest)', S = 'var(--roomi-sage)', D = 'var(--roomi-sand)', T = 'var(--roomi-terracotta)', C = 'var(--roomi-coffee)', I = 'var(--roomi-ivory)', P = 'var(--roomi-paper)';
type Art = (k: string) => JSX.Element;
const ART: Record<string, Art> = {
  sofa: () => <g><rect x="40" y="90" width="140" height="44" rx="12" fill={S} /><rect x="30" y="70" width="28" height="64" rx="12" fill={F} /><rect x="162" y="70" width="28" height="64" rx="12" fill={F} /><rect x="50" y="56" width="120" height="44" rx="14" fill={D} /><rect x="48" y="132" width="8" height="12" fill={C} /><rect x="164" y="132" width="8" height="12" fill={C} /></g>,
  mesa: () => <g><rect x="40" y="76" width="140" height="14" rx="5" fill={C} /><rect x="54" y="90" width="10" height="56" fill={C} /><rect x="156" y="90" width="10" height="56" fill={C} /><circle cx="110" cy="62" r="12" fill={S} /></g>,
  cama: () => <g><rect x="34" y="96" width="152" height="36" rx="8" fill={D} /><rect x="30" y="64" width="14" height="76" rx="6" fill={C} /><rect x="44" y="82" width="142" height="22" rx="8" fill={I} stroke={F} strokeWidth="2" /><rect x="52" y="72" width="40" height="18" rx="8" fill={S} /></g>,
  escritorio: () => <g><rect x="36" y="82" width="148" height="12" rx="4" fill={C} /><rect x="46" y="94" width="8" height="50" fill={C} /><rect x="166" y="94" width="8" height="50" fill={C} /><rect x="80" y="52" width="60" height="30" rx="4" fill={F} /><rect x="104" y="82" width="12" height="0" /></g>,
  librero: () => <g><rect x="64" y="36" width="92" height="110" rx="4" fill={C} /><g fill={I}><rect x="72" y="46" width="76" height="22" /><rect x="72" y="76" width="76" height="22" /><rect x="72" y="106" width="76" height="30" /></g><g fill={S}><rect x="78" y="50" width="10" height="18" /><rect x="92" y="54" width="8" height="14" fill={T} /><rect x="104" y="80" width="14" height="18" fill={D} /></g></g>,
  silla: () => <g><rect x="74" y="40" width="72" height="50" rx="10" fill={S} /><rect x="70" y="92" width="80" height="14" rx="6" fill={F} /><rect x="76" y="106" width="8" height="40" fill={C} /><rect x="136" y="106" width="8" height="40" fill={C} /></g>,
  rack: () => <g><rect x="34" y="96" width="152" height="38" rx="6" fill={C} /><rect x="60" y="48" width="100" height="44" rx="4" fill={F} /><rect x="104" y="92" width="12" height="6" fill={F} /></g>,
  lampara: () => <g><path d="M80 90 L90 44 h40 l10 46 z" fill={D} /><rect x="107" y="90" width="6" height="46" fill={F} /><rect x="86" y="136" width="48" height="8" rx="4" fill={F} /></g>,
  panel: () => <g fill={I} stroke={F} strokeWidth="3"><rect x="50" y="60" width="50" height="50" rx="4" /><rect x="120" y="60" width="50" height="50" rx="4" /><rect x="85" y="116" width="50" height="30" rx="4" /></g>,
  tira: () => <g><path d="M30 120 C80 70 140 150 190 90" stroke={D} strokeWidth="10" fill="none" strokeLinecap="round" /><path d="M30 120 C80 70 140 150 190 90" stroke={I} strokeWidth="3" fill="none" strokeDasharray="2 10" strokeLinecap="round" /></g>,
  refri: () => <g><rect x="76" y="26" width="68" height="120" rx="8" fill={I} stroke={F} strokeWidth="3" /><line x1="76" x2="144" y1="68" y2="68" stroke={F} strokeWidth="3" /><rect x="84" y="40" width="4" height="18" rx="2" fill={F} /><rect x="84" y="82" width="4" height="26" rx="2" fill={F} /></g>,
  lavadora: () => <g><rect x="64" y="34" width="92" height="110" rx="8" fill={I} stroke={F} strokeWidth="3" /><circle cx="110" cy="98" r="30" fill="none" stroke={F} strokeWidth="3" /><circle cx="110" cy="98" r="20" fill={S} opacity=".6" /><circle cx="80" cy="50" r="4" fill={F} /><rect x="96" y="46" width="42" height="8" rx="3" fill={D} /></g>,
  micro: () => <g><rect x="40" y="62" width="140" height="70" rx="8" fill={F} /><rect x="52" y="74" width="80" height="46" rx="4" fill={S} opacity=".7" /><circle cx="154" cy="82" r="6" fill={D} /><circle cx="154" cy="104" r="6" fill={I} /></g>,
  estufa: () => <g><rect x="62" y="50" width="96" height="94" rx="6" fill={I} stroke={F} strokeWidth="3" /><rect x="72" y="86" width="76" height="48" rx="4" fill={F} /><g fill={F}><circle cx="86" cy="66" r="8" /><circle cx="134" cy="66" r="8" /></g></g>,
  tv: () => <g><rect x="34" y="46" width="152" height="86" rx="6" fill={F} /><rect x="42" y="54" width="136" height="70" rx="3" fill={S} opacity=".55" /><rect x="96" y="132" width="28" height="12" fill={F} /><rect x="80" y="144" width="60" height="6" rx="3" fill={F} /></g>,
  calentador: () => <g><rect x="78" y="26" width="64" height="104" rx="22" fill={I} stroke={F} strokeWidth="3" /><circle cx="110" cy="64" r="10" fill={T} /><rect x="94" y="130" width="8" height="18" fill={F} /><rect x="118" y="130" width="8" height="18" fill={F} /></g>,
  cortina: () => <g><rect x="34" y="34" width="152" height="6" rx="3" fill={F} /><path d="M40 40 q14 40 0 104 h40 q-14 -64 0 -104 z" fill={D} /><path d="M180 40 q-14 40 0 104 h-40 q14 -64 0 -104 z" fill={D} /><rect x="86" y="44" width="48" height="92" fill={S} opacity=".35" /></g>,
  roller: () => <g><rect x="50" y="34" width="120" height="14" rx="7" fill={F} /><rect x="56" y="48" width="108" height="72" fill={D} /><rect x="104" y="120" width="12" height="14" rx="3" fill={F} /></g>,
  espejo: () => <g><circle cx="110" cy="90" r="52" fill={S} opacity=".55" stroke={C} strokeWidth="8" /><path d="M84 70 l30 -14" stroke={I} strokeWidth="5" strokeLinecap="round" /></g>,
  cuadro: () => <g><rect x="38" y="52" width="44" height="64" fill={I} stroke={C} strokeWidth="4" /><rect x="88" y="42" width="44" height="84" fill={D} stroke={C} strokeWidth="4" /><rect x="138" y="52" width="44" height="64" fill={I} stroke={C} strokeWidth="4" /><circle cx="110" cy="76" r="10" fill={T} /></g>,
  alfombra: () => <g><rect x="30" y="86" width="160" height="50" rx="6" fill={T} opacity=".85" /><rect x="40" y="94" width="140" height="34" rx="3" fill="none" stroke={I} strokeWidth="2.5" strokeDasharray="6 5" /></g>,
  jarron: () => <g><path d="M92 56 h36 q18 22 6 56 q-4 26 -24 26 q-20 0 -24 -26 q-12 -34 6 -56 z" fill={D} stroke={C} strokeWidth="3" /><path d="M110 56 c-6 -22 -2 -34 12 -40 M110 56 c8 -18 20 -22 30 -16" stroke={S} strokeWidth="4" fill="none" strokeLinecap="round" /></g>,
  cojin: () => <g><rect x="52" y="60" width="64" height="64" rx="14" fill={T} /><rect x="96" y="76" width="64" height="58" rx="14" fill={S} /></g>,
  planta: () => <g><rect x="90" y="112" width="40" height="34" rx="6" fill={C} /><path d="M110 112 C100 80 76 76 66 52 M110 112 C110 76 112 56 110 34 M110 112 C122 84 144 76 154 54" stroke={S} strokeWidth="8" fill="none" strokeLinecap="round" /></g>,
  reloj: () => <g><circle cx="110" cy="90" r="46" fill={I} stroke={F} strokeWidth="5" /><path d="M110 90 V62 M110 90 l22 12" stroke={F} strokeWidth="4" strokeLinecap="round" /></g>,
  cajas: () => <g><rect x="40" y="80" width="80" height="58" fill={D} stroke={C} strokeWidth="3" /><rect x="100" y="52" width="76" height="86" fill={D} stroke={C} strokeWidth="3" /><path d="M40 98 h80 M100 70 h76" stroke={C} strokeWidth="3" /></g>,
  bici: () => <g fill="none" stroke={F} strokeWidth="5" strokeLinecap="round"><circle cx="64" cy="108" r="28" /><circle cx="156" cy="108" r="28" /><path d="M64 108 L96 66 h34 L156 108 M96 66 L112 108 h-48 M130 66 l-6 -14 h14" /></g>,
  cuna: () => <g><rect x="46" y="70" width="128" height="62" rx="6" fill={D} /><g stroke={C} strokeWidth="4"><path d="M62 70 v62 M86 70 v62 M110 70 v62 M134 70 v62 M158 70 v62" /></g><rect x="40" y="62" width="140" height="10" rx="4" fill={C} /></g>,
  default: () => <g><rect x="60" y="60" width="100" height="70" rx="10" fill={S} /><circle cx="110" cy="95" r="16" fill={I} /></g>,
  // amenidades
  gimnasio: () => <g fill={F}><rect x="30" y="76" width="16" height="48" rx="4" /><rect x="50" y="64" width="16" height="72" rx="4" /><rect x="174" y="76" width="16" height="48" rx="4" /><rect x="154" y="64" width="16" height="72" rx="4" /><rect x="66" y="96" width="88" height="8" fill={T} /></g>,
  piscina: () => <g><rect x="30" y="56" width="160" height="84" rx="14" fill={S} opacity=".35" stroke={F} strokeWidth="3" /><g stroke={F} strokeWidth="3" fill="none" strokeLinecap="round"><path d="M44 88 q12 -10 24 0 t24 0 t24 0 t24 0 t24 0" /><path d="M44 112 q12 -10 24 0 t24 0 t24 0 t24 0 t24 0" /></g></g>,
  rooftop: () => <g><rect x="30" y="110" width="160" height="30" fill={F} /><path d="M52 110 v-40 M92 110 v-40" stroke={C} strokeWidth="4" /><path d="M44 70 q18 -26 56 0" fill={D} stroke={C} strokeWidth="3" /><circle cx="152" cy="56" r="16" fill={D} /><rect x="130" y="92" width="44" height="6" fill={T} /></g>,
  salon: () => <g><rect x="40" y="48" width="140" height="88" rx="8" fill={I} stroke={F} strokeWidth="3" /><g fill={D}><circle cx="80" cy="96" r="12" /><circle cx="110" cy="96" r="12" /><circle cx="140" cy="96" r="12" /></g><path d="M40 70 h140" stroke={F} strokeWidth="3" /><path d="M70 48 v-14 M110 48 v-14 M150 48 v-14" stroke={T} strokeWidth="4" /></g>,
  coworking: () => <g><rect x="40" y="94" width="140" height="10" rx="4" fill={C} /><rect x="76" y="56" width="68" height="40" rx="4" fill={F} /><rect x="100" y="104" width="20" height="40" fill={C} /><circle cx="56" cy="76" r="8" fill={S} /></g>,
  infantil: () => <g><path d="M40 140 L90 60 l50 80 z" fill={D} stroke={C} strokeWidth="3" /><circle cx="160" cy="70" r="18" fill={T} /><path d="M160 88 v34 M146 104 h28" stroke={F} strokeWidth="4" strokeLinecap="round" /></g>,
};
export function Illustration({ motif, tone = 'sage', className }: { motif: string; tone?: 'sage' | 'sand' | 'terracotta' | 'ivory'; className?: string }) {
  const bg = { sage: 'var(--roomi-sage-soft)', sand: 'var(--roomi-sand-soft)', terracotta: 'var(--roomi-terracotta-soft)', ivory: 'var(--roomi-ivory-deep)' }[tone];
  const draw = ART[motif] ?? ART.default;
  return (
    <svg viewBox="0 0 220 170" className={className} role="img" aria-label={`Ilustración ${motif}`} preserveAspectRatio="xMidYMid slice">
      <rect width="220" height="170" fill={bg} />
      <ellipse cx="110" cy="150" rx="70" ry="7" fill={F} opacity=".1" />
      {draw(motif)}
    </svg>
  );
}
export const MOTIFS = Object.keys(ART).filter((k) => !['default', 'gimnasio', 'piscina', 'rooftop', 'salon', 'coworking', 'infantil'].includes(k));
export { P as _paper };
