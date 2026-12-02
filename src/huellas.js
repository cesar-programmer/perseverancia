import * as THREE from 'three';
import { altura } from './terreno.js';

// Huellas en la arena: cada rueda va dejando marcas planas (con las estrías de sus garras)
// cada pocos centímetros. Todas son instancias de UNA malla (una sola llamada de dibujo) y,
// al llegar al máximo, se reutilizan las más viejas.
const MAX = 4000; // ~170 m de rastro por rueda
const PASO = 0.25; // m recorridos entre una marca y la siguiente

// Textura de la marca: bandas transversales como las garras de la rueda
function texturaEstrias() {
  const lienzo = document.createElement('canvas');
  lienzo.width = 32;
  lienzo.height = 64;
  const ctx = lienzo.getContext('2d');
  ctx.fillStyle = '#777';
  ctx.fillRect(0, 0, 32, 64);
  ctx.fillStyle = '#fff';
  for (let y = 0; y < 64; y += 16) ctx.fillRect(0, y, 32, 7);
  // Bordes laterales suaves para que no parezca una pegatina
  const g = ctx.createLinearGradient(0, 0, 32, 0);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.15, 'rgba(0,0,0,0)');
  g.addColorStop(0.85, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 64);
  return new THREE.CanvasTexture(lienzo);
}

export function crearHuellas() {
  const geo = new THREE.PlaneGeometry(0.34, PASO + 0.02); // ancho de la rueda × largo de un paso
  geo.rotateX(-Math.PI / 2); // tumbada en el suelo, larga en Z
  const mat = new THREE.MeshStandardMaterial({
    color: '#5a2414',
    alphaMap: texturaEstrias(),
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    roughness: 1,
    // Empujar un poco hacia la cámara para que no "parpadee" con el suelo
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const huellas = new THREE.InstancedMesh(geo, mat, MAX);
  huellas.receiveShadow = true;
  huellas.count = 0;
  huellas.frustumCulled = false;

  let siguiente = 0;
  let total = 0;
  const p = new THREE.Vector3(), adelante = new THREE.Vector3(), normal = new THREE.Vector3();
  const ejeX = new THREE.Vector3(), m = new THREE.Matrix4();

  // Normal del terreno en (x, z) por diferencias finitas
  function normalSuelo(x, z) {
    const e = 0.2;
    return normal.set(altura(x - e, z) - altura(x + e, z), 2 * e, altura(x, z - e) - altura(x, z + e)).normalize();
  }

  function estampar(x, z, dir) {
    const n = normalSuelo(x, z);
    // Base de la marca: "adelante" de la rueda pegado a la pendiente, "arriba" = normal del suelo
    adelante.copy(dir).addScaledVector(n, -dir.dot(n)).normalize();
    ejeX.crossVectors(n, adelante);
    m.makeBasis(ejeX, n, adelante).setPosition(x, altura(x, z) + 0.01, z);
    huellas.setMatrixAt(siguiente, m);
    siguiente = (siguiente + 1) % MAX;
    total++;
    huellas.count = Math.min(total, MAX);
    huellas.instanceMatrix.needsUpdate = true;
  }

  huellas.actualizar = (rover) => {
    if (!rover?.userData.ruedas) return;
    for (const r of rover.userData.ruedas) {
      r.direccion.getWorldPosition(p);
      r.ultimaHuella ??= p.clone();
      let dx = p.x - r.ultimaHuella.x, dz = p.z - r.ultimaHuella.z;
      let recorrido = Math.hypot(dx, dz);
      if (recorrido < PASO) continue;
      // Dirección de la marca: hacia donde mira la rueda (su +Z en el mundo)
      const dir = new THREE.Vector3(0, 0, 1).transformDirection(r.direccion.matrixWorld);
      // Si en un fotograma avanzó varios pasos (pocos fps), rellenar el hueco marca a marca
      dx /= recorrido;
      dz /= recorrido;
      for (; recorrido >= PASO; recorrido -= PASO) {
        estampar(r.ultimaHuella.x + dx * PASO / 2, r.ultimaHuella.z + dz * PASO / 2, dir);
        r.ultimaHuella.x += dx * PASO;
        r.ultimaHuella.z += dz * PASO;
      }
    }
  };

  huellas.total = () => total;
  return huellas;
}
