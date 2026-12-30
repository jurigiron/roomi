# ROOMI V0 · Tu compañero de hogar

Prototipo funcional simulado de ROOMI, una plataforma PropTech para Guatemala. Cinco experiencias (Home, Pro, Market, Services e Intelligence) comparten un mismo estado, alimentado por un pipeline analítico sobre datos sintéticos.

> Modo demostración: no hay backend, autenticación, pagos, IA externa ni integraciones físicas. Los roles simulan permisos. Todas las personas, contratos y documentos son ficticios.

## Estructura

```
assets/ROOMI_Brand_Kit/   kit de marca oficial (logos, isotipos, iconos, fuentes, tokens)
docs/                     manual PDF y modelo dimensional
pipeline/                 generación sintética, build DuckDB, calidad, exportación (Python 3.12)
sql/staging|marts|semantic  SQL versionado
data/raw/                 CSV sintéticos (versionados)
data/exports/             JSON + reporte de calidad
tests/                    pytest del pipeline
frontend/                 SPA React 18 + Vite 6 + Tailwind 4 (se despliega sola)
.kiro/steering/           instrucciones persistentes del proyecto
```

## Ejecutar localmente

```bash
# 1. Datos (opcional: los JSON ya están versionados en frontend/public/data)
python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python -m pipeline.run          # genera CSV, construye DuckDB, valida y exporta
.venv/bin/python -m pytest -q tests

# 2. Frontend
cd frontend
npm ci
npm run dev                               # http://localhost:5173
npm test                                  # Vitest (dominio y store)
npm run build                             # tsc + vite build → dist/
npm run e2e                               # requiere build previo y Google Chrome instalado
```

## Desplegar en Vercel

1. Sube el repositorio a GitHub.
2. En Vercel: *Add New Project* → importa el repositorio → **Root Directory: `frontend`**.
3. Vercel detecta Vite; `frontend/vercel.json` fija `npm run build`, salida `dist`, reescrituras SPA y cabeceras de seguridad (CSP, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`).
4. No hay variables de entorno. El build no usa Python, DuckDB ni servicios externos.

## Recorrido sugerido

1. **Comprador en pre-entrega** (apto. 804): inicio → Pre-entrega (pagos, comprobantes, simulador) → Market → Para tu apartamento.
2. **Supervisor**: Mapa de avance → 804 → sube Acabados a 100% → el mapa se recalcula → «Marcar obra al 100%».
3. **Inspector**: Entregas → 804 → iniciar checklist → marcar ambientes, registrar una observación y una reinspección.
4. **Comprador**: Mi hogar → Entrega → firma simulada → Acta imprimible → Pasaporte digital.
5. **Propietario** (apto. 704): solicita mudanza → **Administración** la aprueba → el propietario ve su pase.
6. **Propietario**: crea un pase QR → **Seguridad** lo valida (entrada/salida) y cambia un parqueo → el propietario ve el mapa actualizado.
7. **Propietario**: contrata una instalación → **Coordinador** cotiza → propietario acepta → coordinador asigna y programa → **Técnico** ejecuta y sube evidencia → propietario califica.
8. **Desarrolladora**: ROOMI Intelligence (siete tableros con filtros, insights y descarga CSV).

Los cambios persisten en `localStorage` (clave `roomi.v0.state`, esquema versionado). El botón «Reiniciar datos» de la pantalla de acceso restaura la demo tras confirmación.
