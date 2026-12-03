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
  // Control de misión: los 4 datos reales cargados
  await page.waitForFunction(() => window.__mision?.listo === true, null, { timeout: 30000 });
  const mision = await page.evaluate(() => Object.values(window.__mision.estado).map((e) =>
    [e.objeto.nombre, e.actual?.valor ?? null, e.historial.length, e.error]));
  for (const [nombre, valor, puntos, error] of mision) {
    if (!Number.isFinite(valor)) errores.push(`[check] "${nombre}" no cargó: ${error}`);
    else console.log(`Misión: ${nombre} = ${valor.toFixed(2)} (${puntos} puntos)`);
  }
  if (mision.length !== 4) errores.push(`[check] se esperaban 4 datos de misión y hay ${mision.length}`);
  // El cálculo de luz debe dar ~682 s (11 min 22 s) el día del aterrizaje
  const luzAterrizaje = await page.evaluate(() => window.__mision.tiempoLuz(Date.UTC(2021, 1, 18, 20, 55)));
  console.log(`Misión: tiempo de luz en el aterrizaje = ${luzAterrizaje.toFixed(0)} s (publicado: 682 s)`);
  if (Math.abs(luzAterrizaje / 682 - 1) > 0.02) errores.push('[check] el tiempo de luz del aterrizaje se desvía más de un 2 %');

  // Panel de misión: visible con los 4 valores, y la tecla T lo oculta y lo vuelve a mostrar
  await page.waitForTimeout(1200); // el panel se refresca cada segundo
  const textos = await page.evaluate(() => [...window.__panelMision.querySelectorAll('.valor')].map((v) => v.textContent));
  console.log('Panel: ' + textos.join(' | '));
  if (textos.length !== 4 || textos.some((t) => !/\d/.test(t))) errores.push('[check] el panel no muestra los 4 valores');
  const graficas = await page.evaluate(() => [...window.__panelMision.querySelectorAll('canvas')].map((c) => Number(c.dataset.puntos || 0)));
  console.log('Gráficas (puntos dibujados): ' + graficas.join(' | '));
  if (graficas.length !== 4 || graficas.some((n) => n < 2)) errores.push('[check] faltan gráficas de misión');
  const oculto = () => page.evaluate(() => window.__panelMision.hidden);
  const antes = await oculto();
  await page.keyboard.press('KeyT');
  const trasT = await oculto();
  await page.keyboard.press('KeyT');
  const trasT2 = await oculto();
  console.log(`Panel con T: visible → ${trasT ? 'oculto' : 'visible'} → ${trasT2 ? 'oculto' : 'visible'}`);
  if (antes || !trasT || trasT2) errores.push('[check] la tecla T no oculta/muestra el panel');

  // Fotos: las 4 cámaras con al menos una foto real (URL, sol y fecha)
  await page.waitForFunction(() => window.__fotos?.listo === true, null, { timeout: 30000 });
  const fotos = await page.evaluate(() => Object.values(window.__fotos.estado).map((e) =>
    [e.camara.nombre, e.fotos.filter((f) => /^https:/.test(f.grande) && Number.isFinite(f.sol) && Number.isFinite(f.fecha)).length, e.error]));
  for (const [nombre, n, error] of fotos) {
    if (n < 1) errores.push(`[check] la cámara "${nombre}" no tiene fotos: ${error}`);
    else console.log(`Fotos: ${nombre} = ${n} fotos reales`);
  }
  if (fotos.length !== 4) errores.push(`[check] se esperaban 4 cámaras y hay ${fotos.length}`);

  // Puntos de las cámaras: los 4 visibles dentro de la pantalla; al pasar el ratón sale el nombre
  const puntos = await page.evaluate(() => [...document.querySelectorAll('.punto-cam')].map((b) => {
    const r = b.getBoundingClientRect();
    return { cam: b.dataset.camara, x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), oculto: b.hidden };
  }));
  console.log('Puntos: ' + puntos.map((p) => `${p.cam} (${p.x}, ${p.y})`).join(' | '));
  const dentro = puntos.filter((p) => !p.oculto && p.x > 0 && p.x < 1280 && p.y > 0 && p.y < 720);
  if (puntos.length !== 4 || dentro.length !== 4) errores.push('[check] no se ven los 4 puntos de las cámaras');
  if (puntos[0]) {
    await page.mouse.move(puntos[0].x, puntos[0].y);
    // La etiqueta aparece con un fundido: esperar a que se vea (sin GPU los fotogramas van lentos)
    await page.waitForFunction(() => {
      const e = document.querySelector('.punto-cam:hover .etiqueta');
      return e && getComputedStyle(e).opacity === '1';
    }, null, { timeout: 3000 }).catch(() => {});
    const etiqueta = await page.evaluate(() => {
      const e = document.querySelector('.punto-cam:hover .etiqueta'); // la del punto bajo el ratón
      return e && getComputedStyle(e).opacity === '1' ? e.textContent : '';
    });
    console.log(`Puntos: al pasar el ratón → "${etiqueta}"`);
    if (!etiqueta) errores.push('[check] el nombre de la cámara no aparece al pasar el ratón');
    await page.screenshot({ path: 'capturas/check-puntos.png' });
    await page.mouse.move(5, 5);
  }

  // Visor: clic en cada cámara → foto real revelada. Se guarda la captura de la Hazcam.
  const visor = () => page.evaluate(() => {
    const v = window.__visor;
    return { ...v.estado, src: v.visor.querySelector('img').currentSrc, pie: v.visor.querySelector('.pie').textContent,
      oculto: v.visor.hidden, ampliada: v.visor.classList.contains('ampliada') };
  });
  const revelada = () => page.waitForFunction(() => window.__visor.estado.revelada, null, { timeout: 20000 });
  for (const p of puntos) {
    // Las posiciones se leen de nuevo: el rover pudo moverse un poco
    const [x, y] = await page.evaluate((c) => {
      const r = document.querySelector(`.punto-cam[data-camara="${c}"]`).getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    }, p.cam);
    await page.mouse.click(x, y);
    try { await revelada(); } catch { errores.push(`[check] la cámara "${p.cam}" no abrió su foto`); continue; }
    const v = await visor();
    console.log(`Visor: ${p.cam} → "${v.pie}" ${v.src.split('/').pop()}`);
    if (v.camara !== p.cam || !/^https:\/\/mars\.nasa\.gov\//.test(v.src) || !/Sol \d+ · (hoy|ayer|hace \d+ días)/.test(v.pie))
      errores.push(`[check] la foto de "${p.cam}" no dice cámara, sol y cuándo`);
    if (p.cam === 'hazcam') await page.screenshot({ path: 'capturas/check-foto.png' });
    if (p.cam === 'mastcam') {
      // Flechas: otra foto de la misma cámara, y el rover no se mueve
      const antesRover = await page.evaluate(() => window.__rover.position.toArray());
      await page.keyboard.press('ArrowRight');
      await revelada();
      const otra = await visor();
      await page.keyboard.press('ArrowLeft');
      await revelada();
      const vuelta = await visor();
      const despuesRover = await page.evaluate(() => window.__rover.position.toArray());
      console.log(`Visor: → foto ${otra.indice + 1}, ← foto ${vuelta.indice + 1}`);
      if (otra.indice !== 1 || vuelta.indice !== 0 || otra.src === vuelta.src) errores.push('[check] las flechas no cambian de foto');
      if (antesRover.some((c, i) => Math.abs(c - despuesRover[i]) > 0.01)) errores.push('[check] las flechas movieron el rover con el visor abierto');
      // Clic: ampliar y reducir
      await page.mouse.click(640, 360);
      const ampliada = (await visor()).ampliada;
      await page.mouse.click(640, 360);
      console.log(`Visor: clic → ${ampliada ? 'ampliada' : 'normal'} → ${(await visor()).ampliada ? 'ampliada' : 'normal'}`);
      if (!ampliada) errores.push('[check] el clic no amplía la foto');
    }
    await page.keyboard.press('Escape');
    if (!(await visor()).oculto) errores.push('[check] Esc no cierra el visor');
  }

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
