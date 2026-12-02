import * as THREE from 'three';
import { fbm } from './terreno.js';

// Cúpula de cielo: degradado caramelo, halo cálido alrededor del sol y disco solar
export function crearCielo(dirSol) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      colorHorizonte: { value: new THREE.Color('#e3ad80') },
      colorCenit: { value: new THREE.Color('#8a5a44') },
      colorSol: { value: new THREE.Color('#ffc58a') },
      dirSol: { value: dirSol },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 colorHorizonte, colorCenit, colorSol, dirSol;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 col = mix(colorHorizonte, colorCenit, pow(h, 0.55));
        float s = max(dot(d, dirSol), 0.0);
        // Halo ancho (polvo que dispersa la luz) + halo cercano + disco
        col += colorSol * (pow(s, 5.0) * 0.35 + pow(s, 80.0) * 0.8);
        col += vec3(1.0, 0.93, 0.8) * smoothstep(0.99985, 0.99993, s) * 6.0;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 24), mat);
}

// Roca/luna irregular: esfera deformada con ruido (la deformación depende solo de la posición,
// así los vértices compartidos se mueven igual y no se abren grietas)
export function geoIrregular(semilla, fuerza = 0.8, detalle = 2) {
  const geo = new THREE.IcosahedronGeometry(1, detalle);
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = fbm(v.x * 1.4 + semilla * 13.1, v.y * 1.4 + v.z * 1.1 + semilla * 7.3, 3);
    v.multiplyScalar(1 + (n - 0.5) * fuerza);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Fobos (grande, alargada) y Deimos (pequeña). Dirección relativa a la vista inicial.
export function crearLunas(vista) {
  const derecha = new THREE.Vector3().crossVectors(vista, new THREE.Vector3(0, 1, 0)).normalize();
  const enCielo = (giro, elevacion) => {
    const g = THREE.MathUtils.degToRad(giro), e = THREE.MathUtils.degToRad(elevacion);
    return vista.clone().multiplyScalar(Math.cos(g)).addScaledVector(derecha, Math.sin(g))
      .multiplyScalar(Math.cos(e)).add(new THREE.Vector3(0, Math.sin(e), 0)).normalize();
  };

  const mat = new THREE.MeshStandardMaterial({
    color: '#c8b4a4', emissive: '#7a6252', roughness: 1, flatShading: true, fog: false,
  });
  const grupo = new THREE.Group();

  const fobos = new THREE.Mesh(geoIrregular(1, 0.45, 3), mat);
  fobos.scale.set(20, 14, 16);
  fobos.position.copy(enCielo(16, 15)).multiplyScalar(1000);
  fobos.rotation.set(0.4, 1.2, 0.2);

  const deimos = new THREE.Mesh(geoIrregular(5, 0.35, 2), mat);
  deimos.scale.setScalar(9);
  deimos.position.copy(enCielo(-27, 12)).multiplyScalar(1000);

  grupo.add(fobos, deimos);
  return grupo;
}
