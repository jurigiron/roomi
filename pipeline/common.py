"""Constantes y utilidades compartidas del pipeline ROOMI."""
from __future__ import annotations

import csv
import random
import unicodedata
from datetime import date, datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
EXPORTS = ROOT / "data" / "exports"
WAREHOUSE = ROOT / "data" / "warehouse" / "roomi.duckdb"
SQL_DIR = ROOT / "sql"
FRONT_DATA = ROOT / "frontend" / "public" / "data"

SEED = 20261229
TODAY = date(2026, 12, 29)
NOW = datetime(2026, 12, 29, 11, 42)


def d(s: str) -> date:
    return date.fromisoformat(s)


def dt(day: date, hh: int = 0, mm: int = 0) -> datetime:
    return datetime(day.year, day.month, day.day, hh, mm)


def weighted(r: random.Random, items):
    tot = sum(w for _, w in items)
    x = r.random() * tot
    for v, w in items:
        x -= w
        if x <= 0:
            return v
    return items[-1][0]


def slug(text: str) -> str:
    t = unicodedata.normalize("NFD", text).encode("ascii", "ignore").decode()
    return "".join(c if c.isalnum() else "." for c in t.lower()).strip(".")


def write_csv(name: str, rows: list[dict], columns: list[str] | None = None) -> None:
    RAW.mkdir(parents=True, exist_ok=True)
    cols = columns or list(rows[0].keys())
    with open(RAW / f"{name}.csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(cols)
        for row in rows:
            out = []
            for c in cols:
                v = row.get(c)
                if v is None:
                    out.append("")
                elif isinstance(v, bool):
                    out.append("true" if v else "false")
                elif isinstance(v, datetime):
                    out.append(v.strftime("%Y-%m-%d %H:%M:%S"))
                elif isinstance(v, date):
                    out.append(v.isoformat())
                elif isinstance(v, float):
                    out.append(f"{v:.2f}".rstrip("0").rstrip(".") if v != int(v) else str(int(v)))
                else:
                    out.append(str(v))
            w.writerow(out)


def smoothstep(u: float) -> float:
    if u <= 0:
        return 0.0
    if u >= 1:
        return 1.0
    return u * u * (3 - 2 * u)


def month_ends(start: date, end: date) -> list[date]:
    out = []
    y, m = start.year, start.month
    while True:
        nxt = date(y + (m == 12), (m % 12) + 1, 1)
        me = nxt - timedelta(days=1)
        if me > end:
            break
        out.append(me)
        y, m = nxt.year, nxt.month
    return out
