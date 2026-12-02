import * as THREE from 'three';
import { altura } from './terreno.js';
import { geoIrregular } from './cielo.js';

// Generador aleatorio con semilla: el paisaje sale igual en cada recarga
function aleatorio(semilla) {
  return () => {
    semilla = (semilla + 0x6d2b79f5) | 0;
    let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Muchas rocas con pocas llamadas de dibujo: 3 formas × InstancedMesh
export function crearRocas(cantidad = 600, evitar = new THREE.Vector3()) {
  const rnd = aleatorio(42);
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, flatShading: true });
  const base = new THREE.Color('#9a5a3c');
  const grupo = new THREE.Group();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();

  for (let forma = 0; forma < 3; forma++) {
    const geo = geoIrregular(forma + 2, 0.9, 2);
    geo.scale(1, 0.6, 1); // rocas más anchas que altas
    const n = Math.floor(cantidad / 3);
    const rocas = new THREE.InstancedMesh(geo, mat, n);
    rocas.castShadow = rocas.receiveShadow = true;

    for (let i = 0; i < n; i++) {
      // Más densidad cerca del centro, pocas lejos
      const r = 4 + Math.pow(rnd(), 1.1) * 170;
      const a = rnd() * Math.PI * 2;
      p.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      if (p.distanceTo(evitar) < 3) p.x += 6; // no tapar la cámara
      // Muchas piedras pequeñas y unas pocas grandes
      const t = 0.08 + Math.pow(rnd(), 8) * 2.4;
      s.set(t * (0.8 + rnd() * 0.5), t * (0.7 + rnd() * 0.6), t * (0.8 + rnd() * 0.5));
      p.y = altura(p.x, p.z) + s.y * 0.15; // medio enterradas
      q.setFromEuler(e.set(rnd() * 0.4, rnd() * Math.PI * 2, rnd() * 0.4));
      rocas.setMatrixAt(i, m.compose(p, q, s));
      rocas.setColorAt(i, c.copy(base).multiplyScalar(0.7 + rnd() * 0.6));
    }
    grupo.add(rocas);
  }
  return grupo;
}
