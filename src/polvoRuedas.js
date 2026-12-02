import * as THREE from 'three';

// Nubecillas de polvo que levantan las ruedas al rodar.
// Un "pool" fijo de partículas que se reciclan: nacen bajo una rueda, suben, se frenan,
// crecen y se desvanecen. Con un ShaderMaterial cada partícula tiene su tamaño y transparencia.
const MAX = 1500;
const VIDA = 2.2; // segundos
const POR_METRO = 14; // partículas por rueda y metro recorrido
const GRAVEDAD = 3.7; // m/s² (gravedad de Marte)

export function crearPolvoRuedas() {
  const pos = new Float32Array(MAX * 3);
  const edad = new Float32Array(MAX).fill(1); // 0 = recién nacida, ≥ 1 = muerta
  const tam = new Float32Array(MAX);
  const vel = new Float32Array(MAX * 3);
  let siguiente = 0; // la próxima a reciclar (la más vieja)
  let pendiente = 0; // fracción de partícula acumulada entre fotogramas

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('edad', new THREE.BufferAttribute(edad, 1));
  geo.setAttribute('tam', new THREE.BufferAttribute(tam, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { color: { value: new THREE.Color('#c98a5e') } },
    vertexShader: /* glsl */ `
      attribute float edad;
      attribute float tam;
      varying float vEdad;
      void main() {
        vEdad = edad;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        // Crece al envejecer; se ve más pequeña cuanto más lejos
        gl_PointSize = tam * (0.6 + edad * 1.8) * 300.0 / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      varying float vEdad;
      void main() {
        if (vEdad >= 1.0) discard;
        float d = length(gl_PointCoord - 0.5) * 2.0;   // 0 centro, 1 borde
        float alfa = (1.0 - smoothstep(0.2, 1.0, d)) * (1.0 - vEdad) * 0.35;
        gl_FragColor = vec4(color, alfa);
      }`,
  });

  const puntos = new THREE.Points(geo, mat);
  puntos.frustumCulled = false;

  const p = new THREE.Vector3();
  const atras = new THREE.Vector3();

  function emitir(origen, direccionAtras) {
    const i = siguiente;
    siguiente = (siguiente + 1) % MAX;
    pos.set([origen.x + (Math.random() - 0.5) * 0.3, origen.y + 0.05, origen.z + (Math.random() - 0.5) * 0.3], i * 3);
    // Sale hacia atrás y hacia arriba, con algo de dispersión
    vel.set([
      direccionAtras.x * 0.6 + (Math.random() - 0.5) * 0.6,
      0.4 + Math.random() * 0.6,
      direccionAtras.z * 0.6 + (Math.random() - 0.5) * 0.6,
    ], i * 3);
    edad[i] = 0;
    tam[i] = 0.25 + Math.random() * 0.3;
  }

  puntos.actualizar = (dt, rover) => {
    // 1) Emitir bajo las ruedas que ruedan, en proporción a lo que avanzan
    if (rover?.userData.ruedas) {
      for (const r of rover.userData.ruedas) {
        const avance = Math.abs(r.avance ?? 0);
        if (avance < 0.2) continue;
        r.direccion.getWorldPosition(p);
        p.y -= r.radio; // punto de contacto con el suelo
        atras.set(0, 0, -Math.sign(r.avance)).transformDirection(r.direccion.matrixWorld);
        pendiente += avance * dt * POR_METRO;
        for (; pendiente >= 1; pendiente--) emitir(p, atras);
      }
    }

    // 2) Mover y envejecer: frenado por el aire, gravedad suave y deriva con el viento
    const freno = Math.exp(-1.5 * dt);
    for (let i = 0; i < MAX; i++) {
      if (edad[i] >= 1) continue;
      edad[i] += dt / VIDA;
      vel[i * 3] = vel[i * 3] * freno + 0.6 * dt; // viento (igual que el polvo flotante)
      vel[i * 3 + 1] = vel[i * 3 + 1] * freno - GRAVEDAD * 0.08 * dt; // cae muy despacio
      vel[i * 3 + 2] = vel[i * 3 + 2] * freno + 0.2 * dt;
      pos[i * 3] += vel[i * 3] * dt;
      pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
      pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.edad.needsUpdate = true;
    geo.attributes.tam.needsUpdate = true;
  };

  puntos.vivas = () => edad.reduce((n, e) => n + (e < 1 ? 1 : 0), 0);
  return puntos;
}
