-- Capa semántica: cubos aditivos (el frontend filtra y suma; las razones se calculan sobre sumas, nunca promedios de promedios).

-- Comercial: cohorte de prospectos por mes de creación.
CREATE OR REPLACE TABLE cube_funnel AS
SELECT project_id, channel, coalesce(motive, 'No declarado') AS motive, preferred_area_m2, budget_band, created_month AS month,
       count(*) AS leads, count(*) FILTER (WHERE is_visit) AS visits, count(*) FILTER (WHERE is_reservation) AS reservations,
       count(*) FILTER (WHERE is_purchase) AS purchases, coalesce(sum(days_to_close), 0) AS days_to_close_sum
FROM fact_sales_funnel GROUP BY ALL;

-- Ventas por mes de venta.
CREATE OR REPLACE TABLE cube_sales AS
SELECT s.project_id, t.name AS tower, s.unit_type_id AS unit_type, s.area_m2, s.channel, s.motive, strftime(s.sale_date, '%Y-%m-01') AS month,
       count(*) AS units, sum(s.price_gtq) AS revenue_gtq, sum(s.days_to_close) AS days_to_close_sum, sum(s.declared_budget_gtq) AS declared_budget_sum
FROM fact_sales s JOIN dim_tower t USING (tower_key) GROUP BY ALL;

-- Cobranza de enganche.
CREATE OR REPLACE TABLE cube_payments AS
SELECT project_id, due_month AS month, status, count(*) AS payments, sum(amount_due) AS amount_due, sum(amount_paid) AS amount_paid,
       sum(overdue_gtq) AS overdue_gtq
FROM fact_payments GROUP BY ALL;

-- Foto actual por unidad (284 filas; el frontend agrega por proyecto/torre/nivel).
CREATE OR REPLACE TABLE cube_units AS
SELECT u.unit_id, u.project_id, t.name AS tower, u.tower_id, u.level, u.number, u.unit_type_id AS unit_type, u.area_m2,
       round(u.progress_actual, 1) AS progress_actual, round(u.progress_planned, 1) AS progress_planned, u.construction_stage,
       u.delivery_status, u.commercial_status, u.occupancy_status, u.planned_delivery_date, u.delivered_date,
       coalesce(o.open_obs, 0) AS open_observations
FROM dim_unit u JOIN dim_tower t USING (tower_key)
LEFT JOIN (SELECT unit_id, count(*) AS open_obs FROM fact_observations WHERE status = 'abierta' GROUP BY unit_id) o USING (unit_id);

-- Avance real vs planificado por mes (promedio ponderado por unidad).
CREATE OR REPLACE TABLE cube_progress AS
WITH per_unit AS (
  SELECT unit_id, project_id, tower_id, level, snapshot_month, snapshot_date, sum(weighted_actual) AS actual, sum(weighted_planned) AS planned
  FROM fact_construction_progress GROUP BY ALL),
last_snap AS (SELECT unit_id, snapshot_month, max(snapshot_date) AS md FROM per_unit GROUP BY ALL)
SELECT p.project_id, t.name AS tower, p.snapshot_month AS month, count(*) AS units, round(sum(actual), 2) AS actual_sum, round(sum(planned), 2) AS planned_sum
FROM per_unit p JOIN last_snap l ON l.unit_id = p.unit_id AND l.snapshot_month = p.snapshot_month AND l.md = p.snapshot_date
JOIN dim_tower t ON t.tower_id = p.tower_id GROUP BY ALL;

-- Avance por partida (corte actual).
CREATE OR REPLACE TABLE cube_partidas AS
SELECT project_id, tower_id, partida, weight, count(*) AS units, round(sum(actual_pct), 1) AS actual_sum, round(sum(planned_pct), 1) AS planned_sum
FROM fact_construction_progress WHERE snapshot_date = DATE '{TODAY}' GROUP BY ALL;

-- Calidad de construcción: inspecciones de entrega por categoría.
CREATE OR REPLACE TABLE cube_quality AS
SELECT project_id, tower_id, category, inspection_month AS month,
       sum(items_checked) FILTER (WHERE kind = 'entrega') AS items_checked, sum(items_observed) FILTER (WHERE kind = 'entrega') AS items_observed,
       count(DISTINCT unit_id) FILTER (WHERE kind = 'entrega') AS units_inspected,
       sum(items_checked) FILTER (WHERE kind = 'reinspeccion') AS items_reinspected
FROM fact_inspections GROUP BY ALL;

-- Observaciones y tiempos de corrección.
CREATE OR REPLACE TABLE cube_corrections AS
SELECT project_id, tower_id, category, severity, opened_month AS month, count(*) AS observations,
       count(*) FILTER (WHERE status = 'cerrada') AS closed, coalesce(sum(correction_days), 0) AS correction_days_sum
FROM fact_observations GROUP BY ALL;

-- Residentes (población residente; agregados).
CREATE OR REPLACE TABLE cube_residents AS
SELECT r.project_id, r.tenure, u.unit_type_id AS unit_type, r.preferred_amenity, r.has_pet, r.works_from_home, r.has_vehicle,
       (r.move_in_date IS NOT NULL AND r.move_in_date <= DATE '{TODAY}') AS moved_in, r.app_active,
       count(*) AS residents, coalesce(sum(r.satisfaction), 0) AS satisfaction_sum, count(r.satisfaction) AS satisfaction_n,
       sum(r.household_size) AS household_sum
FROM stg_residents r JOIN dim_unit u USING (unit_id) GROUP BY ALL;

-- Uso de amenidades.
CREATE OR REPLACE TABLE cube_amenities AS
SELECT project_id, amenity_name AS amenity, booking_month AS month, iso_weekday,
       count(*) AS bookings, count(*) FILTER (WHERE status = 'completada') AS completed, count(*) FILTER (WHERE status = 'cancelada') AS cancelled,
       count(*) FILTER (WHERE status = 'no_show') AS no_show, sum(hours) FILTER (WHERE status IN ('completada','confirmada')) AS hours_used,
       sum(attendees) FILTER (WHERE status IN ('completada','confirmada')) AS attendees
FROM fact_bookings GROUP BY ALL;

-- Proveedores: ventas atribuidas, comisiones, preferencia por tipología.
CREATE OR REPLACE TABLE cube_orders AS
SELECT project_id, supplier_id, supplier_name, category, subcategory, product_id, product_name, unit_type_id AS unit_type, order_month AS month,
       count(*) AS lines, sum(qty) AS units, sum(gmv_gtq) AS gmv_gtq, sum(commission_gtq) AS commission_gtq, sum(returned_qty) AS returned_units
FROM fact_orders GROUP BY ALL;

CREATE OR REPLACE TABLE cube_engagement AS
SELECT e.product_id, p.name AS product_name, e.supplier_id, e.category, e.month, e.views, e.cart_adds
FROM fact_product_engagement e JOIN dim_product p USING (product_id);

-- Servicios técnicos.
CREATE OR REPLACE TABLE cube_services AS
SELECT project_id, service_code, service_name, service_kind AS kind, subcategory, coalesce(technician_id, 'sin_asignar') AS technician_id,
       requested_month AS month, status,
       count(*) AS orders, coalesce(sum(revenue_gtq), 0) AS revenue_gtq, coalesce(sum(direct_cost_gtq), 0) AS direct_cost_gtq,
       coalesce(sum(hours_actual), 0) AS hours_actual, coalesce(sum(hours_planned) FILTER (WHERE hours_actual IS NOT NULL), 0) AS hours_planned_done,
       coalesce(sum(hours_planned), 0) AS hours_planned, coalesce(sum(rating), 0) AS rating_sum, count(rating) AS rating_n,
       coalesce(sum(hours_to_close), 0) AS hours_to_close_sum, count(hours_to_close) AS closed_n
FROM fact_services GROUP BY ALL;

-- Incidentes y posventa.
CREATE OR REPLACE TABLE cube_incidents AS
SELECT project_id, category, priority, is_warranty, created_month AS month,
       count(*) AS opened, count(*) FILTER (WHERE NOT is_open) AS resolved, count(*) FILTER (WHERE is_open) AS still_open,
       coalesce(sum(hours_to_first_response), 0) AS first_response_hours_sum, count(hours_to_first_response) AS first_response_n,
       coalesce(sum(hours_to_resolve), 0) AS resolve_hours_sum, count(hours_to_resolve) AS resolve_n
FROM fact_incidents GROUP BY ALL;

-- Accesos por día/hora (uso de parqueos de visita).
CREATE OR REPLACE TABLE cube_access AS
SELECT project_id, pass_kind, iso_weekday, event_hour AS hour, event_month AS month,
       count(*) FILTER (WHERE event_type = 'entrada') AS entries, count(*) FILTER (WHERE event_type = 'entrada' AND used_parking) AS parking_entries,
       count(*) FILTER (WHERE event_type = 'denegado') AS denied
FROM fact_access_events GROUP BY ALL;

-- Operación residencial mensual.
CREATE OR REPLACE TABLE cube_operations AS
WITH months AS (SELECT DISTINCT month_start AS month FROM dim_date WHERE date BETWEEN DATE '2026-01-01' AND DATE '{TODAY}'),
projects AS (SELECT project_id FROM dim_project),
grid AS (SELECT project_id, month FROM projects CROSS JOIN months)
SELECT g.project_id, g.month,
  (SELECT count(*) FROM fact_move_requests m WHERE m.project_id = g.project_id AND m.requested_month = g.month AND m.status <> 'reprogramada') AS moves,
  (SELECT count(*) FROM fact_move_requests m WHERE m.project_id = g.project_id AND m.requested_month = g.month AND m.status = 'cerrada') AS moves_closed,
  (SELECT count(*) FROM fact_access_passes a WHERE a.project_id = g.project_id AND a.pass_month = g.month AND a.kind = 'visita') AS visitor_passes,
  (SELECT count(*) FROM fact_access_passes a WHERE a.project_id = g.project_id AND a.pass_month = g.month AND a.kind = 'proveedor') AS provider_passes,
  (SELECT count(*) FROM fact_access_events a WHERE a.project_id = g.project_id AND a.event_month = g.month AND a.event_type = 'entrada') AS access_entries,
  (SELECT count(*) FROM fact_access_events a WHERE a.project_id = g.project_id AND a.event_month = g.month AND a.event_type = 'entrada' AND a.used_parking) AS parking_entries,
  (SELECT count(*) FROM fact_bookings b WHERE b.project_id = g.project_id AND b.booking_month = g.month AND b.status <> 'cancelada') AS bookings,
  (SELECT count(*) FROM fact_incidents i WHERE i.project_id = g.project_id AND i.created_month = g.month) AS incidents_opened,
  (SELECT count(*) FROM stg_residents r WHERE r.project_id = g.project_id AND r.move_in_date IS NOT NULL AND strftime(r.move_in_date, '%Y-%m-01') <= g.month AND r.move_in_date <= DATE '{TODAY}') AS registered_residents,
  (SELECT count(*) FROM stg_residents r WHERE r.project_id = g.project_id AND r.app_active AND r.move_in_date IS NOT NULL AND strftime(r.move_in_date, '%Y-%m-01') <= g.month AND r.move_in_date <= DATE '{TODAY}') AS active_residents
FROM grid g;

-- Cartera comercial: embudo de inventario (unidades por estado comercial).
CREATE OR REPLACE TABLE cube_inventory AS
SELECT project_id, unit_type_id AS unit_type, commercial_status, delivery_status, count(*) AS units, sum(list_price_gtq) AS list_value_gtq
FROM dim_unit GROUP BY ALL;
