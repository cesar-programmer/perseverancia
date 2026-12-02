import * as THREE from 'three';

// El modelo de la NASA trae las 6 ruedas fusionadas en "Wheels_objs" (3 mallas, una por material).
// Para poder girarlas, separamos sus triángulos en 6 ruedas según su posición:
// izquierda/derecha (signo de X) × delante/centro/detrás (tercios de Z).
// Cada rueda queda así:  dirección (gira en Y, solo esquinas) → giro (rueda en X) → mallas
export function separarRuedas(rover) {
  rover.updateMatrixWorld(true);
  const original = rover.getObjectByName('Wheels_objs');
  const mallas = [];
  original.traverse((o) => o.isMesh && mallas.push(o));

  // Geometrías en coordenadas del rover y sin índices (3 vértices por triángulo)
  const piezas = mallas.map((m) => ({
    geo: m.geometry.clone().applyMatrix4(m.matrixWorld).toNonIndexed(),
    material: m.material,
  }));

  // Límites en Z de todas las ruedas, para repartir en 3 tercios
  const caja = new THREE.Box3();
  piezas.forEach((p) => { p.geo.computeBoundingBox(); caja.union(p.geo.boundingBox); });
  const tercio = (caja.max.z - caja.min.z) / 3;
  const grupoDe = (x, z) => {
    const fila = Math.min(2, Math.floor((z - caja.min.z) / tercio)); // 0 detrás, 1 centro, 2 delante
    return (x > 0 ? 0 : 3) + fila; // 0-2 izquierda, 3-5 derecha (el rover mira a +Z: +X es su izquierda)
  };

  // Reparto de triángulos: trozos[rueda][pieza] = { posición, normal, uv }
  const trozos = Array.from({ length: 6 }, () => piezas.map(() => ({})));
  piezas.forEach((p, ip) => {
    const atributos = Object.keys(p.geo.attributes);
    const pos = p.geo.attributes.position;
    for (let t = 0; t < pos.count; t += 3) {
      const cx = (pos.getX(t) + pos.getX(t + 1) + pos.getX(t + 2)) / 3;
      const cz = (pos.getZ(t) + pos.getZ(t + 1) + pos.getZ(t + 2)) / 3;
      const destino = trozos[grupoDe(cx, cz)][ip];
      for (const nombre of atributos) {
        const a = p.geo.attributes[nombre];
        (destino[nombre] ??= []).push(...Array.from(a.array.slice(t * a.itemSize, (t + 3) * a.itemSize)));
      }
    }
  });

  // Construir cada rueda con su eje en el centro
  const ruedas = trozos.map((porPieza, i) => {
    const geos = porPieza.map((attrs, ip) => {
      const g = new THREE.BufferGeometry();
      for (const [nombre, datos] of Object.entries(attrs)) {
        const tam = piezas[ip].geo.attributes[nombre].itemSize;
        g.setAttribute(nombre, new THREE.Float32BufferAttribute(datos, tam));
      }
      return g;
    });
    const cajaRueda = new THREE.Box3();
    geos.forEach((g) => { if (g.attributes.position) { g.computeBoundingBox(); cajaRueda.union(g.boundingBox); } });
    const centro = cajaRueda.getCenter(new THREE.Vector3());

    const direccion = new THREE.Group(); // gira en Y (ruedas de las esquinas)
    direccion.position.copy(centro);
    const giro = new THREE.Group(); // rueda en X
    direccion.add(giro);
    geos.forEach((g, ip) => {
      if (!g.attributes.position) return;
      g.translate(-centro.x, -centro.y, -centro.z);
      const m = new THREE.Mesh(g, piezas[ip].material);
      m.castShadow = m.receiveShadow = true;
      giro.add(m);
    });
    rover.add(direccion);

    const fila = i % 3;
    return {
      direccion, giro, centro,
      radio: (cajaRueda.max.y - cajaRueda.min.y) / 2,
      esquina: fila !== 1, // delante o detrás: estas se orientan al girar
    };
  });

  original.removeFromParent();
  piezas.forEach((p) => p.geo.dispose());
  return ruedas;
}

// Gira y orienta las ruedas según el movimiento del rover.
// velocidad: m/s hacia delante · omega: rad/s de giro (positivo = izquierda)
export function animarRuedas(ruedas, velocidad, omega, dt) {
  for (const r of ruedas) {
    // Velocidad del punto donde está la rueda: avance + giro alrededor del centro
    const vx = omega * r.centro.z;
    const vz = velocidad - omega * r.centro.x;

    // Esquinas: apuntar en la dirección en que se mueve ese punto (como el rover real)
    let objetivo = 0;
    if (r.esquina && Math.hypot(vx, vz) > 0.01) {
      objetivo = Math.atan2(vx, vz);
      // Si va hacia atrás, la rueda no da media vuelta: gira al revés
      if (objetivo > Math.PI / 2) objetivo -= Math.PI;
      if (objetivo < -Math.PI / 2) objetivo += Math.PI;
      objetivo = THREE.MathUtils.clamp(objetivo, -1, 1);
    }
    r.direccion.rotation.y += (objetivo - r.direccion.rotation.y) * (1 - Math.exp(-8 * dt));

    // Rodar: distancia avanzada en la dirección de la rueda / radio
    const a = r.direccion.rotation.y;
    const avance = vx * Math.sin(a) + vz * Math.cos(a);
    r.giro.rotation.x += (avance * dt) / r.radio;
    r.avance = avance; // m/s, lo usa el polvo de las ruedas
  }
}
