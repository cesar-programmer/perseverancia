import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { crearTerreno, altura } from './terreno.js';
import { crearCielo, crearLunas } from './cielo.js';
import { crearRocas } from './rocas.js';
import { crearPolvo } from './polvo.js';
import { crearRover, buscarCamaras } from './rover.js';
import { actualizarConduccion, soltarTeclas } from './conduccion.js';
import { separarRuedas, animarRuedas } from './ruedas.js';
import { crearPolvoRuedas } from './polvoRuedas.js';
import { crearHuellas } from './huellas.js';
import { iniciarMision } from './mision/mision.js';
import { cargarFotos } from './fotos/fotos.js';
import { crearPuntos } from './fotos/puntos.js';
import { crearVisor } from './fotos/visor.js';
import { crearPanel } from './mision/panel.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

// --- Renderer: tono "película" (ACES) y sombras suaves ---
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap; // con shadow.radius da borde suave
document.body.appendChild(renderer.domElement);

const COLOR_HORIZONTE = new THREE.Color('#d9a37a');

const scene = new THREE.Scene();
scene.background = COLOR_HORIZONTE.clone();
// Niebla del color del horizonte: da profundidad y esconde el borde del terreno
scene.fog = new THREE.FogExp2(COLOR_HORIZONTE, 0.0065);

// --- Control de misión: telemetría real de Percy (patrón de Open MCT) ---
const panelMision = crearPanel(iniciarMision()); // T lo oculta o lo muestra
window.__panelMision = panelMision.panel; // npm run check prueba la tecla T
// --- Fotos reales de las 4 cámaras: clic en un punto del rover → obturador, flash y foto ---
const visor = crearVisor(cargarFotos(), soltarTeclas);

// --- Cámara detrás del rover, mirando hacia el sol ---
const SUELO_CENTRO = altura(0, 0);
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 3000);
camera.position.set(2.6, SUELO_CENTRO + 1.9, 5.6);

const controles = new OrbitControls(camera, renderer.domElement);
controles.target.set(0, SUELO_CENTRO + 1.0, 0);
controles.enableDamping = true;
controles.maxPolarAngle = Math.PI * 0.49; // no mirar desde debajo del suelo
controles.minDistance = 3;
controles.maxDistance = 80;

// --- Cámara que sigue al rover ---
// Cada fotograma se desplaza lo mismo que el rover (cámara y punto al que mira), así que
// puedes seguir orbitando con el ratón. Además, mientras conduces y no estás orbitando,
// la cámara se va colocando poco a poco detrás del rover.
let orbitando = false;
controles.addEventListener('start', () => (orbitando = true));
controles.addEventListener('end', () => (orbitando = false));
const posAnterior = new THREE.Vector3();
const desplazamiento = new THREE.Vector3();
const offset = new THREE.Vector3();
const EJE_Y = new THREE.Vector3(0, 1, 0);

function seguirRover(rover, velocidad, dt) {
  // 1) Arrastrar cámara y objetivo con el rover
  desplazamiento.subVectors(rover.position, posAnterior);
  camera.position.add(desplazamiento);
  controles.target.add(desplazamiento);
  posAnterior.copy(rover.position);

  // 2) Al conducir, girar suavemente la cámara alrededor del rover hasta quedar detrás
  if (orbitando || Math.abs(velocidad) < 0.1) return;
  offset.subVectors(camera.position, controles.target);
  const actual = Math.atan2(offset.x, offset.z);
  const detras = rover.userData.rumbo + Math.PI; // el rover mira a (sin rumbo, cos rumbo)
  const diferencia = Math.atan2(Math.sin(detras - actual), Math.cos(detras - actual)); // entre -π y π
  offset.applyAxisAngle(EJE_Y, diferencia * (1 - Math.exp(-1.5 * dt)));
  camera.position.addVectors(controles.target, offset);
}

// --- Terreno y rocas ---
scene.add(crearTerreno());
scene.add(crearRocas(600, camera.position));

// --- Sol de tarde: bajo, cálido, por la izquierda → sombras largas ---
const DIR_SOL = new THREE.Vector3(-0.6, 0.3, -1).normalize(); // ~15° sobre el horizonte;
const sol = new THREE.DirectionalLight('#ffb070', 3.2);
sol.castShadow = true;
sol.shadow.mapSize.set(4096, 4096);
sol.shadow.radius = 2.5;
sol.shadow.blurSamples = 16;
sol.shadow.bias = -0.0004;
sol.shadow.normalBias = 0.05;
const sc = sol.shadow.camera;
// Zona de sombras más pequeña (80 × 80 m) = sombras más nítidas cerca del rover
sc.left = sc.bottom = -40;
sc.right = sc.top = 40;
sc.near = 1;
sc.far = 500;
scene.add(sol, sol.target);

// --- Cielo y lunas (siguen a la cámara: están "en el infinito") ---
const cielo = crearCielo(DIR_SOL);
const vistaInicial = controles.target.clone().sub(camera.position).setY(0).normalize();
const lunas = crearLunas(vistaInicial);
scene.add(cielo, lunas);

// --- Reflejos: mapa de entorno hecho con el propio cielo (atardecer + sol) ---
// Así el metal del rover refleja tonos cálidos y el sol deja brillos en las piezas.
const pmrem = new THREE.PMREMGenerator(renderer);
const escenaCielo = new THREE.Scene();
escenaCielo.add(crearCielo(DIR_SOL));
// Solo lo usa el rover: si lo usara todo el paisaje, su luz ambiental borraría las sombras.
const mapaEntorno = pmrem.fromScene(escenaCielo, 0.02, 0.1, 3000).texture;
pmrem.dispose();

// --- Rover (modelo oficial de la NASA). Carga en segundo plano: el paisaje se ve antes ---
let rover = null; // se asigna cuando termina de cargar
let puntosCam = null; // puntos que brillan sobre las cámaras del rover
crearRover(mapaEntorno).then((r) => {
  rover = r;
  rover.userData.rumbo = Math.PI;
  rover.userData.ruedas = separarRuedas(rover); // antes de moverlo: se calcula en su sistema local
  rover.position.set(0, SUELO_CENTRO, 0);
  rover.rotation.y = Math.PI; // de espaldas a la cámara, rumbo al atardecer
  scene.add(rover);
  const m = rover.userData.medidas;
  console.log(`Rover cargado: ${m.x.toFixed(2)} × ${m.y.toFixed(2)} × ${m.z.toFixed(2)} m (ancho × alto × largo)`);

  // Lista de cámaras del rover (las usaremos al final)
  const camaras = buscarCamaras(rover);
  rover.userData.camaras = camaras;
  console.log(`Cámaras del rover (${camaras.length}):\n` + camaras.map((o) => ' - ' + o.name).join('\n'));
  puntosCam = crearPuntos(rover); // Mastcam-Z, Navcam, Hazcam y WATSON
  for (const p of puntosCam.puntos) p.boton.addEventListener('click', () => visor.abrir(p.camara.clave));
  posAnterior.copy(rover.position); // punto de partida para que la cámara lo siga
  window.__rover = rover; // para que npm run check compruebe que se mueve
  window.__camara = camera; // y que la cámara lo sigue
  window.__roverListo = true; // señal para npm run check
});

// Luz de cielo (caramelo arriba, rebote rojizo abajo) para rellenar las sombras
scene.add(new THREE.HemisphereLight('#e8b890', '#8a4a2a', 1.4));

// --- Polvo en suspensión ---
const polvo = crearPolvo();
scene.add(polvo);

// --- Polvo que levantan las ruedas al rodar ---
const polvoRuedas = crearPolvoRuedas();
scene.add(polvoRuedas);
window.__polvoRuedas = polvoRuedas; // npm run check cuenta las partículas vivas

// --- Huellas de las ruedas en la arena ---
const huellas = crearHuellas();
scene.add(huellas);
window.__huellas = huellas; // npm run check cuenta las marcas

// --- Post-proceso "de película": resplandor del sol + viñeta ---
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.7, 0.9));
composer.addPass(new OutputPass()); // aplica ACES y sRGB
composer.addPass(new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float d = distance(vUv, vec2(0.5));
      c.rgb *= smoothstep(0.85, 0.35, d) * 0.35 + 0.65; // bordes más oscuros
      gl_FragColor = c;
    }`,
}));

// El sol acompaña a la cámara para que la zona con sombra sea siempre la visible
function moverSol() {
  sol.target.position.copy(controles.target);
  sol.position.copy(controles.target).addScaledVector(DIR_SOL, 200);
}

// --- Bucle ---
let frames = 0;
let antes = performance.now();
renderer.setAnimationLoop(() => {
  const ahora = performance.now();
  const dt = Math.min((ahora - antes) / 1000, 0.1);
  antes = ahora;
  if (rover) {
    const { velocidad, omega } = actualizarConduccion(rover, dt);
    seguirRover(rover, velocidad, dt);
    animarRuedas(rover.userData.ruedas, velocidad, omega, dt);
  }
  polvoRuedas.actualizar(dt, rover);
  huellas.actualizar(rover);
  controles.update();
  // Que la cámara nunca atraviese las dunas
  const suelo = altura(camera.position.x, camera.position.z) + 1;
  if (camera.position.y < suelo) camera.position.y = suelo;
  moverSol();
  puntosCam?.actualizar(camera); // después de mover la cámara, para que no se queden atrás
  cielo.position.copy(camera.position);
  lunas.position.copy(camera.position);
  polvo.actualizar(dt, ahora / 1000, camera.position);
  composer.render();
  window.__frames = ++frames; // npm run check lo usa para medir los fps
  if (frames === 3) window.__escenaLista = true; // señal para npm run check
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});
