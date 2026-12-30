"""Ejecuta el pipeline completo: generar → ingesta → calidad → marts → semántica → exportar."""
from __future__ import annotations

import sys

from . import generate
from .build import build, failed
from .export import export_all


def main() -> int:
    generate.main()
    con, report = build()
    bad = failed(report)
    if bad:
        for b in bad:
            print("DQ FALLÓ:", b["check"], b["violations"])
        return 1
    manifest = export_all(con, report)
    print("Pipeline OK:", manifest["dataQuality"], manifest["rowCounts"])
    return 0


if __name__ == "__main__":
    sys.exit(main())
