// Tiempo de luz Tierra–Marte calculado con órbitas de Kepler.
// Elementos orbitales aproximados del JPL ("Approximate Positions of the Planets",
// tabla 1, válida 1800–2050, época J2000). Error típico: unos pocos minutos de arco,
// de sobra para un tiempo de luz con precisión de segundos.

const UA_KM = 149597870.7; // unidad astronómica
const C_KM_S = 299792.458; // velocidad de la luz
const RAD = Math.PI / 180;

// [valor en J2000, cambio por siglo]: a (UA), e, I (°), L (°), ϖ long. perihelio (°), Ω nodo (°)
const ELEMENTOS = {
  tierra: {
    a: [1.00000261, 0.00000562], e: [0.01671123, -0.00004392], I: [-0.00001531, -0.01294668],
    L: [100.46457166, 35999.37244981], w: [102.93768193, 0.32327364], O: [0, 0],
  },
  marte: {
    a: [1.52371034, 0.00001847], e: [0.0933941, 0.00007882], I: [1.84969142, -0.00813131],
    L: [-4.55343205, 19140.30268499], w: [-23.94362959, 0.44441088], O: [49.55953891, -0.29257343],
  },
};

// Posición heliocéntrica (en UA, plano de la eclíptica) en una fecha (ms desde 1970)
function posicion(planeta, fechaMs) {
  const T = (fechaMs / 86400000 + 2440587.5 - 2451545.0) / 36525; // siglos desde J2000
  const el = {};
  for (const [k, [v0, dv]] of Object.entries(ELEMENTOS[planeta])) el[k] = v0 + dv * T;

  const omega = (el.w - el.O) * RAD; // argumento del perihelio
  const nodo = el.O * RAD;
  const incl = el.I * RAD;
  let M = ((((el.L - el.w) % 360) + 540) % 360) - 180; // anomalía media en (-180, 180]
  M *= RAD;

  // Ecuación de Kepler M = E - e·sen(E), por Newton
  let E = M + el.e * Math.sin(M);
  for (let i = 0; i < 8; i++) E -= (E - el.e * Math.sin(E) - M) / (1 - el.e * Math.cos(E));

  // Posición en el plano de la órbita y giro al plano de la eclíptica
  const xp = el.a * (Math.cos(E) - el.e);
  const yp = el.a * Math.sqrt(1 - el.e * el.e) * Math.sin(E);
  const [cw, sw, cO, sO, cI, sI] = [Math.cos(omega), Math.sin(omega), Math.cos(nodo), Math.sin(nodo), Math.cos(incl), Math.sin(incl)];
  return [
    (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp,
    (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp,
    sw * sI * xp + cw * sI * yp,
  ];
}

// Segundos que tarda la luz (y una orden de radio) en ir de la Tierra a Marte
export function tiempoLuz(fechaMs) {
  const t = posicion('tierra', fechaMs);
  const m = posicion('marte', fechaMs);
  const ua = Math.hypot(m[0] - t[0], m[1] - t[1], m[2] - t[2]);
  return (ua * UA_KM) / C_KM_S;
}

// --- Calendario de la misión ---
// Aterrizaje de Perseverance: 18 feb 2021, 20:55 UTC (confirmación en la Tierra). Sol 0.
export const ATERRIZAJE_MS = Date.UTC(2021, 1, 18, 20, 55);
const SOL_MS = 88775244; // un día marciano: 24 h 39 min 35,244 s

export const solEnFecha = (fechaMs) => (fechaMs - ATERRIZAJE_MS) / SOL_MS;
export const fechaEnSol = (sol) => ATERRIZAJE_MS + sol * SOL_MS;
