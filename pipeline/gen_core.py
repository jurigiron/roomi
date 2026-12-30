"""Generación de estructura inmobiliaria: organizaciones, proyectos, unidades, avance de obra e inspecciones."""
from __future__ import annotations

import random
from datetime import timedelta

from .common import NOW, TODAY, d, dt, month_ends, smoothstep, weighted, write_csv

PARTIDAS = [("Estructura", 25), ("Instalaciones", 25), ("Acabados", 25), ("Equipamiento", 15), ("Inspección", 10)]
WINDOWS = [(0, 40), (20, 65), (45, 90), (60, 95), (90, 100)]

PROJECTS = [
    dict(id="P01", name="Alameda 15", dev="ORG-D1", adm="ORG-A1", muni="Guatemala", zone="Zona 15",
         address="Boulevard Vista Hermosa 18-40", launch="2024-07-01", final="2027-12-15", m2=9800,
         pattern=["A", "C", "A", "B"], parking=12, towers=[("TN", "Torre Norte", 12), ("TS", "Torre Sur", 12)]),
    dict(id="P02", name="Bosques de San Cristóbal", dev="ORG-D1", adm="ORG-A2", muni="Mixco", zone="San Cristóbal",
         address="Calzada San Cristóbal 4-12", launch="2024-10-01", final="2027-11-30", m2=8200,
         pattern=["A", "B", "B", "C"], parking=12, towers=[("T1", "Torre Roble", 10), ("T2", "Torre Cedro", 10)]),
    dict(id="P03", name="Parque Ceiba", dev="ORG-D2", adm="ORG-A3", muni="Santa Catarina Pinula", zone="Km 14",
         address="Ruta a El Salvador Km 14.5", launch="2025-03-01", final="2028-06-30", m2=8900,
         pattern=["B", "A", "C", "A"], parking=16,
         towers=[("TA", "Torre Ámbar", 9), ("TB", "Torre Brisa", 9), ("TC", "Torre Cima", 9)]),
]

DELIVERY = {
    ("P01", "TN"): [(1, 3, "2026-06-30"), (4, 5, "2026-09-15"), (6, 7, "2026-12-10"), (8, 10, "2027-08-31"), (11, 12, "2027-12-15")],
    ("P01", "TS"): [(1, 2, "2026-08-31"), (3, 4, "2026-11-20"), (5, 8, "2027-09-30"), (9, 12, "2028-02-28")],
    ("P02", "T1"): [(1, 3, "2026-05-15"), (4, 6, "2026-10-15"), (7, 10, "2027-06-30")],
    ("P02", "T2"): [(1, 3, "2026-11-30"), (4, 7, "2027-05-31"), (8, 10, "2027-11-30")],
    ("P03", "TA"): [(1, 1, "2026-12-15"), (2, 5, "2027-08-31"), (6, 9, "2028-03-31")],
    ("P03", "TB"): [(1, 4, "2027-09-30"), (5, 9, "2028-05-31")],
    ("P03", "TC"): [(1, 9, "2028-06-30")],
}

LEVEL_PROGRESS = {
    ("P01", "TN"): {8: [100, 92, 88, 75], 9: [63, 47, 25, 35], 10: [22, 18, 15, 20], 11: [10, 8, 12, 5], 12: [3, 0, 5, 0]},
    ("P01", "TS"): {5: 95, 6: 85, 7: 70, 8: 55, 9: 40, 10: 28, 11: 15, 12: 5},
    ("P02", "T1"): {7: 96, 8: 80, 9: 62, 10: 45},
    ("P02", "T2"): {4: 98, 5: 88, 6: 74, 7: 58, 8: 40, 9: 25, 10: 12},
    ("P03", "TA"): {2: 98, 3: 85, 4: 70, 5: 55, 6: 40, 7: 25, 8: 12, 9: 5},
    ("P03", "TB"): {1: 92, 2: 80, 3: 66, 4: 52, 5: 38, 6: 25, 7: 14, 8: 6, 9: 0},
    ("P03", "TC"): {1: 70, 2: 58, 3: 44, 4: 30, 5: 20, 6: 12, 7: 5, 8: 0, 9: 0},
}
TOWER_START = {"TN": "2025-01-15", "TS": "2025-04-01", "T1": "2025-03-01", "T2": "2025-06-01",
               "TA": "2025-10-01", "TB": "2025-11-01", "TC": "2025-12-01"}
TOWER_DELAY = {"TN": 5, "TS": 8, "T1": 3, "T2": 6, "TA": 4, "TB": 5, "TC": 2}

# Tipologías: dimensiones reales usadas por el motor de compatibilidad.
UNIT_TYPES = [
    dict(unit_type_id="A", name="Tipo A", area_m2=55, bedrooms=1, bathrooms=1, parking_spots=1,
         kitchen_niche_w_cm=62, kitchen_niche_h_cm=175, kitchen_niche_d_cm=64, hood_niche_w_cm=60,
         laundry_niche_w_cm=60, laundry_niche_d_cm=60, living_wall_cm=380, living_window_w_cm=180,
         bedroom_w_cm=300, bedroom_d_cm=300, ceiling_cm=245, has_vent_duct=False, heater_provision="electrico", has_220v=False),
    dict(unit_type_id="B", name="Tipo B", area_m2=75, bedrooms=2, bathrooms=2, parking_spots=1,
         kitchen_niche_w_cm=68, kitchen_niche_h_cm=180, kitchen_niche_d_cm=68, hood_niche_w_cm=60,
         laundry_niche_w_cm=66, laundry_niche_d_cm=65, living_wall_cm=450, living_window_w_cm=240,
         bedroom_w_cm=330, bedroom_d_cm=340, ceiling_cm=245, has_vent_duct=True, heater_provision="electrico", has_220v=True),
    dict(unit_type_id="C", name="Tipo C", area_m2=95, bedrooms=3, bathrooms=2, parking_spots=2,
         kitchen_niche_w_cm=78, kitchen_niche_h_cm=182, kitchen_niche_d_cm=72, hood_niche_w_cm=76,
         laundry_niche_w_cm=70, laundry_niche_d_cm=70, living_wall_cm=560, living_window_w_cm=320,
         bedroom_w_cm=360, bedroom_d_cm=380, ceiling_cm=245, has_vent_duct=True, heater_provision="gas", has_220v=True),
]
AREA = {t["unit_type_id"]: t["area_m2"] for t in UNIT_TYPES}


def partidas_from_stage(p: float) -> list[float]:
    return [max(0.0, min(1.0, (p - a) / (b - a))) * 100 for a, b in WINDOWS]


def overall_of(parts: list[float]) -> float:
    return sum(w * v / 100 for (_, w), v in zip(PARTIDAS, parts))


def partidas_for_overall(target: float) -> list[float]:
    if target <= 0:
        return [0.0] * 5
    if target >= 100:
        return [100.0] * 5
    lo, hi = 0.0, 100.0
    for _ in range(40):
        mid = (lo + hi) / 2
        if overall_of(partidas_from_stage(mid)) < target:
            lo = mid
        else:
            hi = mid
    return [round(x, 1) for x in partidas_from_stage(hi)]


def build_core(r: random.Random) -> dict:
    orgs = [
        dict(org_id="ORG-ROOMI", name="ROOMI", org_type="plataforma"),
        dict(org_id="ORG-D1", name="Altos del Valle Desarrollos", org_type="desarrolladora"),
        dict(org_id="ORG-D2", name="Inmobiliaria Nube Verde", org_type="desarrolladora"),
        dict(org_id="ORG-A1", name="Administración Alameda 15", org_type="administracion"),
        dict(org_id="ORG-A2", name="Administración Bosques de San Cristóbal", org_type="administracion"),
        dict(org_id="ORG-A3", name="Administración Parque Ceiba", org_type="administracion"),
    ]
    projects, towers, units = [], [], []
    for p in PROJECTS:
        projects.append(dict(project_id=p["id"], name=p["name"], developer_org_id=p["dev"], admin_org_id=p["adm"],
                             municipality=p["muni"], zone=p["zone"], address=p["address"], launch_date=p["launch"],
                             planned_final_delivery=p["final"], visitor_parking_spaces=p["parking"]))
        for code, tname, levels in p["towers"]:
            tid = f"{p['id']}-{code}"
            towers.append(dict(tower_id=tid, project_id=p["id"], code=code, name=tname, levels=levels, units_per_level=4))
            for lv in range(1, levels + 1):
                for pos in range(1, 5):
                    tcode = p["pattern"][pos - 1]
                    num = lv * 100 + pos
                    plan = next(dd for a, b, dd in DELIVERY[(p["id"], code)] if a <= lv <= b)
                    area = AREA[tcode]
                    price = round(area * p["m2"] * (1 + 0.006 * (lv - 1)), -3)
                    if tid == "P01-TN" and num == 804:
                        price = 748000
                    units.append(dict(unit_id=f"{tid}-{num}", project_id=p["id"], tower_id=tid, unit_type_id=tcode,
                                      level=lv, number=num, list_price_gtq=int(price),
                                      orientation=["Norte", "Oriente", "Sur", "Poniente"][(pos + lv) % 4],
                                      planned_delivery_date=d(plan), delivered_date=None))
    # avance actual y planificado
    today_prog = {}
    for u in units:
        pid, code = u["project_id"], u["tower_id"].split("-")[1]
        plan = u["planned_delivery_date"]
        key = (pid, code)
        delivered = plan <= TODAY
        if delivered:
            actual, planned = 100.0, 100.0
            u["delivered_date"] = plan + timedelta(days=r.randint(0, 9)) if plan < TODAY - timedelta(days=12) else plan
            if u["delivered_date"] > TODAY:
                u["delivered_date"] = plan
        else:
            lp = LEVEL_PROGRESS[key].get(u["level"])
            pos = u["number"] % 100
            base = lp[pos - 1] if isinstance(lp, list) else lp
            noise = 0 if (isinstance(lp, list) or base in (0, 100)) else r.randint(-4, 4)
            actual = float(max(0, min(99 if base < 100 else 100, base + noise)))
            delay = max(-3, round(r.gauss(TOWER_DELAY[code], 3)))
            planned = float(min(100, max(actual - 2, actual + delay))) if actual < 100 else 100.0
        today_prog[u["unit_id"]] = (actual, planned)
    today_prog["P01-TN-804"] = (75.0, 82.0)

    progress, events = [], []
    snaps = month_ends(d("2025-01-01"), TODAY - timedelta(days=1)) + [TODAY]
    for u in units:
        actual, planned = today_prog[u["unit_id"]]
        if u["delivered_date"]:
            end = u["delivered_date"] - timedelta(days=20)
        elif actual >= 100:
            end = TODAY - timedelta(days=12)
        else:
            end = TODAY
        dur = timedelta(days=int(60 + 4.2 * actual))
        start = max(d(TOWER_START[u["tower_id"].split("-")[1]]), end - dur)
        if end <= start:
            end = start + timedelta(days=45)
        pstart = start - timedelta(days=15)
        u["construction_start"] = start
        u["status_code"] = None
        override = {"P01-TN-804": [100.0, 100.0, 70.0, 50.0, 0.0]}.get(u["unit_id"])
        reached: dict[str, bool] = {}
        for sd in snaps:
            ua = (sd - start).days / max(1, (end - start).days)
            up = (sd - pstart).days / max(1, (end - pstart).days)
            a_t = actual * smoothstep(ua)
            p_t = planned * smoothstep(up)
            if sd == TODAY:
                a_t, p_t = actual, planned
            if a_t <= 0 and p_t <= 0:
                continue
            pa = override if (override and sd == TODAY) else partidas_for_overall(a_t)
            if override and sd != TODAY:
                pa = [min(x, y) for x, y in zip(partidas_for_overall(a_t), override)]
            pp = partidas_for_overall(p_t)
            for (nm, w), av, pv in zip(PARTIDAS, pa, pp):
                progress.append(dict(unit_id=u["unit_id"], snapshot_date=sd, partida=nm, weight=w,
                                     planned_pct=pv, actual_pct=av))
                if av >= 100 and (u["unit_id"], nm) not in reached:
                    reached[(u["unit_id"], nm)] = True
                    events.append(dict(unit_id=u["unit_id"], event_date=sd, title=f"{nm} completada",
                                       detail=f"Partida {nm.lower()} validada al 100% por supervisión.",
                                       actor="Supervisor de obra", partida=nm))
    # bitácora explícita 804
    events = [e for e in events if e["unit_id"] != "P01-TN-804"]
    events += [
        dict(unit_id="P01-TN-804", event_date=d("2026-12-26"), title="Pendiente de inspección", detail="Asignado a control de calidad.", actor="Supervisor de obra", partida="Inspección"),
        dict(unit_id="P01-TN-804", event_date=d("2026-12-27"), title="Acabados en curso", detail="Piso y pintura, avance parcial.", actor="Supervisor de obra", partida="Acabados"),
        dict(unit_id="P01-TN-804", event_date=d("2026-12-28"), title="Instalaciones validadas", detail="Evidencia adjunta por supervisión.", actor="Supervisor de obra", partida="Instalaciones"),
        dict(unit_id="P01-TN-804", event_date=d("2026-10-14"), title="Estructura completada", detail="Losa y muros entregados a instalaciones.", actor="Supervisor de obra", partida="Estructura"),
    ]
    for i, e in enumerate(events, 1):
        e["event_id"] = f"EV-{i:05d}"
    for u in units:
        u.pop("status_code", None)
        u["progress_actual"] = today_prog[u["unit_id"]][0]

    return dict(orgs=orgs, projects=projects, towers=towers, units=units, progress=progress, events=events,
                today_prog=today_prog)


CATS = ["Pisos", "Muros y pintura", "Ventanas", "Puertas", "Grifos y sanitarios", "Iluminación",
        "Tomacorrientes", "Gabinetes", "Acabados"]
CAT_RATE = {"Pisos": .05, "Muros y pintura": .12, "Ventanas": .04, "Puertas": .05, "Grifos y sanitarios": .09,
            "Iluminación": .04, "Tomacorrientes": .05, "Gabinetes": .07, "Acabados": .14}
TOWER_QUALITY = {"TN": 1.0, "TS": 1.35, "T1": .8, "T2": 1.1, "TA": .9}
CAT_ITEMS = {"A": [6, 10, 3, 5, 5, 8, 12, 6, 5], "B": [9, 14, 5, 7, 8, 11, 16, 9, 7], "C": [12, 18, 7, 9, 10, 14, 20, 12, 9]}
INSPECTORS = ["Paola Reyes", "Mario Cano", "Elena Girón"]
RESPONSIBLES = ["Cuadrilla de acabados", "Subcontratista plomería", "Subcontratista eléctrico", "Carpintería de obra"]


def build_inspections(r: random.Random, core: dict) -> tuple[list[dict], list[dict]]:
    inspections, observations = [], []
    n_i = n_o = 0
    for u in core["units"]:
        if not u["delivered_date"] and core["today_prog"][u["unit_id"]][0] < 100:
            continue
        code = u["tower_id"].split("-")[1]
        q = TOWER_QUALITY.get(code, 1.0)
        insp_date = (u["delivered_date"] - timedelta(days=r.randint(8, 18))) if u["delivered_date"] else TODAY - timedelta(days=5)
        n_i += 1
        iid = f"INS-{n_i:05d}"
        reinsp = []
        for cat, items in zip(CATS, CAT_ITEMS[u["unit_type_id"]]):
            obs = sum(1 for _ in range(items) if r.random() < CAT_RATE[cat] * q)
            na = 1 if cat in ("Ventanas", "Puertas") and r.random() < .2 else 0
            inspections.append(dict(inspection_id=iid, unit_id=u["unit_id"], inspection_date=insp_date, kind="entrega",
                                    inspector=r.choice(INSPECTORS), category=cat, items_checked=items - na,
                                    items_conforme=items - na - obs, items_observed=obs, items_na=na))
            for _ in range(obs):
                n_o += 1
                sev = weighted(r, [("menor", 60), ("moderada", 30), ("mayor", 10)])
                fix = {"menor": (2, 9), "moderada": (5, 18), "mayor": (10, 32)}[sev]
                days = r.randint(*fix)
                closed = insp_date + timedelta(days=days)
                status = "cerrada" if closed <= TODAY - timedelta(days=1) and r.random() > .06 else "abierta"
                observations.append(dict(observation_id=f"OBS-{n_o:05d}", inspection_id=iid, unit_id=u["unit_id"], category=cat,
                                         room=r.choice(["Sala-comedor", "Cocina", "Dormitorio principal", "Baño principal", "Dormitorio 2"]),
                                         description=f"Observación de {cat.lower()} detectada en inspección de entrega.",
                                         severity=sev, opened_date=insp_date, closed_date=closed if status == "cerrada" else None,
                                         status=status, responsible=r.choice(RESPONSIBLES), kind="entrega"))
                if status == "cerrada" and days > 6:
                    reinsp.append((cat, closed))
        if reinsp:
            rd = max(c for _, c in reinsp)
            n_i += 1
            rid = f"INS-{n_i:05d}"
            for cat in sorted({c for c, _ in reinsp}):
                cnt = sum(1 for c, _ in reinsp if c == cat)
                inspections.append(dict(inspection_id=rid, unit_id=u["unit_id"], inspection_date=rd, kind="reinspeccion",
                                        inspector=r.choice(INSPECTORS), category=cat, items_checked=cnt,
                                        items_conforme=cnt, items_observed=0, items_na=0))
    return inspections, observations


def write_core(core: dict, inspections: list[dict], observations: list[dict]) -> None:
    write_csv("organizations", core["orgs"])
    write_csv("projects", core["projects"])
    write_csv("towers", core["towers"])
    write_csv("unit_types", UNIT_TYPES)
    cols = ["unit_id", "project_id", "tower_id", "unit_type_id", "level", "number", "list_price_gtq", "orientation",
            "planned_delivery_date", "delivered_date", "construction_start", "progress_actual"]
    write_csv("units", core["units"], cols)
    write_csv("construction_progress", core["progress"])
    write_csv("construction_events", core["events"],
              ["event_id", "unit_id", "event_date", "title", "detail", "actor", "partida"])
    write_csv("inspections", inspections)
    write_csv("observations", observations)
