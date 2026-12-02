// Verificación: abre la escena en Chrome headless, guarda captura y lista errores de consola
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';

// Chrome for Testing que Playwright ya descargó (no se descarga nada nuevo)
const CHROME = process.env.CHROME_PATH ||
  `${homedir()}/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome`;

const server = await createServer({ server: { port: 5174, strictPort: true }, logLevel: 'error' });
await server.listen();

// SwiftShader: WebGL por software, para que funcione sin GPU
const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

const errores = [];
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') errores.push(`[${m.type()}] ${m.text()}`);
});
page.on('console', (m) => {
  if (m.type() === 'log') console.log('[consola] ' + m.text());
});
page.on('pageerror', (e) => errores.push(`[pageerror] ${e.message}`));
page.on('requestfailed', (r) => errores.push(`[requestfailed] ${r.url()} ${r.failure()?.errorText}`));

try {
  await page.goto('http://localhost:5174/', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__escenaLista === true && window.__roverListo === true, null, { timeout: 30000 });
  // Prueba de conducción: W 5 s y luego W + A 3 s.
  // En headless (WebGL por software) van pocos fps y el tiempo de simulación avanza más lento.
  const pos = () => page.evaluate(() => window.__rover.position.toArray());
  const fotogramas = () => page.evaluate(() => window.__frames);
  const inicio = await pos();
  const f0 = await fotogramas(), t0 = Date.now();
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(5000);
  await page.keyboard.down('KeyA');
  await page.waitForTimeout(3000);
  // Captura extra en pleno giro (ruedas de las esquinas orientadas)
  mkdirSync('capturas', { recursive: true });
  await page.screenshot({ path: 'capturas/check-giro.png' });
  const ruedas = await page.evaluate(() => window.__rover.userData.ruedas?.map((r) =>
    [r.giro.rotation.x, r.direccion.rotation.y]));
  const vivas = await page.evaluate(() => window.__polvoRuedas?.vivas());
  if (vivas !== undefined) {
    console.log(`Polvo de las ruedas: ${vivas} partículas vivas en pleno giro`);
    if (vivas === 0) errores.push('[check] las ruedas no levantan polvo al conducir');
  }
  if (ruedas) {
    console.log('Ruedas (giro rad, dirección rad): ' + ruedas.map(([g, d]) => `${g.toFixed(1)}/${d.toFixed(2)}`).join('  '));
    if (ruedas.length !== 6) errores.push(`[check] se esperaban 6 ruedas y hay ${ruedas.length}`);
    if (ruedas.every(([g]) => Math.abs(g) < 0.1)) errores.push('[check] las ruedas no giran al conducir');
  }
  await page.keyboard.up('KeyA');
  await page.keyboard.up('KeyW');
  const fin = await pos();
  const fps = ((await fotogramas()) - f0) / ((Date.now() - t0) / 1000);
  const recorrido = Math.hypot(fin[0] - inicio[0], fin[2] - inicio[2]);
  // La cámara debe seguir al rover: este tiene que quedar cerca del centro de la pantalla
  const enPantalla = await page.evaluate(() => {
    const p = window.__rover.position.clone();
    p.y += 0.8;
    p.project(window.__camara);
    return [p.x, p.y, window.__camara.position.distanceTo(window.__rover.position)];
  });
  console.log(`Cámara: rover en pantalla (${enPantalla[0].toFixed(2)}, ${enPantalla[1].toFixed(2)}), a ${enPantalla[2].toFixed(1)} m`);
  if (Math.abs(enPantalla[0]) > 0.5 || Math.abs(enPantalla[1]) > 0.6) errores.push('[check] la cámara no sigue al rover (fuera del centro)');
  const marcas = await page.evaluate(() => window.__huellas?.total());
  if (marcas !== undefined) {
    console.log(`Huellas: ${marcas} marcas en la arena`);
    if (marcas === 0) errores.push('[check] el rover no deja huellas');
  }
  console.log(`Conducción: el rover recorrió ${recorrido.toFixed(1)} m (${fps.toFixed(1)} fps en headless)`);
  if (recorrido < 1) errores.push('[check] el rover no se movió al pulsar W');
} catch (e) {
  errores.push(`[check] ${e.message.split('\n')[0]}`);
}

// Unos frames más para que sombras y polvo se asienten
await page.waitForTimeout(500);
mkdirSync('capturas', { recursive: true });
await page.screenshot({ path: 'capturas/check.png' });
await browser.close();
await server.close();

console.log('Captura: capturas/check.png');
if (errores.length) {
  console.log(`\n${errores.length} error(es):`);
  for (const e of errores) console.log(' - ' + e);
  process.exit(1);
}
console.log('Sin errores de consola ✔');
