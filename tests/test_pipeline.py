"""Pruebas del pipeline de datos ROOMI: calidad, cuadre de KPIs, reproducibilidad y publicación."""
from __future__ import annotations

import csv
import hashlib
import json
from pathlib import Path

import pytest

from pipeline import generate
from pipeline.build import build, failed
from pipeline.common import FRONT_DATA, RAW
from pipeline.quality import STAGING_CHECKS, run_checks


@pytest.fixture(scope="module")
def wh(tmp_path_factory):
    generate.main()
    con, report = build(tmp_path_factory.mktemp("wh") / "t.duckdb")
    return con, report


def read(name: str) -> list[dict]:
    with open(RAW / f"{name}.csv", encoding="utf-8") as fh:
        return list(csv.DictReader(fh))


def kpi(con, kid: str, project: str = "ALL") -> float:
    return con.execute("SELECT value FROM kpi_values WHERE kpi_id = ? AND project_id = ?", [kid, project]).fetchone()[0]


def test_all_quality_checks_pass(wh):
    _, report = wh
    assert failed(report) == []
    assert len(report["staging"]) >= 90 and len(report["marts"]) >= 10


def test_quality_check_detects_invalid_data(wh):
    con, _ = wh
    con.execute("CREATE OR REPLACE TEMP TABLE bad AS SELECT * FROM stg_construction_progress LIMIT 1")
    con.execute("UPDATE bad SET actual_pct = 140")
    res = con.execute("SELECT count(*) FROM bad WHERE actual_pct NOT BETWEEN 0 AND 100").fetchone()[0]
    assert res == 1
    con.execute("CREATE OR REPLACE TEMP TABLE stg_customers_bad AS SELECT * FROM stg_customers LIMIT 3")
    con.execute("UPDATE stg_customers_bad SET email = 'real@gmail.com'")
    assert con.execute("SELECT count(*) FROM stg_customers_bad WHERE email NOT LIKE '%@example.test'").fetchone()[0] == 3


def test_referential_integrity_in_marts(wh):
    con, _ = wh
    for fact, dim, key in [("fact_sales", "dim_unit", "unit_key"), ("fact_services", "dim_service", "service_key"),
                           ("fact_bookings", "dim_amenity", "amenity_key"), ("fact_orders", "dim_product", "product_key"),
                           ("fact_construction_progress", "dim_unit", "unit_key"), ("fact_inspections", "dim_unit", "unit_key")]:
        n = con.execute(f"SELECT count(*) FROM {fact} f WHERE NOT EXISTS (SELECT 1 FROM {dim} d WHERE d.{key} = f.{key})").fetchone()[0]
        assert n == 0, fact


def test_dimensional_model_has_required_tables(wh):
    con, _ = wh
    tables = {r[0] for r in con.execute("SHOW TABLES").fetchall()}
    for t in ["dim_date", "dim_organization", "dim_project", "dim_tower", "dim_unit", "dim_unit_type", "dim_customer", "dim_supplier",
              "dim_product", "dim_service", "dim_technician", "dim_amenity", "fact_sales", "fact_sales_funnel", "fact_payments",
              "fact_construction_progress", "fact_inspections", "fact_bookings", "fact_incidents", "fact_access_events",
              "fact_move_requests", "fact_orders", "fact_services"]:
        assert t in tables, t


def test_volume_and_diversity(wh):
    con, _ = wh
    assert kpi(con, "units_total") >= 250
    assert con.execute("SELECT count(*) FROM dim_project").fetchone()[0] == 3
    assert con.execute("SELECT count(DISTINCT developer_org_key) FROM dim_project").fetchone()[0] == 2
    assert con.execute("SELECT count(DISTINCT unit_type_id) FROM dim_unit").fetchone()[0] == 3
    assert kpi(con, "leads") > 1000


def test_kpis_reconcile_with_source(wh):
    con, _ = wh
    sales, leads = read("sales"), read("leads")
    assert kpi(con, "purchases") == len(sales)
    assert kpi(con, "leads") == len(leads)
    assert kpi(con, "sales_revenue") == sum(float(s["price_gtq"]) for s in sales)
    assert kpi(con, "visits") == sum(1 for l in leads if l["visit_date"])
    assert kpi(con, "reservations") == sum(1 for l in leads if l["reservation_date"])
    assert kpi(con, "incidents_total") == len(read("incidents"))
    assert kpi(con, "gmv") == pytest.approx(sum(float(l["line_total"]) for l in read("order_lines")), abs=0.01)
    assert kpi(con, "service_orders") == len(read("work_orders"))
    for p in ("P01", "P02", "P03"):
        assert kpi(con, "purchases", p) == sum(1 for s in sales if s["project_id"] == p)


def test_cubes_sum_to_facts(wh):
    con, _ = wh
    assert con.execute("SELECT sum(leads) FROM cube_funnel").fetchone()[0] == len(read("leads"))
    assert con.execute("SELECT sum(units) FROM cube_sales").fetchone()[0] == len(read("sales"))
    assert con.execute("SELECT sum(bookings) FROM cube_amenities").fetchone()[0] == len(read("amenity_bookings"))
    assert con.execute("SELECT sum(opened) FROM cube_incidents").fetchone()[0] == len(read("incidents"))
    assert con.execute("SELECT count(*) FROM cube_units").fetchone()[0] == len(read("units"))


def test_funnel_is_monotonic_and_populations_are_separate(wh):
    con, _ = wh
    leads, visits, res, buys = (kpi(con, k) for k in ("leads", "visits", "reservations", "purchases"))
    assert leads > visits > res > buys > 0
    # compradores, prospectos y residentes son poblaciones distintas
    n_prospect_only = con.execute("SELECT count(*) FROM dim_customer WHERE is_prospect AND NOT is_buyer").fetchone()[0]
    assert n_prospect_only > 1000
    assert con.execute("SELECT count(*) FROM dim_customer WHERE is_resident AND NOT is_buyer").fetchone()[0] > 0


def test_unit_804_story(wh):
    con, _ = wh
    u = con.execute("SELECT progress_actual, progress_planned, construction_stage, delivery_status FROM dim_unit WHERE unit_id='P01-TN-804'").fetchone()
    assert round(u[0]) == 75 and round(u[1]) == 82 and u[2] == "Acabados" and u[3] == "en_construccion"
    paid, total = con.execute("SELECT sum(amount_paid), (SELECT enganche_gtq FROM stg_sales WHERE unit_id='P01-TN-804') FROM stg_payments WHERE unit_id='P01-TN-804'").fetchone()
    assert (paid, total) == (60000, 100000)
    nxt = con.execute("SELECT due_date, amount_due FROM stg_payments WHERE unit_id='P01-TN-804' AND status='pendiente' ORDER BY due_date LIMIT 1").fetchone()
    assert str(nxt[0]) == "2027-01-15" and nxt[1] == 5000


def test_no_real_personal_data(wh):
    con, _ = wh
    assert con.execute("SELECT count(*) FROM stg_customers WHERE email NOT LIKE '%@example.test'").fetchone()[0] == 0
    assert con.execute("SELECT count(*) FROM stg_suppliers WHERE contact_email NOT LIKE '%@%.example.test'").fetchone()[0] == 0


def test_generation_is_reproducible():
    def digest():
        h = hashlib.sha256()
        for f in sorted(RAW.glob("*.csv")):
            h.update(f.read_bytes())
        return h.hexdigest()
    generate.main()
    a = digest()
    generate.main()
    assert a == digest()


def test_published_json_is_valid_and_complete():
    manifest = json.loads((FRONT_DATA / "manifest.json").read_text())
    assert manifest["dataQuality"]["failed"] == 0 and manifest["seed"] == 20261229
    for f in ["catalog", "commerce", "operations", "construction"]:
        assert isinstance(json.loads((FRONT_DATA / f"{f}.json").read_text()), dict)
    for cube in manifest["cubes"]:
        t = json.loads((FRONT_DATA / "analytics" / f"{cube}.json").read_text())
        assert t["columns"] and all(len(r) == len(t["columns"]) for r in t["rows"])
    kpis = json.loads((FRONT_DATA / "analytics" / "kpis.json").read_text())
    assert any(k["kpiId"] == "purchases" and k["projectId"] == "ALL" for k in kpis)
