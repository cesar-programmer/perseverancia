import * as THREE from 'three';

// --- Ruido propio (value noise + fbm): sin librerías extra ---
function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function ruido(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  // Curva suave para que no se noten los bordes de la rejilla
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x, y, octavas = 5) {
  let suma = 0, amp = 0.5, frec = 1;
  for (let i = 0; i < octavas; i++) {
    suma += amp * ruido(x * frec, y * frec);
    frec *= 2;
    amp *= 0.5;
  }
  return suma;
}

// Altura del suelo en (x, z). La usan el terreno, las rocas y la cámara.
export function altura(x, z) {
  // Colinas grandes y suaves
  const colinas = (fbm(x * 0.006, z * 0.006, 4) - 0.5) * 10;

  // Dunas: crestas paralelas (perpendiculares al viento) deformadas por ruido
  const desvio = fbm(x * 0.012 + 40, z * 0.012, 3) * 6;
  const fase = x * 0.025 + z * 0.045 + desvio;
  const cresta = Math.pow(1 - Math.abs(Math.sin(fase)), 3);
  const intensidad = fbm(x * 0.01 - 20, z * 0.01 + 7, 3);

  // Zona central más llana: aquí aparcará el rover más adelante
  const r = Math.hypot(x, z);
  const llano = THREE.MathUtils.smoothstep(r, 4, 14);

  const dunas = cresta * (0.4 + intensidad) * 10 * llano;
  const detalle = (fbm(x * 0.15, z * 0.15, 3) - 0.5) * 0.5;
  return colinas + dunas + detalle;
}

// Textura de "grano" para que el suelo no parezca plástico liso
function texturaGrano() {
  const tam = 256;
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = tam;
  const ctx = lienzo.getContext('2d');
  const img = ctx.createImageData(tam, tam);
  for (let i = 0; i < tam * tam; i++) {
    const v = 200 + Math.random() * 55;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(lienzo);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(120, 120);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function crearTerreno(tam = 600, segmentos = 300) {
  const geo = new THREE.PlaneGeometry(tam, tam, segmentos, segmentos);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, altura(pos.getX(i), pos.getZ(i)));
  }
  geo.computeVertexNormals();

  // Color por vértice: claro en crestas, más rojo y oscuro en pendientes
  const claro = new THREE.Color('#c97a4a');
  const oscuro = new THREE.Color('#b5532e');
  const pendiente = new THREE.Color('#7a3420');
  const colores = new Float32Array(pos.count * 3);
  const normal = geo.attributes.normal;
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const t = THREE.MathUtils.clamp(fbm(x * 0.05, z * 0.05, 3) * 1.2 + pos.getY(i) * 0.03, 0, 1);
    c.copy(oscuro).lerp(claro, t);
    const inclinacion = 1 - normal.getY(i);
    c.lerp(pendiente, THREE.MathUtils.clamp(inclinacion * 2.5, 0, 0.6));
    colores.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colores, 3));

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: texturaGrano(),
    roughness: 0.95,
    metalness: 0,
  });
  const malla = new THREE.Mesh(geo, mat);
  malla.receiveShadow = true;
  malla.castShadow = true; // las dunas se hacen sombra entre ellas
  return malla;
}
