# Pruebas y criterios de aceptación

- **pytest** (`tests/`): integridad referencial, unicidad, rangos 0–100, montos, estados, cuadre KPI↔origen, separación por proyecto, sin PII real, reproducibilidad por semilla.
- **Vitest** (`frontend/src/**/*.test.ts`): reglas de dominio y acciones del store (mudanza, amenidad, QR, parqueo, avance, checklist, publicación, compra, servicio, incidente, rol, persistencia, reinicio).
- **E2E** (`frontend/tests/e2e`, playwright-core + Chrome): todas las rutas sin errores de consola, flujos clave, anchos 390/820/1366 sin desbordamiento horizontal.
- Criterio de salida: pipeline y pytest verdes, Vitest verde, `tsc --noEmit` limpio, `npm run build` correcto, E2E verde, sin errores de consola.
- No declarar una función implementada si solo existe su representación visual.
