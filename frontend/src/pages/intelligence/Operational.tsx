import { useMemo, useState } from 'react';
import { Bars, ChartCard, Combo, Donut, Funnel, Heatmap, LegendList, Lines } from '@/components/charts';
import { Badge, Card, DataTable, Notice, Segmented, Stat } from '@/components/ui';
import { applyFilter, constructionInsights, groupSum, months, num, pivot, qualityInsights, ratio, serviceInsights, str, sum, supplierInsights } from '@/domain/analytics';
import { gtq, gtqShort, monthLabel, ratioPct } from '@/domain/format';
import { isOpen } from '@/domain/incidents';
import { CsvButton, defaultFilter, Denominator, FilterBar, Hero, Insights, Loading, useCubes } from '@/features/intelligence/kit';
import { useApp } from '@/stores/appStore';
import { useIndex, useSeed } from '@/stores/hooks';

const WD = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

export function Residentes() {
  const d = useCubes(['residents', 'amenities', 'services', 'units']);
  const [f, setF] = useState(defaultFilter(['2026-01', '2026-12']));
  const data = useMemo(() => { if (!d) return null; return { res: applyFilter(d.residents, f), am: applyFilter(d.amenities, f), sv: applyFilter(d.services, f), units: applyFilter(d.units, f) }; }, [d, f]);
  if (!data) return <Loading />;
  const { res, am, sv, units } = data;
  const total = sum(res, 'residents');
  const owners = sum(res.filter((r) => str(r.tenure) === 'propietario'), 'residents');
  const moved = res.filter((r) => r.movedIn);
  const satN = sum(res, 'satisfactionN'), satSum = sum(res, 'satisfactionSum');
  const delivered = units.filter((u) => str(u.deliveryStatus) === 'entregada');
  const occupied = delivered.filter((u) => str(u.occupancyStatus) === 'ocupada').length;
  const adoption = ratio(sum(moved.filter((r) => r.appActive), 'residents'), sum(moved, 'residents'));
  const pref = groupSum(res, 'preferredAmenity', ['residents']).map((x) => ({ name: x.key, value: num(x.residents) })).sort((a, b) => b.value - a.value);
  const usage = groupSum(am, 'amenity', ['bookings', 'completed', 'cancelled', 'noShow']).map((x) => ({ amenidad: x.key, Completadas: num(x.completed), Canceladas: num(x.cancelled), 'No asistió': num(x.noShow) })).sort((a, b) => b.Completadas - a.Completadas);
  const heat = pivot(am, 'amenity', 'isoWeekday', 'bookings', usage.map((u) => u.amenidad), ['1', '2', '3', '4', '5', '6', '7']);
  const demand = groupSum(sv, 'subcategory', ['orders']).map((x) => ({ categoría: x.key, Órdenes: num(x.orders) })).sort((a, b) => b.Órdenes - a.Órdenes);
  const satBy = ['propietario', 'inquilino'].map((t) => { const r = res.filter((x) => str(x.tenure) === t); return { tenencia: t === 'propietario' ? 'Propietarios' : 'Inquilinos', Satisfacción: sum(r, 'satisfactionN') ? +(sum(r, 'satisfactionSum') / sum(r, 'satisfactionN')).toFixed(2) : 0 }; });
  const traits = [['Mascotas', 'hasPet'], ['Trabajo desde casa', 'worksFromHome'], ['Vehículo propio', 'hasVehicle']].map(([label, k]) => ({ rasgo: label, '% de residentes': total ? +((sum(res.filter((r) => r[k]), 'residents') / total) * 100).toFixed(1) : 0 }));
  return (
    <>
      <Hero eyebrow="ROOMI Intelligence · Residentes" title="Cómo se habita el edificio" subtitle="Población residente (distinta de compradores y prospectos): propiedad vs. ocupación, preferencias declaradas, uso de amenidades y satisfacción."
        kpis={[{ label: 'Residentes', value: String(total), hint: 'registrados' }, { label: 'Propietarios', value: ratioPct(owners, total, 0), hint: `${owners} de ${total}` }, { label: 'Inquilinos', value: ratioPct(total - owners, total, 0), hint: `${total - owners} de ${total}` }, { label: 'Ocupación', value: ratioPct(occupied, delivered.length, 0), hint: `${occupied} de ${delivered.length} unidades entregadas` }, { label: 'Satisfacción', value: satN ? (satSum / satN).toFixed(2) : '—', hint: `de 5 · n = ${satN}` }, { label: 'Adopción de app', value: adoption === null ? '—' : `${Math.round(adoption * 100)}%`, hint: 'residentes ya mudados' }]} />
      <FilterBar filter={f} onChange={setF} range={['2026-01', '2026-12']} />
      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="Propietarios vs. inquilinos" subtitle="Distinguir propiedad de ocupación"><div className="grid items-center gap-4 sm:grid-cols-2"><Donut data={[{ name: 'Propietarios residentes', value: owners }, { name: 'Inquilinos', value: total - owners }]} center={{ value: String(total), label: 'residentes' }} /><LegendList data={[{ name: 'Propietarios residentes', value: owners }, { name: 'Inquilinos', value: total - owners }]} /></div></ChartCard>
        <ChartCard title="Satisfacción por tenencia" subtitle="Promedio 1 a 5 de residentes que respondieron"><Bars data={satBy} x="tenencia" series={[{ key: 'Satisfacción' }]} height={200} /><Denominator>n = {satN} respuestas. Umbral mínimo de grupo: 5.</Denominator></ChartCard>
        <ChartCard title="Amenidad preferida declarada" subtitle="Preferencia agregada de residentes" action={<CsvButton name="preferencias_amenidad" rows={pref.map((p) => ({ amenidad: p.name, residentes: p.value }))} />}><Bars data={pref.map((p) => ({ amenidad: p.name, Residentes: p.value }))} x="amenidad" series={[{ key: 'Residentes' }]} horizontal height={240} /></ChartCard>
        <ChartCard title="Uso real de amenidades" subtitle="Reservas por resultado (periodo filtrado)"><Bars data={usage} x="amenidad" series={[{ key: 'Completadas' }, { key: 'Canceladas' }, { key: 'No asistió' }]} stacked height={240} /></ChartCard>
        <ChartCard title="Mapa de calor · amenidad × día de la semana" subtitle="Cantidad de reservas" className="lg:col-span-2"><Heatmap rows={heat.rows} cols={heat.cols} colLabel={(c) => WD[Number(c) - 1]} values={heat.values} caption="Reservas por amenidad y día" /></ChartCard>
        <ChartCard title="Demanda de servicios técnicos" subtitle="Órdenes por categoría"><Bars data={demand} x="categoría" series={[{ key: 'Órdenes' }]} horizontal height={260} /></ChartCard>
        <ChartCard title="Perfil de hogares" subtitle="Porcentaje de residentes con cada rasgo"><Bars data={traits} x="rasgo" series={[{ key: '% de residentes' }]} format={(n) => `${n}%`} height={260} /></ChartCard>
      </div>
    </>
  );
}

export function Construccion() {
  const d = useCubes(['units', 'progress', 'partidas', 'quality', 'corrections', 'incidents']);
  const index = useIndex();
  const [f, setF] = useState(defaultFilter(['2025-01', '2026-12']));
  const data = useMemo(() => {
    if (!d) return null;
    const towerIds = (f.projects.length ? Array.from(index.tower.values()).filter((t) => f.projects.includes(t.projectId)) : Array.from(index.tower.values())).map((t) => t.towerId);
    return {
      units: d.units.filter((u) => !f.projects.length || f.projects.includes(str(u.projectId))),
      progress: applyFilter(d.progress, f), quality: applyFilter(d.quality, f), corr: applyFilter(d.corrections, f), inc: applyFilter(d.incidents, { ...f, from: '2026-01' }), partidas: d.partidas.filter((r) => towerIds.includes(str(r.towerId))),
    };
  }, [d, f, index]);
  if (!data) return <Loading />;
  const { units, progress, quality, corr, inc, partidas } = data;
  const active = units.filter((u) => str(u.deliveryStatus) !== 'entregada');
  const avg = (rows: typeof units, k: string) => (rows.length ? rows.reduce((a, r) => a + num(r[k]), 0) / rows.length : 0);
  const pending = units.filter((u) => str(u.deliveryStatus) !== 'entregada' && str(u.commercialStatus) === 'vendido').length;
  const trend = months(progress).map((m) => { const r = progress.filter((x) => str(x.month).slice(0, 7) === m); const n = sum(r, 'units'); return { mes: monthLabel(m), Real: n ? +(sum(r, 'actualSum') / n).toFixed(1) : null, Planificado: n ? +(sum(r, 'plannedSum') / n).toFixed(1) : null }; });
  const towers = Array.from(new Set(units.map((u) => str(u.tower))));
  const levels = Array.from(new Set(units.map((u) => num(u.level)))).sort((a, b) => b - a);
  const lvHeat = { rows: levels.map((l) => `Nivel ${l}`), cols: towers, values: levels.map((l) => towers.map((t) => { const r = units.filter((u) => num(u.level) === l && str(u.tower) === t); return r.length ? Math.round(avg(r, 'progressActual')) : 0; })) };
  const obsCat = groupSum(quality, 'category', ['itemsChecked', 'itemsObserved']).map((x) => ({ categoría: x.key, 'Observaciones por 100 elementos': num(x.itemsChecked) ? +((num(x.itemsObserved) / num(x.itemsChecked)) * 100).toFixed(1) : 0, Observaciones: num(x.itemsObserved) })).sort((a, b) => b['Observaciones por 100 elementos'] - a['Observaciones por 100 elementos']);
  const corrCat = groupSum(corr, 'category', ['closed', 'correctionDaysSum']).map((x) => ({ categoría: x.key, 'Días promedio': num(x.closed) ? +(num(x.correctionDaysSum) / num(x.closed)).toFixed(1) : 0 })).sort((a, b) => b['Días promedio'] - a['Días promedio']);
  const itemsChecked = sum(quality, 'itemsChecked'), itemsObs = sum(quality, 'itemsObserved');
  const post = groupSum(inc.filter((r) => r.isWarranty), 'category', ['opened']).map((x) => ({ categoría: x.key, Reportes: num(x.opened) }));
  const late = [...active].map((u) => Object.assign({}, u, { dev: num(u.progressActual) - num(u.progressPlanned) })).sort((a, b) => a.dev - b.dev).slice(0, 8);
  const byProject = Array.from(index.project.values()).map((p) => { const r = units.filter((u) => str(u.projectId) === p.projectId); return { proyecto: p.name, Real: Math.round(avg(r, 'progressActual')), Planificado: Math.round(avg(r, 'progressPlanned')) }; }).filter((x) => !f.projects.length || units.some((u) => index.project.get(str(u.projectId))?.name === x.proyecto));
  const partChart = Array.from(new Set(partidas.map((p) => str(p.partida)))).map((n) => { const r = partidas.filter((x) => str(x.partida) === n); const u = sum(r, 'units'); return { partida: n, Real: u ? +(sum(r, 'actualSum') / u).toFixed(1) : 0, Planificado: u ? +(sum(r, 'plannedSum') / u).toFixed(1) : 0 }; });
  return (
    <>
      <Hero eyebrow="ROOMI Intelligence · Construcción" title="Calidad y avance de obra" subtitle="Avance por proyecto, torre y nivel; real frente a planificado; observaciones por categoría, tiempos de corrección y posventa."
        kpis={[{ label: 'Avance real', value: `${avg(units, 'progressActual').toFixed(1)}%`, hint: `${units.length} unidades` }, { label: 'Planificado', value: `${avg(units, 'progressPlanned').toFixed(1)}%` }, { label: 'Desviación', value: `${(avg(units, 'progressActual') - avg(units, 'progressPlanned')).toFixed(1)} pp` }, { label: 'Pendientes de entrega', value: String(pending), hint: 'vendidas, sin entregar' }, { label: 'Observaciones / 100 elementos', value: itemsChecked ? ((itemsObs / itemsChecked) * 100).toFixed(1) : '—', hint: `${itemsObs} de ${itemsChecked}` }, { label: 'Días de corrección', value: sum(corr, 'closed') ? (sum(corr, 'correctionDaysSum') / sum(corr, 'closed')).toFixed(1) : '—', hint: 'promedio' }]} />
      <FilterBar filter={f} onChange={setF} range={['2025-01', '2026-12']} />
      <Insights items={[...constructionInsights(units), ...qualityInsights(quality, corr)]} />
      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="Avance real vs. planificado" subtitle="Promedio de unidades por mes de corte" className="lg:col-span-2"><Lines data={trend} x="mes" series={[{ key: 'Real' }, { key: 'Planificado' }]} format={(n) => `${n}%`} dashed={['Planificado']} height={280} /><Denominator>Promedio simple del avance ponderado por partida de cada unidad con registro en el mes.</Denominator></ChartCard>
        <ChartCard title="Avance por torre y nivel" subtitle="% real promedio (0 = sin unidades)"><Heatmap rows={lvHeat.rows} cols={lvHeat.cols} values={lvHeat.values} format={(n) => (n ? `${n}%` : '—')} rowTotals={false} caption="Avance por nivel y torre" /></ChartCard>
        <ChartCard title="Avance por proyecto" subtitle="Real frente a planificado"><Bars data={byProject} x="proyecto" series={[{ key: 'Real' }, { key: 'Planificado' }]} format={(n) => `${n}%`} height={240} /></ChartCard>
        <ChartCard title="Avance por partida" subtitle="Peso: estructura 25 · instalaciones 25 · acabados 25 · equipamiento 15 · inspección 10"><Bars data={partChart} x="partida" series={[{ key: 'Real' }, { key: 'Planificado' }]} format={(n) => `${n}%`} height={240} /></ChartCard>
        <ChartCard title="Mayores desviaciones" subtitle="Unidades no entregadas, ordenadas por atraso" action={<CsvButton name="desviaciones" rows={late.map((u) => ({ unidad: u.unitId, torre: u.tower, nivel: u.level, real: u.progressActual, planificado: u.progressPlanned, desviacion_pp: +u.dev.toFixed(1) }))} />}>
          <DataTable columns={[{ key: 'u', label: 'Unidad' }, { key: 'r', label: 'Real', align: 'right' }, { key: 'p', label: 'Plan', align: 'right' }, { key: 'd', label: 'Desv.', align: 'right' }]} rows={late.map((u) => ({ u: `${u.tower} · ${u.number}`, r: `${num(u.progressActual)}%`, p: `${num(u.progressPlanned)}%`, d: <Badge tone="terracotta">{u.dev.toFixed(1)} pp</Badge> }))} /></ChartCard>
        <ChartCard title="Observaciones por categoría" subtitle="Por 100 elementos revisados en la inspección de entrega"><Bars data={obsCat} x="categoría" series={[{ key: 'Observaciones por 100 elementos' }]} horizontal height={280} /><Denominator>Denominador: {itemsChecked.toLocaleString('en-US')} elementos revisados.</Denominator></ChartCard>
        <ChartCard title="Tiempo de corrección" subtitle="Días promedio entre inspección y cierre"><Bars data={corrCat} x="categoría" series={[{ key: 'Días promedio' }]} horizontal height={280} /></ChartCard>
        <ChartCard title="Posventa por categoría" subtitle="Reportes cubiertos por garantía (2026)"><Bars data={post} x="categoría" series={[{ key: 'Reportes' }]} height={220} /></ChartCard>
      </div>
    </>
  );
}

export function ProveedoresIntel() {
  const d = useCubes(['orders', 'engagement']);
  const [f, setF] = useState(defaultFilter(['2026-03', '2026-12']));
  const data = useMemo(() => (d ? { orders: applyFilter(d.orders, f), eng: applyFilter(d.engagement, f, { projectKey: 'none' }) } : null), [d, f]);
  if (!data) return <Loading />;
  const { orders, eng } = data;
  const gmv = sum(orders, 'gmvGtq'), com = sum(orders, 'commissionGtq');
  const bySup = groupSum(orders, 'supplierName', ['gmvGtq', 'commissionGtq', 'units']).sort((a, b) => num(b.gmvGtq) - num(a.gmvGtq));
  const top = groupSum(orders, 'productName', ['units', 'gmvGtq']).sort((a, b) => num(b.units) - num(a.units)).slice(0, 8).map((x) => ({ producto: x.key, Unidades: num(x.units) }));
  const monthly = months(orders).map((m) => { const r = orders.filter((x) => str(x.month).slice(0, 7) === m); return { mes: monthLabel(m), 'Ventas atribuidas': Math.round(sum(r, 'gmvGtq')), Comisión: Math.round(sum(r, 'commissionGtq')) }; });
  const cats = Array.from(new Set(orders.map((o) => str(o.category))));
  const conv = cats.map((c) => { const v = sum(eng.filter((e) => str(e.category) === c), 'views'), cart = sum(eng.filter((e) => str(e.category) === c), 'cartAdds'), p = sum(orders.filter((o) => str(o.category) === c), 'units'); return { categoría: c, Vistas: v, Carritos: cart, Compras: p, 'Conversión %': v ? +((p / v) * 100).toFixed(1) : 0 }; });
  const tipo = pivot(orders, 'category', 'unitType', 'units', cats, ['A', 'B', 'C']);
  const totalViews = sum(eng, 'views'), totalCart = sum(eng, 'cartAdds'), totalUnits = sum(orders, 'units');
  return (
    <>
      <Hero eyebrow="ROOMI Intelligence · Proveedores" title="Ventas atribuidas y comisiones" subtitle="ROOMI registra como ingreso la comisión pactada, no el valor total de los bienes vendidos."
        kpis={[{ label: 'Ventas atribuidas', value: gtqShort(gmv), hint: 'valor de bienes (no es ingreso de ROOMI)' }, { label: 'Comisiones', value: gtq(com), hint: 'ingreso de ROOMI' }, { label: 'Tasa efectiva', value: ratioPct(com, gmv), hint: 'comisión ÷ ventas' }, { label: 'Unidades', value: String(totalUnits) }, { label: 'Conversión vista → compra', value: ratioPct(totalUnits, totalViews, 2), hint: `${totalUnits} / ${totalViews.toLocaleString('en-US')}` }, { label: 'Proveedores activos', value: String(bySup.length) }]} />
      <FilterBar filter={f} onChange={setF} range={['2026-03', '2026-12']} />
      <Insights items={supplierInsights(orders)} />
      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="Ventas y comisión por mes" action={<CsvButton name="ventas_comisiones_mes" rows={monthly} />}><Combo data={monthly} x="mes" bars={[{ key: 'Ventas atribuidas' }]} line={{ key: 'Comisión' }} format={(n) => gtqShort(n)} /></ChartCard>
        <ChartCard title="Productos más demandados" subtitle="Unidades vendidas"><Bars data={top} x="producto" series={[{ key: 'Unidades' }]} horizontal height={280} /></ChartCard>
        <ChartCard title="Ranking de proveedores" className="lg:col-span-2" action={<CsvButton name="proveedores" rows={bySup.map((s) => ({ proveedor: s.key, ventas: Math.round(num(s.gmvGtq)), comision: Math.round(num(s.commissionGtq)), unidades: num(s.units) }))} />}>
          <DataTable columns={[{ key: 's', label: 'Proveedor' }, { key: 'g', label: 'Ventas atribuidas', align: 'right' }, { key: 'c', label: 'Comisión', align: 'right' }, { key: 'r', label: 'Tasa', align: 'right' }, { key: 'u', label: 'Unidades', align: 'right' }]} rows={bySup.map((s) => ({ s: s.key, g: gtq(num(s.gmvGtq)), c: gtq(num(s.commissionGtq)), r: ratioPct(num(s.commissionGtq), num(s.gmvGtq)), u: num(s.units) }))} /></ChartCard>
        <ChartCard title="Embudo de comercio" subtitle="Vistas → carritos → compras (unidades)"><Funnel steps={[{ label: 'Vistas', value: totalViews }, { label: 'Carritos', value: totalCart }, { label: 'Compras', value: totalUnits }]} /><Denominator>Vistas y carritos provienen de eventos agregados por producto y mes; no dependen del proyecto.</Denominator></ChartCard>
        <ChartCard title="Conversión por categoría"><Bars data={conv} x="categoría" series={[{ key: 'Conversión %' }]} format={(n) => `${n}%`} height={230} /></ChartCard>
        <ChartCard title="Preferencias por tipología" subtitle="Unidades compradas por categoría y tipología del comprador" className="lg:col-span-2"><Heatmap rows={cats} cols={tipo.cols} colLabel={(c) => ({ A: 'Tipo A · 55 m²', B: 'Tipo B · 75 m²', C: 'Tipo C · 95 m²' } as Record<string, string>)[c]} values={tipo.values} normalize="row" caption="Unidades por categoría y tipología" /></ChartCard>
      </div>
    </>
  );
}

export function ServiciosIntel() {
  const d = useCubes(['services']);
  const seed = useSeed();
  const [f, setF] = useState(defaultFilter(['2026-03', '2026-12']));
  const sv = useMemo(() => (d ? applyFilter(d.services, f) : null), [d, f]);
  if (!sv) return <Loading />;
  const done = sv.filter((r) => str(r.status) === 'cerrada');
  const orders = sum(sv, 'orders'), rev = sum(done, 'revenueGtq'), cost = sum(done, 'directCostGtq');
  const rn = sum(done, 'ratingN');
  const byKind = groupSum(sv, 'subcategory', ['orders']).map((x) => ({ categoría: x.key, Órdenes: num(x.orders) })).sort((a, b) => b.Órdenes - a.Órdenes);
  const monthly = months(sv).map((m) => { const r = done.filter((x) => str(x.month).slice(0, 7) === m); return { mes: monthLabel(m), Ingresos: Math.round(sum(r, 'revenueGtq')), Costos: Math.round(sum(r, 'directCostGtq')), Órdenes: sum(sv.filter((x) => str(x.month).slice(0, 7) === m), 'orders') }; });
  const techs = seed.catalog.technicians;
  const load = techs.map((t) => { const r = sv.filter((x) => str(x.technicianId) === t.technicianId); const ms = Math.max(1, months(r).length); return { técnico: t.fullName.split(' ').slice(0, 2).join(' '), 'Horas por mes': +(sum(r, 'hoursActual') / ms).toFixed(1), Órdenes: sum(r, 'orders'), Calificación: sum(r.filter((x) => str(x.status) === 'cerrada'), 'ratingN') ? +(sum(r, 'ratingSum') / sum(r, 'ratingN')).toFixed(2) : 0 }; }).sort((a, b) => b['Horas por mes'] - a['Horas por mes']);
  const exec = groupSum(done, 'serviceName', ['hoursActual', 'hoursPlannedDone', 'orders']).filter((x) => num(x.orders) >= 3).map((x) => ({ servicio: String(x.key).slice(0, 30), Real: +(num(x.hoursActual) / num(x.orders)).toFixed(2), Planificado: +(num(x.hoursPlannedDone) / num(x.orders)).toFixed(2) }));
  const margin = groupSum(done, 'serviceName', ['revenueGtq', 'directCostGtq', 'orders']).filter((x) => num(x.orders) >= 3).map((x) => ({ servicio: String(x.key).slice(0, 34), Ingresos: Math.round(num(x.revenueGtq)), Costos: Math.round(num(x.directCostGtq)), 'Margen %': +(((num(x.revenueGtq) - num(x.directCostGtq)) / Math.max(1, num(x.revenueGtq))) * 100).toFixed(1) })).sort((a, b) => b['Margen %'] - a['Margen %']);
  const statusDonut = groupSum(sv, 'status', ['orders']).map((x) => ({ name: String(x.key), value: num(x.orders) }));
  return (
    <>
      <Hero eyebrow="ROOMI Intelligence · Servicios técnicos" title="Operación y rentabilidad de ROOMI Services" subtitle="Demanda por categoría, carga de técnicos, tiempos de ejecución, ingresos, costos directos, margen y satisfacción."
        kpis={[{ label: 'Órdenes', value: String(orders) }, { label: 'Ingresos (cerradas)', value: gtqShort(rev), hint: `${done.length} filas de cierre` }, { label: 'Costos directos', value: gtqShort(cost) }, { label: 'Margen', value: ratioPct(rev - cost, rev), hint: gtq(rev - cost) }, { label: 'Calificación', value: rn ? (sum(done, 'ratingSum') / rn).toFixed(2) : '—', hint: `n = ${rn}` }, { label: 'Horas de cierre', value: sum(done, 'closedN') ? (sum(done, 'hoursToCloseSum') / sum(done, 'closedN')).toFixed(0) : '—', hint: 'solicitud → cierre' }]} />
      <FilterBar filter={f} onChange={setF} range={['2026-03', '2026-12']} />
      <Insights items={serviceInsights(sv)} />
      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="Ingresos y costos por mes" subtitle="Órdenes cerradas" action={<CsvButton name="servicios_mensual" rows={monthly} />}><Combo data={monthly} x="mes" bars={[{ key: 'Ingresos' }, { key: 'Costos' }]} line={{ key: 'Órdenes' }} format={gtqShort} /></ChartCard>
        <ChartCard title="Demanda por categoría"><Bars data={byKind} x="categoría" series={[{ key: 'Órdenes' }]} horizontal height={260} /></ChartCard>
        <ChartCard title="Carga y satisfacción por técnico" className="lg:col-span-2" action={<CsvButton name="carga_tecnicos" rows={load} />}><DataTable columns={[{ key: 't', label: 'Técnico' }, { key: 'o', label: 'Órdenes', align: 'right' }, { key: 'h', label: 'Horas por mes', align: 'right' }, { key: 'c', label: 'Calificación', align: 'right' }, { key: 'b', label: 'Carga', className: 'min-w-40' }]} rows={load.map((l) => ({ t: l.técnico, o: l.Órdenes, h: l['Horas por mes'], c: l.Calificación || '—', b: <div className="h-2 w-40 overflow-hidden rounded-full bg-forest/10"><div className="h-full rounded-full bg-sage" style={{ width: `${Math.min(100, (l['Horas por mes'] / 40) * 100)}%` }} /></div> }))} /></ChartCard>
        <ChartCard title="Tiempo de ejecución" subtitle="Horas reales vs. planificadas por orden"><Bars data={exec} x="servicio" series={[{ key: 'Real' }, { key: 'Planificado' }]} height={280} /></ChartCard>
        <ChartCard title="Margen por servicio" subtitle="(ingresos − costos directos) ÷ ingresos"><Bars data={margin} x="servicio" series={[{ key: 'Margen %' }]} horizontal format={(n) => `${n}%`} height={280} /></ChartCard>
        <ChartCard title="Estado de las órdenes"><Donut data={statusDonut} center={{ value: String(orders), label: 'órdenes' }} /></ChartCard>
      </div>
      <Notice>Los costos directos incluyen mano de obra y partes. No incluyen overhead, impuestos ni adquisición, igual que la contribución técnica ilustrativa del modelo de negocio.</Notice>
    </>
  );
}

export function Operacion() {
  const d = useCubes(['operations', 'incidents', 'access']);
  const index = useIndex();
  const seed = useSeed();
  const state = useApp();
  const [f, setF] = useState(defaultFilter(['2026-01', '2026-12']));
  const [view, setView] = useState<'historico' | 'sesion'>('historico');
  const data = useMemo(() => (d ? { ops: applyFilter(d.operations, f), inc: applyFilter(d.incidents, f), acc: applyFilter(d.access, f) } : null), [d, f]);
  if (!data) return <Loading />;
  const { ops, inc, acc } = data;
  const mths = months(ops);
  const last = mths[mths.length - 1];
  const lastRows = ops.filter((r) => str(r.month).slice(0, 7) === last);
  const reg = sum(lastRows, 'registeredResidents'), act = sum(lastRows, 'activeResidents');
  const monthly = mths.map((m) => { const r = ops.filter((x) => str(x.month).slice(0, 7) === m); return { mes: monthLabel(m), Mudanzas: sum(r, 'moves'), 'Pases de visita': sum(r, 'visitorPasses'), Reservas: sum(r, 'bookings'), Incidentes: sum(r, 'incidentsOpened'), 'Adopción %': sum(r, 'registeredResidents') ? +((sum(r, 'activeResidents') / sum(r, 'registeredResidents')) * 100).toFixed(1) : 0 }; });
  const heat = pivot(acc.map((r) => ({ ...r, h: Math.floor(num(r.hour) / 3) * 3 })), 'isoWeekday', 'h', 'parkingEntries', ['1', '2', '3', '4', '5', '6', '7'], ['6', '9', '12', '15', '18', '21']);
  const incCat = groupSum(inc, 'category', ['opened']).map((x) => ({ categoría: x.key, Incidentes: num(x.opened) })).sort((a, b) => b.Incidentes - a.Incidentes);
  const respH = sum(inc, 'firstResponseN') ? sum(inc, 'firstResponseHoursSum') / sum(inc, 'firstResponseN') : null;
  const resH = sum(inc, 'resolveN') ? sum(inc, 'resolveHoursSum') / sum(inc, 'resolveN') : null;
  const pass = sum(ops, 'visitorPasses') + sum(ops, 'providerPasses');
  const baseline = seed.manifest.demoNow;
  const proj = f.projects;
  const inP = (p: string) => !proj.length || proj.includes(p);
  const sess = [
    ['Mudanzas solicitadas', state.moves.filter((m) => m.createdAt > baseline && inP(m.projectId)).length],
    ['Pases QR creados', state.passes.filter((p) => p.createdAt > baseline && inP(p.projectId)).length],
    ['Reservas de amenidades', state.bookings.filter((b) => b.createdAt > baseline && inP(b.projectId)).length],
    ['Incidentes reportados', state.incidents.filter((i) => i.createdAt > baseline && inP(i.projectId)).length],
    ['Órdenes de compra', state.orders.filter((o) => o.simulated && inP(o.projectId)).length],
    ['Solicitudes de servicio', state.workOrders.filter((w) => w.requestedAt > baseline && inP(w.projectId)).length],
    ['Publicaciones entre vecinos', state.listings.filter((l) => l.createdAt > baseline && inP(l.projectId)).length],
  ] as [string, number][];
  const liveOpen = state.incidents.filter((i) => isOpen(i) && inP(i.projectId)).length;
  const liveParking = state.parking.filter((p) => inP(p.projectId));
  return (
    <>
      <Hero eyebrow="ROOMI Intelligence · Operación residencial" title="Cómo funciona el edificio día a día" subtitle="Mudanzas, visitas, parqueos, reservas, incidentes y adopción. Distingue lo histórico (DuckDB) de lo que ocurre en esta sesión simulada."
        kpis={[{ label: 'Mudanzas', value: String(sum(ops, 'moves')), hint: `${sum(ops, 'movesClosed')} cerradas` }, { label: 'Pases (visita + proveedor)', value: pass.toLocaleString('en-US') }, { label: 'Reservas', value: String(sum(ops, 'bookings')), hint: 'sin canceladas' }, { label: 'Incidentes', value: String(sum(ops, 'incidentsOpened')), hint: respH ? `respuesta ${respH.toFixed(1)} h` : undefined }, { label: 'Resolución', value: resH ? `${resH.toFixed(0)} h` : '—', hint: 'promedio' }, { label: 'Adopción', value: reg ? ratioPct(act, reg, 0) : '—', hint: `${act} de ${reg} residentes` }]} />
      <div className="mb-4"><Segmented value={view} onChange={setView} options={[{ value: 'historico', label: 'Histórico (pipeline)' }, { value: 'sesion', label: 'Sesión simulada' }]} /></div>
      <FilterBar filter={f} onChange={setF} range={['2026-01', '2026-12']} />
      {view === 'historico' ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <ChartCard title="Actividad mensual" subtitle="Mudanzas, pases, reservas e incidentes" className="lg:col-span-2" action={<CsvButton name="operacion_mensual" rows={monthly} />}><Combo data={monthly} x="mes" bars={[{ key: 'Pases de visita' }, { key: 'Reservas' }, { key: 'Mudanzas' }]} line={{ key: 'Incidentes' }} height={280} /></ChartCard>
          <ChartCard title="Adopción de la plataforma" subtitle="Residentes activos ÷ residentes mudados (acumulado)"><Lines data={monthly} x="mes" series={[{ key: 'Adopción %' }]} format={(n) => `${n}%`} area /><Denominator>Denominador mensual: residentes con mudanza registrada hasta ese mes.</Denominator></ChartCard>
          <ChartCard title="Incidentes por categoría"><Bars data={incCat} x="categoría" series={[{ key: 'Incidentes' }]} horizontal height={250} /></ChartCard>
          <ChartCard title="Uso de parqueos de visita" subtitle="Ingresos con vehículo por día y franja horaria" className="lg:col-span-2"><Heatmap rows={heat.rows.map((r) => WD[Number(r) - 1])} cols={heat.cols} colLabel={(c) => `${c}:00–${Number(c) + 3}:00`} values={heat.values} caption="Ingresos con vehículo por día y franja" /></ChartCard>
        </div>
      ) : (
        <div className="space-y-5">
          <Notice title="Estado en vivo de este navegador">Estos indicadores se derivan del estado compartido del frontend: solo cuentan lo que hagas durante esta sesión (no incluyen el histórico generado por el pipeline).</Notice>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{sess.map(([l, v]) => <Stat key={l} label={l} value={v} hint="esta sesión" />)}</div>
          <div className="grid gap-3 sm:grid-cols-3"><Stat label="Incidentes abiertos ahora" value={liveOpen} hint="histórico + sesión" tone={liveOpen ? 'alert' : 'default'} /><Stat label="Parqueos libres ahora" value={`${liveParking.filter((p) => p.status === 'libre').length}/${liveParking.length}`} hint="último estado registrado" /><Stat label="Proyectos incluidos" value={proj.length || index.project.size} /></div>
          <Card className="p-5"><p className="text-sm text-muted">Haz acciones en otros roles (aprobar una mudanza, reservar una amenidad, reportar un incidente) y vuelve aquí: los contadores cambian al instante y persisten tras recargar.</p></Card>
        </div>
      )}
    </>
  );
}
