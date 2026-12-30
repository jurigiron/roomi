"""Proveedores, productos, ofertas, compras colectivas, órdenes y servicios técnicos."""
from __future__ import annotations

import random
from collections import defaultdict
from datetime import timedelta

from .common import NOW, TODAY, d, dt, month_ends, weighted, write_csv
from .gen_core import PROJECTS, UNIT_TYPES

SUPPLIERS = [
    ("S01", "Cortinas Tejido Sur", ["cortinas"], "Cortinas a medida con instalación coordinada.", 7, 3, "Pago al confirmar", 12, "Ciudad de Guatemala", 4.7),
    ("S02", "Mobiliario Ceiba", ["muebles"], "Muebles de diseño sobrio para apartamentos compactos.", 6, 8, "Anticipo 50%", 12, "Mixco", 4.6),
    ("S03", "Luz & Forma", ["iluminación"], "Iluminación decorativa y técnica.", 8, 4, "Pago al confirmar", 24, "Ciudad de Guatemala", 4.5),
    ("S04", "ElectroHogar Centroamérica", ["electrodomésticos"], "Línea blanca y electrónica con garantía de fábrica.", 4, 5, "Pago al confirmar", 12, "Guatemala", 4.4),
    ("S05", "Calor Nórdico", ["calentadores"], "Calentadores de agua eléctricos y de gas.", 5, 3, "Pago al confirmar", 24, "Villa Nueva", 4.8),
    ("S06", "Casa Raíz Decoración", ["decoración"], "Decoración y textiles para el hogar.", 8, 4, "Pago al confirmar", 6, "Ciudad de Guatemala", 4.6),
    ("S07", "Telas y Rieles del Valle", ["cortinas"], "Rieles, roller y cortinas listas para instalar.", 6, 5, "Pago al confirmar", 12, "Santa Catarina Pinula", 4.3),
    ("S08", "Línea Roble Muebles", ["muebles"], "Carpintería y mobiliario en madera.", 7, 10, "Anticipo 40%", 18, "San Lucas Sacatepéquez", 4.5),
    ("S09", "Frío Pleno Electrodomésticos", ["electrodomésticos"], "Refrigeración, lavado y cocina.", 4, 4, "Pago al confirmar", 24, "Guatemala", 4.2),
    ("S10", "Lumen Guatemala", ["iluminación"], "Luminarias LED y control inteligente.", 7, 4, "Pago al confirmar", 24, "Guatemala", 4.4),
]
# cat, sub, nombre, proveedor, precio, w, h, d, potencia, voltaje, combustible, ducto, servicio, estilo, motivo
P = [
    ("cortinas", "cortina", "Cortina blackout lino 180", "S01", 780, 180, 240, 0, 0, 0, "na", 0, "INS-CORT", "calido", "cortina"),
    ("cortinas", "cortina", "Cortina blackout lino 240", "S01", 980, 240, 240, 0, 0, 0, "na", 0, "INS-CORT", "calido", "cortina"),
    ("cortinas", "cortina", "Cortina blackout lino 320", "S01", 1290, 320, 240, 0, 0, 0, "na", 0, "INS-CORT", "calido", "cortina"),
    ("cortinas", "cortina", "Cortina sheer translúcida 300", "S07", 620, 300, 240, 0, 0, 0, "na", 0, "INS-CORT", "minimalista", "cortina"),
    ("cortinas", "roller", "Roller enrollable 150", "S07", 450, 150, 220, 0, 0, 0, "na", 0, "INS-CORT", "minimalista", "roller"),
    ("cortinas", "roller", "Roller enrollable 200", "S07", 560, 200, 220, 0, 0, 0, "na", 0, "INS-CORT", "minimalista", "roller"),
    ("cortinas", "roller", "Roller enrollable 280", "S07", 720, 280, 220, 0, 0, 0, "na", 0, "INS-CORT", "moderno", "roller"),
    ("cortinas", "cortina", "Riel doble con cortina 350", "S01", 1650, 350, 240, 0, 0, 0, "na", 0, "INS-CORT", "moderno", "cortina"),
    ("muebles", "sofa", "Sofá 2 plazas Ceiba", "S02", 3200, 160, 90, 88, 0, 0, "na", 0, None, "calido", "sofa"),
    ("muebles", "sofa", "Sofá 3 plazas Ceiba", "S02", 4800, 220, 90, 95, 0, 0, "na", 0, None, "calido", "sofa"),
    ("muebles", "sofa", "Sofá esquinero Roble", "S08", 7200, 280, 90, 160, 0, 0, "na", 0, None, "moderno", "sofa"),
    ("muebles", "comedor", "Mesa de comedor 4 puestos", "S08", 2900, 140, 75, 80, 0, 0, "na", 0, None, "rustico", "mesa"),
    ("muebles", "comedor", "Mesa de comedor 6 puestos", "S08", 3800, 180, 75, 90, 0, 0, "na", 0, None, "rustico", "mesa"),
    ("muebles", "cama", "Cama full con base", "S02", 2600, 140, 40, 205, 0, 0, "na", 0, None, "minimalista", "cama"),
    ("muebles", "cama", "Cama queen con base", "S02", 3100, 165, 40, 215, 0, 0, "na", 0, None, "minimalista", "cama"),
    ("muebles", "cama", "Cama king con base", "S08", 3900, 195, 40, 215, 0, 0, "na", 0, None, "calido", "cama"),
    ("muebles", "escritorio", "Escritorio 120", "S02", 1350, 120, 75, 60, 0, 0, "na", 0, None, "minimalista", "escritorio"),
    ("muebles", "almacenaje", "Librero 80 x 180", "S08", 1100, 80, 180, 30, 0, 0, "na", 0, None, "rustico", "librero"),
    ("muebles", "mesa", "Mesa de centro 90", "S02", 780, 90, 40, 50, 0, 0, "na", 0, None, "calido", "mesa"),
    ("muebles", "comedor", "Juego de 4 sillas", "S08", 1600, 180, 90, 45, 0, 0, "na", 0, None, "moderno", "silla"),
    ("muebles", "almacenaje", "Rack para televisión 150", "S02", 1450, 150, 50, 40, 0, 0, "na", 0, None, "moderno", "rack"),
    ("iluminación", "colgante", "Lámpara colgante 60", "S03", 480, 60, 40, 60, 12, 120, "na", 0, None, "moderno", "lampara"),
    ("iluminación", "pie", "Lámpara de pie arco", "S03", 390, 40, 170, 40, 10, 120, "na", 0, None, "calido", "lampara"),
    ("iluminación", "aplique", "Aplique de pared dorado", "S10", 260, 15, 30, 12, 8, 120, "na", 0, None, "calido", "lampara"),
    ("iluminación", "panel", "Panel LED empotrable x4", "S10", 520, 30, 3, 30, 36, 120, "na", 0, None, "minimalista", "panel"),
    ("iluminación", "tira", "Tira LED para cocina 5 m", "S10", 210, 500, 1, 1, 24, 120, "na", 0, None, "moderno", "tira"),
    ("iluminación", "mesa", "Lámpara de mesa cerámica", "S03", 180, 25, 45, 25, 8, 120, "na", 0, None, "calido", "lampara"),
    ("iluminación", "colgante", "Colgante triple para comedor", "S03", 950, 90, 45, 30, 30, 120, "na", 0, None, "moderno", "lampara"),
    ("electrodomésticos", "refrigeradora", "Refrigeradora compacta 143 L", "S04", 3100, 54, 143, 58, 90, 120, "na", 0, "INS-ELE", "minimalista", "refri"),
    ("electrodomésticos", "refrigeradora", "Refrigeradora top mount 14 ft", "S09", 4200, 60, 168, 65, 110, 120, "na", 0, "INS-ELE", "minimalista", "refri"),
    ("electrodomésticos", "refrigeradora", "Refrigeradora bottom mount 16 ft", "S04", 5900, 60, 172, 67, 130, 120, "na", 0, "INS-ELE", "moderno", "refri"),
    ("electrodomésticos", "refrigeradora", "Refrigeradora side by side 22 ft", "S09", 8900, 70, 177, 70, 160, 120, "na", 0, "INS-ELE", "moderno", "refri"),
    ("electrodomésticos", "refrigeradora", "Refrigeradora French door 26 ft", "S04", 11500, 83.5, 178, 73, 180, 120, "na", 0, "INS-ELE", "moderno", "refri"),
    ("electrodomésticos", "lavadora", "Lavadora carga frontal 9 kg", "S09", 5200, 60, 85, 57, 500, 120, "na", 0, "INS-ELE", "minimalista", "lavadora"),
    ("electrodomésticos", "lavadora", "Lavadora carga frontal 12 kg", "S04", 6900, 64, 85, 62, 600, 120, "na", 0, "INS-ELE", "moderno", "lavadora"),
    ("electrodomésticos", "microondas", "Microondas extractor 60 cm", "S04", 2350, 60, 38, 40, 1000, 120, "na", 1, "INS-MIC", "moderno", "micro"),
    ("electrodomésticos", "microondas", "Microondas extractor 76 cm", "S09", 3100, 76, 38, 42, 1200, 120, "na", 1, "INS-MIC", "moderno", "micro"),
    ("electrodomésticos", "estufa", "Estufa 4 hornillas", "S09", 3400, 60, 90, 60, 0, 120, "gas", 0, "INS-ELE", "minimalista", "estufa"),
    ("electrodomésticos", "television", 'Televisión 43"', "S04", 2300, 96, 57, 8, 80, 120, "na", 0, "INS-TV", "moderno", "tv"),
    ("electrodomésticos", "television", 'Televisión 55"', "S04", 3900, 123, 72, 8, 110, 120, "na", 0, "INS-TV", "moderno", "tv"),
    ("electrodomésticos", "television", 'Televisión 65"', "S09", 5800, 145, 84, 8, 140, 120, "na", 0, "INS-TV", "moderno", "tv"),
    ("electrodomésticos", "television", 'Televisión 75"', "S04", 8900, 166, 96, 9, 190, 120, "na", 0, "INS-TV", "moderno", "tv"),
    ("calentadores", "calentador", "Calentador eléctrico 40 L", "S05", 1450, 38, 55, 38, 2500, 220, "electrico", 0, "INS-CAL", "minimalista", "calentador"),
    ("calentadores", "calentador", "Calentador eléctrico instantáneo 5.5 kW", "S05", 1150, 20, 32, 12, 5500, 220, "electrico", 0, "INS-CAL", "minimalista", "calentador"),
    ("calentadores", "calentador", "Calentador de gas 6 L/min", "S05", 1700, 30, 50, 15, 0, 0, "gas", 1, "INS-CAL", "minimalista", "calentador"),
    ("calentadores", "calentador", "Calentador de gas 10 L/min", "S05", 2350, 33, 58, 17, 0, 0, "gas", 1, "INS-CAL", "moderno", "calentador"),
    ("decoración", "espejo", "Espejo redondo 80", "S06", 420, 80, 80, 3, 0, 0, "na", 0, None, "minimalista", "espejo"),
    ("decoración", "cuadros", "Set de tres cuadros", "S06", 350, 120, 60, 3, 0, 0, "na", 0, None, "calido", "cuadro"),
    ("decoración", "alfombra", "Alfombra 160 x 230", "S06", 980, 160, 1, 230, 0, 0, "na", 0, None, "calido", "alfombra"),
    ("decoración", "jarron", "Jarrón de cerámica", "S06", 180, 20, 35, 20, 0, 0, "na", 0, None, "calido", "jarron"),
    ("decoración", "textil", "Set de cojines", "S06", 260, 45, 45, 12, 0, 0, "na", 0, None, "calido", "cojin"),
    ("decoración", "plantas", "Plantas artificiales x3", "S06", 240, 30, 90, 30, 0, 0, "na", 0, None, "minimalista", "planta"),
    ("decoración", "reloj", "Reloj de pared", "S06", 190, 40, 40, 4, 0, 0, "na", 0, None, "moderno", "reloj"),
    ("decoración", "textil", "Cortina de baño y tapete", "S06", 150, 180, 200, 1, 0, 0, "na", 0, None, "minimalista", "cojin"),
]
UT = {t["unit_type_id"]: t for t in UNIT_TYPES}


def fits(prod: dict, ut: dict) -> bool:
    s = prod["subcategory"]
    if s == "refrigeradora":
        return prod["width_cm"] + 4 <= ut["kitchen_niche_w_cm"] and prod["height_cm"] + 5 <= ut["kitchen_niche_h_cm"]
    if s == "lavadora":
        return prod["width_cm"] + 4 <= ut["laundry_niche_w_cm"] and prod["depth_cm"] <= ut["laundry_niche_d_cm"]
    if s == "television":
        return prod["width_cm"] <= .35 * ut["living_wall_cm"]
    if s == "microondas":
        return prod["width_cm"] <= ut["hood_niche_w_cm"]
    if s == "calentador":
        return (prod["fuel"] == "gas") == (ut["heater_provision"] == "gas") and (prod["fuel"] == "gas" or ut["has_220v"])
    if s in ("cortina", "roller"):
        return prod["width_cm"] >= ut["living_window_w_cm"] and prod["height_cm"] <= ut["ceiling_cm"]
    if s == "sofa":
        return prod["width_cm"] <= .55 * ut["living_wall_cm"]
    return True


SERVICES = [
    ("INS-CAL", "Instalación de calentador de agua", "Instalación", "calentador", 450, 3, 270, 180, "Revisión de circuito 220 V o línea de gas, espacio y ventilación."),
    ("INS-MIC", "Instalación de microondas extractor", "Instalación", "microondas", 380, 2.5, 230, 180, "Ducto de ventilación, ancho de nicho y tomacorriente a 120 V."),
    ("INS-TV", "Instalación de televisor y soporte", "Instalación", "television", 250, 1.5, 150, 180, "Muro apto, altura y cableado de señal."),
    ("INS-CORT", "Instalación de cortinas y rieles", "Instalación", "cortinas", 300, 2, 180, 180, "Medidas de ventana y tipo de anclaje."),
    ("INS-ELE", "Instalación de electrodoméstico", "Instalación", "electrodomestico", 280, 2, 170, 180, "Nivelación, conexiones y espacio libre del nicho."),
    ("REP-PLO-FUG", "Reparación de fuga o grifería", "Reparación", "plomeria", 320, 2, 190, 90, "Cierre de llave de paso y acceso a la instalación."),
    ("REP-PLO-DRE", "Destape de drenaje", "Reparación", "plomeria", 380, 2.5, 230, 90, "Acceso a registros y descripción del síntoma."),
    ("REP-ELE-DIAG", "Diagnóstico eléctrico", "Reparación", "electricidad", 300, 2, 180, 90, "Personal calificado. Acceso al tablero de breakers."),
    ("REP-ELE-TOM", "Cambio de tomacorrientes e interruptores", "Reparación", "electricidad", 250, 1.5, 150, 90, "Materiales incluidos según alcance."),
    ("REP-CAR", "Carpintería: puertas y gabinetes", "Reparación", "carpinteria", 350, 3, 210, 90, "Fotos del ajuste requerido."),
    ("REP-GEN", "Mantenimiento y ajustes generales", "Reparación", "general", 220, 2, 130, 60, "Lista de tareas con fotos."),
    ("MNT-CAL", "Revisión anual de calentador", "Mantenimiento", "calentador", 250, 1.5, 150, 60, "Historial del equipo y manual."),
    ("MNT-GEN", "Revisión preventiva general", "Mantenimiento", "general", 350, 2, 210, 60, "Checklist preventivo del apartamento."),
]
TECHS = [
    ("T01", "Luis Pop Tzoc", "plomeria", ["plomeria", "calentador"], 70, 4.8),
    ("T02", "Kevin Morales Aguilar", "electricidad", ["electricidad", "calentador", "electrodomestico"], 75, 4.7),
    ("T03", "Mario Tzoc Batz", "carpinteria", ["carpinteria", "general", "cortinas"], 65, 4.6),
    ("T04", "Javier Colindres Ruiz", "general", ["general", "cortinas", "television", "electrodomestico", "microondas"], 60, 4.5),
    ("T05", "Rosa Choc Estrada", "electrodomesticos", ["electrodomestico", "microondas", "television", "calentador"], 70, 4.9),
    ("T06", "Óscar Batz Villatoro", "plomeria", ["plomeria", "calentador", "general"], 70, 4.4),
    ("T07", "Diego Alvarado Paz", "electricidad", ["electricidad", "television", "microondas"], 75, 4.6),
    ("T08", "Henry Ajú Cabrera", "general", ["general", "television", "cortinas", "carpinteria"], 60, 4.7),
]


def build_commerce(r: random.Random, core: dict, sales: dict, ops: dict) -> dict:
    sup_rows, org_rows = [], []
    for s in SUPPLIERS:
        sup_rows.append(dict(supplier_id=s[0], org_id=f"ORG-{s[0]}", name=s[1], categories="|".join(s[2]), description=s[3],
                             commission_pct=s[4], delivery_days=s[5], payment_terms=s[6], warranty_months=s[7], city=s[8], rating=s[9],
                             contact_email=f"ventas@{s[0].lower()}.example.test"))
    prods = []
    for i, p in enumerate(P, 1):
        cat, sub, nm, sid, price, w, h, dd, pw, v, fuel, duct, svc, style, motif = p
        prods.append(dict(product_id=f"PR-{i:03d}", supplier_id=sid, category=cat, subcategory=sub, name=nm,
                          description=f"{nm}. Ficha técnica verificada por el proveedor.", price_gtq=price,
                          stock=r.choice([0, 3, 6, 9, 14, 20]) if r.random() < .12 else r.randint(5, 40),
                          width_cm=w, height_cm=h, depth_cm=dd, power_w=pw, voltage=v, fuel=fuel, needs_vent_duct=bool(duct),
                          service_code=svc, style=style, energy_class=r.choice(["A", "A", "B"]) if cat == "electrodomésticos" else None,
                          image_motif=motif, rating=round(r.uniform(3.9, 4.9), 1), warranty_months=12 if cat != "calentadores" else 24,
                          active=True))
    pby = {p["product_id"]: p for p in prods}
    sup_by_cat = defaultdict(list)
    for p in prods:
        sup_by_cat[p["supplier_id"]].append(p)
    sp, offers = [], []
    for pr in PROJECTS:
        for s in SUPPLIERS:
            if r.random() < .85 or pr["id"] == "P01":
                comm = s[4] + r.choice([-1, 0, 0, 1])
                disc = r.choice([0, 0, 5, 8, 10, 12])
                sp.append(dict(supplier_id=s[0], project_id=pr["id"], commission_pct=comm, offer_pct=disc,
                               offer_label=f"{disc}% para residentes de {pr['name']}" if disc else None, active=True))
    gb = []
    gid = 0
    for pr in PROJECTS:
        for pid in r.sample([p for p in prods if p["price_gtq"] >= 1000], 4):
            gid += 1
            gb.append(dict(groupbuy_id=f"GB-{gid:03d}", project_id=pr["id"], product_id=pid["product_id"],
                           title=f"Compra colectiva: {pid['name']}", min_participants=r.choice([8, 10, 12, 15]),
                           current_participants=r.randint(2, 11), discount_pct=r.choice([8, 10, 12, 15]),
                           deadline=TODAY + timedelta(days=r.randint(8, 28)), status="abierta"))

    # órdenes
    sp_comm = {(x["supplier_id"], x["project_id"]): x for x in sp}
    units = {u["unit_id"]: u for u in core["units"]}
    moved = [x for x in sales["residents"] if x["move_in_date"] and x["move_in_date"] <= TODAY]
    orders, lines = [], []
    on = ln = 0
    for x in moved:
        ut = UT[units[x["unit_id"]]["unit_type_id"]]
        for _ in range(r.choice([1, 2, 2, 3, 4])):
            day = x["move_in_date"] + timedelta(days=r.randint(-10, 150))
            if day > TODAY or day < d("2026-03-01"):
                continue
            cands = [p for p in prods if fits(p, ut) and (p["supplier_id"], x["project_id"]) in sp_comm and p["stock"] > 0]
            if not cands:
                continue
            on += 1
            oid = f"ORD-{on:05d}"
            age = (TODAY - day).days
            st = "entregada" if age > 14 else weighted(r, [("confirmada", 20), ("preparando", 25), ("en_camino", 25), ("entregada", 30)])
            ln_total = 0
            for k in range(r.choice([1, 1, 2, 3])):
                pr = weighted(r, [(p, 14 if p["category"] in ("electrodomésticos", "decoración", "iluminación") else 10) for p in cands])
                qty = r.choice([1, 1, 1, 2])
                sc = sp_comm[(pr["supplier_id"], x["project_id"])]
                disc = sc["offer_pct"]
                lt = round(pr["price_gtq"] * qty * (1 - disc / 100), 2)
                ret = 1 if st == "entregada" and r.random() < .04 else 0
                ln += 1
                ln_total += lt
                lines.append(dict(line_id=f"OL-{ln:06d}", order_id=oid, line_no=k + 1, product_id=pr["product_id"],
                                  supplier_id=pr["supplier_id"], qty=qty, unit_price=pr["price_gtq"], discount_pct=disc,
                                  line_total=lt, commission_pct=sc["commission_pct"],
                                  commission_gtq=round(lt * sc["commission_pct"] / 100 * (1 - ret / qty), 2), returned_qty=ret,
                                  delivered_date=day + timedelta(days=r.randint(2, 9)) if st == "entregada" else None))
            orders.append(dict(order_id=oid, project_id=x["project_id"], unit_id=x["unit_id"], customer_id=x["customer_id"],
                               order_date=day, status=st, total_gtq=round(ln_total, 2)))
    eng = []
    ords_by_prod_month = defaultdict(int)
    om = {o["order_id"]: o for o in orders}
    for l in lines:
        ords_by_prod_month[(l["product_id"], om[l["order_id"]]["order_date"].strftime("%Y-%m-01"))] += l["qty"]
    for p in prods:
        for me in month_ends(d("2026-03-01"), TODAY):
            m = me.strftime("%Y-%m-01")
            buys = ords_by_prod_month[(p["product_id"], m)]
            views = int(r.randint(30, 140) + buys * r.randint(18, 40))
            eng.append(dict(product_id=p["product_id"], month=m, views=views, cart_adds=max(buys, int(views * r.uniform(.07, .16)))))
    write_csv("suppliers", sup_rows)
    write_csv("products", prods)
    write_csv("supplier_projects", sp)
    write_csv("group_buys", gb)
    write_csv("orders", orders)
    write_csv("order_lines", lines)
    write_csv("product_engagement", eng)
    return dict(prods=prods, lines=lines, orders=orders)


def build_services(r: random.Random, core: dict, sales: dict, comm: dict) -> None:
    cat = [dict(service_code=s[0], name=s[1], category=s[2], subcategory=s[3], base_price_gtq=s[4], duration_hours=s[5],
                standard_cost_gtq=s[6], warranty_days=s[7], requirements=s[8]) for s in SERVICES]
    techs = [dict(technician_id=t[0], full_name=t[1], specialty=t[2], skills="|".join(t[3]), hourly_cost_gtq=t[4], rating=t[5],
                  weekly_capacity_hours=40, active=True) for t in TECHS]
    svc = {s["service_code"]: s for s in cat}
    cursor: dict = defaultdict(lambda: 8.0)
    wo, n = [], 0
    moved = [x for x in sales["residents"] if x["move_in_date"] and x["move_in_date"] <= TODAY]
    units = {u["unit_id"]: u for u in core["units"]}

    def pick_tech(sub):
        c = [t for t in TECHS if sub in t[3]]
        return r.choice(c) if c else r.choice(TECHS)

    def schedule(tech, day, hrs):
        while True:
            while day.weekday() == 6:
                day += timedelta(days=1)
            cur = cursor[(tech, day)]
            if cur + hrs <= 17:
                cursor[(tech, day)] = cur + hrs + .5
                return day, cur
            day += timedelta(days=1)

    def make(x, code, requested, final_status=None, line=None):
        nonlocal n
        s = svc[code]
        tech = pick_tech(s["subcategory"])
        n += 1
        quote = round(s["base_price_gtq"] * r.uniform(1, 1.25), -1)
        row = dict(work_order_id=f"WO-{n:05d}", project_id=x["project_id"], unit_id=x["unit_id"], resident_id=x["resident_id"],
                   service_code=code, technician_id=None, requested_at=requested, quoted_at=None, accepted_at=None, assigned_at=None,
                   scheduled_start=None, scheduled_end=None, started_at=None, completed_at=None, closed_at=None, status="solicitada",
                   quote_gtq=None, final_gtq=None, direct_cost_gtq=None, hours_planned=s["duration_hours"], hours_actual=None,
                   rating=None, warranty_until=None, origin="contratado", product_line_id=line)
        stages = ["solicitada", "en_revision", "cotizada", "aceptada", "asignada", "programada", "en_ejecucion", "evidencia", "cerrada"]
        target = stages.index(final_status or "cerrada")
        t = requested
        if target >= 1:
            t = t + timedelta(hours=r.randint(1, 6))
        if target >= 2:
            row["quoted_at"] = t + timedelta(hours=r.randint(2, 20)); row["quote_gtq"] = quote; t = row["quoted_at"]
        if target >= 3:
            row["accepted_at"] = t + timedelta(hours=r.randint(2, 30)); t = row["accepted_at"]
        if target >= 4:
            row["assigned_at"] = t + timedelta(hours=r.randint(1, 10)); row["technician_id"] = tech[0]; t = row["assigned_at"]
        if target >= 5:
            day = (t + timedelta(days=r.randint(1, 5))).date()
            if final_status in ("programada", "asignada", None) and final_status == "programada":
                day = max(day, TODAY + timedelta(days=r.randint(0, 12)))
            if target >= 6 and final_status in ("en_ejecucion", "evidencia"):
                day = TODAY
            day, start = schedule(tech[0], day, s["duration_hours"])
            row["scheduled_start"] = dt(day, int(start), int((start % 1) * 60))
            row["scheduled_end"] = row["scheduled_start"] + timedelta(hours=s["duration_hours"])
        if target >= 6:
            row["started_at"] = row["scheduled_start"] + timedelta(minutes=r.randint(-5, 25))
        if target >= 7:
            ha = round(s["duration_hours"] * r.uniform(.85, 1.3), 1)
            row["hours_actual"] = ha
            row["completed_at"] = row["started_at"] + timedelta(hours=ha)
        if target >= 8:
            row["closed_at"] = row["completed_at"] + timedelta(hours=r.randint(2, 40))
            row["final_gtq"] = quote + r.choice([0, 0, 0, 50, 100])
            row["direct_cost_gtq"] = round(row["hours_actual"] * tech[4] + r.randint(0, 130), 2)
            row["rating"] = weighted(r, [(5, 62), (4, 28), (3, 8), (2, 2)])
            row["warranty_until"] = (row["closed_at"] + timedelta(days=s["warranty_days"])).date()
        row["status"] = stages[target]
        wo.append(row)

    for ln in comm["lines"]:
        o = next((o for o in comm["orders"] if o["order_id"] == ln["order_id"]), None)
        pr = next(p for p in comm["prods"] if p["product_id"] == ln["product_id"])
        if not (pr["service_code"] and ln["delivered_date"] and r.random() < .6 and o):
            continue
        x = next((m for m in moved if m["unit_id"] == o["unit_id"]), None)
        if not x:
            continue
        code = pr["service_code"]
        req = dt(ln["delivered_date"] + timedelta(days=r.randint(0, 5)), r.randint(8, 18))
        if req.date() <= TODAY - timedelta(days=12):
            make(x, code, req, "cerrada", ln["line_id"])
    for _ in range(190):
        x = r.choice(moved)
        code = weighted(r, [(c, w) for c, w in [("REP-PLO-FUG", 18), ("REP-PLO-DRE", 8), ("REP-ELE-DIAG", 9), ("REP-ELE-TOM", 10), ("REP-CAR", 9),
                                                  ("REP-GEN", 10), ("MNT-CAL", 6), ("MNT-GEN", 7), ("INS-TV", 6), ("INS-CORT", 7), ("INS-CAL", 5), ("INS-MIC", 3)]])
        req = dt(d("2026-03-05") + timedelta(days=r.randint(0, (TODAY - d("2026-03-05")).days - 14)), r.randint(8, 18))
        make(x, code, req, "cerrada")
    pipeline = ["solicitada"] * 5 + ["en_revision"] * 4 + ["cotizada"] * 4 + ["aceptada"] * 3 + ["asignada"] * 4 + ["programada"] * 8 + ["en_ejecucion"] * 2 + ["evidencia"] * 2
    for st in pipeline:
        x = r.choice(moved)
        code = r.choice([s[0] for s in SERVICES])
        make(x, code, NOW - timedelta(days=r.randint(0, 6), hours=r.randint(0, 20)), st)
    write_csv("services_catalog", cat)
    write_csv("technicians", techs)
    write_csv("work_orders", wo)
