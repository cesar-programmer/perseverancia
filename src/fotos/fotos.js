// Fotos reales de las cámaras de Percy (API "raw images" de la NASA).
//
// Las fotos se eligieron a mano mirándolas (ver plan-fotos.md): a color, con Marte de verdad
// (horizonte, el brazo sobre el suelo, rocas de cerca); sin cielo vacío, sol ni calibración.
// Aquí solo guardamos sus identificadores: el sol, la fecha y la imagen se piden en vivo.

// La API da 403 a Chrome headless: la pedimos por el proxy /nasa de vite.config.js
const URL_API = '/nasa/rss/api/?feed=raw_images&category=mars2020&feedtype=json&id=';
const DIA_MS = 86400000;

// Una entrada por cámara: pieza del modelo 3D donde brillará el punto, nombre y fotos (en orden)
export const CAMARAS = [
  {
    clave: 'mastcam', pieza: 'Mastcam_Z_cams', nombre: 'Mastcam-Z',
    descripcion: 'los ojos a color del mástil, con zoom',
    ids: [
      'ZL0_2024_0846622560_144EBY_N0930000ZCAM10058_1100LMJ', // roca con veta clara
      'ZL0_2031_0847238184_973EBY_N0930000ZCAM04502_1100LMJ', // afloramiento de cerca
      'ZL0_2024_0846622583_145EBY_N0930000ZCAM10058_1100LMJ', // roca puntiaguda
      'ZL0_2024_0846622343_145EBY_N0930000ZCAM10058_1100LMJ', // roca sobre la arena
    ],
  },
  {
    clave: 'navcam', pieza: 'NavCams', nombre: 'Navcam',
    descripcion: 'las cámaras de navegación del mástil',
    ids: [
      'NLF_2057_0849550833_800ECM_N0930000NCAM00347_01_195J', // el brazo extendido sobre el suelo
      'NLF_2057_0849551359_488ECM_N0930000NCAM00709_01_090J', // roca grande y piedras
      'NRF_2057_0849551359_488ECM_N0930000NCAM00709_09_090J', // el brazo y su sombra sobre rocas
    ],
  },
  {
    clave: 'hazcam', pieza: 'hazcams_front', nombre: 'Hazcam delantera',
    descripcion: 'vigila los obstáculos frente a las ruedas',
    ids: [
      'FLF_2057_0849552492_692ECM_N0930000FHAZ00206_01_295J', // brazo sobre el suelo y horizonte
      'FRF_2057_0849551464_020ECM_N0930000FHAZ02008_04_090J', // colinas en el horizonte
      'FLF_2057_0849551464_020ECM_N0930000FHAZ02008_01_090J', // rocas claras de cerca
      'FLF_2023_0846549745_302ECM_N0930000FHAZ00206_01_295J', // el brazo contra el horizonte
    ],
  },
  {
    clave: 'watson', pieza: 'WATSON', nombre: 'WATSON',
    descripcion: 'el microscopio de la punta del brazo',
    ids: [
      'SIF_2057_0849552177_312EBY_N0930000SRLC00635_0000LMJ', // roca con poros
      'SIF_2057_0849551970_140EBY_N0930000SRLC02531_0000LMJ', // roca a la luz y en sombra
      'SIF_2023_0846550026_515EBY_N0930000SRLC00630_0000LMJ', // roca con poros
    ],
  },
];

// Datos de una foto: { id, sol, fecha (ms), grande (1200 px), completa, instrumento }
async function pedirFoto(id) {
  const r = await fetch(URL_API + id);
  if (!r.ok) throw new Error(`La NASA respondió ${r.status}`);
  const image = (await r.json()).image?.[0]; // por id, la API da una lista con una sola foto
  if (!image) throw new Error(`la NASA no tiene la foto ${id}`);
  return {
    id,
    sol: image.sol,
    fecha: Date.parse(image.date_taken_utc + 'Z'), // la API da la hora UTC sin la "Z"
    grande: image.image_files.large,
    completa: image.image_files.full_res,
    instrumento: image.camera.instrument,
  };
}

// "hoy", "ayer" o "hace N días"
export function haceCuanto(fechaMs) {
  const dias = Math.floor((Date.now() - fechaMs) / DIA_MS);
  return dias <= 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} días`;
}

// Carga las fotos de las 4 cámaras. estado[clave] = { camara, fotos: [...], error }
export function cargarFotos() {
  const estado = {};
  const cargas = CAMARAS.map(async (camara) => {
    const e = (estado[camara.clave] = { camara, fotos: [], error: null });
    try {
      e.fotos = await Promise.all(camara.ids.map(pedirFoto));
    } catch (err) {
      e.error = err.message;
      console.error(`Fotos: no se pudo cargar "${camara.nombre}": ${err.message}`);
    }
  });

  // Para npm run check y la consola
  window.__fotos = { estado, listo: false };
  Promise.all(cargas).then(() => {
    window.__fotos.listo = true;
    const lineas = CAMARAS.map((c) => {
      const e = estado[c.clave];
      if (e.error) return ` - ${c.nombre}: sin fotos (${e.error})`;
      return ` - ${c.nombre}: ` + e.fotos.map((f) => `sol ${f.sol} · ${haceCuanto(f.fecha)}`).join(' | ');
    });
    console.log('Fotos de las cámaras:\n' + lineas.join('\n'));
  });
  return estado;
}
