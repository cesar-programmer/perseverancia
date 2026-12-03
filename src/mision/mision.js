import { agregarProveedor, pedir, suscribir, formatear } from './telemetria.js';
import { DATOS, proveedorNasa, proveedorLuz } from './proveedores.js';
import { tiempoLuz } from './orbitas.js';

// Control de misión: registra los proveedores y carga los 4 datos de Percy.
// estado[clave] = { historial: [{sol, valor}], actual: {sol, valor} | null, error: texto | null }
export function iniciarMision() {
  agregarProveedor(proveedorNasa);
  agregarProveedor(proveedorLuz);

  const estado = {};
  const cargas = DATOS.map(async (objeto) => {
    const e = (estado[objeto.clave] = { objeto, historial: [], actual: null, error: null });
    try {
      e.historial = await pedir(objeto);
      e.actual = e.historial.at(-1) ?? null;
      // Datos en vivo (solo los da el proveedor de luz; para la NASA no hace nada)
      suscribir(objeto, (dato) => {
        e.actual = dato;
        // Al historial solo un punto por sol, para que no crezca cada segundo
        if (dato.sol - e.historial.at(-1).sol >= 1) e.historial.push(dato);
      });
    } catch (err) {
      e.error = err.message;
      console.error(`Control de misión: no se pudo cargar "${objeto.nombre}": ${err.message}`);
    }
  });

  // Para npm run check y la consola: valores actuales y prueba del cálculo de luz
  window.__mision = { estado, tiempoLuz, listo: false };
  Promise.all(cargas).then(() => {
    window.__mision.listo = true;
    const lineas = DATOS.map((o) => {
      const e = estado[o.clave];
      return e.actual
        ? ` - ${o.nombre}: ${formatear(o, e.actual.valor)} (sol ${Math.floor(e.actual.sol)}, ${e.historial.length} puntos)`
        : ` - ${o.nombre}: sin datos (${e.error})`;
    });
    console.log('Control de misión:\n' + lineas.join('\n'));
  });
  return estado;
}
