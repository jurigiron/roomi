// Utilidades E2E: servidor de vista previa, navegador (Chrome del sistema) y recolección de errores.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const PORT = Number(process.env.E2E_PORT || 4173);
export const BASE = `http://localhost:${PORT}`;

export async function startServer() {
  const p = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'pipe' });
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Servidor de vista previa no inició')), 30000);
    p.stdout.on('data', (d) => { if (String(d).includes('localhost')) { clearTimeout(t); resolve(); } });
    p.on('error', reject);
  });
  return p;
}
export async function launch() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  return browser;
}
export async function newPage(browser, width = 1366, height = 900) {
  const ctx = await browser.newContext({ viewport: { width, height }, locale: 'es-GT' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()}`));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`); });
  return { ctx, page, errors };
}
export async function pickRole(page, role, opts = {}) {
  await page.goto(`${BASE}/`);
  await page.waitForSelector(`[data-role="${role}"]`);
  if (opts.project) await page.selectOption('select[aria-label="Proyecto"]', opts.project);
  await page.click(`[data-role="${role}"]`);
  await page.waitForLoadState('networkidle');
}
export async function overflow(page) {
  return page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
}
export async function stop(server) {
  server.kill('SIGTERM');
}
