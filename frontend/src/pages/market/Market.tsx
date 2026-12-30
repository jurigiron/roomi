import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Heart, Search, ShoppingCart, Star, Truck, Wrench } from 'lucide-react';
import { Illustration } from '@/components/svg';
import { Badge, Button, Card, Checkbox, EmptyState, Field, Input, KV, Notice, PageHeader, Section, Segmented, Select, cx, report, toast } from '@/components/ui';
import { CompatBadge, COMPAT_ICON, COMPAT_TONE, ProductCard } from '@/features/commerce/parts';
import { availableInProject, checkCompat, COMPAT_LABEL, priceFor, PRIORITY_LABEL, recommend, STYLE_LABEL, STYLES } from '@/domain/commerce';
import { gtq } from '@/domain/format';
import { can } from '@/domain/roles';
import type { Preferences } from '@/domain/types';
import { NONE } from '@/lib/stable';
import { useApp } from '@/stores/appStore';
import { useSeed, useSession } from '@/stores/hooks';

const CATS = ['todas', 'electrodomésticos', 'calentadores', 'muebles', 'cortinas', 'iluminación', 'decoración'];
const CAT_LABEL: Record<string, string> = { todas: 'Todas', electrodomésticos: 'Electrodomésticos', calentadores: 'Calentadores', muebles: 'Muebles', cortinas: 'Cortinas', 'iluminación': 'Iluminación', 'decoración': 'Decoración' };

export function useSupplierName() {
  const seed = useSeed();
  const m = useMemo(() => new Map(seed.commerce.suppliers.map((x) => [x.supplierId, x.name])), [seed]);
  return (id: string) => m.get(id) ?? id;
}

export function Catalogo() {
  const s = useSession();
  const products = useApp((x) => x.products);
  const offers = useApp((x) => x.offers);
  const name = useSupplierName();
  const seed = useSeed();
  const [cat, setCat] = useState('todas');
  const [q, setQ] = useState('');
  const [sup, setSup] = useState('todos');
  const [only, setOnly] = useState(false);
  const [sort, setSort] = useState<'relevancia' | 'precio-asc' | 'precio-desc' | 'valoracion'>('relevancia');
  const [max, setMax] = useState(12000);
  const list = useMemo(() => {
    let l = products.filter((p) => availableInProject(p, s.projectId, offers));
    if (cat !== 'todas') l = l.filter((p) => p.category === cat);
    if (sup !== 'todos') l = l.filter((p) => p.supplierId === sup);
    if (q) l = l.filter((p) => `${p.name} ${p.subcategory}`.toLowerCase().includes(q.toLowerCase()));
    l = l.filter((p) => p.priceGtq <= max);
    if (only && s.type) l = l.filter((p) => checkCompat(p, s.type!).state !== 'incompatible');
    const priceOf = (p: typeof l[number]) => priceFor(p, s.projectId, offers).unitPrice;
    return [...l].sort((a, b) => sort === 'precio-asc' ? priceOf(a) - priceOf(b) : sort === 'precio-desc' ? priceOf(b) - priceOf(a) : sort === 'valoracion' ? b.rating - a.rating : 0);
  }, [products, offers, s.projectId, s.type, cat, sup, q, only, sort, max]);
  const sups = seed.commerce.suppliers.filter((x) => offers.some((o) => o.supplierId === x.supplierId && o.projectId === s.projectId));
  return (
    <>
      <PageHeader eyebrow="ROOMI Market · Función 06" title="Hecho para tu espacio" subtitle={`Catálogo de proveedores de ${s.project.name}. Precios y fichas confirmados por el proveedor. ${s.type ? `Compatibilidad calculada con tu ${s.type.name} de ${s.type.areaM2} m².` : ''}`} />
      <div className="mb-5 flex flex-wrap items-center gap-2" role="tablist" aria-label="Categorías">{CATS.map((c) => <button key={c} role="tab" aria-selected={cat === c} onClick={() => setCat(c)} className={cx('rounded-full px-4 py-2 text-sm font-semibold transition-colors', cat === c ? 'bg-forest text-ivory' : 'bg-forest/8 hover:bg-forest/12')}>{CAT_LABEL[c]}</button>)}</div>
      <Card className="mb-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto] lg:items-end">
        <label className="relative block text-[13px] font-semibold">Buscar<Search size={15} className="absolute bottom-3 left-3 text-muted" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Refrigeradora, sofá, cortina…" className="mt-1 !pl-9" /></label>
        <label className="text-[13px] font-semibold">Proveedor<Select className="mt-1" value={sup} onChange={(e) => setSup(e.target.value)}><option value="todos">Todos</option>{sups.map((x) => <option key={x.supplierId} value={x.supplierId}>{x.name}</option>)}</Select></label>
        <label className="text-[13px] font-semibold">Ordenar<Select className="mt-1" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}><option value="relevancia">Relevancia</option><option value="precio-asc">Precio: menor a mayor</option><option value="precio-desc">Precio: mayor a menor</option><option value="valoracion">Mejor valorados</option></Select></label>
        <label className="text-[13px] font-semibold">Hasta {gtq(max)}<input type="range" min={500} max={12000} step={500} value={max} onChange={(e) => setMax(Number(e.target.value))} className="mt-3 w-full accent-[var(--roomi-forest)]" aria-label="Precio máximo" /></label>
        {s.type && <Checkbox checked={only} onChange={setOnly} label="Solo compatibles" />}
      </Card>
      <p className="mb-3 text-sm text-muted" aria-live="polite">{list.length} productos</p>
      {list.length === 0 ? <EmptyState icon={<Search />} title="No encontramos productos" text="Prueba con otra categoría o ajusta los filtros." /> : <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4" data-testid="catalog-grid">{list.map((p) => <ProductCard key={p.productId} p={p} supplierName={name(p.supplierId)} />)}</div>}
    </>
  );
}

export function Producto() {
  const { id } = useParams();
  const s = useSession();
  const products = useApp((x) => x.products);
  const offers = useApp((x) => x.offers);
  const groupBuys = useApp((x) => x.groupBuys);
  const seed = useSeed();
  const add = useApp((x) => x.addToCart);
  const fav = useApp((x) => (id ? (x.favorites[s.actor.key] ?? NONE).includes(id) : false));
  const toggle = useApp((x) => x.toggleFavorite);
  const [qty, setQty] = useState(1);
  const p = products.find((x) => x.productId === id);
  if (!p) return <Card className="p-8 text-center">Producto no encontrado. <Link to="/market" className="font-bold underline">Volver al catálogo</Link></Card>;
  const sup = seed.commerce.suppliers.find((x) => x.supplierId === p.supplierId)!;
  const gb = groupBuys.find((g) => g.productId === p.productId && g.projectId === s.projectId);
  const pr = priceFor(p, s.projectId, offers);
  const sp = offers.find((o) => o.supplierId === p.supplierId && o.projectId === s.projectId);
  const compat = s.type ? checkCompat(p, s.type) : null;
  const svc = p.serviceCode ? seed.catalog.services.find((x) => x.serviceCode === p.serviceCode) : null;
  const canShop = can(s.roleId, 'shop');
  return (
    <>
      <Link to="/market" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-forest"><ArrowLeft size={16} /> Catálogo</Link>
      <div className="grid gap-8 lg:grid-cols-2">
        <Illustration motif={p.imageMotif} tone="sand" className="aspect-[4/3] w-full rounded-3xl" />
        <div className="space-y-5">
          <div><div className="eyebrow">{p.category} · {sup.name}</div><h1 className="mt-1 text-3xl font-extrabold leading-tight">{p.name}</h1><div className="mt-1 flex items-center gap-2 text-sm text-muted"><Star size={14} className="fill-sand text-sand" />{p.rating.toFixed(1)} · garantía {p.warrantyMonths} meses</div></div>
          <div><div className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><span className="font-heading text-4xl font-extrabold num">{gtq(pr.unitPrice)}</span>{pr.offerPct > 0 && <><span className="text-lg text-muted line-through num">{gtq(p.priceGtq)}</span><Badge tone="terracotta">−{pr.offerPct}%</Badge>{sp?.offerLabel && <span className="w-full text-xs text-muted">{sp.offerLabel}</span>}</>}</div><p className="mt-1 text-xs text-muted">Precio y ficha confirmados por el proveedor. Compra simulada: no se procesa dinero real.</p></div>
          {compat && (
            <Card className="p-4" data-testid="compat-card"><div className="flex flex-wrap items-center justify-between gap-2"><b className="font-heading">Compatibilidad con tu apartamento</b><Badge tone={COMPAT_TONE[compat.state]}>{COMPAT_LABEL[compat.state]}</Badge></div>
              <ul className="mt-3 space-y-2">{compat.checks.map((c) => { const I = c.ok === true ? Check : c.ok === false ? COMPAT_ICON.incompatible : COMPAT_ICON.faltan_datos; return <li key={c.label} className="flex gap-2.5 text-sm"><I size={16} className={cx('mt-0.5 shrink-0', c.ok === true ? 'text-sage-ink' : c.ok === false ? 'text-terracotta' : 'text-muted')} /><span><b>{c.label}.</b> <span className="text-muted">{c.detail}</span></span></li>; })}</ul>
              <p className="mt-3 text-xs text-muted">Valida las dimensiones antes de comprar. Regla basada en las medidas de la tipología, no solo en el metraje.</p></Card>
          )}
          <div className="flex flex-wrap items-center gap-3"><div className="inline-flex items-center rounded-full border border-forest/25"><button aria-label="Menos" className="size-10 text-lg" onClick={() => setQty(Math.max(1, qty - 1))}>−</button><span className="w-8 text-center font-bold num" aria-live="polite">{qty}</span><button aria-label="Más" className="size-10 text-lg" onClick={() => setQty(Math.min(p.stock || 1, qty + 1))}>+</button></div>
            <Button size="lg" disabled={!canShop || p.stock <= 0} onClick={() => report(add(p.productId, qty), 'Agregado al carrito.')} data-testid="add-to-cart"><ShoppingCart size={18} /> {p.stock > 0 ? 'Agregar al carrito' : 'Agotado'}</Button>
            <Button size="lg" variant="secondary" disabled={!canShop} aria-pressed={fav} onClick={() => toggle(p.productId)}><Heart size={18} className={fav ? 'fill-terracotta text-terracotta' : ''} />{fav ? 'En favoritos' : 'Favorito'}</Button></div>
          {!canShop && <p className="text-xs text-muted">Tu rol no compra en el catálogo. Cambia a un rol residente para comprar.</p>}
          {gb && <Notice tone="good" title="Compra colectiva abierta">{gb.currentParticipants} de {gb.minParticipants} vecinos. Al completarse, {gb.discountPct}% de descuento. <Link to="/market/colectivas" className="font-bold underline">Ver compra colectiva</Link></Notice>}
          {svc && <Card className="flex items-start gap-3 p-4"><Wrench size={18} className="mt-0.5 text-sage-ink" /><div className="flex-1 text-sm"><b>Instalación con técnicos ROOMI</b><div className="text-muted">{svc.name} · desde {gtq(svc.basePriceGtq)} · {svc.durationHours} h · garantía {svc.warrantyDays} días</div><Link to={`/services?servicio=${svc.serviceCode}&producto=${p.productId}`} className="mt-1 inline-block font-bold underline">Reservar instalación</Link></div></Card>}
        </div>
      </div>
      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <Section eyebrow="Ficha técnica" title="Especificaciones"><Card className="px-5 py-2"><KV k="Ancho × alto × fondo" v={`${p.widthCm} × ${p.heightCm} × ${p.depthCm} cm`} />{p.powerW > 0 && <KV k="Potencia" v={`${p.powerW} W · ${p.voltage} V`} />}{p.fuel !== 'na' && <KV k="Combustible" v={p.fuel === 'gas' ? 'Gas' : 'Eléctrico'} />}{p.energyClass && <KV k="Clase energética" v={p.energyClass} />}<KV k="Estilo" v={STYLE_LABEL[p.style] ?? p.style} /><KV k="Existencias" v={`${p.stock} unidades`} /></Card></Section>
        <Section eyebrow="Condiciones comerciales" title={sup.name}><Card className="px-5 py-2"><KV k="Entrega" v={<span className="inline-flex items-center gap-1.5"><Truck size={14} />{sup.deliveryDays} días hábiles</span>} /><KV k="Pago" v={sup.paymentTerms} /><KV k="Garantía del proveedor" v={`${sup.warrantyMonths} meses`} /><KV k="Comisión ROOMI por venta" v={`${sp?.commissionPct ?? sup.commissionPct}% (acuerdo con el proveedor)`} /><KV k="Ciudad" v={sup.city} /></Card><Link to={`/market/proveedores/${sup.supplierId}`} className="mt-2 inline-block text-sm font-bold underline">Ver perfil del proveedor</Link></Section>
      </div>
    </>
  );
}

export function Recomendaciones() {
  const s = useSession();
  const products = useApp((x) => x.products);
  const offers = useApp((x) => x.offers);
  const groupBuys = useApp((x) => x.groupBuys);
  const stored = useApp((x) => x.preferences[s.actor.key]);
  const setPrefs = useApp((x) => x.setPreferences);
  const add = useApp((x) => x.addToCart);
  const name = useSupplierName();
  const prefs: Preferences = stored ?? { style: 'calido', budget: 6000, priorities: ['cocina', 'sala'] };
  const [showBad, setShowBad] = useState(false);
  const [filter, setFilter] = useState<'todas' | 'compatible' | 'observaciones'>('todas');
  const recs = useMemo(() => (s.type ? recommend(products, s.type, s.projectId, prefs, offers, groupBuys, { includeIncompatible: showBad }) : []), [products, s.type, s.projectId, prefs.style, prefs.budget, prefs.priorities.join(), offers, groupBuys, showBad]); // eslint-disable-line
  if (!s.type || !s.unit) return <EmptyState title="Selecciona un apartamento" text="Las recomendaciones usan las medidas reales de tu tipología." />;
  const shown = recs.filter((r) => filter === 'todas' || r.compat.state === filter || (showBad && r.compat.state === 'incompatible')).slice(0, 18);
  return (
    <>
      <PageHeader eyebrow="Recomendaciones basadas en reglas" title="Recomendar por apartamento, no al azar" subtitle={`Ficha de tu unidad: ${s.type.name} · ${s.type.areaM2} m² · nicho de cocina ${s.type.kitchenNicheWCm}×${s.type.kitchenNicheHCm} cm · muro de sala ${s.type.livingWallCm} cm · cielo ${s.type.ceilingCm} cm.`} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,20rem)_1fr]">
        <Card className="h-fit space-y-4 p-5 lg:sticky lg:top-36">
          <div className="eyebrow">Tus preferencias</div>
          <Field label="Estilo"><div className="flex flex-wrap gap-2">{STYLES.map((st) => <button key={st} type="button" aria-pressed={prefs.style === st} onClick={() => setPrefs({ ...prefs, style: st })} className={cx('rounded-full px-3.5 py-1.5 text-sm font-semibold', prefs.style === st ? 'bg-forest text-ivory' : 'bg-forest/8')}>{STYLE_LABEL[st]}</button>)}</div></Field>
          <Field label={`Presupuesto por artículo: ${gtq(prefs.budget)}`}><input type="range" min={500} max={12000} step={250} value={prefs.budget} onChange={(e) => setPrefs({ ...prefs, budget: Number(e.target.value) })} className="w-full accent-[var(--roomi-forest)]" aria-label="Presupuesto" /></Field>
          <Field label="Prioridades"><div className="space-y-2">{Object.entries(PRIORITY_LABEL).map(([k, v]) => <Checkbox key={k} checked={prefs.priorities.includes(k)} onChange={(on) => setPrefs({ ...prefs, priorities: on ? [...prefs.priorities, k] : prefs.priorities.filter((x) => x !== k) })} label={v} />)}</div></Field>
          <Checkbox checked={showBad} onChange={setShowBad} label="Mostrar también los no compatibles" />
          <p className="text-xs text-muted">Primero reglas verificadas (medidas, ductos, voltaje, gas); después preferencias y presupuesto. Cada resultado explica por qué aparece.</p>
        </Card>
        <div className="space-y-4">
          <Segmented value={filter} onChange={setFilter} options={[{ value: 'todas', label: 'Todas', count: recs.length }, { value: 'compatible', label: 'Compatibles', count: recs.filter((r) => r.compat.state === 'compatible').length }, { value: 'observaciones', label: 'Con observaciones', count: recs.filter((r) => r.compat.state === 'observaciones').length }]} />
          {shown.map((r) => { const I = COMPAT_ICON[r.compat.state]; return (
            <Card key={r.product.productId} className={cx('flex gap-4 p-4', r.compat.state === 'incompatible' && 'opacity-80')} data-rec={r.product.productId} data-compat={r.compat.state}>
              <Link to={`/market/producto/${r.product.productId}`} className="hidden w-36 shrink-0 sm:block"><Illustration motif={r.product.imageMotif} tone="sand" className="aspect-[4/3] w-full rounded-xl" /></Link>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><Badge tone={COMPAT_TONE[r.compat.state]}><I size={11} />{COMPAT_LABEL[r.compat.state]}</Badge><span className="text-xs text-muted">Afinidad {Math.max(0, Math.min(100, r.score))}/100</span></div>
                <Link to={`/market/producto/${r.product.productId}`} className="font-heading mt-1 block text-lg font-bold leading-snug hover:underline">{r.product.name}</Link>
                <div className="text-xs text-muted">{name(r.product.supplierId)}</div>
                <ul className="mt-2 space-y-1 text-[13px]">{r.reasons.slice(0, 4).map((x) => <li key={x} className="flex gap-2"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-sage" /><span>{x}</span></li>)}</ul>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><div className="font-heading text-xl font-extrabold num">{gtq(r.unitPrice)}{r.offerPct > 0 && <span className="ml-2 text-xs font-bold text-terracotta-ink">−{r.offerPct}%</span>}</div>
                  <Button size="sm" disabled={r.compat.state === 'incompatible' || r.product.stock <= 0 || !can(s.roleId, 'shop')} onClick={() => { if (report(add(r.product.productId), 'Agregado al carrito.')) void 0; }}><ShoppingCart size={14} /> Agregar</Button></div>
              </div>
            </Card>); })}
          {shown.length === 0 && <EmptyState title="Sin resultados" text="Ajusta tus preferencias o activa «mostrar no compatibles»." />}
        </div>
      </div>
    </>
  );
}
