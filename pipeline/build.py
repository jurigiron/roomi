"""Construye el almacén DuckDB: staging → calidad → marts → semántica."""
from __future__ import annotations

import duckdb

from .common import RAW, SQL_DIR, TODAY, WAREHOUSE
from .quality import MART_CHECKS, STAGING_CHECKS, run_checks


def run_sql_dir(con, folder: str) -> list[str]:
    ran = []
    for f in sorted((SQL_DIR / folder).glob("*.sql")):
        sql = f.read_text(encoding="utf-8").replace("{RAW}", str(RAW)).replace("{TODAY}", TODAY.isoformat())
        con.execute(sql)
        ran.append(f.name)
    return ran


def build(db_path=WAREHOUSE) -> tuple[duckdb.DuckDBPyConnection, dict]:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    if db_path.exists():
        db_path.unlink()
    con = duckdb.connect(str(db_path))
    report: dict = {}
    run_sql_dir(con, "staging")
    report["staging"] = run_checks(con, STAGING_CHECKS)
    if not all(c["passed"] for c in report["staging"]):
        return con, report
    run_sql_dir(con, "marts")
    run_sql_dir(con, "semantic")
    report["marts"] = run_checks(con, MART_CHECKS)
    return con, report


def failed(report: dict) -> list[dict]:
    return [c for section in report.values() for c in section if not c["passed"]]
