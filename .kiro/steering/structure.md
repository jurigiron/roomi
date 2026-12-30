# Estructura del repositorio

```
assets/ROOMI_Brand_Kit/   kit oficial (no modificar)
docs/                     manual PDF y documentación
data/raw/                 CSV sintéticos (semilla 20261229)
data/warehouse/           roomi.duckdb (ignorado en git)
data/exports/             JSON validados + dq_report
pipeline/                 generate.py, build.py, quality.py, export.py, run.py
sql/staging|marts|semantic  SQL versionado
tests/                    pytest
frontend/
  public/brand|data       marca local y JSON publicados
  src/domain/             tipos y reglas puras (Vitest)
  src/repositories/       interfaces + adaptador JSON estático
  src/stores/             Zustand: estado persistente versionado y acciones
  src/components/         UI compartida (ui, charts, svg, layout)
  src/features/<dominio>/ componentes por dominio
  src/pages/              rutas por línea: home, pro, market, services, intelligence
  src/styles/             tokens.css y sistema de diseño
  tests/                  E2E
```
Flujo: generate → CSV → DuckDB staging → DQ → marts → semantic → JSON → repositorio → stores → UI.
Las páginas componen; las features contienen la UI de dominio; el dominio decide.
