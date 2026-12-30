"""Publica JSON validados hacia data/exports y frontend/public/data."""
from __future__ import annotations

import json
import shutil
from datetime import date, datetime, time
from decimal import Decimal

from .common import EXPORTS, FRONT_DATA, NOW, SEED, TODAY

SCHEMA_VERSION = 1
CUBES = ["funnel", "sales", "payments", "units", "progress", "partidas", "quality", "corrections", "residents", "amenities",
         "orders", "engagement", "services", "incidents", "access", "operations", "inventory"]
LAST_OPS = "DATE '2026-12-01'"


def camel(s: str) -> str:
    p = s.split("_")
    return p[0] + "".join(x.capitalize() for x in p[1:])


def conv(v):
    if isinstance(v, datetime):
        return v.strftime("%Y-%m-%dT%H:%M:%S")
    if isinstance(v, date):
        return v.isoformat()
    if isinstance(v, time):
        return v.strftime("%H:%M")
    if isinstance(v, Decimal):
        return float(v)
    if isinstance(v, float):
        return round(v, 4)
    return v


def rows(con, sql: str) -> list[dict]:
    cur = con.execute(sql)
    cols = [camel(c[0]) for c in cur.description]
    return [{c: conv(v) for c, v in zip(cols, r)} for r in cur.fetchall()]


def table(con, sql: str) -> dict:
    cur = con.execute(sql)
    return {"columns": [camel(c[0]) for c in cur.description], "rows": [[conv(v) for v in r] for r in cur.fetchall()]}


def dump(name: str, payload, folder=None) -> None:
    for base in ([EXPORTS] + ([FRONT_DATA] if folder is None else [])):
        path = base / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def export_all(con, dq_report: dict) -> dict:
    for base in (EXPORTS, FRONT_DATA):
        if base.exists():
            for f in base.glob("**/*.json"):
                f.unlink()
    counts: dict[str, int] = {}

    catalog = {
        "organizations": rows(con, "SELECT org_id, name, org_type FROM stg_organizations"),
        "projects": rows(con, "SELECT * FROM stg_projects ORDER BY project_id"),
        "towers": rows(con, "SELECT * FROM stg_towers ORDER BY tower_id"),
        "unitTypes": rows(con, "SELECT * EXCLUDE (has_vent_duct, has_220v), has_vent_duct, has_220v FROM stg_unit_types ORDER BY unit_type_id"),
        "units": rows(con, """SELECT u.unit_id, u.project_id, u.tower_id, u.unit_type_id, u.level, u.number, u.list_price_gtq, u.orientation,
            u.planned_delivery_date, u.delivered_date, d.commercial_status FROM stg_units u JOIN dim_unit d USING (unit_id) ORDER BY u.unit_id"""),
        "people": rows(con, """SELECT c.customer_id, c.full_name, c.email, c.phone FROM stg_customers c
            WHERE c.customer_id IN (SELECT customer_id FROM stg_residents UNION SELECT customer_id FROM stg_sales) ORDER BY 1"""),
        "residents": rows(con, "SELECT resident_id, customer_id, unit_id, project_id, tenure, move_in_date, household_size, has_pet, has_vehicle, works_from_home, preferred_amenity, app_active FROM stg_residents ORDER BY 1"),
        "buyers": rows(con, "SELECT s.sale_id, s.unit_id, s.customer_id, s.sale_date, s.price_gtq, s.enganche_gtq, s.reserva_gtq FROM stg_sales s ORDER BY 1"),
        "personas": rows(con, "SELECT * FROM stg_personas"),
        "amenities": rows(con, "SELECT * FROM stg_amenities ORDER BY amenity_id"),
        "services": rows(con, "SELECT * FROM stg_services_catalog ORDER BY service_code"),
        "technicians": rows(con, "SELECT * FROM stg_technicians ORDER BY technician_id"),
    }
    commerce = {
        "suppliers": rows(con, "SELECT * FROM stg_suppliers ORDER BY supplier_id"),
        "products": rows(con, "SELECT * FROM stg_products ORDER BY product_id"),
        "supplierProjects": rows(con, "SELECT * FROM stg_supplier_projects"),
        "groupBuys": rows(con, "SELECT * FROM stg_group_buys"),
        "orders": rows(con, "SELECT * FROM stg_orders WHERE order_date >= DATE '2026-09-01' ORDER BY order_id"),
        "orderLines": rows(con, "SELECT l.* FROM stg_order_lines l JOIN stg_orders o USING (order_id) WHERE o.order_date >= DATE '2026-09-01' ORDER BY l.line_id"),
    }
    ops = {
        "moves": rows(con, "SELECT * FROM stg_move_requests ORDER BY created_at"),
        "passes": rows(con, f"SELECT * FROM stg_access_passes WHERE valid_from >= {LAST_OPS} ORDER BY valid_from"),
        "accessEvents": rows(con, f"SELECT e.* FROM stg_access_events e JOIN stg_access_passes p USING (pass_id) WHERE p.valid_from >= {LAST_OPS} ORDER BY e.event_time"),
        "bookings": rows(con, f"SELECT * FROM stg_amenity_bookings WHERE booking_date >= {LAST_OPS} ORDER BY booking_date, start_time"),
        "parking": rows(con, "SELECT * FROM stg_parking_spaces ORDER BY space_id"),
        "announcements": rows(con, "SELECT * FROM stg_announcements ORDER BY publish_at DESC"),
        "chat": rows(con, "SELECT * FROM stg_chat_messages ORDER BY sent_at"),
        "listings": rows(con, "SELECT * FROM stg_listings ORDER BY created_at DESC"),
        "incidents": rows(con, "SELECT * FROM stg_incidents WHERE created_at >= TIMESTAMP '2026-10-01' OR status IN ('abierto','asignado','en_proceso') ORDER BY created_at"),
        "incidentEvents": rows(con, "SELECT e.* FROM stg_incident_events e JOIN stg_incidents i USING (incident_id) WHERE i.created_at >= TIMESTAMP '2026-10-01' OR i.status IN ('abierto','asignado','en_proceso') ORDER BY e.event_time"),
        "payments": rows(con, "SELECT * FROM stg_payments WHERE unit_id IN (SELECT unit_id FROM stg_units WHERE delivered_date IS NULL) ORDER BY unit_id, seq"),
        "workOrders": rows(con, "SELECT * FROM stg_work_orders WHERE requested_at >= TIMESTAMP '2026-09-01' OR status <> 'cerrada' ORDER BY requested_at"),
        "observations": rows(con, "SELECT * FROM stg_observations WHERE unit_id IN (SELECT unit_id FROM stg_units WHERE delivered_date >= DATE '2026-09-01') ORDER BY 1"),
    }
    construction = {
        "partidas": table(con, f"SELECT unit_id, partida, weight, planned_pct, actual_pct FROM stg_construction_progress WHERE snapshot_date = DATE '{TODAY}' ORDER BY unit_id, weight DESC, partida"),
        "history804": rows(con, "SELECT snapshot_date, partida, planned_pct, actual_pct FROM stg_construction_progress WHERE unit_id = 'P01-TN-804' ORDER BY 1, 2"),
        "events": rows(con, "SELECT event_id, unit_id, event_date, title, detail, actor, partida FROM stg_construction_events WHERE event_date >= DATE '2026-09-01' OR unit_id = 'P01-TN-804' ORDER BY event_date"),
    }
    for name, obj in (("catalog", catalog), ("commerce", commerce), ("operations", ops), ("construction", construction)):
        counts[name] = sum(len(v) if isinstance(v, list) else len(v["rows"]) for v in obj.values())
        dump(f"{name}.json", obj)
    for cube in CUBES:
        t = table(con, f"SELECT * FROM cube_{cube}")
        counts[f"cube_{cube}"] = len(t["rows"])
        dump(f"analytics/{cube}.json", t)
    kp = rows(con, "SELECT * FROM kpi_values ORDER BY kpi_id, project_id")
    dump("analytics/kpis.json", kp)
    manifest = {
        "schemaVersion": SCHEMA_VERSION, "seed": SEED, "demoToday": TODAY.isoformat(), "demoNow": NOW.strftime("%Y-%m-%dT%H:%M:%S"),
        "generator": "roomi-pipeline/1.0", "rowCounts": counts, "cubes": CUBES,
        "dataQuality": {"checks": sum(len(v) for v in dq_report.values()),
                        "failed": sum(1 for v in dq_report.values() for c in v if not c["passed"])},
    }
    dump("manifest.json", manifest)
    (EXPORTS / "dq_report.json").write_text(json.dumps(dq_report, ensure_ascii=False, indent=1), encoding="utf-8")
    return manifest
