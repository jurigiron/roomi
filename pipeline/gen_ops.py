"""Operación residencial: amenidades, parqueos, accesos, mudanzas, incidentes, comunicaciones, marketplace."""
from __future__ import annotations

import random
from collections import defaultdict
from datetime import datetime, timedelta

from .common import NOW, TODAY, d, dt, weighted, write_csv
from .gen_core import PROJECTS
from .gen_sales import FIRST, LAST

AMENITIES = [
    ("Gimnasio", "gimnasio", "shared", 10, "06:00", "21:00", 60, 1, 7, "Uso con toalla y calzado deportivo. Menores de 14 años acompañados."),
    ("Rooftop", "rooftop", "exclusive", 30, "10:00", "22:00", 60, 3, 30, "Música hasta las 21:00. Limpieza incluida. Depósito reembolsable simulado."),
    ("Piscina", "piscina", "shared", 20, "08:00", "20:00", 60, 2, 7, "Ducha previa obligatoria. Menores siempre acompañados."),
    ("Salón social", "salon", "exclusive", 40, "09:00", "23:00", 60, 4, 30, "Eventos hasta las 22:00. Depósito reembolsable simulado."),
    ("Coworking", "coworking", "shared", 8, "07:00", "21:00", 60, 4, 7, "Espacio silencioso. Llamadas en cabinas."),
    ("Área infantil", "infantil", "shared", 12, "09:00", "19:00", 60, 2, 7, "Menores de 10 años con adulto responsable."),
]
POPULARITY = {"gimnasio": 30, "rooftop": 12, "piscina": 18, "salon": 8, "coworking": 20, "infantil": 12}
PARKING_P01 = {1: "libre", 2: "ocupado", 3: "libre", 4: "libre", 5: "ocupado", 6: "reservado", 7: "libre", 8: "ocupado",
               9: "ocupado", 10: "libre", 11: "reservado", 12: "libre"}
VISIT_FIRST = FIRST
INC_CATS = [("Plomería", 30), ("Eléctrica", 19), ("Accesos", 12), ("Acabados", 14), ("Áreas comunes", 10),
            ("Ascensores", 5), ("Limpieza", 4), ("Ruido", 4), ("Seguridad", 2)]
INC_TEXT = {
    "Plomería": ["Fuga en grifo del baño", "Goteo bajo el lavamanos", "Drenaje lento en cocina", "Baja presión de agua"],
    "Eléctrica": ["Tomacorriente sin energía", "Luminaria parpadea", "Interruptor flojo", "Disparo frecuente del breaker"],
    "Accesos": ["Portón peatonal no abre", "Lector de tarjeta falla", "Intercomunicador sin audio"],
    "Acabados": ["Pintura con ampollas", "Piso con desnivel", "Silicón despegado en ventana", "Puerta roza el marco"],
    "Áreas comunes": ["Fuga en área común", "Luz quemada en pasillo", "Basura acumulada en cuarto de desechos"],
    "Ascensores": ["Ascensor se detiene entre niveles", "Botonera sin respuesta"],
    "Limpieza": ["Lobby requiere limpieza", "Residuos en escaleras"],
    "Ruido": ["Ruido nocturno en nivel superior", "Música alta en rooftop"],
    "Seguridad": ["Cámara sin imagen en parqueo", "Puerta de emergencia sin cerrar"],
}
PRIO_H = {"urgente": 6, "alta": 20, "media": 44, "baja": 96}


def build_ops(r: random.Random, core: dict, sales: dict) -> dict:
    units = {u["unit_id"]: u for u in core["units"]}
    residents = sales["residents"]
    res_by_unit = {x["unit_id"]: x for x in residents}
    cust = {c["customer_id"]: c["full_name"] for c in sales["people"].rows}
    moved = [x for x in residents if x["move_in_date"] and x["move_in_date"] <= TODAY]
    out: dict = {}

    amenities = []
    for p in PROJECTS:
        for i, a in enumerate(AMENITIES, 1):
            nm, kind, mode, cap, op, cl, slot, mx, adv, rules = a
            amenities.append(dict(amenity_id=f"{p['id']}-AM{i}", project_id=p["id"], name=nm, kind=kind, booking_mode=mode,
                                  capacity=cap, open_time=op, close_time=cl, slot_minutes=slot, max_hours=mx,
                                  advance_days=adv, requires_deposit=kind in ("rooftop", "salon"), rules=rules))
    am_by = defaultdict(list)
    for a in amenities:
        am_by[a["project_id"]].append(a)

    # reservas (sin sobreocupación)
    bookings, used = [], defaultdict(int)
    bn = 0
    start_day = d("2026-02-01")
    for x in moved:
        am_list = am_by[x["project_id"]]
        first = max(x["move_in_date"], start_day)
        days = (TODAY + timedelta(days=21) - first).days
        for _ in range(int(days / 30 * r.uniform(3, 6))):
            a = weighted(r, [(a, POPULARITY[a["kind"]]) for a in am_list])
            day = first + timedelta(days=r.randint(0, max(0, days)))
            op, cl = int(a["open_time"][:2]), int(a["close_time"][:2])
            hrs = 1 if a["booking_mode"] == "shared" else r.randint(2, a["max_hours"])
            if a["kind"] == "piscina":
                hrs = r.choice([1, 2])
            hrs = min(hrs, a["max_hours"], cl - op)
            sh = r.choice([h for h in range(op, cl - hrs + 1) if (h >= 17 or r.random() < .35 or True)])
            if r.random() < .6 and a["booking_mode"] == "shared":
                sh = r.choice([h for h in (6, 7, 12, 17, 18, 19, 20) if op <= h <= cl - hrs] or [op])
            guests = 0 if a["booking_mode"] == "shared" else r.randint(4, min(25, a["capacity"] - 1))
            need = 1 + guests
            slots = [(a["amenity_id"], day, h) for h in range(sh, sh + hrs)]
            if a["booking_mode"] == "exclusive":
                if any(used[s] for s in slots):
                    continue
                for s in slots:
                    used[s] = a["capacity"]
            else:
                if any(used[s] + need > a["capacity"] for s in slots):
                    continue
                for s in slots:
                    used[s] += need
            if day < TODAY:
                st = weighted(r, [("completada", 87), ("cancelada", 9), ("no_show", 4)])
            else:
                st = weighted(r, [("confirmada", 93), ("cancelada", 7)])
            if st == "cancelada":
                for s in slots:
                    used[s] -= (a["capacity"] if a["booking_mode"] == "exclusive" else need)
            bn += 1
            bookings.append(dict(booking_id=f"BK-{bn:05d}", amenity_id=a["amenity_id"], project_id=a["project_id"],
                                 unit_id=x["unit_id"], resident_id=x["resident_id"], booking_date=day,
                                 start_time=f"{sh:02d}:00", end_time=f"{sh + hrs:02d}:00", guests=guests, status=st,
                                 created_at=dt(max(first, day - timedelta(days=r.randint(1, 10))), r.randint(7, 21), r.randint(0, 59))))

    # parqueos
    parking = []
    for p in PROJECTS:
        for n in range(1, p["parking"] + 1):
            if p["id"] == "P01":
                st, mins = PARKING_P01[n], 0
                upd = datetime(2026, 12, 29, 11, 42)
            else:
                st = weighted(r, [("libre", 50), ("ocupado", 28), ("reservado", 10), ("no_confirmado", 12)])
                mins = r.randint(5, 400) if st != "no_confirmado" else r.randint(300, 900)
                upd = NOW - timedelta(minutes=mins)
            parking.append(dict(space_id=f"{p['id']}-V{n:02d}", project_id=p["id"], code=f"V{n:02d}",
                                zone="Nivel 1 · Visitas", status=st, last_updated=upd, updated_by="Seguridad",
                                reserved_for_unit=None))

    # pases y eventos de acceso
    passes, events = [], []
    pn = en = 0
    for x in moved:
        t0 = max(x["move_in_date"], d("2026-07-01"))
        n = int(((TODAY - t0).days / 7) * r.uniform(1.5, 3.2))
        for _ in range(n):
            day = t0 + timedelta(days=r.randint(0, (TODAY - t0).days))
            kind = weighted(r, [("visita", 76), ("proveedor", 24)])
            hh = r.randint(8, 19)
            vf = dt(day, hh, r.choice([0, 15, 30, 45]))
            vu = vf + timedelta(hours=r.choice([3, 4, 6, 8]))
            vehicle = r.random() < .38
            pn += 1
            status = weighted(r, [("usado", 84), ("expirado", 12), ("revocado", 4)])
            if vu > NOW:
                status = "activo"
            passes.append(dict(pass_id=f"QR-{pn:06d}", project_id=x["project_id"], unit_id=x["unit_id"], resident_id=x["resident_id"],
                               kind=kind, visitor_name=f"{r.choice(FIRST)} {r.choice(LAST)}", doc_hint=f"Doc. ****{r.randint(1000, 9999)}",
                               created_at=vf - timedelta(hours=r.randint(1, 30)), valid_from=vf, valid_until=vu,
                               status=status, vehicle=vehicle))
            if status == "usado":
                tin = vf + timedelta(minutes=r.randint(0, 90))
                en += 1
                events.append(dict(event_id=f"AE-{en:06d}", pass_id=f"QR-{pn:06d}", project_id=x["project_id"], event_time=tin,
                                   event_type="entrada", gate_user="Seguridad", used_parking=vehicle))
                en += 1
                events.append(dict(event_id=f"AE-{en:06d}", pass_id=f"QR-{pn:06d}", project_id=x["project_id"],
                                   event_time=tin + timedelta(minutes=r.randint(45, 240)), event_type="salida",
                                   gate_user="Seguridad", used_parking=vehicle))
            elif status in ("revocado", "expirado") and r.random() < .35:
                en += 1
                events.append(dict(event_id=f"AE-{en:06d}", pass_id=f"QR-{pn:06d}", project_id=x["project_id"],
                                   event_time=vf + timedelta(minutes=r.randint(0, 300)), event_type="denegado",
                                   gate_user="Seguridad", used_parking=False))

    # mudanzas
    companies = ["Mudanzas El Sol", "Transportes Chapín", "Mudanzas Express GT", "Fletes Quetzal"]
    vehicles = ["Camión 3 ton", "Camión 5 ton", "Pickup"]
    moves, mn = [], 0
    for x in residents:
        mi = x["move_in_date"]
        if not mi:
            continue
        mn += 1
        created = dt(mi - timedelta(days=r.randint(7, 20)), 10)
        done = mi <= TODAY
        if done and r.random() < .12:
            mn += 1
            moves.append(dict(move_id=f"MV-{mn - 1:05d}", project_id=x["project_id"], unit_id=x["unit_id"], resident_id=x["resident_id"],
                              requested_date=mi - timedelta(days=3), start_time="09:00", end_time="12:00", company=r.choice(companies),
                              vehicle=r.choice(vehicles), crew_size=r.randint(2, 5), status="reprogramada", created_at=created,
                              decided_at=created + timedelta(days=1), closed_at=None, decided_by="Administración",
                              notes="Elevador de carga ocupado esa fecha."))
        st = "cerrada" if done else weighted(r, [("aprobada", 70), ("solicitada", 30)])
        moves.append(dict(move_id=f"MV-{mn:05d}", project_id=x["project_id"], unit_id=x["unit_id"], resident_id=x["resident_id"],
                          requested_date=mi, start_time=r.choice(["08:00", "09:00", "13:00"]), end_time=None, company=r.choice(companies),
                          vehicle=r.choice(vehicles), crew_size=r.randint(2, 5), status=st, created_at=created,
                          decided_at=None if st == "solicitada" else created + timedelta(days=1),
                          closed_at=dt(mi, 18) if st == "cerrada" else None, decided_by=None if st == "solicitada" else "Administración", notes=None))
    for m in moves:
        sh = int(m["start_time"][:2])
        m["end_time"] = f"{sh + 3:02d}:00"
    # solicitud pendiente de ejemplo (sábado 16 de enero 2027)
    mn += 1
    tgt = "P01-TN-703"
    rr = res_by_unit.get(tgt)
    if rr:
        moves = [m for m in moves if m["unit_id"] != tgt]
        moves.append(dict(move_id=f"MV-{mn:05d}", project_id="P01", unit_id=tgt, resident_id=rr["resident_id"], requested_date=d("2027-01-16"),
                          start_time="09:00", end_time="12:00", company="Mudanzas El Sol", vehicle="Camión 3 ton", crew_size=4,
                          status="solicitada", created_at=dt(d("2026-12-27"), 15), decided_at=None, closed_at=None, decided_by=None, notes=None))

    # incidentes
    incidents, inc_events = [], []
    inum = 0
    for _ in range(170):
        inum += 1
        proj = weighted(r, [("P01", 45), ("P02", 35), ("P03", 20)])
        cands = [x for x in moved if x["project_id"] == proj]
        if not cands:
            continue
        x = r.choice(cands)
        cat = weighted(r, INC_CATS)
        common = cat in ("Áreas comunes", "Ascensores", "Limpieza", "Ruido", "Seguridad", "Accesos")
        prio = weighted(r, [("baja", 30), ("media", 42), ("alta", 22), ("urgente", 6)])
        created = dt(d("2026-02-10") + timedelta(days=int((TODAY - d("2026-02-10")).days * r.random() ** .8)), r.randint(7, 20), r.randint(0, 59))
        if inum % 40 == 1:
            created = NOW - timedelta(hours=r.randint(2, 30))
        res_h = PRIO_H[prio] * r.uniform(.4, 1.8)
        first_h = max(.25, res_h * r.uniform(.08, .3))
        resolved = created + timedelta(hours=res_h)
        status = "cerrado"
        if resolved > NOW:
            status = weighted(r, [("abierto", 30), ("asignado", 35), ("en_proceso", 35)])
        elif r.random() < .1:
            status = "resuelto"
        warranty = (not common) and cat in ("Acabados", "Plomería", "Eléctrica") and r.random() < .55
        iid = f"INC-{inum:05d}"
        loc = ("Áreas comunes · " + r.choice(["Lobby", "Pasillo nivel 5", "Parqueo", "Rooftop"])) if common else f"Apartamento {units[x['unit_id']]['number']}"
        incidents.append(dict(incident_id=iid, project_id=proj, unit_id=None if common else x["unit_id"], resident_id=x["resident_id"],
                              category=cat, location=loc, description=r.choice(INC_TEXT[cat]), priority=prio, status=status,
                              created_at=created, assigned_to=None if status == "abierto" else r.choice(["Mantenimiento del edificio", "Técnico ROOMI", "Contratista de la desarrolladora"]),
                              first_response_at=None if status == "abierto" else created + timedelta(hours=first_h),
                              resolved_at=resolved if status in ("cerrado", "resuelto") else None, is_warranty=warranty))
        seq = [("creado", created, "Residente", "Incidente reportado.")]
        if status != "abierto":
            seq.append(("clasificado", created + timedelta(hours=first_h * .6), "Administración", f"Prioridad {prio}."))
            seq.append(("asignado", created + timedelta(hours=first_h), "Administración", "Asignado a responsable."))
        if status in ("en_proceso", "resuelto", "cerrado"):
            seq.append(("en_proceso", created + timedelta(hours=first_h + (res_h - first_h) * .3), "Responsable", "Atención en sitio."))
        if status in ("resuelto", "cerrado"):
            seq.append(("resuelto", resolved, "Responsable", "Trabajo concluido con evidencia."))
        if status == "cerrado":
            seq.append(("cerrado", resolved + timedelta(hours=r.randint(1, 20)), "Administración", "Caso cerrado."))
        for k, (et, tm, actor, note) in enumerate(seq, 1):
            inc_events.append(dict(event_id=f"{iid}-E{k}", incident_id=iid, event_time=tm, event_type=et, actor=actor, note=note))

    # anuncios
    ann = []
    ann_t = [
        ("mantenimiento", "Mantenimiento de ascensores", "Se realizará mantenimiento preventivo de ascensores el próximo martes de 09:00 a 13:00. Se mantendrá un ascensor en servicio.", -3, "publicado", True),
        ("corte_servicio", "Corte programado de agua", "Habrá un corte de agua por limpieza de cisternas el jueves de 08:00 a 12:00.", -6, "publicado", False),
        ("reunion", "Reunión de vecinos de enero", "Revisaremos presupuesto de mantenimiento y turnos de seguridad. Se transmitirá el acta.", 8, "programado", False),
        ("evento", "Convivio de fin de año en el rooftop", "Te esperamos el 30 de diciembre a las 18:00. Cada vecino puede llevar un platillo.", -10, "publicado", False),
        ("asamblea", "Asamblea ordinaria", "Convocatoria a asamblea ordinaria de propietarios. Agenda disponible en el pasaporte digital.", 15, "programado", False),
        ("reglamento", "Actualización del horario de mudanzas", "A partir de enero las mudanzas se programan de lunes a sábado entre 08:00 y 17:00.", -14, "publicado", False),
        ("mantenimiento", "Revisión de bombas de presión", "El equipo técnico revisará las bombas el viernes por la mañana.", 3, "borrador", False),
    ]
    an = 0
    for p in PROJECTS:
        for typ, ti, body, off, st, pin in ann_t:
            an += 1
            ann.append(dict(announcement_id=f"AN-{an:04d}", project_id=p["id"], type=typ, title=ti, body=body,
                            publish_at=dt(TODAY + timedelta(days=off), 9), status=st, author="Administración", pinned=pin))

    # chat
    chat, cn = [], 0

    def msg(proj, ch, who, sid, name, body, t):
        nonlocal cn
        cn += 1
        chat.append(dict(message_id=f"MSG-{cn:05d}", project_id=proj, channel_id=ch, sender_type=who, sender_id=sid,
                         sender_name=name, body=body, sent_at=t, moderated=False))
    for p in PROJECTS:
        ch = f"general:{p['id']}"
        pr = [x for x in moved if x["project_id"] == p["id"]][:6]
        if not pr:
            continue
        script = [("admin", "Buen día. Recordamos que el parqueo de visitas es por orden de llegada."),
                  ("res", "Gracias. ¿Hay horario para dejar paquetes en recepción?"),
                  ("admin", "Recepción recibe paquetes de 08:00 a 18:00."),
                  ("res", "¿Alguien más notó la luz del pasillo del nivel 5 apagada?"),
                  ("admin", "Ya está reportado, lo atiende mantenimiento hoy."),
                  ("res", "Perfecto, gracias.")]
        for i, (who, body) in enumerate(script):
            t = NOW - timedelta(days=3, hours=-i)
            if who == "admin":
                msg(p["id"], ch, "admin", "admin", "Administración", body, t)
            else:
                x = pr[i % len(pr)]
                msg(p["id"], ch, "resident", x["resident_id"], cust[x["customer_id"]], body, t)
    for uid, lines in {
        "P01-TN-704": [("admin", "Bienvenido a Alameda 15. Cuando quieras coordinamos tu mudanza."), ("res", "Gracias. ¿Qué requisitos tiene el elevador de carga?")],
        "P01-TN-302": [("res", "Buenas tardes, ¿cómo registro a mi visita recurrente?"), ("admin", "Puedes crear un pase desde Accesos con vigencia de hasta 8 horas.")]}.items():
        x = res_by_unit.get(uid)
        if not x:
            continue
        for i, (who, body) in enumerate(lines):
            t = NOW - timedelta(days=1, hours=-i)
            if who == "admin":
                msg("P01", f"unit:{uid}", "admin", "admin", "Administración", body, t)
            else:
                msg("P01", f"unit:{uid}", "resident", x["resident_id"], cust[x["customer_id"]], body, t)

    # marketplace
    items = [("Mesa auxiliar", "Muebles", 350, "Buen estado", "mesa"), ("Cortinas sin uso", "Hogar", 400, "Nuevo", "cortina"),
             ("Silla de escritorio", "Muebles", 275, "Buen estado", "silla"), ("Cajas de mudanza", "Donación", 0, "Usado", "cajas"),
             ("Lámpara de pie", "Iluminación", 220, "Buen estado", "lampara"), ("Bicicleta de montaña", "Deportes", 1200, "Usado", "bici"),
             ("Cuna convertible", "Infantil", 900, "Buen estado", "cuna"), ("Microondas compacto", "Electrodomésticos", 450, "Buen estado", "micro"),
             ("Espejo de pared", "Decoración", 180, "Nuevo", "espejo"), ("Librero de madera", "Muebles", 600, "Usado", "librero")]
    lst = []
    ln = 0
    for p in PROJECTS:
        pr = [x for x in moved if x["project_id"] == p["id"]]
        for i, (ti, cat, pri, cond, motif) in enumerate(items):
            if not pr:
                continue
            x = pr[(i * 3) % len(pr)]
            ln += 1
            lst.append(dict(listing_id=f"LS-{ln:04d}", project_id=p["id"], seller_resident_id=x["resident_id"], unit_id=x["unit_id"],
                            title=ti, description=f"{ti} en {cond.lower()}. Entrega en el edificio, trato directo entre vecinos.",
                            category=cat, price_gtq=pri, condition=cond,
                            status=weighted(r, [("disponible", 70), ("reservado", 15), ("vendido", 15)]),
                            created_at=NOW - timedelta(days=r.randint(1, 40)), motif=motif))

    write_csv("amenities", amenities)
    write_csv("amenity_bookings", bookings)
    write_csv("parking_spaces", parking)
    write_csv("access_passes", passes)
    write_csv("access_events", events)
    write_csv("move_requests", moves)
    write_csv("incidents", incidents)
    write_csv("incident_events", inc_events)
    write_csv("announcements", ann)
    write_csv("chat_messages", chat)
    write_csv("listings", lst)
    return dict(amenities=amenities, bookings=bookings, moves=moves, passes=passes)
