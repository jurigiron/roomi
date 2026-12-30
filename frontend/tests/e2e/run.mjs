// Ejecuta el recorrido de rutas (3 anchos) y los escenarios de demostración contra `vite preview`.
// Requiere `npm run build` previo y Google Chrome instalado (playwright-core usa el canal "chrome").
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
let failed = false;
for (const f of ['sweep.mjs', 'scenarios.mjs']) {
  console.log(`\n▶ ${f}`);
  const r = spawnSync(process.execPath, [path.join(dir, f)], { stdio: 'inherit' });
  if (r.status !== 0) failed = true;
}
process.exit(failed ? 1 : 0);
