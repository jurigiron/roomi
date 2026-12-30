"""Clientes, prospectos, ventas, pagos y residentes."""
from __future__ import annotations

import random
from datetime import timedelta

from .common import TODAY, d, slug, weighted, write_csv
from .gen_core import AREA, PROJECTS

FIRST = ["María", "Ana", "Lucía", "Sofía", "Valeria", "Daniela", "Gabriela", "Andrea", "Carolina", "Paola", "Fernanda",
         "Mónica", "Alejandra", "Karla", "Diana", "Isabel", "Claudia", "Rebeca", "Julia", "Marcela", "José", "Luis",
         "Carlos", "Andrés", "Diego", "Pablo", "Javier", "Roberto", "Marco", "Eduardo", "Fernando", "Rodrigo", "Daniel",
         "Mauricio", "Sergio", "Esteban", "Gustavo", "Héctor", "Rafael", "Álvaro"]
LAST = ["García", "López", "Hernández", "Martínez", "Pérez", "González", "Rodríguez", "Morales", "Castillo", "Ramírez",
        "Méndez", "Aguilar", "Barrios", "Cifuentes", "Estrada", "Monzón", "Archila", "Orellana", "Pineda", "Ruiz",
        "Solares", "Villatoro", "Zelaya", "Osorio", "Alvarado", "Barillas", "Cabrera", "Dávila", "Escobar", "Figueroa",
        "Girón", "Herrera", "Juárez", "Lemus", "Maldonado", "Najarro", "Ovalle", "Paz", "Quiñónez", "Recinos"]

CHANNELS = ["Referidos", "Sala de ventas", "Corredores", "Portales inmobiliarios", "Redes sociales", "Feria o evento", "Publicidad exterior"]
BUY_CH = [("Referidos", 22), ("Sala de ventas", 18), ("Corredores", 16), ("Portales inmobiliarios", 14),
          ("Redes sociales", 13), ("Feria o evento", 10), ("Publicidad exterior", 7)]
LEAD_CH = [("Redes sociales", 30), ("Portales inmobiliarios", 22), ("Corredores", 12), ("Publicidad exterior", 10),
           ("Referidos", 10), ("Sala de ventas", 8), ("Feria o evento", 8)]
P_VISIT = {"Referidos": .30, "Sala de ventas": .45, "Feria o evento": .25, "Corredores": .24,
           "Portales inmobiliarios": .15, "Redes sociales": .14, "Publicidad exterior": .16}
SPEED = {"Referidos": .6, "Sala de ventas": .5, "Feria o evento": .8, "Corredores": .9,
         "Portales inmobiliarios": 1.3, "Redes sociales": 1.4, "Publicidad exterior": 1.5}
MOTIVES = ["Primera vivienda", "Inversión / renta", "Cambio de vivienda"]
MOTIVE_BY_TYPE = {"A": [68, 27, 5], "B": [33, 56, 11], "C": [11, 11, 78]}
LEADS_PER_PROJECT = {"P01": 600, "P02": 450, "P03": 480}
SOLD_RATE = {"P01": .62, "P02": .55, "P03": .45}
AMENITY_PREF = ["Gimnasio", "Rooftop", "Piscina", "Salón social", "Coworking", "Área infantil"]


class People:
    def __init__(self, r: random.Random):
        self.r, self.rows, self.n = r, [], 0

    def new(self, kind: str, created, name: str | None = None, cid: str | None = None) -> str:
        self.n += 1
        nm = name or f"{self.r.choice(FIRST)} {self.r.choice(LAST)} {self.r.choice(LAST)}"
        cid = cid or f"C-{self.n:05d}"
        self.rows.append(dict(customer_id=cid, full_name=nm, email=f"{slug(nm)}.{self.n}@example.test",
                              phone=f"+502 5550 {self.n % 10000:04d}", kind=kind, created_date=created))
        return cid


def build_sales(r: random.Random, core: dict) -> dict:
    units = core["units"]
    by_id = {u["unit_id"]: u for u in units}
    proj = {p["id"]: p for p in PROJECTS}
    people = People(r)
    forced = {
        "mariana": people.new("buyer", d("2025-07-20"), "Mariana Estrada Cifuentes"),
        "andres": people.new("buyer", d("2025-02-11"), "Andrés Barrios Lemus"),
        "valeria": people.new("tenant", d("2026-08-02"), "Valeria Monzón Pineda"),
        "hernan": people.new("buyer", d("2025-03-05"), "Hernán Solares Paz"),
    }
    # decidir unidades vendidas
    sold = {}
    for u in units:
        if u["delivered_date"]:
            sold[u["unit_id"]] = True
        else:
            sold[u["unit_id"]] = r.random() < SOLD_RATE[u["project_id"]]
    sold["P01-TN-804"] = True
    sold["P01-TN-704"] = True
    sold["P01-TN-302"] = True
    leads, sales, payments = [], [], []
    lead_n = 0
    sales_units = [u for u in units if sold[u["unit_id"]]]
    forced_owner = {"P01-TN-804": forced["mariana"], "P01-TN-704": forced["andres"], "P01-TN-302": forced["hernan"]}
    for u in sales_units:
        proj_c = proj[u["project_id"]]
        tcode = u["unit_type_id"]
        lead_n += 1
        lid = f"L-{lead_n:05d}"
        ch = weighted(r, BUY_CH)
        motive = weighted(r, list(zip(MOTIVES, MOTIVE_BY_TYPE[tcode])))
        if u["unit_id"] == "P01-TN-804":
            ch, motive = "Referidos", "Primera vivienda"
        if u["unit_id"] == "P01-TN-704":
            motive = "Cambio de vivienda"
        if u["unit_id"] == "P01-TN-302":
            motive = "Inversión / renta"
        lo = d(proj_c["launch"]) + timedelta(days=120)
        hi = TODAY - timedelta(days=3)
        if u["delivered_date"]:
            hi = min(hi, u["delivered_date"] - timedelta(days=30))
        if hi <= lo:
            lo = hi - timedelta(days=30)
        sale_date = lo + timedelta(days=int((hi - lo).days * r.random() ** 1.2))
        if u["unit_id"] == "P01-TN-804":
            sale_date = d("2025-09-12")
        s = SPEED[ch]
        reserv = sale_date - timedelta(days=max(2, int(r.randint(3, 25) * s)))
        visit = reserv - timedelta(days=max(1, int(r.randint(2, 20) * s)))
        created = visit - timedelta(days=max(0, int(r.randint(3, 30) * s)))
        if u["unit_id"] == "P01-TN-804":
            reserv, visit, created = d("2025-08-20"), d("2025-08-03"), d("2025-07-20")
        price = u["list_price_gtq"] if u["unit_id"] == "P01-TN-804" else int(round(u["list_price_gtq"] * r.uniform(.97, 1.0), -3))
        pref = tcode if r.random() < .75 else r.choice(list(AREA))
        cid = forced_owner.get(u["unit_id"]) or people.new("buyer", created)
        leads.append(dict(lead_id=lid, customer_id=cid, project_id=u["project_id"], channel=ch, motive=motive,
                          preferred_area_m2=AREA[pref], budget_gtq=int(round(price * r.uniform(.92, 1.12), -4)),
                          created_date=created, visit_date=visit, reservation_date=reserv, purchase_date=sale_date,
                          status="comprado", sale_id=f"S-{lead_n:05d}", unit_id=u["unit_id"]))
        eng_pct = r.choice([.10, .12, .15])
        enganche = 100000 if u["unit_id"] == "P01-TN-804" else int(round(price * eng_pct, -3))
        reserva = 10000 if u["unit_id"] == "P01-TN-804" else r.choice([5000, 8000, 10000])
        sales.append(dict(sale_id=f"S-{lead_n:05d}", lead_id=lid, customer_id=cid, unit_id=u["unit_id"],
                          project_id=u["project_id"], sale_date=sale_date, price_gtq=price, enganche_gtq=enganche,
                          reserva_gtq=reserva, channel=ch, motive=motive))
        u["_sale"] = sales[-1]
    # pagos
    pay_n = 0
    for s in sales:
        u = by_id[s["unit_id"]]
        n_inst = 18 if s["unit_id"] == "P01-TN-804" else r.choice([8, 10, 12, 15, 18])
        first = d("2026-03-15") if s["unit_id"] == "P01-TN-804" else None
        if first is None:
            y, m = s["sale_date"].year, s["sale_date"].month + 1
            if m > 12:
                y, m = y + 1, 1
            first = d(f"{y}-{m:02d}-15")
        last_ok = (u["delivered_date"] - timedelta(days=10)) if u["delivered_date"] else None
        per = (s["enganche_gtq"] - s["reserva_gtq"]) / n_inst
        per = int(round(per, -2)) if s["unit_id"] != "P01-TN-804" else 5000
        due = [first]
        for i in range(1, n_inst):
            y, m = due[-1].year, due[-1].month + 1
            if m > 12:
                y, m = y + 1, 1
            due.append(d(f"{y}-{m:02d}-15"))
        if last_ok:
            due = [x for x in due if x <= last_ok] or [min(due[0], last_ok)]
        n_inst = len(due)
        amounts = [per] * n_inst
        amounts[-1] = s["enganche_gtq"] - s["reserva_gtq"] - per * (n_inst - 1)
        rows = [("reserva", 0, s["sale_date"] - timedelta(days=5), s["reserva_gtq"])] + \
               [("cuota", i + 1, due[i], amounts[i]) for i in range(n_inst)]
        if s["unit_id"] == "P01-TN-804":
            rows[0] = ("reserva", 0, d("2025-09-12"), 10000)
        for kind, seq, dd, amt in rows:
            pay_n += 1
            paid, status, got = None, "pendiente", 0
            if dd <= TODAY:
                late = r.random() < .08 and s["unit_id"] != "P01-TN-804"
                if late and dd > TODAY - timedelta(days=40) and not u["delivered_date"]:
                    status = "vencido"
                else:
                    paid = dd + timedelta(days=r.randint(0, 6) if late else r.randint(-3, 1))
                    paid = min(paid, TODAY)
                    status, got = "pagado", amt
            payments.append(dict(payment_id=f"PAY-{pay_n:06d}", sale_id=s["sale_id"], unit_id=s["unit_id"],
                                 seq=seq, kind=kind, due_date=dd, paid_date=paid, amount_due=amt, amount_paid=got,
                                 status=status, receipt_no=f"REC-{pay_n:06d}" if status == "pagado" else None))
    # prospectos que no compraron
    proj_sales = {p["id"]: sum(1 for s in sales if s["project_id"] == p["id"]) for p in PROJECTS}
    reserved_active = 0
    for p in PROJECTS:
        n_non = LEADS_PER_PROJECT[p["id"]] - proj_sales[p["id"]]
        launch = d(p["launch"])
        span = (TODAY - launch).days
        for _ in range(n_non):
            lead_n += 1
            ch = weighted(r, LEAD_CH)
            created = launch + timedelta(days=int(span * (r.random() ** .8)))
            area = weighted(r, [(55, 42), (75, 36), (95, 22)])
            visit = reserv = None
            lost = "sin respuesta"
            if r.random() < P_VISIT[ch] * 1.35:
                visit = created + timedelta(days=int(r.randint(3, 30) * SPEED[ch]))
                lost = "no continuó"
                if r.random() < .14:
                    reserv = visit + timedelta(days=int(r.randint(2, 20) * SPEED[ch]))
                    lost = "reserva cancelada"
            if visit and visit > TODAY:
                visit = reserv = None
            if reserv and reserv > TODAY:
                reserv = None
            status = "perdido"
            if created > TODAY - timedelta(days=45) or (reserv and reserv > TODAY - timedelta(days=30)):
                status = "activo"
            cid = people.new("lead", created)
            leads.append(dict(lead_id=f"L-{lead_n:05d}", customer_id=cid, project_id=p["id"], channel=ch,
                              motive=weighted(r, [(MOTIVES[0], 50), (MOTIVES[1], 30), (MOTIVES[2], 20)]) if r.random() > .08 else None,
                              preferred_area_m2=area, budget_gtq=int(round(area * p["m2"] * r.uniform(.75, 1.2), -4)),
                              created_date=created, visit_date=visit, reservation_date=reserv, purchase_date=None,
                              status=status, sale_id=None, unit_id=None, lost_reason=None if status == "activo" else lost))
            if status == "activo" and reserv:
                reserved_active += 1
    # residentes
    residents = []
    res_n = 0
    for u in units:
        if not u["delivered_date"]:
            continue
        s = u["_sale"]
        investor = s["motive"] == "Inversión / renta"
        occupant_cid, tenure = s["customer_id"], "propietario"
        if u["unit_id"] == "P01-TN-302":
            occupant_cid, tenure = forced["valeria"], "inquilino"
        elif investor:
            if r.random() < .9:
                occupant_cid, tenure = people.new("tenant", u["delivered_date"]), "inquilino"
            else:
                continue
        lag = timedelta(days=r.randint(5, 45))
        move_in = u["delivered_date"] + lag
        if u["unit_id"] == "P01-TN-704":
            move_in = None
        elif move_in > TODAY and r.random() < .35:
            move_in = None
        res_n += 1
        moved = move_in is not None and move_in <= TODAY
        residents.append(dict(
            resident_id=f"R-{res_n:04d}", customer_id=occupant_cid, unit_id=u["unit_id"], project_id=u["project_id"],
            tenure=tenure, move_in_date=move_in, household_size=weighted(r, [(1, 22), (2, 38), (3, 24), (4, 12), (5, 4)]),
            has_pet=r.random() < .28, has_vehicle=r.random() < .8, works_from_home=r.random() < .33,
            preferred_amenity=weighted(r, [("Gimnasio", 24), ("Rooftop", 20), ("Piscina", 18), ("Salón social", 14), ("Coworking", 14), ("Área infantil", 10)]),
            satisfaction=(weighted(r, [(5, 40), (4, 36), (3, 16), (2, 6), (1, 2)]) if moved and r.random() > .15 else None),
            app_active=moved and r.random() < .74))
    out_leads = leads
    write_csv("customers", people.rows)
    write_csv("leads", out_leads, ["lead_id", "customer_id", "project_id", "channel", "motive", "preferred_area_m2",
                                    "budget_gtq", "created_date", "visit_date", "reservation_date", "purchase_date",
                                    "status", "sale_id", "unit_id", "lost_reason"])
    write_csv("sales", sales)
    write_csv("payments", payments)
    write_csv("residents", residents)
    return dict(people=people, sales=sales, residents=residents, forced=forced, leads=leads, payments=payments)
