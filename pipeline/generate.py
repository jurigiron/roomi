"""Orquestador de generación de datos sintéticos (semilla reproducible)."""
from __future__ import annotations

import random

from .common import SEED, write_csv
from .gen_commerce import build_commerce, build_services
from .gen_core import build_core, build_inspections, write_core
from .gen_ops import build_ops
from .gen_sales import build_sales

PERSONAS = [
    ("buyer_pre", "comprador_preentrega", "Mariana Estrada Cifuentes", "ORG-D1", "P01", "P01-TN-804", "mariana"),
    ("owner", "propietario", "Andrés Barrios Lemus", "ORG-D1", "P01", "P01-TN-704", "andres"),
    ("tenant", "inquilino", "Valeria Monzón Pineda", "ORG-D1", "P01", "P01-TN-302", "valeria"),
    ("developer", "desarrolladora", "Lucía Ortega Dávila", "ORG-D1", "P01", None, None),
    ("supervisor", "supervisor", "Roberto Chávez Juárez", "ORG-D1", "P01", None, None),
    ("inspector", "inspector", "Paola Reyes Maldonado", "ORG-D1", "P01", None, None),
    ("admin", "administracion", "Gabriela Soto Najarro", "ORG-A1", "P01", None, None),
    ("security", "seguridad", "Daniel Pérez Ovalle", "ORG-A1", "P01", None, None),
    ("supplier", "proveedor", "Esteban Cabrera Figueroa", "ORG-S02", "P01", None, None),
    ("coordinator", "coordinador_servicios", "Karla Méndez Recinos", "ORG-ROOMI", "P01", None, None),
    ("technician", "tecnico", "Luis Pop Tzoc", "ORG-ROOMI", "P01", None, None),
    ("superadmin", "superadmin", "Equipo ROOMI", "ORG-ROOMI", "P01", None, None),
]


def main() -> None:
    r = random.Random(SEED)
    core = build_core(r)
    inspections, observations = build_inspections(r, core)
    sales = build_sales(r, core)
    write_core(core, inspections, observations)
    ops = build_ops(r, core, sales)
    comm = build_commerce(r, core, sales, ops)
    build_services(r, core, sales, comm)
    forced = sales["forced"]
    rows = []
    res = {x["unit_id"]: x for x in sales["residents"]}
    for pid, role, name, org, proj, unit, f in PERSONAS:
        cid = forced[f] if f else None
        rows.append(dict(persona_id=pid, role_id=role, full_name=name, org_id=org, project_id=proj, unit_id=unit,
                         customer_id=cid, resident_id=res[unit]["resident_id"] if unit in res else None))
    write_csv("personas", rows)


if __name__ == "__main__":
    main()
