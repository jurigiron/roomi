// Recursos oficiales de marca (SVG originales del kit). No se redibujan ni se deforman.
export function Logo({ inverse = false, height = 32, className }: { inverse?: boolean; height?: number; className?: string }) {
  return (
    <img
      src={`/brand/logos/ROOMI_Logotipo_${inverse ? 'Inverso' : 'Principal'}.svg`} alt="ROOMI" className={className}
      style={{ height, width: 'auto', aspectRatio: '392 / 122' }} draggable={false}
    />
  );
}
export function Isotipo({ variant = 'Principal', size = 32, className }: { variant?: 'Principal' | 'Inverso' | 'Monocromo_Bosque'; size?: number; className?: string }) {
  return <img src={`/brand/isotipos/ROOMI_Isotipo_${variant}.svg`} alt="" aria-hidden="true" className={className} style={{ height: size, width: 'auto', aspectRatio: '200 / 140' }} draggable={false} />;
}
