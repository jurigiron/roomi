-- KPIs globales y por proyecto, calculados desde el modelo dimensional. Formato largo: un valor con numerador y denominador explícitos.
CREATE OR REPLACE TABLE kpi_values (kpi_id VARCHAR, project_id VARCHAR, label VARCHAR, value DOUBLE, numerator DOUBLE, denominator DOUBLE, unit VARCHAR, population VARCHAR);

INSERT INTO kpi_values
WITH scopes AS (SELECT project_id FROM dim_project UNION ALL SELECT 'ALL'),
f AS (SELECT s.project_id AS scope, f.* FROM scopes s JOIN fact_sales_funnel f ON s.project_id = 'ALL' OR f.project_id = s.project_id)
SELECT 'leads', scope, 'Prospectos', count(*), count(*), NULL, 'conteo', 'prospectos' FROM f GROUP BY scope
UNION ALL SELECT 'visits', scope, 'Visitas', count(*) FILTER (WHERE is_visit), count(*) FILTER (WHERE is_visit), count(*), 'conteo', 'prospectos' FROM f GROUP BY scope
UNION ALL SELECT 'reservations', scope, 'Reservas', count(*) FILTER (WHERE is_reservation), count(*) FILTER (WHERE is_reservation), count(*), 'conteo', 'prospectos' FROM f GROUP BY scope
UNION ALL SELECT 'purchases', scope, 'Compras', count(*) FILTER (WHERE is_purchase), count(*) FILTER (WHERE is_purchase), count(*), 'conteo', 'compradores' FROM f GROUP BY scope
UNION ALL SELECT 'lead_to_purchase', scope, 'Conversión prospecto → compra', count(*) FILTER (WHERE is_purchase) * 1.0 / count(*), count(*) FILTER (WHERE is_purchase), count(*), 'ratio', 'prospectos' FROM f GROUP BY scope
UNION ALL SELECT 'avg_days_to_close', scope, 'Días promedio de cierre', avg(days_to_close), sum(days_to_close), count(days_to_close), 'dias', 'compradores' FROM f GROUP BY scope;

INSERT INTO kpi_values
WITH scopes AS (SELECT project_id FROM dim_project UNION ALL SELECT 'ALL'),
s AS (SELECT sc.project_id AS scope, f.* FROM scopes sc JOIN fact_sales f ON sc.project_id = 'ALL' OR f.project_id = sc.project_id)
SELECT 'sales_revenue', scope, 'Valor de ventas', sum(price_gtq), sum(price_gtq), count(*), 'gtq', 'compradores' FROM s GROUP BY scope
UNION ALL SELECT 'avg_price_m2', scope, 'Precio promedio por m²', sum(price_gtq) / sum(area_m2), sum(price_gtq), sum(area_m2), 'gtq_m2', 'compradores' FROM s GROUP BY scope;

INSERT INTO kpi_values
WITH scopes AS (SELECT project_id FROM dim_project UNION ALL SELECT 'ALL'),
u AS (SELECT sc.project_id AS scope, d.* FROM scopes sc JOIN dim_unit d ON sc.project_id = 'ALL' OR d.project_id = sc.project_id)
SELECT 'units_total', scope, 'Unidades', count(*), count(*), NULL, 'conteo', 'unidades' FROM u GROUP BY scope
UNION ALL SELECT 'units_sold', scope, 'Unidades vendidas', count(*) FILTER (WHERE commercial_status = 'vendido'), count(*) FILTER (WHERE commercial_status = 'vendido'), count(*), 'conteo', 'unidades' FROM u GROUP BY scope
UNION ALL SELECT 'units_delivered', scope, 'Unidades entregadas', count(*) FILTER (WHERE delivery_status = 'entregada'), count(*) FILTER (WHERE delivery_status = 'entregada'), count(*), 'conteo', 'unidades' FROM u GROUP BY scope
UNION ALL SELECT 'units_pending_delivery', scope, 'Pendientes de entrega (vendidas)', count(*) FILTER (WHERE delivery_status <> 'entregada' AND commercial_status = 'vendido'), count(*) FILTER (WHERE delivery_status <> 'entregada' AND commercial_status = 'vendido'), count(*) FILTER (WHERE commercial_status = 'vendido'), 'conteo', 'unidades' FROM u GROUP BY scope
UNION ALL SELECT 'occupancy', scope, 'Ocupación de unidades entregadas', count(*) FILTER (WHERE occupancy_status = 'ocupada') * 1.0 / nullif(count(*) FILTER (WHERE delivery_status = 'entregada'), 0), count(*) FILTER (WHERE occupancy_status = 'ocupada'), count(*) FILTER (WHERE delivery_status = 'entregada'), 'ratio', 'residentes' FROM u GROUP BY scope
UNION ALL SELECT 'progress_actual', scope, 'Avance real promedio', avg(progress_actual), sum(progress_actual), count(*), 'pct', 'unidades' FROM u GROUP BY scope
UNION ALL SELECT 'progress_planned', scope, 'Avance planificado promedio', avg(progress_planned), sum(progress_planned), count(*), 'pct', 'unidades' FROM u GROUP BY scope;

INSERT INTO kpi_values
WITH scopes AS (SELECT project_id FROM dim_project UNION ALL SELECT 'ALL'),
i AS (SELECT sc.project_id AS scope, f.* FROM scopes sc JOIN fact_incidents f ON sc.project_id = 'ALL' OR f.project_id = sc.project_id)
SELECT 'incidents_total', scope, 'Incidentes reportados', count(*), count(*), NULL, 'conteo', 'incidentes' FROM i GROUP BY scope
UNION ALL SELECT 'incidents_open', scope, 'Incidentes abiertos', count(*) FILTER (WHERE is_open), count(*) FILTER (WHERE is_open), count(*), 'conteo', 'incidentes' FROM i GROUP BY scope
UNION ALL SELECT 'avg_resolve_hours', scope, 'Horas promedio de resolución', avg(hours_to_resolve), sum(hours_to_resolve), count(hours_to_resolve), 'horas', 'incidentes' FROM i GROUP BY scope;

INSERT INTO kpi_values
WITH scopes AS (SELECT project_id FROM dim_project UNION ALL SELECT 'ALL'),
o AS (SELECT sc.project_id AS scope, f.* FROM scopes sc JOIN fact_orders f ON sc.project_id = 'ALL' OR f.project_id = sc.project_id)
SELECT 'gmv', scope, 'Ventas atribuidas (GMV)', sum(gmv_gtq), sum(gmv_gtq), count(*), 'gtq', 'residentes' FROM o GROUP BY scope
UNION ALL SELECT 'commission', scope, 'Comisiones ROOMI', sum(commission_gtq), sum(commission_gtq), sum(gmv_gtq), 'gtq', 'residentes' FROM o GROUP BY scope;

INSERT INTO kpi_values
WITH scopes AS (SELECT project_id FROM dim_project UNION ALL SELECT 'ALL'),
w AS (SELECT sc.project_id AS scope, f.* FROM scopes sc JOIN fact_services f ON sc.project_id = 'ALL' OR f.project_id = sc.project_id)
SELECT 'service_orders', scope, 'Órdenes de servicio', count(*), count(*), NULL, 'conteo', 'residentes' FROM w GROUP BY scope
UNION ALL SELECT 'service_revenue', scope, 'Ingresos por servicios', sum(revenue_gtq), sum(revenue_gtq), count(revenue_gtq), 'gtq', 'residentes' FROM w GROUP BY scope
UNION ALL SELECT 'service_margin', scope, 'Margen de servicios', sum(margin_gtq) / sum(revenue_gtq), sum(margin_gtq), sum(revenue_gtq), 'ratio', 'residentes' FROM w GROUP BY scope
UNION ALL SELECT 'service_rating', scope, 'Calificación promedio', avg(rating), sum(rating), count(rating), 'puntos', 'residentes' FROM w GROUP BY scope;

INSERT INTO kpi_values
WITH scopes AS (SELECT project_id FROM dim_project UNION ALL SELECT 'ALL'),
r AS (SELECT sc.project_id AS scope, f.* FROM scopes sc JOIN stg_residents f ON sc.project_id = 'ALL' OR f.project_id = sc.project_id)
SELECT 'residents', scope, 'Residentes registrados', count(*), count(*), NULL, 'conteo', 'residentes' FROM r GROUP BY scope
UNION ALL SELECT 'owner_share', scope, 'Propietarios residentes', count(*) FILTER (WHERE tenure = 'propietario') * 1.0 / count(*), count(*) FILTER (WHERE tenure = 'propietario'), count(*), 'ratio', 'residentes' FROM r GROUP BY scope
UNION ALL SELECT 'satisfaction', scope, 'Satisfacción promedio', avg(satisfaction), sum(satisfaction), count(satisfaction), 'puntos', 'residentes' FROM r GROUP BY scope
UNION ALL SELECT 'adoption', scope, 'Adopción de la plataforma', count(*) FILTER (WHERE app_active) * 1.0 / nullif(count(*) FILTER (WHERE move_in_date <= DATE '{TODAY}'), 0), count(*) FILTER (WHERE app_active), count(*) FILTER (WHERE move_in_date <= DATE '{TODAY}'), 'ratio', 'residentes' FROM r GROUP BY scope;
