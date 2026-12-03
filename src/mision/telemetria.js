// Registro de telemetría: versión mínima del patrón de Open MCT (TelemetryAPI).
//
// - Un "objeto de telemetría" describe un dato: clave, nombre y metadatos
//   (qué valor es el tiempo = dominio, qué valor se dibuja = rango, con su unidad).
// - Un "proveedor" sabe dar ciertos objetos:
//     puedeDar(objeto)          → ¿este dato es mío?        (supportsRequest/Subscribe)
//     pedir(objeto)             → promesa con el historial  (request)
//     suscribir(objeto, cb)     → valores en vivo; devuelve la función para cancelar (subscribe)
// - El registro elige el primer proveedor que dice "yo puedo".

const proveedores = [];

// El último registrado tiene prioridad, como en Open MCT (usa unshift)
export function agregarProveedor(proveedor) {
  proveedores.unshift(proveedor);
}

function buscar(objeto, metodo) {
  return proveedores.find((p) => typeof p[metodo] === 'function' && p.puedeDar(objeto));
}

export function pedir(objeto) {
  const p = buscar(objeto, 'pedir');
  if (!p) return Promise.reject(new Error(`Ningún proveedor da "${objeto.clave}"`));
  return p.pedir(objeto);
}

export function suscribir(objeto, callback) {
  const p = buscar(objeto, 'suscribir');
  return p ? p.suscribir(objeto, callback) : () => {};
}

// Metadatos: el valor con el hint pedido ('dominio' o 'rango')
export function valorConHint(objeto, hint) {
  return objeto.telemetria.valores.find((v) => v.hints?.[hint]);
}

// Texto listo para mostrar: número con sus decimales y su unidad
export function formatear(objeto, valor) {
  const m = valorConHint(objeto, 'rango');
  const numero = valor.toLocaleString('es', {
    minimumFractionDigits: m.decimales,
    maximumFractionDigits: m.decimales,
  });
  return m.unidad === '°' ? `${numero}°` : `${numero} ${m.unidad}`; // los grados van pegados
}
