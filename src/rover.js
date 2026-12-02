import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

// Medidas reales de Perseverance (metros): 1 unidad de la escena = 1 m
const LARGO_REAL = 3.0;

// Carga el modelo oficial de la NASA y lo deja listo para usar:
// mirando hacia +Z, a tamaño real y con las ruedas apoyadas en y = 0.
export async function crearRover(mapaEntorno = null) {
  // El GLB de la NASA viene comprimido con Draco: hace falta su decodificador
  // (copiado de three/examples/jsm/libs/draco/gltf a public/draco)
  const draco = new DRACOLoader().setDecoderPath('/draco/');
  const gltf = await new GLTFLoader().setDRACOLoader(draco).loadAsync('/models/perseverance.glb');
  draco.dispose();
  const modelo = gltf.scene;

  // 1) Orientación: el "adelante" del modelo va de las hazcams traseras a las delanteras
  modelo.updateMatrixWorld(true);
  const centro = (nombre) =>
    new THREE.Box3().setFromObject(modelo.getObjectByName(nombre)).getCenter(new THREE.Vector3());
  const adelante = centro('hazcams_front').sub(centro('hazcams_rear'));
  modelo.rotation.y = -Math.atan2(adelante.x, adelante.z); // girar para que mire a +Z
  modelo.updateMatrixWorld(true);

  // 2) Escala: el lado más largo en planta pasa a medir 3 m
  let caja = new THREE.Box3().setFromObject(modelo);
  const tam = caja.getSize(new THREE.Vector3());
  modelo.scale.multiplyScalar(LARGO_REAL / Math.max(tam.x, tam.z));
  modelo.updateMatrixWorld(true);

  // 3) Centrar en planta y apoyar las ruedas en el suelo (y = 0)
  caja = new THREE.Box3().setFromObject(modelo);
  const c = caja.getCenter(new THREE.Vector3());
  modelo.position.x -= c.x;
  modelo.position.z -= c.z;
  modelo.position.y -= caja.min.y;

  // Sombras en todas las piezas. Los materiales conservan su metal/rugosidad originales:
  // los reflejos salen del mapa de entorno de la escena (el cielo del atardecer).
  modelo.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    for (const m of [].concat(o.material)) m.envMap = mapaEntorno;
  });

  // Grupo exterior: es lo que moveremos y giraremos al conducir
  const rover = new THREE.Group();
  rover.name = 'Perseverance';
  rover.add(modelo);
  rover.userData.medidas = new THREE.Box3().setFromObject(rover).getSize(new THREE.Vector3());
  return rover;
}

// Piezas del modelo que son cámaras. Se identifican por el nombre:
//   Mastcam_Z_cams, NavCams        → cámaras del mástil
//   hazcams_front / hazcams_rear   → cámaras de peligro, junto a las ruedas
//   WATSON                          → cámara del brazo robótico
//   Up_Look_Camera / Down_Look_Camera → cámaras del aterrizaje (EDL)
//   lens                            → lente de SuperCam, en la cabeza del mástil
// Las tapas, cables y soportes (cover, wiring, bracket) no son cámaras y se excluyen.
const ES_CAMARA = /cam|camera|watson|^lens$/i;
const NO_CAMARA = /cover|wiring|bracket/i;

export function buscarCamaras(rover) {
  const camaras = [];
  rover.traverse((o) => {
    if (ES_CAMARA.test(o.name) && !NO_CAMARA.test(o.name)) camaras.push(o);
  });
  return camaras;
}
