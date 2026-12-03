import { haceCuanto } from './fotos.js';

// Visor de fotos: obturador + flash, la foto se revela poco a poco y se queda grande.
// Clic = ampliar / reducir · ← → = otras fotos de esa cámara · Esc = volver al juego.

const CSS = `
.visor{position:fixed;inset:0;z-index:20;display:grid;place-items:center;
  background:rgba(14,7,4,.78);backdrop-filter:blur(6px);font:14px system-ui,sans-serif;color:#f3dccb}
.visor[hidden]{display:none}
.visor figure{margin:0;display:flex;flex-direction:column;align-items:center;gap:10px}
.visor .marco{position:relative;border-radius:6px;overflow:hidden;box-shadow:0 10px 50px rgba(0,0,0,.6);
  border:1px solid rgba(255,190,140,.3);background:#1a0e09;cursor:zoom-in}
.visor img{display:block;max-width:82vw;max-height:74vh;min-width:240px;min-height:180px;object-fit:contain}
/* Revelado: llega fila a fila (como la señal desde Marte) y se "revela" de oscura y borrosa a nítida */
.visor img.revelando{animation:revelar 2.4s cubic-bezier(.3,.6,.4,1) both}
@keyframes revelar{
  0%{clip-path:inset(0 0 100% 0);filter:blur(16px) brightness(.25) sepia(1)}
  45%{clip-path:inset(0 0 0 0);filter:blur(8px) brightness(.6) sepia(.6)}
  100%{clip-path:inset(0 0 0 0);filter:none}}
.visor .esperando{position:absolute;inset:0;display:grid;place-items:center;color:#d6b49c;letter-spacing:.05em}
.visor .pie{display:flex;gap:14px;align-items:baseline;flex-wrap:wrap;justify-content:center}
.visor .pie b{color:#ffcf9e;font-size:16px}
.visor .pie .num{font-family:ui-monospace,"DejaVu Sans Mono",monospace;color:#b89580}
.visor .ayuda{color:#b89580;font-size:12.5px}
.visor kbd{font:11px ui-monospace,monospace;padding:1px 5px;border:1px solid rgba(255,200,160,.5);border-radius:4px}
.visor .error{font-size:18px;color:#ffb38a}
/* Ampliada: ocupa toda la pantalla */
.visor.ampliada{background:#000}
.visor.ampliada .marco{cursor:zoom-out;border:0;border-radius:0}
.visor.ampliada img{max-width:100vw;max-height:100vh;width:100vw;height:100vh}
.visor.ampliada .pie,.visor.ampliada .ayuda{position:fixed;left:0;right:0;text-shadow:0 1px 3px #000}
.visor.ampliada .pie{bottom:34px}.visor.ampliada .ayuda{bottom:12px;text-align:center}
/* Flash del disparo */
.flash{position:fixed;inset:0;z-index:30;background:#fff;pointer-events:none;opacity:0}
.flash.disparo{animation:flash .55s ease-out}
@keyframes flash{0%{opacity:.95}100%{opacity:0}}
`;

// Sonido de obturador sintetizado con Web Audio (sin archivos): dos "clics" de ruido muy cortos
let audio = null;
function obturador() {
  audio ??= new AudioContext();
  const t = audio.currentTime;
  for (const [inicio, volumen] of [[0, 0.5], [0.09, 0.35]]) {
    const muestras = Math.floor(audio.sampleRate * 0.04);
    const buffer = audio.createBuffer(1, muestras, audio.sampleRate);
    const datos = buffer.getChannelData(0);
    for (let i = 0; i < muestras; i++) datos[i] = (Math.random() * 2 - 1) * (1 - i / muestras) ** 3;
    const fuente = audio.createBufferSource();
    fuente.buffer = buffer;
    const filtro = audio.createBiquadFilter();
    filtro.type = 'bandpass';
    filtro.frequency.value = 2500;
    const ganancia = audio.createGain();
    ganancia.gain.value = volumen;
    fuente.connect(filtro).connect(ganancia).connect(audio.destination);
    fuente.start(t + inicio);
  }
}

export function crearVisor(estadoFotos, alAbrir) {
  const estilo = document.createElement('style');
  estilo.textContent = CSS;
  document.head.appendChild(estilo);

  const visor = document.createElement('section');
  visor.className = 'visor';
  visor.hidden = true;
  visor.innerHTML = `<figure>
      <div class="marco"><img alt=""><div class="esperando"></div></div>
      <figcaption class="pie"></figcaption>
      <div class="ayuda"><kbd>clic</kbd> ampliar · <kbd>←</kbd> <kbd>→</kbd> más fotos de esta cámara · <kbd>Esc</kbd> volver al juego</div>
    </figure>`;
  const flash = document.createElement('div');
  flash.className = 'flash';
  document.body.append(visor, flash);

  const img = visor.querySelector('img');
  const esperando = visor.querySelector('.esperando');
  const pie = visor.querySelector('.pie');
  const estado = { abierto: false, camara: null, indice: 0, revelada: false }; // npm run check lo lee
  let pedido = 0; // para ignorar una foto que llega tarde si ya se pidió otra

  function disparar() {
    obturador();
    flash.classList.remove('disparo');
    void flash.offsetWidth; // reiniciar la animación
    flash.classList.add('disparo');
  }

  // Muestra la foto actual de la cámara (o un aviso si aún no hay fotos o no hay conexión)
  async function mostrar() {
    const e = estadoFotos[estado.camara];
    const yo = ++pedido;
    estado.revelada = false;
    img.classList.remove('revelando');
    img.style.visibility = 'hidden';
    pie.textContent = '';
    if (e.error) {
      esperando.innerHTML = '<span class="error">Sin conexión con la NASA</span>';
      return;
    }
    if (!e.fotos.length) {
      esperando.textContent = 'Recibiendo fotos de Marte…';
      setTimeout(() => yo === pedido && estado.abierto && mostrar(), 400); // reintentar al cargar
      return;
    }
    const foto = e.fotos[estado.indice];
    esperando.textContent = 'Recibiendo foto de Marte…';
    img.src = foto.grande;
    try {
      await img.decode(); // esperar a que la imagen esté lista antes de revelarla
    } catch {
      if (yo === pedido) esperando.innerHTML = '<span class="error">Sin conexión con la NASA</span>';
      return;
    }
    if (yo !== pedido) return;
    esperando.textContent = '';
    img.style.visibility = '';
    void img.offsetWidth; // reiniciar la animación (si la foto ya estaba en caché, llega al instante)
    img.classList.add('revelando');
    pie.innerHTML = `<b></b><span></span><span class="num"></span>`;
    pie.querySelector('b').textContent = e.camara.nombre;
    pie.querySelector('span').textContent = `Sol ${foto.sol} · ${haceCuanto(foto.fecha)}`;
    pie.querySelector('.num').textContent = `${estado.indice + 1} / ${e.fotos.length}`;
  }
  img.addEventListener('animationend', () => (estado.revelada = true));

  function abrir(clave) {
    alAbrir?.(); // p. ej. soltar las teclas del rover
    Object.assign(estado, { abierto: true, camara: clave, indice: 0 });
    visor.classList.remove('ampliada');
    visor.hidden = false;
    disparar();
    mostrar();
  }

  function cerrar() {
    estado.abierto = false;
    visor.hidden = true;
    pedido++; // descartar cargas pendientes
  }

  function mover(paso) {
    const n = estadoFotos[estado.camara].fotos.length;
    if (n < 2) return;
    estado.indice = (estado.indice + paso + n) % n;
    disparar();
    mostrar();
  }

  // Clic en la foto: ampliar / reducir
  visor.querySelector('.marco').addEventListener('click', () => visor.classList.toggle('ampliada'));

  // Teclado en fase de captura: con el visor abierto, las teclas son suyas y no llegan al rover ni al panel
  addEventListener('keydown', (ev) => {
    if (!estado.abierto) return;
    ev.stopPropagation();
    ev.preventDefault();
    if (ev.repeat) return;
    if (ev.code === 'Escape') cerrar();
    else if (ev.code === 'ArrowRight') mover(1);
    else if (ev.code === 'ArrowLeft') mover(-1);
  }, true);

  window.__visor = { estado, visor }; // para npm run check
  return { abrir, cerrar, estado };
}
