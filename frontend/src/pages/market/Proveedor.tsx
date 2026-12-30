import { useMemo, useState } from 'react';
import { Plus, Save } from 'lucide-react';
import { Combo } from '@/components/charts';
import { Illustration, MOTIFS } from '@/components/svg';
import { Badge, Button, Card, DataTable, Field, Input, KV, Modal, Notice, PageHeader, Segmented, Select, Stat, Textarea, cx, report, toast } from '@/components/ui';
import { dateEs, gtq, monthLabel } from '@/domain/format';
import type { OrderStatus, Product } from '@/domain/types';
import { useApp } from '@/stores/appStore';
import { useIndex, useSeed, useSession } from '@/stores/hooks';

const NEXT: Partial<Record<OrderStatus, string>> = { confirmada: 'Preparar', preparando: 'Despachar', en_camino: 'Marcar entregada' };
const CATS = ['electrodomésticos', 'calentadores', 'muebles', 'cortinas', 'iluminación', 'decoración'];

export default function Proveedor() {
  const s = useSession();
  const seed = useSeed();
  const index = useIndex();
  const [supplierId, setSupplierId] = useState('S02');
  const supplier = seed.commerce.suppliers.find((x) => x.supplierId === supplierId)!;
  const allProducts = useApp((x) => x.products);
  const products = useMemo(() => allProducts.filter((p) => p.supplierId === supplierId), [allProducts, supplierId]);
  const orders = useApp((x) => x.orders);
  const lines = useApp((x) => x.orderLines);
  const allOffers = useApp((x) => x.offers);
  const offers = useMemo(() => allOffers.filter((o) => o.supplierId === supplierId), [allOffers, supplierId]);
  const save = useApp((x) => x.saveProduct);
  const advance = useApp((x) => x.advanceOrder);
  const setOffer = useApp((x) => x.setOffer);
  const [tab, setTab] = useState<'catalogo' | 'ordenes' | 'comisiones' | 'ofertas'>('catalogo');
  const [edit, setEdit] = useState<Partial<Product> | null>(null);
  const mine = useMemo(() => lines.filter((l) => l.supplierId === supplierId), [lines, supplierId]);
  const myOrders = useMemo(() => orders.filter((o) => mine.some((l) => l.orderId === o.orderId)).sort((a, b) => b.orderDate.localeCompare(a.orderDate)), [orders, mine]);
  const gmv = mine.reduce((a, l) => a + l.lineTotal, 0), com = mine.reduce((a, l) => a + l.commissionGtq, 0);
  const sessionLines = mine.filter((l) => orders.find((o) => o.orderId === l.orderId)?.simulated);
  const byMonth = useMemo(() => { const m = new Map<string, { gmv: number; com: number }>(); for (const l of mine) { const o = orders.find((x) => x.orderId === l.orderId); if (!o) continue; const k = o.orderDate.slice(0, 7); const e = m.get(k) ?? { gmv: 0, com: 0 }; e.gmv += l.lineTotal; e.com += l.commissionGtq; m.set(k, e); } return Array.from(m.entries()).sort().map(([k, v]) => ({ mes: monthLabel(k), 'Ventas atribuidas': Math.round(v.gmv), Comisión: Math.round(v.com) })); }, [mine, orders]);

  return (
    <>
      <PageHeader eyebrow="ROOMI Market · Función 04" title="Portal del proveedor" subtitle="Gestiona tu catálogo, atiende órdenes y consulta las comisiones atribuidas a ROOMI." actions={s.roleId === 'superadmin' ? <Select className="!w-56" value={supplierId} onChange={(e) => setSupplierId(e.target.value)} aria-label="Proveedor">{seed.commerce.suppliers.map((x) => <option key={x.supplierId} value={x.supplierId}>{x.name}</option>)}</Select> : <Badge tone="sage">{supplier.name}</Badge>} />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="Productos activos" value={products.filter((p) => p.active).length} hint={`${products.length} en catálogo`} /><Stat label="Ventas atribuidas" value={gtq(gmv)} hint={`${mine.length} líneas de orden`} /><Stat label="Comisión ROOMI" value={gtq(com)} hint="Ajustada por devoluciones" /><Stat label="Órdenes de esta sesión" value={sessionLines.length} hint={gtq(sessionLines.reduce((a, l) => a + l.commissionGtq, 0), 2) + ' en comisión simulada'} /></div>
      <div className="mb-4"><Segmented value={tab} onChange={setTab} options={[{ value: 'catalogo', label: 'Catálogo' }, { value: 'ordenes', label: 'Órdenes', count: myOrders.filter((o) => o.status !== 'entregada').length }, { value: 'comisiones', label: 'Comisiones' }, { value: 'ofertas', label: 'Ofertas por proyecto' }]} /></div>

      {tab === 'catalogo' && (<>
        <div className="mb-3 flex justify-end"><Button onClick={() => setEdit({ supplierId, category: supplier.categories.split('|')[0], name: '', priceGtq: 0, stock: 10, imageMotif: 'cojin', style: 'moderno', active: true })} data-testid="new-product"><Plus size={16} /> Nuevo producto</Button></div>
        <DataTable columns={[{ key: 'i', label: '' }, { key: 'n', label: 'Producto' }, { key: 'c', label: 'Categoría' }, { key: 'd', label: 'Medidas (cm)' }, { key: 'p', label: 'Precio', align: 'right' }, { key: 'st', label: 'Stock', align: 'right' }, { key: 'a', label: 'Estado' }, { key: 'x', label: '' }]}
          rows={products.map((p) => ({ i: <Illustration motif={p.imageMotif} tone="ivory" className="h-10 w-14 rounded-md" />, n: <b>{p.name}</b>, c: p.category, d: `${p.widthCm}×${p.heightCm}×${p.depthCm}`, p: gtq(p.priceGtq), st: p.stock, a: <Badge tone={p.active ? 'sage' : 'outline'}>{p.active ? 'Activo' : 'Pausado'}</Badge>, x: <Button size="sm" variant="secondary" onClick={() => setEdit(p)} data-edit={p.productId}>Editar</Button> }))} />
      </>)}

      {tab === 'ordenes' && (
        <div className="space-y-3">{myOrders.length === 0 && <Card className="p-8 text-center text-sm text-muted">Sin órdenes.</Card>}
          {myOrders.slice(0, 20).map((o) => { const ls = mine.filter((l) => l.orderId === o.orderId); const unit = index.unit.get(o.unitId); return (
            <Card key={o.orderId} className="p-4" data-order={o.orderId}><div className="flex flex-wrap items-center justify-between gap-3"><div><b className="font-heading">Orden {o.orderId.slice(-8)}</b> {o.simulated && <Badge tone="sand">Nueva · esta sesión</Badge>}<div className="text-xs text-muted">{dateEs(o.orderDate, { short: true })} · Apto. {unit?.number ?? '—'} · {index.project.get(o.projectId)?.name}</div></div><div className="flex items-center gap-2"><Badge tone={o.status === 'entregada' ? 'neutral' : 'sage'}>{o.status.replace('_', ' ')}</Badge>{NEXT[o.status] && <Button size="sm" onClick={() => { advance(o.orderId); toast.ok('Estado de la orden actualizado.'); }} data-testid="advance-order">{NEXT[o.status]}</Button>}</div></div>
              <ul className="mt-2 text-sm">{ls.map((l) => <li key={l.lineId} className="flex justify-between"><span>{l.qty} × {products.find((p) => p.productId === l.productId)?.name ?? l.productId}</span><span className="num">{gtq(l.lineTotal, 2)} <span className="text-xs text-muted">· comisión {gtq(l.commissionGtq, 2)} ({l.commissionPct}%)</span></span></li>)}</ul></Card>); })}</div>
      )}

      {tab === 'comisiones' && (
        <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          <Card className="p-5"><h3 className="font-heading font-bold">Ventas atribuidas y comisión por mes</h3><Combo data={byMonth} x="mes" bars={[{ key: 'Ventas atribuidas' }]} line={{ key: 'Comisión' }} format={(n) => `Q${Math.round(n / 1000)}k`} height={280} /></Card>
          <Card className="h-fit px-5 py-3"><KV k="Ventas atribuidas (GMV)" v={gtq(gmv)} /><KV k="Comisión ROOMI" v={gtq(com, 2)} /><KV k="Tasa efectiva" v={gmv ? `${((com / gmv) * 100).toFixed(1)}%` : '—'} /><KV k="Devoluciones" v={`${mine.reduce((a, l) => a + l.returnedQty, 0)} unid.`} /><KV k="Neto para el proveedor" v={gtq(gmv - com)} /><p className="mt-3 text-xs text-muted">ROOMI cobra comisión pactada por venta completada y atribuida; no registra como ingreso el valor total del producto.</p></Card>
        </div>
      )}

      {tab === 'ofertas' && (
        <Card className="divide-y divide-line">{offers.map((o) => (
          <div key={o.projectId} className="grid gap-3 p-4 sm:grid-cols-[1fr_8rem_1fr_auto] sm:items-end" data-offer={o.projectId}>
            <div><b>{index.project.get(o.projectId)?.name}</b><div className="text-xs text-muted">Comisión pactada {o.commissionPct}%</div></div>
            <OfferEditor key={`${o.projectId}-${o.offerPct}`} supplierId={supplierId} projectId={o.projectId} pct={o.offerPct} label={o.offerLabel ?? ''} onSave={setOffer} />
          </div>))}</Card>
      )}
      {tab === 'ofertas' && <div className="mt-4"><Notice>Las ofertas son configurables por proyecto y se reflejan al instante en el catálogo de los residentes.</Notice></div>}

      <Modal open={!!edit} onClose={() => setEdit(null)} wide title={edit?.productId ? 'Editar producto' : 'Nuevo producto'} footer={<><Button variant="ghost" onClick={() => setEdit(null)}>Cancelar</Button><Button onClick={() => { if (report(save(edit as Product), 'Producto guardado. Ya aparece en el catálogo.')) setEdit(null); }} data-testid="save-product"><Save size={15} /> Guardar</Button></>}>
        {edit && <div className="space-y-3">
          <Field label="Nombre"><Input value={edit.name ?? ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} data-testid="product-name" /></Field>
          <div className="grid gap-3 sm:grid-cols-3"><Field label="Categoría"><Select value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>{CATS.map((c) => <option key={c}>{c}</option>)}</Select></Field><Field label="Precio (Q)"><Input type="number" min={0} value={edit.priceGtq ?? 0} onChange={(e) => setEdit({ ...edit, priceGtq: Number(e.target.value) })} data-testid="product-price" /></Field><Field label="Existencias"><Input type="number" min={0} value={edit.stock ?? 0} onChange={(e) => setEdit({ ...edit, stock: Number(e.target.value) })} /></Field></div>
          <div className="grid gap-3 sm:grid-cols-3">{(['widthCm', 'heightCm', 'depthCm'] as const).map((k) => <Field key={k} label={`${{ widthCm: 'Ancho', heightCm: 'Alto', depthCm: 'Fondo' }[k]} (cm)`}><Input type="number" min={0} value={edit[k] ?? 0} onChange={(e) => setEdit({ ...edit, [k]: Number(e.target.value) })} /></Field>)}</div>
          <div className="grid gap-3 sm:grid-cols-2"><Field label="Ilustración"><Select value={edit.imageMotif} onChange={(e) => setEdit({ ...edit, imageMotif: e.target.value })}>{MOTIFS.map((m) => <option key={m}>{m}</option>)}</Select></Field><Field label="Estado"><Select value={edit.active ? '1' : '0'} onChange={(e) => setEdit({ ...edit, active: e.target.value === '1' })}><option value="1">Activo</option><option value="0">Pausado</option></Select></Field></div>
          <Field label="Descripción"><Textarea value={edit.description ?? ''} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
        </div>}
      </Modal>
    </>
  );
}
function OfferEditor({ supplierId, projectId, pct, label, onSave }: { supplierId: string; projectId: string; pct: number; label: string; onSave: (s: string, p: string, pct: number, label: string | null) => void }) {
  const [v, setV] = useState(pct);
  const [l, setL] = useState(label);
  return (<>
    <Field label="Descuento %"><Input type="number" min={0} max={30} value={v} onChange={(e) => setV(Math.max(0, Math.min(30, Number(e.target.value))))} aria-label="Descuento" /></Field>
    <Field label="Etiqueta"><Input value={l} onChange={(e) => setL(e.target.value)} placeholder="Ej. 10% para residentes" /></Field>
    <Button size="sm" disabled={v === pct && l === label} onClick={() => { onSave(supplierId, projectId, v, l || null); toast.ok('Oferta actualizada.'); }}>Guardar</Button>
  </>);
}
