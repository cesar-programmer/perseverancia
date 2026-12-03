import { tiempoLuz, solEnFecha, fechaEnSol } from './orbitas.js';

// --- Objetos de telemetría: los 4 datos de Percy ---
// Igual que en Open MCT, cada dato declara sus valores: el dominio (eje X: el sol de la misión)
// y el rango (eje Y: lo que se mide, con su unidad).
const sol = { clave: 'sol', nombre: 'Sol', unidad: 'sol', hints: { dominio: 1 } };

export const DATOS = [
  {
    clave: 'distancia', nombre: 'Distancia recorrida', fuente: 'nasa', campo: 'dist_total_m',
    convertir: (m) => m / 1000, // el JSON da metros; mostramos km
    // La distancia acumulada nunca baja: un 0 significa "no calculada" (puntos a mitad de
    // manejo o cambios de zona sin movimiento), así que esos puntos no cuentan para ESTE dato
    valido: (p) => p.dist_total_m > 0,
    telemetria: { valores: [sol, { clave: 'valor', nombre: 'Distancia', unidad: 'km', decimales: 2, hints: { rango: 1 } }] },
  },
  {
    clave: 'altura', nombre: 'Altura del terreno', fuente: 'nasa', campo: 'elev_geoid',
    convertir: (m) => m,
    telemetria: { valores: [sol, { clave: 'valor', nombre: 'Altura', unidad: 'm', decimales: 1, hints: { rango: 1 } }] },
  },
  {
    clave: 'inclinacion', nombre: 'Inclinación', fuente: 'nasa', campo: 'tilt',
    convertir: (g) => g,
    telemetria: { valores: [sol, { clave: 'valor', nombre: 'Inclinación', unidad: '°', decimales: 1, hints: { rango: 1 } }] },
  },
  {
    clave: 'luz', nombre: 'Tiempo de luz Tierra–Marte', fuente: 'calculo',
    telemetria: { valores: [sol, { clave: 'valor', nombre: 'Tiempo de luz', unidad: 'min', decimales: 2, hints: { rango: 1 } }] },
  },
];

// --- Proveedor 1: historial de manejos de la NASA (waypoints de Perseverance) ---
// El navegador lo pide a /nasa/... y el proxy de Vite (vite.config.js) lo trae de mars.nasa.gov.
const URL_WAYPOINTS = '/nasa/mmgis-maps/M20/Layers/json/M20_waypoints.json';
const SIN_DATO = -9000; // la NASA marca los huecos con -9999

let descarga = null; // una sola descarga para los 3 datos

export const proveedorNasa = {
  nombre: 'NASA · waypoints M20',
  puedeDar: (objeto) => objeto.fuente === 'nasa',
  async pedir(objeto) {
    descarga ??= fetch(URL_WAYPOINTS).then((r) => {
      if (!r.ok) throw new Error(`La NASA respondió ${r.status}`);
      return r.json();
    });
    const json = await descarga;
    // Cada punto: { sol, valor }. Las fotos (images) se ignoran: son del acto 3.
    return json.features
      .map((f) => f.properties)
      .filter((p) => Number.isFinite(p[objeto.campo]) && p[objeto.campo] > SIN_DATO)
      .filter((p) => !objeto.valido || objeto.valido(p))
      .map((p) => ({ sol: p.sol, valor: objeto.convertir(p[objeto.campo]) }));
  },
};

// --- Proveedor 2: tiempo de luz calculado con las órbitas (orbitas.js) ---
const minutosLuz = (fechaMs) => tiempoLuz(fechaMs) / 60;

export const proveedorLuz = {
  nombre: 'En vivo · órbitas JPL',
  puedeDar: (objeto) => objeto.fuente === 'calculo',
  // Historial: un punto cada 2 soles desde el aterrizaje hasta hoy
  async pedir() {
    const hoy = solEnFecha(Date.now());
    const puntos = [];
    for (let s = 0; s < hoy; s += 2) puntos.push({ sol: s, valor: minutosLuz(fechaEnSol(s)) });
    puntos.push({ sol: hoy, valor: minutosLuz(Date.now()) });
    return puntos;
  },
  // En vivo: un valor nuevo cada segundo
  suscribir(objeto, callback) {
    const enviar = () => callback({ sol: solEnFecha(Date.now()), valor: minutosLuz(Date.now()) });
    enviar();
    const id = setInterval(enviar, 1000);
    return () => clearInterval(id);
  },
};
