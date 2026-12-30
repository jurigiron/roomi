import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Check, Heart, ShoppingCart, TriangleAlert, X, CircleHelp } from 'lucide-react';
import { Illustration } from '@/components/svg';
import { Badge, Button, cx, report, toast, type Tone } from '@/components/ui';
import { checkCompat, COMPAT_LABEL, priceFor, type Compat } from '@/domain/commerce';
import { gtq } from '@/domain/format';
import { can } from '@/domain/roles';
import type { Product } from '@/domain/types';
import { NONE } from '@/lib/stable';
import { useApp } from '@/stores/appStore';
import { useSession } from '@/stores/hooks';

export const COMPAT_TONE: Record<Compat, Tone> = { compatible: 'sage', observaciones: 'sand', incompatible: 'terracotta', faltan_datos: 'neutral' };
export const COMPAT_ICON = { compatible: Check, observaciones: TriangleAlert, incompatible: X, faltan_datos: CircleHelp };
const TONE_BY_CAT: Record<string, 'sage' | 'sand' | 'terracotta' | 'ivory'> = { cortinas: 'sand', muebles: 'ivory', 'iluminación': 'sand', electrodomésticos: 'sage', calentadores: 'terracotta', 'decoración': 'ivory' };

export function CompatBadge({ product }: { product: Product }) {
  const s = useSession();
  const c = useMemo(() => (s.type ? checkCompat(product, s.type) : null), [product, s.type]);
  if (!c) return null;
  const I = COMPAT_ICON[c.state];
  return <Badge tone={COMPAT_TONE[c.state]}><I size={11} />{COMPAT_LABEL[c.state]}</Badge>;
}

export function ProductCard({ p, supplierName }: { p: Product; supplierName: string }) {
  const s = useSession();
  const offers = useApp((x) => x.offers);
  const fav = useApp((x) => (x.favorites[s.actor.key] ?? NONE).includes(p.productId));
  const toggle = useApp((x) => x.toggleFavorite);
  const add = useApp((x) => x.addToCart);
  const pr = priceFor(p, s.projectId, offers);
  const canShop = can(s.roleId, 'shop');
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-paper transition-colors hover:border-forest/40" data-product={p.productId}>
      <Link to={`/market/producto/${p.productId}`} className="block"><Illustration motif={p.imageMotif} tone={TONE_BY_CAT[p.category] ?? 'sage'} className="aspect-[4/3] w-full" /></Link>
      {canShop && <button type="button" aria-label={fav ? 'Quitar de favoritos' : 'Agregar a favoritos'} aria-pressed={fav} onClick={() => toggle(p.productId)} className="absolute right-2.5 top-2.5 flex size-9 items-center justify-center rounded-full bg-ivory/90 hover:bg-white"><Heart size={17} className={fav ? 'fill-terracotta text-terracotta' : ''} /></button>}
      {pr.offerPct > 0 && <span className="absolute left-2.5 top-2.5 rounded-full bg-terracotta px-2.5 py-1 text-[11px] font-bold text-white">−{pr.offerPct}%</span>}
      <div className="flex flex-1 flex-col gap-2 p-3.5">
        <div className="flex flex-wrap gap-1.5"><CompatBadge product={p} />{p.stock <= 0 && <Badge tone="outline">Agotado</Badge>}</div>
        <Link to={`/market/producto/${p.productId}`} className="font-heading text-[15px] font-bold leading-snug hover:underline">{p.name}</Link>
        <div className="text-xs text-muted">{supplierName} · ★ {p.rating.toFixed(1)}</div>
        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <div><div className="font-heading text-lg font-extrabold num">{gtq(pr.unitPrice)}</div>{pr.offerPct > 0 && <div className="text-xs text-muted line-through num">{gtq(p.priceGtq)}</div>}</div>
          <Button size="sm" disabled={!canShop || p.stock <= 0} onClick={() => { if (report(add(p.productId, 1))) toast.ok(`${p.name} agregado al carrito.`); }} aria-label={`Agregar ${p.name} al carrito`} data-testid="add-to-cart"><ShoppingCart size={14} /> Agregar</Button>
        </div>
      </div>
    </article>
  );
}
export { cx };
