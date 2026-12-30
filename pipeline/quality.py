"""Controles de calidad de datos. Cada consulta devuelve el número de registros que violan la regla (debe ser 0)."""
from __future__ import annotations

from .common import TODAY

T = f"DATE '{TODAY.isoformat()}'"


def _uniq(table: str, col: str):
    return (f"unicidad:{table}.{col}", f"SELECT count(*) FROM (SELECT {col} FROM {table} GROUP BY {col} HAVING count(*) > 1)")


def _fk(child: str, col: str, parent: str, pcol: str, nullable: bool = False):
    cond = f"c.{col} IS NOT NULL AND " if nullable else ""
    return (f"integridad:{child}.{col}->{parent}.{pcol}",
            f"SELECT count(*) FROM {child} c WHERE {cond}NOT EXISTS (SELECT 1 FROM {parent} p WHERE p.{pcol} = c.{col})")


STAGING_CHECKS = [
    # unicidad
    *[_uniq(t, c) for t, c in [
        ("stg_units", "unit_id"), ("stg_sales", "sale_id"), ("stg_sales", "unit_id"), ("stg_leads", "lead_id"),
        ("stg_payments", "payment_id"), ("stg_amenity_bookings", "booking_id"), ("stg_access_passes", "pass_id"),
        ("stg_work_orders", "work_order_id"), ("stg_customers", "customer_id"), ("stg_customers", "email"),
        ("stg_incidents", "incident_id"), ("stg_move_requests", "move_id"), ("stg_products", "product_id"),
        ("stg_order_lines", "line_id"), ("stg_residents", "resident_id"), ("stg_observations", "observation_id"),
        ("stg_construction_events", "event_id"), ("stg_parking_spaces", "space_id")]],
    # integridad referencial
    _fk("stg_towers", "project_id", "stg_projects", "project_id"),
    _fk("stg_units", "tower_id", "stg_towers", "tower_id"),
    _fk("stg_units", "unit_type_id", "stg_unit_types", "unit_type_id"),
    _fk("stg_sales", "unit_id", "stg_units", "unit_id"),
    _fk("stg_sales", "lead_id", "stg_leads", "lead_id"),
    _fk("stg_sales", "customer_id", "stg_customers", "customer_id"),
    _fk("stg_leads", "customer_id", "stg_customers", "customer_id"),
    _fk("stg_payments", "sale_id", "stg_sales", "sale_id"),
    _fk("stg_residents", "unit_id", "stg_units", "unit_id"),
    _fk("stg_residents", "customer_id", "stg_customers", "customer_id"),
    _fk("stg_construction_progress", "unit_id", "stg_units", "unit_id"),
    _fk("stg_inspections", "unit_id", "stg_units", "unit_id"),
    _fk("stg_observations", "inspection_id", "stg_inspections", "inspection_id"),
    _fk("stg_amenity_bookings", "amenity_id", "stg_amenities", "amenity_id"),
    _fk("stg_amenity_bookings", "resident_id", "stg_residents", "resident_id"),
    _fk("stg_access_passes", "resident_id", "stg_residents", "resident_id"),
    _fk("stg_access_events", "pass_id", "stg_access_passes", "pass_id"),
    _fk("stg_move_requests", "resident_id", "stg_residents", "resident_id"),
    _fk("stg_incidents", "resident_id", "stg_residents", "resident_id"),
    _fk("stg_incident_events", "incident_id", "stg_incidents", "incident_id"),
    _fk("stg_products", "supplier_id", "stg_suppliers", "supplier_id"),
    _fk("stg_order_lines", "order_id", "stg_orders", "order_id"),
    _fk("stg_order_lines", "product_id", "stg_products", "product_id"),
    _fk("stg_orders", "unit_id", "stg_units", "unit_id"),
    _fk("stg_work_orders", "service_code", "stg_services_catalog", "service_code"),
    _fk("stg_work_orders", "technician_id", "stg_technicians", "technician_id", True),
    _fk("stg_work_orders", "resident_id", "stg_residents", "resident_id"),
    _fk("stg_supplier_projects", "supplier_id", "stg_suppliers", "supplier_id"),
    _fk("stg_group_buys", "product_id", "stg_products", "product_id"),
    _fk("stg_personas", "unit_id", "stg_units", "unit_id", True),
    # rangos
    ("rango:avance 0-100", "SELECT count(*) FROM stg_construction_progress WHERE actual_pct NOT BETWEEN 0 AND 100 OR planned_pct NOT BETWEEN 0 AND 100"),
    ("rango:pesos de partidas suman 100", "SELECT count(*) FROM (SELECT unit_id, snapshot_date FROM stg_construction_progress GROUP BY ALL HAVING sum(weight) <> 100)"),
    ("rango:satisfacción 1-5", "SELECT count(*) FROM stg_residents WHERE satisfaction IS NOT NULL AND satisfaction NOT BETWEEN 1 AND 5"),
    ("rango:calificación servicio 1-5", "SELECT count(*) FROM stg_work_orders WHERE rating IS NOT NULL AND rating NOT BETWEEN 1 AND 5"),
    ("rango:inspección conforme+observado+na = items", "SELECT count(*) FROM stg_inspections WHERE items_conforme + items_observed < 0 OR items_checked <> items_conforme + items_observed"),
    ("rango:comisión 0-15%", "SELECT count(*) FROM stg_supplier_projects WHERE commission_pct NOT BETWEEN 0 AND 15"),
    # montos
    ("montos:precios positivos", "SELECT count(*) FROM stg_sales WHERE price_gtq <= 0 OR enganche_gtq <= 0 OR enganche_gtq >= price_gtq OR reserva_gtq > enganche_gtq"),
    ("montos:cuotas suman enganche", "SELECT count(*) FROM (SELECT s.sale_id FROM stg_sales s JOIN stg_payments p USING (sale_id) GROUP BY s.sale_id, s.enganche_gtq HAVING sum(p.amount_due) <> s.enganche_gtq)"),
    ("montos:pagado <= debido y coherente con estado", "SELECT count(*) FROM stg_payments WHERE amount_paid > amount_due OR (status = 'pagado' AND amount_paid <> amount_due) OR (status <> 'pagado' AND amount_paid <> 0)"),
    ("montos:líneas de orden = qty*precio*(1-desc)", "SELECT count(*) FROM stg_order_lines WHERE abs(line_total - qty * unit_price * (1 - discount_pct / 100.0)) > 0.02"),
    ("montos:total de orden = suma de líneas", "SELECT count(*) FROM (SELECT o.order_id FROM stg_orders o JOIN stg_order_lines l USING (order_id) GROUP BY o.order_id, o.total_gtq HAVING abs(sum(l.line_total) - o.total_gtq) > 0.05)"),
    ("montos:margen de servicio con costos definidos", "SELECT count(*) FROM stg_work_orders WHERE status = 'cerrada' AND (final_gtq IS NULL OR direct_cost_gtq IS NULL OR final_gtq <= 0)"),
    # estados
    ("estados:pagos", "SELECT count(*) FROM stg_payments WHERE status NOT IN ('pagado','pendiente','vencido') OR (status = 'pagado' AND paid_date IS NULL) OR (status <> 'pagado' AND paid_date IS NOT NULL)"),
    ("estados:pagos futuros no pagados antes de hoy", f"SELECT count(*) FROM stg_payments WHERE due_date > {T} AND status <> 'pendiente'"),
    ("estados:pases", "SELECT count(*) FROM stg_access_passes WHERE status NOT IN ('activo','usado','expirado','revocado') OR valid_until <= valid_from"),
    ("estados:eventos de acceso solo pases válidos", "SELECT count(*) FROM stg_access_events e JOIN stg_access_passes p USING (pass_id) WHERE e.event_type IN ('entrada','salida') AND p.status IN ('revocado','expirado')"),
    ("estados:mudanzas", "SELECT count(*) FROM stg_move_requests WHERE status NOT IN ('solicitada','aprobada','rechazada','reprogramada','cerrada','cancelada') OR (status = 'cerrada' AND closed_at IS NULL) OR (status = 'solicitada' AND decided_at IS NOT NULL)"),
    ("estados:incidentes resueltos tienen fecha", "SELECT count(*) FROM stg_incidents WHERE (status IN ('resuelto','cerrado') AND resolved_at IS NULL) OR (status IN ('abierto','asignado','en_proceso') AND resolved_at IS NOT NULL)"),
    ("estados:incidentes sin tiempos negativos", "SELECT count(*) FROM stg_incidents WHERE resolved_at < created_at OR first_response_at < created_at"),
    ("estados:reservas", "SELECT count(*) FROM stg_amenity_bookings WHERE status NOT IN ('confirmada','cancelada','completada','no_show') OR end_time <= start_time"),
    ("estados:reservas pasadas no confirmadas", f"SELECT count(*) FROM stg_amenity_bookings WHERE booking_date < {T} AND status = 'confirmada'"),
    ("estados:parqueos", "SELECT count(*) FROM stg_parking_spaces WHERE status NOT IN ('libre','ocupado','reservado','no_confirmado')"),
    ("estados:órdenes de trabajo con técnico desde asignación", "SELECT count(*) FROM stg_work_orders WHERE status IN ('asignada','programada','en_ejecucion','evidencia','cerrada') AND technician_id IS NULL"),
    ("estados:entregadas tienen avance 100", f"SELECT count(*) FROM stg_units u JOIN stg_construction_progress p USING (unit_id) WHERE u.delivered_date IS NOT NULL AND p.snapshot_date = {T} AND p.actual_pct < 100"),
    ("estados:entrega no futura", f"SELECT count(*) FROM stg_units WHERE delivered_date > {T}"),
    ("estados:avance real no decrece", "SELECT count(*) FROM (SELECT actual_pct - lag(actual_pct) OVER (PARTITION BY unit_id, partida ORDER BY snapshot_date) AS d FROM stg_construction_progress) WHERE d < -0.05"),
    # coherencia
    ("coherencia:embudo (compra ⊂ reserva ⊂ visita)", "SELECT count(*) FROM stg_leads WHERE (purchase_date IS NOT NULL AND (reservation_date IS NULL OR visit_date IS NULL)) OR (reservation_date IS NOT NULL AND visit_date IS NULL) OR visit_date < created_date OR reservation_date < visit_date OR purchase_date < reservation_date"),
    ("coherencia:lead comprado ↔ venta", "SELECT count(*) FROM stg_leads l LEFT JOIN stg_sales s ON s.lead_id = l.lead_id WHERE (l.purchase_date IS NOT NULL) <> (s.sale_id IS NOT NULL) OR l.status = 'comprado' AND s.sale_id IS NULL"),
    ("coherencia:venta antes de entrega", "SELECT count(*) FROM stg_sales s JOIN stg_units u USING (unit_id) WHERE u.delivered_date IS NOT NULL AND s.sale_date >= u.delivered_date"),
    ("coherencia:unidades entregadas vendidas", "SELECT count(*) FROM stg_units u WHERE u.delivered_date IS NOT NULL AND NOT EXISTS (SELECT 1 FROM stg_sales s WHERE s.unit_id = u.unit_id)"),
    ("proyectos:venta/unidad", "SELECT count(*) FROM stg_sales s JOIN stg_units u USING (unit_id) WHERE s.project_id <> u.project_id"),
    ("proyectos:unidad/torre", "SELECT count(*) FROM stg_units u JOIN stg_towers t USING (tower_id) WHERE t.project_id <> u.project_id"),
    ("proyectos:reservas amenidad/unidad", "SELECT count(*) FROM stg_amenity_bookings b JOIN stg_amenities a USING (amenity_id) JOIN stg_units u ON u.unit_id = b.unit_id WHERE a.project_id <> u.project_id OR b.project_id <> a.project_id"),
    ("proyectos:pases/unidad", "SELECT count(*) FROM stg_access_passes p JOIN stg_units u USING (unit_id) WHERE p.project_id <> u.project_id"),
    ("proyectos:mudanzas/unidad", "SELECT count(*) FROM stg_move_requests m JOIN stg_units u USING (unit_id) WHERE m.project_id <> u.project_id"),
    ("proyectos:órdenes de trabajo/unidad", "SELECT count(*) FROM stg_work_orders w JOIN stg_units u USING (unit_id) WHERE w.project_id <> u.project_id"),
    ("proyectos:órdenes compra/unidad", "SELECT count(*) FROM stg_orders o JOIN stg_units u USING (unit_id) WHERE o.project_id <> u.project_id"),
    ("proyectos:incidentes/unidad", "SELECT count(*) FROM stg_incidents i JOIN stg_units u USING (unit_id) WHERE i.unit_id IS NOT NULL AND i.project_id <> u.project_id"),
    ("proyectos:productos solo en proyectos con oferta", "SELECT count(*) FROM stg_order_lines l JOIN stg_orders o USING (order_id) LEFT JOIN stg_supplier_projects sp ON sp.supplier_id = l.supplier_id AND sp.project_id = o.project_id WHERE sp.supplier_id IS NULL"),
    ("coherencia:residente en unidad entregada", "SELECT count(*) FROM stg_residents r JOIN stg_units u USING (unit_id) WHERE u.delivered_date IS NULL OR (r.move_in_date IS NOT NULL AND r.move_in_date < u.delivered_date)"),
    ("coherencia:aforo de amenidades", """SELECT count(*) FROM (
        SELECT b.amenity_id, b.booking_date, h, a.booking_mode, a.capacity, sum(b.guests + 1) AS used, count(*) AS n
        FROM stg_amenity_bookings b JOIN stg_amenities a USING (amenity_id),
             generate_series(CAST(substr(b.start_time,1,2) AS INTEGER), CAST(substr(b.end_time,1,2) AS INTEGER) - 1) t(h)
        WHERE b.status <> 'cancelada' GROUP BY ALL
        HAVING (any_value(a.booking_mode) = 'exclusive' AND count(*) > 1) OR sum(b.guests + 1) > any_value(a.capacity))"""),
    ("coherencia:parqueos por proyecto", "SELECT count(*) FROM stg_projects p WHERE visitor_parking_spaces <> (SELECT count(*) FROM stg_parking_spaces s WHERE s.project_id = p.project_id)"),
    ("coherencia:unidad 804 central", "SELECT CASE WHEN count(*) = 1 THEN 0 ELSE 1 END FROM stg_units u JOIN stg_sales s USING (unit_id) WHERE u.unit_id = 'P01-TN-804' AND u.progress_actual = 75"),
    ("coherencia:804 enganche pagado Q60,000 de Q100,000", "SELECT CASE WHEN (SELECT sum(amount_paid) FROM stg_payments WHERE unit_id = 'P01-TN-804') = 60000 AND (SELECT enganche_gtq FROM stg_sales WHERE unit_id = 'P01-TN-804') = 100000 THEN 0 ELSE 1 END"),
    ("coherencia:avance de unidades = ponderado del corte", f"SELECT count(*) FROM stg_units u JOIN (SELECT unit_id, sum(weight * actual_pct / 100.0) a FROM stg_construction_progress WHERE snapshot_date = {T} GROUP BY unit_id) p USING (unit_id) WHERE abs(u.progress_actual - p.a) > 0.6"),
    # privacidad
    ("privacidad:correos sintéticos", "SELECT count(*) FROM stg_customers WHERE email NOT LIKE '%@example.test'"),
    ("privacidad:teléfonos sintéticos", "SELECT count(*) FROM stg_customers WHERE phone NOT LIKE '+502 5550 %'"),
    ("privacidad:documentos enmascarados", "SELECT count(*) FROM stg_access_passes WHERE doc_hint NOT LIKE 'Doc. ****%'"),
]


def run_checks(con, checks=STAGING_CHECKS) -> list[dict]:
    out = []
    for name, sql in checks:
        n = con.execute(sql).fetchone()[0]
        out.append(dict(check=name, violations=int(n), passed=int(n) == 0))
    return out


MART_CHECKS = [
    ("marts:fact_sales = ventas origen", "SELECT abs((SELECT count(*) FROM fact_sales) - (SELECT count(*) FROM stg_sales))"),
    ("marts:fact_sales_funnel = leads", "SELECT abs((SELECT count(*) FROM fact_sales_funnel) - (SELECT count(*) FROM stg_leads))"),
    ("marts:fact_payments = pagos", "SELECT abs((SELECT sum(amount_due) FROM fact_payments) - (SELECT sum(amount_due) FROM stg_payments))"),
    ("marts:fact_services = órdenes", "SELECT abs((SELECT count(*) FROM fact_services) - (SELECT count(*) FROM stg_work_orders))"),
    ("marts:fact_orders = líneas", "SELECT abs((SELECT count(*) FROM fact_orders) - (SELECT count(*) FROM stg_order_lines))"),
    ("marts:fact_incidents = incidentes", "SELECT abs((SELECT count(*) FROM fact_incidents) - (SELECT count(*) FROM stg_incidents))"),
    ("marts:fact_bookings = reservas", "SELECT abs((SELECT count(*) FROM fact_bookings) - (SELECT count(*) FROM stg_amenity_bookings))"),
    ("marts:fact_construction_progress = snapshots", "SELECT abs((SELECT count(*) FROM fact_construction_progress) - (SELECT count(*) FROM stg_construction_progress))"),
    ("marts:fact_access_events = eventos", "SELECT abs((SELECT count(*) FROM fact_access_events) - (SELECT count(*) FROM stg_access_events))"),
    ("marts:cube_funnel suma leads", "SELECT abs((SELECT sum(leads) FROM cube_funnel) - (SELECT count(*) FROM stg_leads))"),
    ("marts:cube_sales suma ingresos", "SELECT abs((SELECT sum(revenue_gtq) FROM cube_sales) - (SELECT sum(price_gtq) FROM stg_sales))"),
    ("marts:cube_orders suma GMV", "SELECT abs(round((SELECT sum(gmv_gtq) FROM cube_orders) - (SELECT sum(line_total) FROM stg_order_lines), 2))"),
    ("marts:cube_services suma órdenes", "SELECT abs((SELECT sum(orders) FROM cube_services) - (SELECT count(*) FROM stg_work_orders))"),
    ("marts:cube_incidents suma", "SELECT abs((SELECT sum(opened) FROM cube_incidents) - (SELECT count(*) FROM stg_incidents))"),
    ("marts:claves nulas en hechos", "SELECT count(*) FROM fact_sales WHERE unit_key IS NULL OR project_key IS NULL OR customer_key IS NULL OR channel_key IS NULL"),
    ("marts:kpi compras = ventas", "SELECT abs((SELECT value FROM kpi_values WHERE kpi_id = 'purchases' AND project_id = 'ALL') - (SELECT count(*) FROM stg_sales))"),
]
