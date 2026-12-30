import { useMemo, useState } from 'react';
import { Bars, ChartCard, Combo, Donut, Funnel, Heatmap, LegendList } from '@/components/charts';
import { Badge, DataTable, Segmented } from '@/components/ui';
import { applyFilter, commercialInsights, groupSum, months, num, pivot, ratio, segmentInsights, str, sum } from '@/domain/analytics';
import { gtq, gtqShort, monthLabel, ratioPct } from '@/domain/format';
import { CsvButton, defaultFilter, Denominator, FilterBar, Hero, Insights, Loading, useCubes } from '@/features/intelligence/kit';
import { useIndex } from '@/stores/hooks';

const RANGE: [string, string] = ['2024-07', '2026-12'];
const AREA: Record<string, string> = { A: '55 m²', B: '75 m²', C: '95 m²' };
const BANDS = ['< Q500 mil', 'Q500–650 mil', 'Q650–800 mil', 'Q800 mil–1 M', '> Q1 M'];

export function Comercial() {
  const d = useCubes(['funnel', 'sales']);
  const index = useIndex();
  const [f, setF] = useState(defaultFilter(RANGE));
  const [channels, setChannels] = useState<string[]>([]);
  const data = useMemo(() => {
    if (!d) return null;
    const funnel = applyFilter(d.funnel, f, { extra: { channel: channels } });
    const sales = applyFilter(d.sales, f, { extra: { channel: channels } });
    return { funnel, sales };
  }, [d, f, channels]);
  if (!data || !d) return <Loading />;
  const { funnel, sales } = data;
  const leads = sum(funnel, 'leads'), visits = sum(funnel, 'visits'), res = sum(funnel, 'reservations'), buys = sum(funnel, 'purchases');
  const days = ratio(sum(funnel, 'daysToCloseSum'), buys);
  const allChannels = Array.from(new Set(d.funnel.map((r) => str(r.channel)))).sort();
  const byChannel = groupSum(funnel, 'channel', ['leads', 'visits', 'reservations', 'purchases', 'daysToCloseSum']).map((c) => ({ canal: c.key, Prospectos: num(c.leads), Compras: num(c.purchases), 'Conversión %': num(c.leads) ? +(num(c.purchases) / num(c.leads) * 100).toFixed(1) : 0, 'Días de cierre': num(c.purchases) ? Math.round(num(c.daysToCloseSum) / num(c.purchases)) : 0 })).sort((a, b) => b['Conversión %'] - a['Conversión %']);
  const monthly = months(funnel, 'month').map((m) => { const r = funnel.filter((x) => str(x.month).slice(0, 7) === m); return { mes: monthLabel(m), Prospectos: sum(r, 'leads'), Compras: sum(r, 'purchases'), 'Conversión %': sum(r, 'leads') ? +((sum(r, 'purchases') / sum(r, 'leads')) * 100).toFixed(1) : 0 }; });
  const projects = Array.from(index.project.values());
  const pj = pivot(sales, 'projectId', 'unitType', 'units', (f.projects.length ? f.projects : projects.map((p) => p.projectId)), ['A', 'B', 'C']);
  const budget = BANDS.map((b) => ({ rango: b, Prospectos: sum(funnel.filter((r) => str(r.budgetBand) === b), 'leads'), Compradores: sum(funnel.filter((r) => str(r.budgetBand) === b), 'purchases') }));
  const pref = [55, 75, 95].map((a) => ({ superficie: `${a} m²`, Prospectos: sum(funnel.filter((r) => num(r.preferredAreaM2) === a), 'leads'), Compradores: sum(funnel.filter((r) => num(r.preferredAreaM2) === a), 'purchases') }));
  const sold = sum(sales, 'units'), rev = sum(sales, 'revenueGtq');
  const csv = byChannel.map((x) => ({ canal: x.canal, prospectos: x.Prospectos, compras: x.Compras, conversion_pct: x['Conversión %'], dias_cierre: x['Días de cierre'] }));
  return (
    <>
      <Hero eyebrow="ROOMI Intelligence · Inteligencia comercial" title="De prospecto a comprador" subtitle="Embudo por cohorte de prospectos (mes de creación), conversión por canal y ventas por tipología y proyecto."
        kpis={[{ label: 'Prospectos', value: leads.toLocaleString('en-US'), hint: 'población: prospectos' }, { label: 'Visitas', value: visits.toLocaleString('en-US'), hint: ratioPct(visits, leads) + ' de prospectos' }, { label: 'Reservas', value: res.toLocaleString('en-US'), hint: ratioPct(res, visits) + ' de visitas' }, { label: 'Compras', value: buys.toLocaleString('en-US'), hint: 'población: compradores' }, { label: 'Conversión', value: ratioPct(buys, leads), hint: `${buys} / ${leads}` }, { label: 'Días de cierre', value: days === null ? '—' : String(Math.round(days)), hint: 'promedio, compradores' }]} />
      <FilterBar filter={f} onChange={setF} range={RANGE}>
        <div><div className="eyebrow mb-1.5">Canal</div><select className="h-9 rounded-xl border border-forest/20 bg-white/70 px-2 text-sm" value={channels[0] ?? ''} onChange={(e) => setChannels(e.target.value ? [e.target.value] : [])} aria-label="Canal"><option value="">Todos los canales</option>{allChannels.map((c) => <option key={c}>{c}</option>)}</select></div>
      </FilterBar>
      <Insights items={commercialInsights(funnel, sales)} />
      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="Embudo comercial" subtitle="Misma cohorte de prospectos. Tasa respecto al paso anterior."><Funnel steps={[{ label: 'Prospectos', value: leads }, { label: 'Visitas', value: visits }, { label: 'Reservas', value: res }, { label: 'Compras', value: buys }]} /><Denominator>Denominador: {leads.toLocaleString('en-US')} prospectos creados en el periodo y filtros seleccionados.</Denominator></ChartCard>
        <ChartCard title="Evolución mensual" subtitle="Prospectos creados y compras de esa cohorte" action={<CsvButton name="comercial_mensual" rows={monthly} />}><Combo data={monthly} x="mes" bars={[{ key: 'Prospectos' }, { key: 'Compras' }]} line={{ key: 'Conversión %', format: (n) => `${n}%` }} /></ChartCard>
        <ChartCard title="Conversión por canal" subtitle="Compras ÷ prospectos de cada canal" action={<CsvButton name="conversion_por_canal" rows={csv} />}>
          <DataTable columns={[{ key: 'c', label: 'Canal' }, { key: 'p', label: 'Prospectos', align: 'right' }, { key: 'b', label: 'Compras', align: 'right' }, { key: 'r', label: 'Conversión', align: 'right' }, { key: 'd', label: 'Días de cierre', align: 'right' }]} rows={byChannel.map((x) => ({ c: x.canal, p: x.Prospectos, b: x.Compras, r: <Badge tone={x['Conversión %'] >= 12 ? 'sage' : x['Conversión %'] < 8 ? 'terracotta' : 'sand'}>{x['Conversión %']}%</Badge>, d: x['Días de cierre'] || '—' }))} />
        </ChartCard>
        <ChartCard title="Tiempo de cierre por canal" subtitle="Días promedio desde el primer contacto hasta la compra"><Bars data={byChannel.filter((x) => x['Días de cierre']).sort((a, b) => a['Días de cierre'] - b['Días de cierre'])} x="canal" series={[{ key: 'Días de cierre' }]} horizontal height={260} /></ChartCard>
        <ChartCard title="Ventas por tipología y proyecto" subtitle={`${sold} unidades · ${gtqShort(rev)} vendidos (por mes de venta)`} action={<CsvButton name="ventas_tipologia_proyecto" rows={pj.rows.flatMap((r, i) => pj.cols.map((c, j) => ({ proyecto: r, tipologia: AREA[c], unidades: pj.values[i][j] })))} />}>
          <Heatmap rows={pj.rows.map((id) => index.project.get(id)?.name ?? id)} cols={pj.cols} colLabel={(c) => AREA[c]} values={pj.values} caption="Unidades vendidas por proyecto y tipología" />
          <Denominator>Precio promedio de venta: {sold ? gtq(rev / sold) : '—'}. Unidades vendidas según fecha de venta.</Denominator></ChartCard>
        <ChartCard title="Preferencias y presupuesto declarado" subtitle="Presupuesto declarado al registrarse como prospecto"><Bars data={budget} x="rango" series={[{ key: 'Prospectos' }, { key: 'Compradores' }]} height={210} /><div className="mt-2"><Bars data={pref} x="superficie" series={[{ key: 'Prospectos' }, { key: 'Compradores' }]} height={170} /></div><Denominator>Superficie preferida declarada (no necesariamente la comprada).</Denominator></ChartCard>
      </div>
    </>
  );
}

export function Segmentos() {
  const d = useCubes(['funnel', 'sales']);
  const index = useIndex();
  const [f, setF] = useState(defaultFilter(RANGE));
  const [pop, setPop] = useState<'compradores' | 'prospectos'>('compradores');
  const [dim, setDim] = useState<'proyecto' | 'canal'>('proyecto');
  const data = useMemo(() => (d ? { sales: applyFilter(d.sales, f), funnel: applyFilter(d.funnel, f) } : null), [d, f]);
  if (!data) return <Loading />;
  const { sales, funnel } = data;
  const MOTIVES = ['Primera vivienda', 'Inversión / renta', 'Cambio de vivienda'];
  const total = sum(sales, 'units');
  const m = pivot(sales, 'motive', 'unitType', 'units', MOTIVES, ['A', 'B', 'C']);
  const projectsList = Array.from(index.project.values());
  const byDim = dim === 'proyecto' ? pivot(sales.map((r) => ({ ...r, dim: index.project.get(str(r.projectId))?.name ?? str(r.projectId) })), 'motive', 'dim', 'units', MOTIVES, projectsList.map((p) => p.name)) : pivot(sales, 'motive', 'channel', 'units', MOTIVES);
  const leadsM = pivot(funnel.filter((r) => str(r.motive) !== 'No declarado'), 'motive', 'preferredAreaM2', 'leads', MOTIVES, ['55', '75', '95']);
  const donut = MOTIVES.map((mo) => ({ name: mo, value: sum(sales.filter((r) => str(r.motive) === mo), 'units') }));
  const avgBudget = MOTIVES.map((mo) => { const r = sales.filter((x) => str(x.motive) === mo); return { motivo: mo, 'Presupuesto declarado promedio': sum(r, 'units') ? Math.round(sum(r, 'declaredBudgetSum') / sum(r, 'units')) : 0, 'Precio promedio de compra': sum(r, 'units') ? Math.round(sum(r, 'revenueGtq') / sum(r, 'units')) : 0 }; });
  return (
    <>
      <Hero eyebrow="ROOMI Intelligence · Segmentación" title="Entender quién compra" subtitle="Segmentos declarados voluntariamente por el comprador, cruzados con la tipología adquirida. Poblaciones separadas: compradores y prospectos."
        kpis={[{ label: 'Compradores', value: total.toLocaleString('en-US'), hint: 'población analizada' }, ...donut.map((x) => ({ label: x.name, value: x.value.toLocaleString('en-US'), hint: ratioPct(x.value, total) + ' de compradores' }))]} />
      <FilterBar filter={f} onChange={setF} range={RANGE}><div><div className="eyebrow mb-1.5">Población</div><Segmented value={pop} onChange={setPop} options={[{ value: 'compradores', label: 'Compradores' }, { value: 'prospectos', label: 'Prospectos' }]} /></div></FilterBar>
      <Insights items={segmentInsights(sales)} />
      <div className="grid gap-5 lg:grid-cols-2">
        {pop === 'compradores' ? (<>
          <ChartCard title={`Matriz de compradores · motivo × superficie (n = ${total})`} subtitle="Motivo declarado voluntariamente, cruzado con la tipología comprada" className="lg:col-span-2" action={<CsvButton name="matriz_motivo_superficie" rows={m.rows.flatMap((r, i) => m.cols.map((c, j) => ({ motivo: r, superficie: AREA[c], compradores: m.values[i][j] })))} />}>
            <Heatmap rows={m.rows} cols={m.cols} colLabel={(c) => AREA[c]} values={m.values} normalize="row" caption="Compradores por motivo y superficie" />
            <Denominator>Intensidad por fila (cada motivo suma 100%). % redondeados: {m.rows.map((r, i) => `${r}: ${m.cols.map((c, j) => `${AREA[c]} ${ratioPct(m.values[i][j], m.values[i].reduce((a, b) => a + b, 0), 0)}`).join(' · ')}`).join(' | ')}.</Denominator>
          </ChartCard>
          <ChartCard title="Compradores por motivo" subtitle="Distribución de la población compradora"><div className="grid items-center gap-4 sm:grid-cols-[1fr_1fr]"><Donut data={donut} center={{ value: String(total), label: 'compradores' }} /><LegendList data={donut} /></div></ChartCard>
          <ChartCard title={`Motivo × ${dim}`} subtitle="Dónde se concentra cada segmento" action={<Segmented value={dim} onChange={setDim} options={[{ value: 'proyecto', label: 'Proyecto' }, { value: 'canal', label: 'Canal' }]} />}><Heatmap rows={byDim.rows} cols={byDim.cols} values={byDim.values} normalize="row" caption={`Compradores por motivo y ${dim}`} /></ChartCard>
          <ChartCard title="Presupuesto declarado vs. precio pagado" subtitle="Promedio por motivo de compra"><Bars data={avgBudget} x="motivo" series={[{ key: 'Presupuesto declarado promedio' }, { key: 'Precio promedio de compra' }]} format={gtqShort} height={240} /></ChartCard>
        </>) : (<>
          <ChartCard title="Prospectos · motivo × superficie preferida" subtitle="Preferencia declarada al registrarse (no es una compra)" className="lg:col-span-2"><Heatmap rows={leadsM.rows} cols={leadsM.cols} colLabel={(c) => `${c} m²`} values={leadsM.values} normalize="row" caption="Prospectos por motivo y superficie preferida" /><Denominator>Prospectos con motivo declarado: {sum(funnel.filter((r) => str(r.motive) !== 'No declarado'), 'leads').toLocaleString('en-US')} de {sum(funnel, 'leads').toLocaleString('en-US')}. {sum(funnel.filter((r) => str(r.motive) === 'No declarado'), 'leads')} no declararon motivo.</Denominator></ChartCard>
          <ChartCard title="Superficie preferida vs. comprada" subtitle="Compara intención y resultado"><Bars data={[55, 75, 95].map((a) => ({ superficie: `${a} m²`, 'Preferida por prospectos': sum(funnel.filter((r) => num(r.preferredAreaM2) === a), 'leads'), 'Comprada': sum(sales.filter((r) => num(r.areaM2) === a), 'units') }))} x="superficie" series={[{ key: 'Preferida por prospectos' }, { key: 'Comprada' }]} /></ChartCard>
          <ChartCard title="Motivo declarado por canal" subtitle="Prospectos"><Heatmap rows={MOTIVES} cols={Array.from(new Set(funnel.map((r) => str(r.channel)))).sort()} values={MOTIVES.map((mo) => Array.from(new Set(funnel.map((r) => str(r.channel)))).sort().map((c) => sum(funnel.filter((r) => str(r.motive) === mo && str(r.channel) === c), 'leads')))} normalize="row" caption="Prospectos por motivo y canal" /></ChartCard>
        </>)}
      </div>
    </>
  );
}
