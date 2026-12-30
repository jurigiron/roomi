// Recorrido de rutas por rol en tres anchos: sin errores de consola, sin desbordamiento horizontal, contenido visible.
import fs from 'node:fs';
import path from 'node:path';
import { BASE, launch, newPage, overflow, pickRole, ROOT } from './lib.mjs';

const HOME = ['/home', '/home/hogar', '/home/edificio', '/home/comunidad', '/home/pre-entrega', '/home/entrega', '/home/pasaporte', '/home/posventa', '/home/mudanza', '/home/accesos', '/home/amenidades', '/home/parqueos', '/home/anuncios', '/home/chat', '/home/incidentes', '/home/asistente', '/home/notificaciones'];
const MARKET = ['/market', '/market/recomendaciones', '/market/producto/PR-001', '/market/producto/PR-030', '/market/proveedores', '/market/proveedores/S01', '/market/colectivas', '/market/favoritos', '/market/carrito', '/market/ordenes', '/services', '/services/solicitudes'];
const MATRIX = {
  comprador_preentrega: [...HOME, ...MARKET],
  propietario: [...HOME, ...MARKET, '/market/vecinos'],
  inquilino: ['/home', '/home/accesos', '/home/amenidades', '/home/chat', '/market/vecinos', '/services/solicitudes'],
  administracion: ['/pro', '/pro/mudanzas', '/pro/accesos', '/pro/parqueos', '/pro/amenidades', '/pro/incidentes', '/pro/anuncios', '/pro/chat', '/pro/avance', '/pro/entregas', '/intelligence', '/intelligence/operacion', '/intelligence/residentes'],
  supervisor: ['/pro', '/pro/avance', '/pro/avance/P01-TN-804', '/pro/avance/P02-T1-801', '/pro/entregas'],
  inspector: ['/pro', '/pro/entregas', '/pro/entregas/P01-TN-801', '/pro/entregas/P01-TN-804'],
  seguridad: ['/pro', '/pro/accesos', '/pro/parqueos', '/pro/mudanzas'],
  proveedor: ['/market', '/market/proveedor'],
  coordinador_servicios: ['/services', '/services/coordinacion', '/services/agenda', '/intelligence', '/intelligence/servicios'],
  tecnico: ['/services', '/services/tecnico', '/services/agenda'],
  desarrolladora: ['/pro', '/pro/avance', '/pro/entregas', '/pro/incidentes', '/intelligence', '/intelligence/segmentos', '/intelligence/construccion', '/intelligence/proveedores', '/intelligence/servicios', '/intelligence/operacion', '/intelligence/residentes'],
  superadmin: ['/home', '/pro', '/market/proveedor', '/services/coordinacion', '/intelligence'],
};
const WIDTHS = [390, 820, 1366];
const only = process.argv[2];

export async function sweep(browser, { shots = false } = {}) {
  const problems = [];
  let checked = 0;
  for (const width of WIDTHS) {
    for (const [role, routes] of Object.entries(MATRIX)) {
      if (only && only !== role) continue;
      const { ctx, page, errors } = await newPage(browser, width, width < 500 ? 844 : 900);
      await pickRole(page, role);
      for (const route of routes) {
        errors.length = 0;
        await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(250);
        const o = await overflow(page);
        const text = await page.evaluate(() => (document.querySelector('main')?.innerText ?? document.body.innerText).trim().length);
        const url = new URL(page.url());
        const tag = `[${width}px ${role}] ${route}`;
        checked++;
        if (o.sw > o.iw + 1) problems.push(`${tag} desbordamiento horizontal ${o.sw} > ${o.iw}`);
        if (text < 40) problems.push(`${tag} contenido vacío`);
        if (errors.length) problems.push(`${tag} ${errors.slice(0, 3).join(' | ')}`);
        if (url.pathname === '/' && route !== '/') problems.push(`${tag} redirigió al inicio`);
        if (shots) {
          const dir = path.join(ROOT, 'tests/e2e/screens', String(width));
          fs.mkdirSync(dir, { recursive: true });
          await page.screenshot({ path: path.join(dir, `${role}${route.replace(/\//g, '_')}.png`), fullPage: false });
        }
      }
      await ctx.close();
    }
  }
  return { checked, problems };
}
if (process.argv[1].endsWith('sweep.mjs')) {
  const { startServer, stop } = await import('./lib.mjs');
  const server = await startServer();
  const browser = await launch();
  const { checked, problems } = await sweep(browser, { shots: process.env.SHOTS === '1' });
  console.log(`Rutas verificadas: ${checked}. Problemas: ${problems.length}`);
  problems.forEach((p) => console.log(' -', p));
  await browser.close();
  await stop(server);
  process.exit(problems.length ? 1 : 0);
}
