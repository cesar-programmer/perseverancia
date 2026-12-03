import { formatear } from './telemetria.js';
import { proveedorNasa, proveedorLuz } from './proveedores.js';
import { solEnFecha } from './orbitas.js';

// Panel "Control de misión" superpuesto al juego. La tecla T lo oculta o lo muestra.
// Lee el estado que llena mision.js y se refresca cada segundo (el tiempo de luz cambia en vivo).

const CSS = `
.mision{position:fixed;top:14px;right:14px;width:min(330px,calc(100vw - 28px));max-height:calc(100% - 28px);overflow:auto;
  background:rgba(30,14,8,.74);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
  border:1px solid rgba(255,190,140,.28);border-radius:10px;color:#f6e3d3;
  font:13px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.35);z-index:10}
.mision[hidden]{display:none}
.mision header{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:10px 14px 8px;border-bottom:1px solid rgba(255,190,140,.2)}
.mision h2{margin:0;font-size:14px;letter-spacing:.06em;text-transform:uppercase;color:#ffb98a}
.mision .sol{font:12px ui-monospace,"DejaVu Sans Mono",monospace;color:#d9b89f}
.mision .dato{padding:7px 14px;border-bottom:1px solid rgba(255,190,140,.12)}
.mision .dato:last-of-type{border-bottom:0}
.mision .nombre{display:flex;justify-content:space-between;gap:8px;color:#e9c9b0}
.mision .prov{font-size:11px;color:#b89580;white-space:nowrap}
.mision .valor{font:600 20px/1.15 ui-monospace,"DejaVu Sans Mono",monospace;color:#fff;margin:2px 0}
.mision .frase{margin:0;color:#e2c7b3;font-size:12px;line-height:1.4}
.mision canvas{display:block;width:100%;height:40px;margin:3px 0 0}
.mision .eje{display:flex;justify-content:space-between;gap:6px;font:10.5px ui-monospace,"DejaVu Sans Mono",monospace;color:#b89580;margin:2px 0 4px}
.mision .error .valor{font-size:15px;color:#ffb0a0}
.mision footer{padding:8px 14px 10px;font-size:11px;color:#b89580;border-top:1px solid rgba(255,190,140,.2)}
.mision kbd,.pista kbd{font:600 11px ui-monospace,monospace;border:1px solid currentColor;border-radius:4px;padding:0 5px}
.pista{position:fixed;top:14px;right:14px;background:rgba(30,14,8,.6);color:#f6e3d3;border-radius:999px;
  padding:6px 12px;font:12px system-ui,sans-serif;z-index:10}
.pista[hidden]{display:none}`;

const minSeg = (min) => `${Math.floor(min)} min ${Math.round((min % 1) * 60)} s`;
const num = (v, d = 0) => v.toLocaleString('es', { minimumFractionDigits: d, maximumFractionDigits: d });

// Frase simple de qué significa cada dato (usa el historial para comparar)
const FRASES = {
  distancia: (v) => `Ha rodado ${num(v, 1)} km desde que aterrizó: ${num(v / 42.195, 1)} veces una maratón, a unos centímetros por segundo.`,
  altura: (v, h) => {
    const minimo = Math.min(...h.map((p) => p.valor));
    return `Está ${num(-v)} m por debajo del nivel de referencia de Marte, y ${num(v - minimo)} m más arriba que el punto más bajo de su ruta.`;
  },
  inclinacion: (v, h) => {
    const maximo = Math.max(...h.map((p) => p.valor));
    const como = v < 5 ? 'casi plano' : v < 12 ? 'como una rampa suave' : v < 20 ? 'como una cuesta fuerte' : 'muy empinado';
    return `Ahora está ${como}. Lo más empinado que ha pisado: ${num(maximo, 1)}°.`;
  },
  luz: (v) => `Una orden enviada ahora tarda ${minSeg(v)} en llegar a Percy: por eso no se maneja con mando, se le envía el plan del día.`,
};

// --- Gráfica de toda la misión ---
// Eje X común para los 4 datos: del sol 0 (aterrizaje) a hoy. Así se ve que el archivo
// de la NASA termina antes que el calendario (último manejo registrado).
function dibujarGrafica(canvas, historial, solHoy) {
  const ancho = canvas.clientWidth, alto = canvas.clientHeight;
  if (!ancho || historial.length < 2) return; // panel oculto o sin datos
  const dpr = Math.min(devicePixelRatio, 2);
  canvas.width = ancho * dpr;
  canvas.height = alto * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const valores = historial.map((p) => p.valor);
  const min = Math.min(...valores), max = Math.max(...valores);
  const margen = 4; // que la línea no toque los bordes
  const x = (sol) => (sol / solHoy) * (ancho - 2 * margen) + margen;
  const y = (v) => alto - margen - ((v - min) / (max - min || 1)) * (alto - 2 * margen);

  // Línea base del suelo y la serie: área suave + línea
  ctx.strokeStyle = 'rgba(255,190,140,.18)';
  ctx.beginPath(); ctx.moveTo(margen, alto - 0.5); ctx.lineTo(ancho - margen, alto - 0.5); ctx.stroke();
  ctx.beginPath();
  historial.forEach((p, i) => (i ? ctx.lineTo(x(p.sol), y(p.valor)) : ctx.moveTo(x(p.sol), y(p.valor))));
  ctx.strokeStyle = '#ffb98a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.lineTo(x(historial.at(-1).sol), alto);
  ctx.lineTo(x(historial[0].sol), alto);
  ctx.fillStyle = 'rgba(255,185,138,.14)';
  ctx.fill();

  // Punto del valor actual
  const ultimo = historial.at(-1);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x(ultimo.sol), y(ultimo.valor), 3, 0, Math.PI * 2); ctx.fill();
  canvas.dataset.puntos = historial.length; // para npm run check
}

export function crearPanel(estado) {
  const estilo = document.createElement('style');
  estilo.textContent = CSS;
  document.head.appendChild(estilo);

  const panel = document.createElement('section');
  panel.className = 'mision';
  panel.setAttribute('aria-label', 'Control de misión');
  panel.innerHTML = `
    <header><h2>Control de misión</h2><span class="sol"></span></header>
    <div class="datos"></div>
    <footer><span class="ultimo"></span>Luz: cálculo con órbitas del JPL. <kbd>T</kbd> ocultar</footer>`;
  const pista = document.createElement('div');
  pista.className = 'pista';
  pista.hidden = true;
  pista.innerHTML = '<kbd>T</kbd> Control de misión';
  document.body.append(panel, pista);

  const etiquetaProveedor = (o) => (o.fuente === 'nasa' ? proveedorNasa.nombre : proveedorLuz.nombre);

  // Una tarjeta por dato; se crean una vez y luego solo cambia el texto
  const contenedor = panel.querySelector('.datos');
  const tarjetas = {};
  for (const e of Object.values(estado)) {
    const div = document.createElement('div');
    div.className = 'dato';
    div.innerHTML = '<div class="nombre"><span></span><span class="prov"></span></div><div class="valor"></div><canvas></canvas><div class="eje"></div><p class="frase"></p>';
    div.querySelector('.nombre span').textContent = e.objeto.nombre;
    div.querySelector('.prov').textContent = etiquetaProveedor(e.objeto);
    contenedor.appendChild(div);
    tarjetas[e.objeto.clave] = div;
  }

  function refrescar() {
    panel.querySelector('.sol').textContent = `Sol ${Math.floor(solEnFecha(Date.now()))}`;
    // El archivo de la NASA va por detrás del calendario: decir hasta qué sol llega (una vez, aquí)
    const ultimoNasa = Object.values(estado).find((e) => e.objeto.fuente === 'nasa' && e.actual)?.actual.sol;
    panel.querySelector('.ultimo').textContent = ultimoNasa ? `Manejos: NASA, último registrado en el sol ${ultimoNasa}. ` : 'Manejos: NASA. ';
    for (const e of Object.values(estado)) {
      const div = tarjetas[e.objeto.clave];
      const valor = div.querySelector('.valor');
      const frase = div.querySelector('.frase');
      div.classList.toggle('error', Boolean(e.error));
      if (e.error) {
        valor.textContent = e.objeto.fuente === 'nasa' ? 'Sin conexión con la NASA' : 'Sin datos';
        frase.textContent = e.error;
      } else if (!e.actual) {
        valor.textContent = 'cargando…';
        frase.textContent = '';
      } else {
        valor.textContent = formatear(e.objeto, e.actual.valor);
        frase.textContent = FRASES[e.objeto.clave](e.actual.valor, e.historial);
        // Gráfica + eje: sol inicial y final, y mínimo/máximo de la serie
        const solHoy = solEnFecha(Date.now());
        dibujarGrafica(div.querySelector('canvas'), e.historial, solHoy);
        const vals = e.historial.map((p) => p.valor);
        div.querySelector('.eje').innerHTML = '';
        for (const t of ['sol 0', `mín ${formatear(e.objeto, Math.min(...vals))} · máx ${formatear(e.objeto, Math.max(...vals))}`, `sol ${Math.floor(solHoy)}`]) {
          const span = document.createElement('span');
          span.textContent = t;
          div.querySelector('.eje').appendChild(span);
        }
      }
    }
  }
  refrescar();
  setInterval(refrescar, 1000);

  // Tecla T: ocultar / mostrar (sin repetir si se mantiene pulsada)
  addEventListener('keydown', (ev) => {
    if (ev.code !== 'KeyT' || ev.repeat) return;
    panel.hidden = !panel.hidden;
    pista.hidden = !panel.hidden;
    if (!panel.hidden) refrescar(); // las gráficas no se dibujan mientras está oculto
  });

  return { panel, refrescar };
}
