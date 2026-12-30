import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Minus, PackageCheck, Plus, Trash2, Users } from 'lucide-react';
import { Illustration } from '@/components/svg';
import { Badge, Button, Card, DataTable, EmptyState, KV, Notice, PageHeader, Progress, Section, Stat, cx, report, toast } from '@/components/ui';
import { ProductCard } from '@/features/commerce/parts';
import { cartTotals, priceFor } from '@/domain/commerce';
import { dateEs, diffDays, gtq } from '@/domain/format';
import { can } from '@/domain/roles';
import type { OrderStatus } from '@/domain/types';
import { NONE } from '@/lib/stable';
import { useApp } from '@/stores/appStore';
import { useNow, useSeed, useSession } from '@/stores/hooks';
import { useSupplierName } from './Market';

export function Proveedores() {
  const s = useSession();
  const seed = useSeed();
  const offers = useApp((x) => x.offers);
  const products = useApp((x) => x.products);
  const list = seed.commerce.suppliers.map((sp) => ({ sp, o: offers.find((o) => o.supplierId === sp.supplierId && o.projectId === s.projectId && o.active) })).filter((x) => x.o);
  return (
    <>
      <PageHeader eyebrow="ROOMI Market · Función 04" title="Proveedores de tu proyecto" subtitle={`Directorio de proveedores seleccionados para ${s.project.name}: cortinas, muebles, iluminación, electrodomésticos, calentadores y decoración.`} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {list.map(({ sp, o }) => (
          <Link key={sp.supplierId} to={`/market/proveedores/${sp.supplierId}`} className="group rounded-2xl border border-line bg-paper p-5 transition-colors hover:border-forest/40" data-supplier={sp.supplierId}>
            <div className="flex items-start justify-between gap-3"><div><b className="font-heading text-lg leading-tight">{sp.name}</b><div className="text-xs text-muted">{sp.city} · ★ {sp.rating.toFixed(1)}</div></div>{o!.offerPct > 0 && <Badge tone="terracotta">−{o!.offerPct}%</Badge>}</div>
            <p className="mt-2 text-sm text-muted">{sp.description}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">{sp.categories.split('|').map((c) => <Badge key={c} tone="sage">{c}</Badge>)}</div>
            <div className="-mx-1 mt-3 flex gap-1.5 overflow-hidden">{products.filter((p) => p.supplierId === sp.supplierId).slice(0, 4).map((p) => <Illustration key={p.productId} motif={p.imageMotif} tone="ivory" className="h-14 w-20 shrink-0 rounded-lg" />)}</div>
            <div className="mt-3 text-xs text-muted">Entrega {sp.deliveryDays} días · {sp.paymentTerms}</div>
          </Link>
        ))}
      </div>
    </>
  );
}
export function ProveedorPerfil() {
  const { id } = useParams();
  const s = useSession();
  const seed = useSeed();
  const products = useApp((x) => x.products);
  const offers = useApp((x) => x.offers);
  const sp = seed.commerce.suppliers.find((x) => x.supplierId === id);
  if (!sp) return <Card className="p-8">Proveedor no encontrado.</Card>;
  const o = offers.find((x) => x.supplierId === sp.supplierId && x.projectId === s.projectId);
  return (
    <>
      <Link to="/market/proveedores" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-forest"><ArrowLeft size={16} /> Proveedores</Link>
      <PageHeader eyebrow={sp.categories.split('|').join(' · ')} title={sp.name} subtitle={sp.description} />
      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        <Card className="h-fit px-5 py-3"><KV k="Ciudad" v={sp.city} /><KV k="Valoración" v={`★ ${sp.rating.toFixed(1)}`} /><KV k="Entrega" v={`${sp.deliveryDays} días hábiles`} /><KV k="Condiciones de pago" v={sp.paymentTerms} /><KV k="Garantía" v={`${sp.warrantyMonths} meses`} /><KV k="Comisión ROOMI" v={`${o?.commissionPct ?? sp.commissionPct}%`} /><KV k="Oferta en tu proyecto" v={o?.offerPct ? `${o.offerPct}%` : 'Sin oferta'} /><KV k="Contacto" v={<span className="text-xs">{sp.contactEmail}</span>} /></Card>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">{products.filter((p) => p.supplierId === sp.supplierId && p.active).map((p) => <ProductCard key={p.productId} p={p} supplierName={sp.name} />)}</div>
      </div>
    </>
  );
}

export function Colectivas() {
  const s = useSession();
  const now = useNow();
  const allGbs = useApp((x) => x.groupBuys);
  const gbs = useMemo(() => allGbs.filter((g) => g.projectId === s.projectId), [allGbs, s.projectId]);
  const joins = useApp((x) => x.groupBuyJoins);
  const join = useApp((x) => x.joinGroupBuy);
  const products = useApp((x) => x.products);
  const add = useApp((x) => x.addToCart);
  return (
    <>
      <PageHeader eyebrow="ROOMI Market · Función 06" title="Compras colectivas" subtitle="Agrupar la demanda del edificio para negociar descuentos y coordinar entregas. Sin vender perfiles personales." />
      <div className="grid gap-4 md:grid-cols-2">
        {gbs.map((g) => {
          const p = products.find((x) => x.productId === g.productId)!;
          const joined = (joins[g.groupbuyId] ?? []).includes(s.actor.key);
          const reached = g.currentParticipants >= g.minParticipants;
          return (
            <Card key={g.groupbuyId} className="flex gap-4 p-4" data-gb={g.groupbuyId}>
              <Illustration motif={p.imageMotif} tone="sand" className="hidden w-32 shrink-0 rounded-xl sm:block" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2"><Badge tone={reached ? 'sage' : 'sand'}>{reached ? 'Meta alcanzada' : 'Abierta'}</Badge><span className="text-xs text-muted">Cierra en {Math.max(0, diffDays(g.deadline, now))} días</span></div>
                <h3 className="font-heading mt-1 font-bold leading-snug">{p.name}</h3>
                <div className="mt-1 text-sm"><span className="font-heading text-xl font-extrabold num">{gtq(p.priceGtq * (1 - g.discountPct / 100))}</span> <span className="text-muted line-through num">{gtq(p.priceGtq)}</span> <Badge tone="terracotta">−{g.discountPct}%</Badge></div>
                <div className="mt-3"><Progress value={(g.currentParticipants / g.minParticipants) * 100} tone="sage" label="Participantes" /><div className="mt-1 flex justify-between text-xs text-muted"><span><Users size={12} className="mr-1 inline" />{g.currentParticipants} de {g.minParticipants} vecinos</span><span>{Math.max(0, g.minParticipants - g.currentParticipants)} faltan</span></div></div>
                <div className="mt-3 flex gap-2"><Button size="sm" disabled={joined || !can(s.roleId, 'shop')} onClick={() => report(join(g.groupbuyId), 'Te uniste a la compra colectiva.')} data-testid="join-gb">{joined ? <><Check size={14} /> Participas</> : 'Unirme'}</Button>{joined && reached && <Button size="sm" variant="secondary" onClick={() => report(add(p.productId, 1, g.groupbuyId), 'Agregado al carrito con precio colectivo.')}>Comprar con descuento</Button>}</div>
              </div>
            </Card>
          );
        })}
      </div>
      {gbs.length === 0 && <EmptyState title="No hay compras colectivas abiertas" />}
    </>
  );
}

export function Favoritos() {
  const s = useSession();
  const favs = useApp((x) => x.favorites[s.actor.key] ?? NONE);
  const products = useApp((x) => x.products);
  const name = useSupplierName();
  const list = products.filter((p) => favs.includes(p.productId));
  return (<><PageHeader eyebrow="ROOMI Market" title="Mis favoritos" subtitle="Productos que guardaste para decidir con calma." />{list.length === 0 ? <EmptyState title="Aún no tienes favoritos" text="Toca el corazón en un producto para guardarlo aquí." action={<Link to="/market"><Button>Ver catálogo</Button></Link>} /> : <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">{list.map((p) => <ProductCard key={p.productId} p={p} supplierName={name(p.supplierId)} />)}</div>}</>);
}

export function Carrito() {
  const s = useSession();
  const nav = useNavigate();
  const cart = useApp((x) => x.carts[s.actor.key] ?? NONE);
  const products = useApp((x) => x.products);
  const offers = useApp((x) => x.offers);
  const groupBuys = useApp((x) => x.groupBuys);
  const setQty = useApp((x) => x.setCartQty);
  const remove = useApp((x) => x.removeFromCart);
  const checkout = useApp((x) => x.checkout);
  const name = useSupplierName();
  const tot = useMemo(() => cartTotals(cart, products, s.projectId, offers, groupBuys), [cart, products, s.projectId, offers, groupBuys]);
  const [paid, setPaid] = useState(false);
  if (cart.length === 0) return <><PageHeader eyebrow="ROOMI Market" title="Tu carrito" /><EmptyState title="Tu carrito está vacío" text="Explora productos compatibles con tu apartamento." action={<div className="flex gap-2"><Link to="/market"><Button>Ver catálogo</Button></Link><Link to="/market/recomendaciones"><Button variant="secondary">Recomendaciones</Button></Link></div>} /></>;
  return (
    <>
      <PageHeader eyebrow="ROOMI Market · Checkout simulado" title="Tu carrito" subtitle="No se procesa dinero real. Al confirmar se crea una orden, se descuenta el stock y se registra la comisión de ROOMI." />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <Card className="divide-y divide-line">
          {tot.lines.map((l) => (
            <div key={l.product.productId} className="flex gap-4 p-4" data-cart-line={l.product.productId}>
              <Illustration motif={l.product.imageMotif} tone="sand" className="h-20 w-28 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1"><Link to={`/market/producto/${l.product.productId}`} className="font-heading font-bold hover:underline">{l.product.name}</Link><div className="text-xs text-muted">{name(l.product.supplierId)}{l.line.groupBuyId && ' · precio de compra colectiva'}</div>
                <div className="mt-2 flex items-center justify-between"><div className="inline-flex items-center rounded-full border border-forest/25"><button aria-label="Menos" className="size-8" onClick={() => setQty(l.product.productId, l.line.qty - 1)}><Minus size={14} className="mx-auto" /></button><span className="w-7 text-center text-sm font-bold num">{l.line.qty}</span><button aria-label="Más" className="size-8" onClick={() => setQty(l.product.productId, l.line.qty + 1)}><Plus size={14} className="mx-auto" /></button></div><b className="num">{gtq(l.total)}</b></div></div>
              <button aria-label={`Quitar ${l.product.name}`} onClick={() => remove(l.product.productId)} className="self-start rounded-full p-2 hover:bg-forest/8"><Trash2 size={16} /></button>
            </div>
          ))}
        </Card>
        <Card className="h-fit space-y-3 p-5">
          <div className="eyebrow">Resumen</div>
          <KV k="Subtotal" v={gtq(tot.subtotal, 2)} /><KV k="Envío" v="Lo coordina cada proveedor" /><KV k="Comisión ROOMI (informativa)" v={gtq(tot.commission, 2)} />
          <div className="flex items-baseline justify-between border-t border-line pt-3"><b>Total simulado</b><span className="font-heading text-2xl font-extrabold num">{gtq(tot.subtotal, 2)}</span></div>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} className="mt-1 accent-[var(--roomi-forest)]" data-testid="pay-consent" /><span>Entiendo que este checkout es una <b>simulación</b> y no se cobra ningún monto.</span></label>
          <Button size="lg" className="w-full" disabled={!paid || !can(s.roleId, 'shop')} onClick={() => { const r = checkout(); if (report(r, 'Compra simulada confirmada.')) nav('/market/ordenes'); }} data-testid="checkout">Confirmar compra simulada</Button>
          <p className="text-xs text-muted">ROOMI actúa como intermediario: cobra comisión pactada por venta completada y no registra el valor total del producto como ingreso.</p>
        </Card>
      </div>
    </>
  );
}

const ORDER_FLOW: OrderStatus[] = ['confirmada', 'preparando', 'en_camino', 'entregada'];
const ORDER_LABEL: Record<OrderStatus, string> = { confirmada: 'Confirmada', preparando: 'Preparando', en_camino: 'En camino', entregada: 'Entregada', devuelta: 'Devuelta' };
export function Ordenes() {
  const s = useSession();
  const orders = useApp((x) => x.orders);
  const lines = useApp((x) => x.orderLines);
  const products = useApp((x) => x.products);
  const mine = orders.filter((o) => o.unitId === s.unitId).sort((a, b) => b.orderDate.localeCompare(a.orderDate));
  const name = useSupplierName();
  return (
    <>
      <PageHeader eyebrow="ROOMI Market" title="Mis órdenes" subtitle="Seguimiento del pedido con cada proveedor." />
      {mine.length === 0 ? <EmptyState icon={<PackageCheck />} title="Todavía no tienes órdenes" action={<Link to="/market"><Button>Explorar catálogo</Button></Link>} /> : (
        <div className="space-y-4">{mine.map((o) => { const ls = lines.filter((l) => l.orderId === o.orderId); const step = ORDER_FLOW.indexOf(o.status); return (
          <Card key={o.orderId} className="p-5" data-order={o.orderId}>
            <div className="flex flex-wrap items-center justify-between gap-2"><div><b className="font-heading">Orden {o.orderId.slice(-8)}</b><div className="text-xs text-muted">{dateEs(o.orderDate)} {o.simulated && <Badge tone="sand" className="ml-1">Esta sesión</Badge>}</div></div><b className="num">{gtq(o.totalGtq, 2)}</b></div>
            <ol className="mt-4 grid grid-cols-4 gap-2 text-center text-xs">{ORDER_FLOW.map((st, i) => <li key={st}><span className={cx('mx-auto flex size-7 items-center justify-center rounded-full font-bold', i <= step ? 'bg-forest text-ivory' : 'bg-forest/10')}>{i <= step ? <Check size={14} /> : i + 1}</span><span className="mt-1 block font-semibold">{ORDER_LABEL[st]}</span></li>)}</ol>
            <ul className="mt-4 space-y-1 text-sm">{ls.map((l) => <li key={l.lineId} className="flex justify-between gap-3"><span className="truncate">{l.qty} × {products.find((p) => p.productId === l.productId)?.name} <span className="text-muted">· {name(l.supplierId)}</span></span><span className="num">{gtq(l.lineTotal, 2)}</span></li>)}</ul>
          </Card>); })}</div>
      )}
    </>
  );
}
export { Stat, DataTable, Notice, Section, toast, priceFor };
