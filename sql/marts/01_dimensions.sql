-- Dimensiones. Claves sustitutas con row_number(); IDs naturales conservados. {TODAY} = fecha de demostración.

CREATE OR REPLACE TABLE dim_date AS
SELECT CAST(strftime(d, '%Y%m%d') AS INTEGER) AS date_key, CAST(d AS DATE) AS date,
       year(d) AS year, month(d) AS month,
       ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][month(d)] AS month_name_es,
       strftime(d, '%Y-%m-01') AS month_start, quarter(d) AS quarter, weekofyear(d) AS week,
       isodow(d) AS iso_weekday, ['lunes','martes','miércoles','jueves','viernes','sábado','domingo'][isodow(d)] AS weekday_es,
       isodow(d) >= 6 AS is_weekend
FROM generate_series(DATE '2024-01-01', DATE '2028-12-31', INTERVAL 1 DAY) t(d);

CREATE OR REPLACE TABLE dim_organization AS
SELECT row_number() OVER (ORDER BY org_id) AS org_key, org_id, name, org_type FROM stg_organizations;

CREATE OR REPLACE TABLE dim_project AS
SELECT row_number() OVER (ORDER BY p.project_id) AS project_key, p.project_id, p.name, p.municipality, p.zone, p.address,
       p.launch_date, p.planned_final_delivery, p.visitor_parking_spaces,
       dv.org_key AS developer_org_key, ad.org_key AS admin_org_key, dv.name AS developer_name
FROM stg_projects p JOIN dim_organization dv ON dv.org_id = p.developer_org_id JOIN dim_organization ad ON ad.org_id = p.admin_org_id;

CREATE OR REPLACE TABLE dim_tower AS
SELECT row_number() OVER (ORDER BY t.tower_id) AS tower_key, t.tower_id, pr.project_key, t.project_id, t.code, t.name, t.levels, t.units_per_level
FROM stg_towers t JOIN dim_project pr USING (project_id);

CREATE OR REPLACE TABLE dim_unit_type AS
SELECT row_number() OVER (ORDER BY unit_type_id) AS unit_type_key, * FROM stg_unit_types;

CREATE OR REPLACE TABLE dim_channel AS
SELECT row_number() OVER (ORDER BY channel) AS channel_key, channel AS name FROM (SELECT DISTINCT channel FROM stg_leads);

CREATE OR REPLACE TABLE dim_unit AS
WITH latest AS (
  SELECT unit_id, sum(weight * actual_pct / 100.0) AS actual, sum(weight * planned_pct / 100.0) AS planned
  FROM stg_construction_progress WHERE snapshot_date = DATE '{TODAY}' GROUP BY unit_id),
sold AS (SELECT unit_id, sale_id FROM stg_sales),
occ AS (SELECT unit_id, max(CASE WHEN move_in_date <= DATE '{TODAY}' THEN 1 ELSE 0 END) AS occupied FROM stg_residents GROUP BY unit_id)
SELECT row_number() OVER (ORDER BY u.unit_id) AS unit_key, u.unit_id, pr.project_key, u.project_id, tw.tower_key, u.tower_id, ut.unit_type_key,
       u.unit_type_id, ut.area_m2, u.level, u.number, u.list_price_gtq, u.orientation, u.planned_delivery_date, u.delivered_date,
       coalesce(l.actual, 0) AS progress_actual, coalesce(l.planned, 0) AS progress_planned,
       CASE WHEN coalesce(l.actual,0) >= 100 THEN 'Listo' WHEN l.actual >= 70 THEN 'Acabados' WHEN l.actual >= 35 THEN 'En obra' ELSE 'Inicial' END AS construction_stage,
       CASE WHEN u.delivered_date IS NOT NULL THEN 'entregada' WHEN coalesce(l.actual,0) >= 100 THEN 'lista_para_entrega' ELSE 'en_construccion' END AS delivery_status,
       CASE WHEN s.sale_id IS NOT NULL THEN 'vendido' ELSE 'disponible' END AS commercial_status,
       CASE WHEN u.delivered_date IS NULL THEN 'no_aplica' WHEN coalesce(o.occupied, 0) = 1 THEN 'ocupada' ELSE 'desocupada' END AS occupancy_status
FROM stg_units u
JOIN dim_project pr USING (project_id) JOIN dim_tower tw ON tw.tower_id = u.tower_id JOIN dim_unit_type ut ON ut.unit_type_id = u.unit_type_id
LEFT JOIN latest l USING (unit_id) LEFT JOIN sold s USING (unit_id) LEFT JOIN occ o USING (unit_id);

CREATE OR REPLACE TABLE dim_customer AS
SELECT row_number() OVER (ORDER BY c.customer_id) AS customer_key, c.customer_id, c.full_name, c.email, c.phone,
       EXISTS (SELECT 1 FROM stg_sales s WHERE s.customer_id = c.customer_id) AS is_buyer,
       EXISTS (SELECT 1 FROM stg_residents r WHERE r.customer_id = c.customer_id) AS is_resident,
       EXISTS (SELECT 1 FROM stg_leads l WHERE l.customer_id = c.customer_id AND l.purchase_date IS NULL) AS is_prospect
FROM stg_customers c;

CREATE OR REPLACE TABLE dim_supplier AS
SELECT row_number() OVER (ORDER BY supplier_id) AS supplier_key, * FROM stg_suppliers;

CREATE OR REPLACE TABLE dim_product AS
SELECT row_number() OVER (ORDER BY p.product_id) AS product_key, p.*, s.supplier_key
FROM stg_products p JOIN dim_supplier s USING (supplier_id);

CREATE OR REPLACE TABLE dim_service AS
SELECT row_number() OVER (ORDER BY service_code) AS service_key, * FROM stg_services_catalog;

CREATE OR REPLACE TABLE dim_technician AS
SELECT row_number() OVER (ORDER BY technician_id) AS technician_key, * FROM stg_technicians;

CREATE OR REPLACE TABLE dim_amenity AS
SELECT row_number() OVER (ORDER BY a.amenity_id) AS amenity_key, a.*, pr.project_key
FROM stg_amenities a JOIN dim_project pr USING (project_id);
