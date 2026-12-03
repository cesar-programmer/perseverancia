import * as THREE from 'three';
import { altura } from './terreno.js';

// --- Teclado: guardamos qué teclas están pulsadas ---
const teclas = new Set();
const TECLAS_JUEGO = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
addEventListener('keydown', (e) => {
  if (TECLAS_JUEGO.includes(e.code)) {
    teclas.add(e.code);
    e.preventDefault(); // que las flechas no hagan scroll
  }
});
addEventListener('keyup', (e) => teclas.delete(e.code));
addEventListener('blur', () => teclas.clear()); // al cambiar de ventana, soltar todo

// Al abrir el visor de fotos: soltar todo, para que el rover no siga avanzando solo
export const soltarTeclas = () => teclas.clear();

const pulsada = (...codigos) => codigos.some((c) => teclas.has(c));

// --- Parámetros (mucho más rápido que el real, ~4 cm/s, para que sea jugable) ---
const VEL_MAX = 3; // m/s hacia delante
const VEL_MAX_ATRAS = 1.5; // m/s marcha atrás
const ACELERACION = 2.5; // m/s²
const FRENADO = 4; // m/s² cuando no se pulsa nada
const GIRO = 0.9; // rad/s (el rover real puede girar sobre sí mismo)
const LIMITE = 280; // no salir del terreno (mide 600 × 600)

let velocidad = 0;
const v = {
  adelante: new THREE.Vector3(), derecha: new THREE.Vector3(),
  delante: new THREE.Vector3(), detras: new THREE.Vector3(),
  izq: new THREE.Vector3(), der: new THREE.Vector3(),
  arriba: new THREE.Vector3(), ejeX: new THREE.Vector3(), ejeZ: new THREE.Vector3(),
};
const matriz = new THREE.Matrix4();
const giroObjetivo = new THREE.Quaternion();

// Punto sobre el suelo: (x, altura del terreno, z)
const sobreSuelo = (out, p) => out.set(p.x, altura(p.x, p.z), p.z);

export function actualizarConduccion(rover, dt) {
  // 1) Aceleración y frenado
  const avanzar = pulsada('KeyW', 'ArrowUp');
  const retroceder = pulsada('KeyS', 'ArrowDown');
  if (avanzar) velocidad += ACELERACION * dt;
  if (retroceder) velocidad -= ACELERACION * dt;
  if (!avanzar && !retroceder) {
    const freno = FRENADO * dt;
    velocidad = Math.abs(velocidad) <= freno ? 0 : velocidad - Math.sign(velocidad) * freno;
  }
  velocidad = THREE.MathUtils.clamp(velocidad, -VEL_MAX_ATRAS, VEL_MAX);

  // 2) Giro: el "rumbo" se guarda aparte de la inclinación del terreno
  let omega = 0; // velocidad de giro (rad/s), positiva = izquierda
  if (pulsada('KeyA', 'ArrowLeft')) omega += GIRO;
  if (pulsada('KeyD', 'ArrowRight')) omega -= GIRO;
  const rumbo = (rover.userData.rumbo ?? rover.rotation.y) + omega * dt;
  rover.userData.rumbo = rumbo;

  // 3) Avanzar en la dirección del rumbo (el modelo mira a +Z)
  v.adelante.set(Math.sin(rumbo), 0, Math.cos(rumbo));
  v.derecha.set(-v.adelante.z, 0, v.adelante.x);
  rover.position.addScaledVector(v.adelante, velocidad * dt);
  rover.position.x = THREE.MathUtils.clamp(rover.position.x, -LIMITE, LIMITE);
  rover.position.z = THREE.MathUtils.clamp(rover.position.z, -LIMITE, LIMITE);

  // 4) Seguir el terreno: medimos la altura delante, detrás y a los lados
  const { x: ancho, z: largo } = rover.userData.medidas;
  const p = rover.position;
  sobreSuelo(v.delante, v.ejeZ.copy(p).addScaledVector(v.adelante, largo / 2));
  sobreSuelo(v.detras, v.ejeZ.copy(p).addScaledVector(v.adelante, -largo / 2));
  sobreSuelo(v.der, v.ejeZ.copy(p).addScaledVector(v.derecha, ancho / 2));
  sobreSuelo(v.izq, v.ejeZ.copy(p).addScaledVector(v.derecha, -ancho / 2));
  p.y = (v.delante.y + v.detras.y + v.der.y + v.izq.y) / 4;

  // Inclinación: "arriba" es perpendicular a la pendiente que forman esos 4 puntos
  v.ejeZ.subVectors(v.delante, v.detras).normalize(); // adelante inclinado
  const lateral = new THREE.Vector3().subVectors(v.izq, v.der);
  v.arriba.crossVectors(v.ejeZ, lateral).normalize();
  if (v.arriba.y < 0) v.arriba.negate();
  v.ejeX.crossVectors(v.arriba, v.ejeZ).normalize();
  v.ejeZ.crossVectors(v.ejeX, v.arriba);
  giroObjetivo.setFromRotationMatrix(matriz.makeBasis(v.ejeX, v.arriba, v.ejeZ));
  // Suavizado: la suspensión no salta de golpe
  rover.quaternion.slerp(giroObjetivo, 1 - Math.exp(-10 * dt));

  return { velocidad, omega };
}
