// Escenarios de demostración de extremo a extremo (UI real en Chrome).
import assert from 'node:assert/strict';
import { BASE, launch, newPage, pickRole, startServer, stop } from './lib.mjs';

const results = [];
async function scenario(name, fn) {
  try { await fn(); results.push([name, true]); console.log('✔', name); } catch (e) { results.push([name, false]); console.log('✘', name, '\n   ', String(e.message).split('\n')[0]); }
}
const server = await startServer();
const browser = await launch();
const { ctx, page, errors } = await newPage(browser, 1366, 900);
const go = async (p) => { await page.goto(`${BASE}${p}`, { waitUntil: 'networkidle' }); };

await scenario('Mudanza: el residente solicita y administración aprueba (entre roles)', async () => {
  await pickRole(page, 'propietario');
  await go('/home/mudanza');
  for (const cb of await page.locator('fieldset input[type=checkbox]').all()) await cb.check();
  await page.click('[data-testid="move-submit"]');
  await page.waitForSelector('[data-testid="move-status"]');
  assert.match(await page.textContent('[data-testid="move-status"]'), /Pendiente de aprobación/);
  await pickRole(page, 'administracion');
  await go('/pro/mudanzas');
  await page.locator('tr', { hasText: 'Apto. 704' }).getByRole('button', { name: 'Revisar' }).click();
  await page.click('[data-testid="approve-move"]');
  await page.waitForTimeout(300);
  await pickRole(page, 'propietario');
  await go('/home/mudanza');
  assert.match(await page.textContent('[data-testid="move-status"]'), /Aprobada/);
});

await scenario('Parqueo: seguridad actualiza y el residente ve el cambio', async () => {
  await pickRole(page, 'seguridad');
  await go('/pro/parqueos');
  await page.click('[data-space="V01"]');
  await page.getByRole('button', { name: 'Ocupado', exact: true }).click();
  await pickRole(page, 'propietario');
  await go('/home/parqueos');
  assert.equal(await page.getAttribute('[data-space="V01"]', 'data-status'), 'ocupado');
  assert.match(await page.textContent('[data-testid="parking-free"]'), /^5/);
});

await scenario('Avance: el supervisor actualiza una partida y el mapa se recalcula', async () => {
  await pickRole(page, 'supervisor');
  await go('/pro/avance/P01-TN-804');
  await page.fill('[data-partida="Acabados"] input[type=number]', '100');
  await page.locator('[data-partida="Acabados"]').getByRole('button', { name: /Guardar/ }).click();
  await go('/pro/avance');
  await page.click('[data-unit="804"]');
  assert.match(await page.textContent('[data-testid="unit-preview"]'), /82\.5%/);
});

await scenario('Entrega: obra al 100%, checklist, firma y acta del comprador', async () => {
  await pickRole(page, 'supervisor');
  await go('/pro/avance/P01-TN-804');
  await page.getByRole('button', { name: /Marcar obra al 100%/ }).click();
  await pickRole(page, 'inspector');
  await go('/pro/entregas/P01-TN-804');
  await page.click('[data-testid="start-checklist"]');
  await page.waitForSelector('[data-testid="checklist"]');
  while (await page.locator('[data-testid^="room-ok-"]').count()) await page.locator('[data-testid^="room-ok-"]').first().click();
  await pickRole(page, 'comprador_preentrega');
  await go('/home/entrega');
  await page.check('[data-testid="sign-consent"]');
  await page.click('[data-testid="sign-button"]');
  await page.getByRole('tab', { name: 'Acta de entrega' }).click();
  assert.match(await page.textContent('[data-testid="acta"]'), /firma simulada/i);
  await go('/home/pasaporte');
  assert.match(await page.textContent('main'), /Acta de entrega \(firma simulada\)/);
});

await scenario('Marketplace: crear publicación y marcarla como vendida', async () => {
  await pickRole(page, 'propietario');
  await go('/market/vecinos');
  await page.click('[data-testid="new-listing"]');
  await page.fill('[data-testid="listing-title"]', 'Estante de prueba E2E');
  await page.fill('[data-testid="listing-price"]', '300');
  await page.click('[data-testid="submit-listing"]');
  await page.waitForSelector('text=Estante de prueba E2E');
  await page.locator('article', { hasText: 'Estante de prueba E2E' }).getByRole('button', { name: 'vendido' }).click();
  assert.equal(await page.locator('article', { hasText: 'Estante de prueba E2E' }).getAttribute('data-status'), 'vendido');
});

await scenario('Compra simulada y comisión visible para el proveedor', async () => {
  await pickRole(page, 'propietario');
  await go('/market/producto/PR-009');
  await page.click('[data-testid="add-to-cart"]');
  await go('/market/carrito');
  await page.check('[data-testid="pay-consent"]');
  await page.click('[data-testid="checkout"]');
  await page.waitForURL('**/market/ordenes');
  await pickRole(page, 'proveedor');
  await go('/market/proveedor');
  await page.getByRole('tab', { name: /Órdenes/ }).click();
  assert.match(await page.textContent('main'), /Nueva · esta sesión/);
});

await scenario('Persistencia: el estado sobrevive a una recarga', async () => {
  await pickRole(page, 'propietario');
  await go('/home/mudanza');
  assert.match(await page.textContent('[data-testid="move-status"]'), /Aprobada/);
  await page.reload({ waitUntil: 'networkidle' });
  assert.match(await page.textContent('[data-testid="move-status"]'), /Aprobada/);
});

await scenario('Cambio de rol conserva operaciones y reinicio con confirmación', async () => {
  await go('/');
  await page.getByRole('button', { name: /Reiniciar datos/ }).click();
  await page.getByRole('button', { name: 'Reiniciar todo' }).click();
  await page.waitForTimeout(500);
  await pickRole(page, 'propietario');
  await go('/home/mudanza');
  assert.equal(await page.locator('[data-testid="move-status"]').count(), 0);
});

await scenario('Servicio técnico: contratar, cotizar, asignar y programar', async () => {
  await pickRole(page, 'propietario');
  await go('/services');
  await page.click('[data-service="INS-TV"]');
  await page.fill('[data-testid="service-description"]', 'Instalar televisión de 55 pulgadas en la sala');
  await page.click('[data-testid="submit-service"]');
  await pickRole(page, 'coordinador_servicios');
  await go('/services/coordinacion');
  const card = page.locator('[data-wo]', { hasText: 'Instalar televisión de 55 pulgadas' }).first();
  await card.locator('[data-testid="wo-quote"]').click();
  await page.click('[data-testid="confirm-quote"]');
  await pickRole(page, 'propietario');
  await go('/services/solicitudes');
  await page.locator('[data-testid="wo-accept"]').first().click();
  await pickRole(page, 'coordinador_servicios');
  await go('/services/coordinacion');
  await page.locator('[data-wo]', { hasText: 'Instalar televisión de 55 pulgadas' }).first().locator('[data-testid="wo-assign"]').click();
  await page.locator('[data-testid="confirm-assign"]').click({ trial: false }).catch(() => {});
  await page.getByRole('button', { name: /Habilitado|Javier|Henry|Kevin|Rosa|Diego/ }).first().click();
  await page.click('[data-testid="confirm-assign"]');
  await go('/services/coordinacion');
  assert.ok(await page.locator('[data-wo]', { hasText: 'Instalar televisión de 55 pulgadas' }).first().locator('[data-testid="wo-schedule"]').count());
});

await ctx.close();
await browser.close();
await stop(server);
const bad = results.filter((r) => !r[1]);
console.log(`\n${results.length - bad.length}/${results.length} escenarios correctos. Errores de consola: ${errors.filter((e) => !/favicon/.test(e)).length}`);
process.exit(bad.length ? 1 : 0);
