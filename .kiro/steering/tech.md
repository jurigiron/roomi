# Stack aprobado y restricciones

## Frontend (`frontend/`)
React 18 · TypeScript estricto · Vite 6 · Tailwind CSS 4 (`@tailwindcss/vite`) · React Router · Zustand (persist, esquema versionado) · Recharts · lucide-react · SVG propio para mapas/planos/diagramas. Persistencia: localStorage.

## Datos
Python 3.12 (`.venv`) · DuckDB · SQL versionado · CSV de origen · JSON publicado en `frontend/public/data/` · pytest. Evitar Pandas/Spark/Airflow.

## Pruebas
pytest (pipeline) · Vitest (dominio/stores) · playwright-core + Chrome del sistema (E2E).

## Despliegue
SPA estática en Vercel. Build independiente de Python/DuckDB. JSON versionados. `npm ci && npm run build` debe funcionar solo con `frontend/`.

## Prohibido
Next.js, backend productivo, Supabase, auth real, pagos reales, IA externa, CDNs, Google Fonts, analítica de terceros, URLs de imágenes externas, push/deploy sin autorización.

## Convenciones
- TypeScript `strict`. Reglas de negocio en `domain/` (funciones puras), nunca en JSX.
- Acceso a datos solo vía `repositories/` (interfaz + adaptador JSON estático) para poder cambiar a API/PostgreSQL.
- Fuentes y marca desde `frontend/public/brand/` (Manrope títulos, DM Sans texto).
