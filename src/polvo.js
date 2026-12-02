import * as THREE from 'three';

// Partículas de polvo que flotan y derivan con el viento alrededor de la cámara
const ANCHO = 120, ALTO = 25;

function texturaPunto() {
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = 64;
  const ctx = lienzo.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(lienzo);
}

export function crearPolvo(cantidad = 5000) {
  const pos = new Float32Array(cantidad * 3);
  for (let i = 0; i < cantidad; i++) {
    pos[i * 3] = (Math.random() - 0.5) * ANCHO;
    pos[i * 3 + 1] = Math.random() * ALTO;
    pos[i * 3 + 2] = (Math.random() - 0.5) * ANCHO;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: '#f3c99e', size: 0.18, map: texturaPunto(),
    transparent: true, opacity: 0.55, depthWrite: false,
  });
  const polvo = new THREE.Points(geo, mat);
  polvo.frustumCulled = false;

  // Mueve cada mota con el viento y la "recicla" al salir de la caja que rodea a la cámara
  polvo.actualizar = (dt, t, centro) => {
    const p = geo.attributes.position;
    for (let i = 0; i < cantidad; i++) {
      let x = p.getX(i) + dt * 2.2;
      let z = p.getZ(i) + dt * 0.8;
      const y = p.getY(i) + Math.sin(t * 0.7 + i) * dt * 0.15;
      const envolver = (v, c) => ((((v - c + ANCHO / 2) % ANCHO) + ANCHO) % ANCHO) + c - ANCHO / 2;
      p.setXYZ(i, envolver(x, centro.x), y, envolver(z, centro.z));
    }
    p.needsUpdate = true;
    polvo.position.y = centro.y - 6;
  };
  return polvo;
}
