# Modelo dimensional ROOMI V0

Motor: DuckDB local (`data/warehouse/roomi.duckdb`, no versionado). SQL en `sql/`. Semilla `20261229`. Fecha de demostración: 29 de diciembre de 2026, 11:42.

## Capas

| Capa | Ubicación | Contenido |
|---|---|---|
| Origen | `data/raw/*.csv` | 36 CSV sintéticos generados por `pipeline/generate.py` |
| Staging | `sql/staging/01_stg.sql` | `stg_*`: carga tipada 1:1 de cada CSV |
| Calidad | `pipeline/quality.py` | 96 controles sobre staging + 16 sobre marts. Si alguno falla, no se exporta |
| Marts | `sql/marts/01_dimensions.sql`, `02_facts.sql` | dimensiones y hechos |
| Semántica | `sql/semantic/01_cubes.sql`, `02_kpis.sql` | cubos aditivos y `kpi_values` (valor, numerador, denominador, población) |
| Publicación | `frontend/public/data/` y `data/exports/` | JSON validados + `manifest.json` + `dq_report.json` |

## Dimensiones

| Tabla | Grano | Notas |
|---|---|---|
| dim_date | día (2024–2028) | nombres de mes y día en español |
| dim_organization | organización | ROOMI, 2 desarrolladoras, 3 administraciones |
| dim_project | proyecto | Alameda 15 (Z15), Bosques de San Cristóbal (Mixco), Parque Ceiba (Km 14) |
| dim_tower | torre | 7 torres, 9 a 12 niveles, 4 unidades por nivel |
| dim_unit_type | tipología | A 55 m², B 75 m², C 95 m², con medidas reales de nichos, muros, ventanas, 220 V, gas y ductos |
| dim_unit | apartamento | 284 unidades; avance real/planificado del corte actual, etapa, estado comercial, de entrega y de ocupación |
| dim_customer | persona | indicadores `is_prospect`, `is_buyer`, `is_resident` (poblaciones distintas) |
| dim_channel | canal comercial | 7 canales |
| dim_supplier, dim_product | proveedor, producto | 10 proveedores, 54 productos con dimensiones |
| dim_service, dim_technician | servicio, técnico | 13 servicios, 8 técnicos propios |
| dim_amenity | amenidad × proyecto | 6 por proyecto |

## Hechos

| Tabla | Grano | Métricas principales |
|---|---|---|
| fact_sales | una venta por unidad | precio, enganche, precio/m², días de cierre, presupuesto declarado |
| fact_sales_funnel | un prospecto | banderas visita/reserva/compra, banda de presupuesto, días de cierre |
| fact_payments | cuota o reserva por venta | monto debido, pagado, vencido, días de atraso |
| fact_construction_progress | unidad × partida × corte mensual | % real, % planificado, ponderados |
| fact_inspections | inspección × categoría | elementos revisados, conformes, observados, N/A, días de corrección |
| fact_observations | observación de entrega | severidad, estado, días de corrección |
| fact_bookings | reserva de amenidad | horas, asistentes, estado |
| fact_incidents | incidente | prioridad, horas a primera respuesta y resolución, garantía |
| fact_access_events | evento de acceso | entrada, salida o denegado; uso de parqueo |
| fact_access_passes | pase QR | tipo, estado |
| fact_move_requests | solicitud de mudanza | estado, horas a decisión |
| fact_orders | línea de orden | GMV, comisión ROOMI, devoluciones |
| fact_product_engagement | producto × mes | vistas, carritos |
| fact_services | orden de trabajo | cotización, ingreso, costo directo, margen, horas, calificación |

## Reglas de métricas

- Los cubos son aditivos. Las razones se calculan sobre sumas en el frontend (`domain/analytics.ts`), nunca como promedio de promedios.
- El embudo es por cohorte: un prospecto cuenta en el mes en que se creó.
- Ventas atribuidas (GMV) ≠ ingreso de ROOMI. El ingreso es la comisión.
- El margen de servicios es directo: ingreso − (mano de obra + partes). No incluye overhead.
- Históricos = DuckDB. Lo que ocurre en el navegador se muestra aparte (Intelligence → Operación → «Sesión simulada»).

## Historia central

Apartamento 804, Torre Norte, Alameda 15 (Tipo B, Q748,000). Compradora ficticia Mariana Estrada Cifuentes. Enganche Q60,000 de Q100,000, cuotas de Q5,000 el día 15, próxima el 15 de enero de 2027. Avance 75% real frente a 82% planificado (estructura 100, instalaciones 100, acabados 70, equipamiento 50, inspección 0).
