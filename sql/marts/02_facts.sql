-- Tablas de hechos. El grano de cada tabla está documentado en docs/modelo-dimensional.md

-- Grano: una venta por unidad.
CREATE OR REPLACE TABLE fact_sales AS
SELECT s.sale_id, CAST(strftime(s.sale_date, '%Y%m%d') AS INTEGER) AS sale_date_key, s.sale_date,
       u.project_key, s.project_id, u.tower_key, u.unit_key, s.unit_id, u.unit_type_key, u.unit_type_id, u.area_m2,
       c.customer_key, ch.channel_key, s.channel, s.motive, s.price_gtq, s.enganche_gtq, s.reserva_gtq,
       s.price_gtq / u.area_m2 AS price_per_m2, date_diff('day', l.created_date, s.sale_date) AS days_to_close,
       l.budget_gtq AS declared_budget_gtq
FROM stg_sales s JOIN dim_unit u USING (unit_id) JOIN dim_customer c USING (customer_id) JOIN dim_channel ch ON ch.name = s.channel
JOIN stg_leads l ON l.lead_id = s.lead_id;

-- Grano: un prospecto (lead) con las fechas de cada etapa.
CREATE OR REPLACE TABLE fact_sales_funnel AS
SELECT l.lead_id, pr.project_key, l.project_id, c.customer_key, ch.channel_key, l.channel, l.motive, l.preferred_area_m2, l.budget_gtq,
       CASE WHEN l.budget_gtq < 500000 THEN '< Q500 mil' WHEN l.budget_gtq < 650000 THEN 'Q500–650 mil'
            WHEN l.budget_gtq < 800000 THEN 'Q650–800 mil' WHEN l.budget_gtq < 1000000 THEN 'Q800 mil–1 M' ELSE '> Q1 M' END AS budget_band,
       l.created_date, strftime(l.created_date, '%Y-%m-01') AS created_month, l.visit_date, l.reservation_date, l.purchase_date,
       l.visit_date IS NOT NULL AS is_visit, l.reservation_date IS NOT NULL AS is_reservation, l.purchase_date IS NOT NULL AS is_purchase,
       l.status, date_diff('day', l.created_date, l.purchase_date) AS days_to_close
FROM stg_leads l JOIN dim_project pr USING (project_id) JOIN dim_customer c USING (customer_id) JOIN dim_channel ch ON ch.name = l.channel;

-- Grano: una cuota o pago por venta.
CREATE OR REPLACE TABLE fact_payments AS
SELECT p.payment_id, p.sale_id, u.unit_key, p.unit_id, u.project_key, u.project_id, s.customer_id, p.seq, p.kind, p.due_date,
       strftime(p.due_date, '%Y-%m-01') AS due_month, p.paid_date, p.amount_due, p.amount_paid, p.status,
       CASE WHEN p.status = 'vencido' THEN p.amount_due ELSE 0 END AS overdue_gtq,
       CASE WHEN p.paid_date > p.due_date THEN date_diff('day', p.due_date, p.paid_date) ELSE 0 END AS days_late
FROM stg_payments p JOIN dim_unit u USING (unit_id) JOIN stg_sales s USING (sale_id);

-- Grano: unidad × partida × corte (snapshot).
CREATE OR REPLACE TABLE fact_construction_progress AS
SELECT p.unit_id, u.unit_key, u.project_key, u.project_id, u.tower_key, u.tower_id, u.level, p.snapshot_date,
       strftime(p.snapshot_date, '%Y-%m-01') AS snapshot_month, p.partida, p.weight, p.planned_pct, p.actual_pct,
       p.weight * p.planned_pct / 100.0 AS weighted_planned, p.weight * p.actual_pct / 100.0 AS weighted_actual
FROM stg_construction_progress p JOIN dim_unit u USING (unit_id);

-- Grano: inspección × categoría.
CREATE OR REPLACE TABLE fact_inspections AS
WITH obs AS (
  SELECT inspection_id, category, count(*) AS observations,
         count(*) FILTER (WHERE status = 'cerrada') AS closed, coalesce(sum(date_diff('day', opened_date, closed_date)), 0) AS correction_days
  FROM stg_observations GROUP BY ALL)
SELECT i.inspection_id, u.unit_key, i.unit_id, u.project_key, u.project_id, u.tower_key, u.tower_id, i.inspection_date,
       strftime(i.inspection_date, '%Y-%m-01') AS inspection_month, i.kind, i.inspector, i.category,
       i.items_checked, i.items_conforme, i.items_observed, i.items_na,
       coalesce(o.closed, 0) AS observations_closed, coalesce(o.correction_days, 0) AS correction_days
FROM stg_inspections i JOIN dim_unit u USING (unit_id) LEFT JOIN obs o ON o.inspection_id = i.inspection_id AND o.category = i.category;

-- Grano: una observación de entrega (apoyo a tiempos de corrección).
CREATE OR REPLACE TABLE fact_observations AS
SELECT o.observation_id, o.inspection_id, u.unit_key, o.unit_id, u.project_key, u.project_id, u.tower_id, o.category, o.severity,
       o.opened_date, strftime(o.opened_date, '%Y-%m-01') AS opened_month, o.closed_date, o.status,
       CASE WHEN o.closed_date IS NOT NULL THEN date_diff('day', o.opened_date, o.closed_date) END AS correction_days
FROM stg_observations o JOIN dim_unit u USING (unit_id);

-- Grano: una reserva de amenidad.
CREATE OR REPLACE TABLE fact_bookings AS
SELECT b.booking_id, a.amenity_key, b.amenity_id, a.name AS amenity_name, a.project_key, b.project_id, b.unit_id, b.resident_id,
       b.booking_date, strftime(b.booking_date, '%Y-%m-01') AS booking_month, isodow(b.booking_date) AS iso_weekday,
       b.start_time, b.end_time, CAST(substr(b.end_time, 1, 2) AS INTEGER) - CAST(substr(b.start_time, 1, 2) AS INTEGER) AS hours,
       b.guests + 1 AS attendees, b.status
FROM stg_amenity_bookings b JOIN dim_amenity a USING (amenity_id);

-- Grano: un incidente.
CREATE OR REPLACE TABLE fact_incidents AS
SELECT i.incident_id, pr.project_key, i.project_id, i.unit_id, i.category, i.location, i.priority, i.status, i.is_warranty,
       i.created_at, CAST(i.created_at AS DATE) AS created_date, strftime(i.created_at, '%Y-%m-01') AS created_month,
       i.status IN ('abierto', 'asignado', 'en_proceso') AS is_open,
       date_diff('minute', i.created_at, i.first_response_at) / 60.0 AS hours_to_first_response,
       date_diff('minute', i.created_at, i.resolved_at) / 60.0 AS hours_to_resolve
FROM stg_incidents i JOIN dim_project pr USING (project_id);

-- Grano: un evento (entrada, salida o denegado) de un pase de acceso.
CREATE OR REPLACE TABLE fact_access_events AS
SELECT e.event_id, e.pass_id, pr.project_key, e.project_id, p.unit_id, p.kind AS pass_kind, e.event_time, CAST(e.event_time AS DATE) AS event_date,
       strftime(e.event_time, '%Y-%m-01') AS event_month, isodow(e.event_time) AS iso_weekday, hour(e.event_time) AS event_hour,
       e.event_type, e.used_parking
FROM stg_access_events e JOIN stg_access_passes p USING (pass_id) JOIN dim_project pr ON pr.project_id = e.project_id;

-- Grano: un pase de acceso (apoyo para volumen de invitaciones).
CREATE OR REPLACE TABLE fact_access_passes AS
SELECT p.pass_id, pr.project_key, p.project_id, p.unit_id, p.kind, p.status, p.valid_from, strftime(p.valid_from, '%Y-%m-01') AS pass_month
FROM stg_access_passes p JOIN dim_project pr USING (project_id);

-- Grano: una solicitud de mudanza.
CREATE OR REPLACE TABLE fact_move_requests AS
SELECT m.move_id, pr.project_key, m.project_id, m.unit_id, m.resident_id, m.requested_date, strftime(m.requested_date, '%Y-%m-01') AS requested_month,
       m.status, m.company, m.crew_size, m.created_at, date_diff('hour', m.created_at, m.decided_at) AS hours_to_decision
FROM stg_move_requests m JOIN dim_project pr USING (project_id);

-- Grano: una línea de orden de compra.
CREATE OR REPLACE TABLE fact_orders AS
SELECT l.line_id, l.order_id, o.project_id, pr.project_key, o.unit_id, u.unit_type_id, u.unit_type_key, o.customer_id,
       o.order_date, strftime(o.order_date, '%Y-%m-01') AS order_month, o.status AS order_status,
       p.product_key, l.product_id, p.name AS product_name, p.category, p.subcategory, s.supplier_key, l.supplier_id, s.name AS supplier_name,
       l.qty, l.unit_price, l.discount_pct, l.line_total AS gmv_gtq, l.commission_pct, l.commission_gtq, l.returned_qty
FROM stg_order_lines l JOIN stg_orders o USING (order_id) JOIN dim_project pr ON pr.project_id = o.project_id
JOIN dim_unit u ON u.unit_id = o.unit_id JOIN dim_product p ON p.product_id = l.product_id JOIN dim_supplier s ON s.supplier_id = l.supplier_id;

-- Grano: producto × mes (vistas, carritos).
CREATE OR REPLACE TABLE fact_product_engagement AS
SELECT e.product_id, p.product_key, p.supplier_id, p.category, strftime(e.month, '%Y-%m-01') AS month, e.views, e.cart_adds
FROM stg_product_engagement e JOIN dim_product p USING (product_id);

-- Grano: una orden de trabajo.
CREATE OR REPLACE TABLE fact_services AS
SELECT w.work_order_id, pr.project_key, w.project_id, w.unit_id, w.resident_id, sv.service_key, w.service_code, sv.name AS service_name,
       sv.category AS service_kind, sv.subcategory, t.technician_key, w.technician_id, w.requested_at, CAST(w.requested_at AS DATE) AS requested_date,
       strftime(w.requested_at, '%Y-%m-01') AS requested_month, w.scheduled_start, w.completed_at, w.closed_at, w.status, w.quote_gtq,
       w.final_gtq AS revenue_gtq, w.direct_cost_gtq, w.final_gtq - w.direct_cost_gtq AS margin_gtq, w.hours_planned, w.hours_actual,
       w.rating, w.warranty_until, w.origin, date_diff('hour', w.requested_at, w.closed_at) AS hours_to_close
FROM stg_work_orders w JOIN dim_project pr USING (project_id) JOIN dim_service sv USING (service_code)
LEFT JOIN dim_technician t ON t.technician_id = w.technician_id;
