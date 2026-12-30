import { Link } from 'react-router-dom';
import { ArrowRight, BarChart3, Building2, ShoppingBag, Wrench, Home as HomeIcon } from 'lucide-react';
import { Isotipo, Logo } from '@/components/brand';
import { RolePicker } from '@/components/RolePicker';
import { DemoBadge } from '@/components/layout';
import { Toaster } from '@/components/ui';
import { LINE_INFO } from '@/domain/roles';
import type { ProductLine } from '@/domain/types';
import { useSession, useSeed } from '@/stores/hooks';

function Skyline() {
  return (
    <svg viewBox="0 0 520 300" className="h-auto w-full" role="img" aria-label="Ilustración de torres residenciales">
      <rect x="0" y="262" width="520" height="2" fill="var(--roomi-ivory)" opacity=".25" />
      {[{ x: 40, w: 110, h: 150, f: 7 }, { x: 170, w: 130, h: 232, f: 11 }, { x: 320, w: 100, h: 180, f: 8 }, { x: 436, w: 70, h: 120, f: 5 }].map((b, i) => (
        <g key={i} transform={`translate(${b.x} ${262 - b.h})`}>
          <rect width={b.w} height={b.h} fill={i === 1 ? 'var(--roomi-sage)' : 'var(--roomi-ivory)'} opacity={i === 1 ? 1 : 0.14} stroke="var(--roomi-ivory)" strokeOpacity=".35" />
          {Array.from({ length: b.f }).map((_, r) => Array.from({ length: Math.floor(b.w / 28) }).map((__, c) => (
            <rect key={`${r}-${c}`} x={10 + c * 28} y={10 + r * ((b.h - 20) / b.f)} width="16" height={(b.h - 20) / b.f - 8} rx="2" fill="var(--roomi-ivory)" opacity={((r * 7 + c * 3 + i) % 5 === 0) ? 0.95 : 0.3} />
          )))}
        </g>
      ))}
      <path d="M160 52 L235 6 L310 52" fill="none" stroke="var(--roomi-sand)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const LINE_ICON: Record<ProductLine, typeof HomeIcon> = { home: HomeIcon, pro: Building2, market: ShoppingBag, services: Wrench, intelligence: BarChart3 };

export default function Launcher() {
  const s = useSession();
  const seed = useSeed();
  return (
    <div className="min-h-dvh">
      <section className="relative overflow-hidden bg-forest text-ivory">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 pb-10 pt-6 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:pb-14">
          <div>
            <div className="flex items-center justify-between"><Logo inverse height={34} /><DemoBadge className="!bg-ivory/12 !text-ivory" /></div>
            <h1 className="font-heading mt-10 text-[44px] font-extrabold leading-[1.02] sm:text-[60px]">Tu compañero<br />de hogar.</h1>
            <p className="mt-4 max-w-md text-lg text-ivory/80">Desde tu mudanza, para todo lo que viene.</p>
            <p className="mt-6 max-w-lg text-[15px] text-ivory/70">ROOMI V0 es un prototipo funcional con datos sintéticos de Guatemala: tres proyectos, {seed.catalog.units.length} apartamentos y cinco experiencias conectadas por un mismo estado. Elige un rol para recorrerlas.</p>
            <div className="mt-6 flex flex-wrap gap-3"><Link to={s.role.home} className="inline-flex h-12 items-center gap-2 rounded-full bg-ivory px-6 font-semibold text-forest hover:bg-white" data-testid="continue">Continuar como {s.role.short.toLowerCase()} <ArrowRight size={18} /></Link></div>
          </div>
          <div className="hidden lg:block"><Skyline /></div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-5 py-10">
        <div className="mb-5"><div className="eyebrow">Acceso al prototipo</div><h2 className="font-heading mt-1 text-3xl font-extrabold">¿Con qué experiencia quieres empezar?</h2></div>
        <RolePicker />
      </section>
      <section className="border-t border-line bg-paper">
        <div className="mx-auto max-w-6xl px-5 py-10">
          <div className="eyebrow mb-4">Cinco líneas, una misma experiencia</div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {(Object.keys(LINE_INFO) as ProductLine[]).map((l) => { const I = LINE_ICON[l]; return (
              <div key={l} className="rounded-2xl border border-line p-4"><I size={20} className="text-sage-ink" /><div className="font-heading mt-3 font-bold">{LINE_INFO[l].label}</div><p className="mt-1 text-[13px] text-muted">{LINE_INFO[l].tagline}</p></div>
            ); })}
          </div>
          <div className="mt-8 flex items-center gap-3 text-xs text-muted"><Isotipo variant="Monocromo_Bosque" size={20} />Prototipo V0 · Semilla {seed.manifest.seed} · {seed.manifest.dataQuality.checks} controles de calidad de datos superados. Sin autenticación, pagos ni IA reales.</div>
        </div>
      </section>
      <Toaster />
    </div>
  );
}
