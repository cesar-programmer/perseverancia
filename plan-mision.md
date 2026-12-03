# Plan · Pedido 3: control de misión dentro del juego

## Contexto
Llevar a la simulación el patrón de Open MCT: cada dato tiene **metadatos** (clave, nombre, unidad, formato, qué eje es el tiempo y cuál el valor) y un **proveedor** que sabe darlo (`request` para el historial, `subscribe` para el vivo). Con eso, un panel "Control de misión" que muestra 4 datos reales de Percy. Cada dato lleva su valor, una gráfica de toda la misión y una frase simple. La tecla **T** oculta el panel. No se instala nada y no hay fotos (son del acto 3).

## Lo que encontré en el JSON de la NASA
- `M20_waypoints.json` responde 200. Pesa 603 KB y tiene **708 puntos de manejo**, del sol 13 al **sol 2022**, ordenados por sol.
- Campos que usaremos:
  - `dist_total_m` (distancia acumulada): hoy vale **45 245,7 m**.
  - `elev_geoid` (altura del terreno respecto al nivel de referencia de Marte): va de −2585,9 a −1786,0 m, y hoy vale **−1936,4 m**.
  - `tilt` (inclinación total del rover, en grados): va de 0,12° a 20,68°, y hoy vale **7,29°**.
  - `sol` (eje X de las gráficas).
- Campos que no usaremos: `elev_radii` trae `-9999` como "sin dato". Cada punto trae también `images`, que ignoramos porque las fotos son del acto 3.
- **Problema:** el servidor de la NASA no envía la cabecera CORS (`Access-Control-Allow-Origin`), así que el navegador no puede leerlo directamente desde `localhost`.
  - **Solución sin instalar nada:** un *proxy* de Vite en un `vite.config.js` nuevo. El navegador pide `/nasa/...` y Vite lo trae de `mars.nasa.gov`. `npm run check` lo usa también, porque su Vite lee el mismo archivo.

## Tiempo de luz Tierra–Marte (calculado en vivo)
- Calculo las posiciones de la Tierra y de Marte con los elementos orbitales aproximados del JPL ("Approximate Positions of the Planets", época J2000) y la ecuación de Kepler. Tiempo de luz = distancia / velocidad de la luz.
- Se recalcula cada segundo, así que el valor cambia en vivo.
- La gráfica de toda la misión va del aterrizaje (18 feb 2021, sol 0) a hoy, convirtiendo cada sol en fecha. Un sol dura 88 775,244 s.
- **Comprobación:** el día del aterrizaje el tiempo de luz fue de unos **11 min 22 s**, una cifra pública. Mi cálculo debe dar casi eso. Si se desvía más de ~2 %, lo reviso.

## Fases
Al terminar cada fase corro `npm run check`, te doy un resumen y espero tu aprobación.

### Fase 1: Telemetría al estilo Open MCT (sin interfaz todavía)
- `vite.config.js` con el proxy `/nasa` → `https://mars.nasa.gov`.
- `src/mision/telemetria.js`: un registro pequeño, copia simplificada de `TelemetryAPI`:
  - `agregarProveedor`, `pedir` (como `request`), `suscribir` (como `subscribe`) y `metadatos`;
  - elige proveedor con `puedeDar(objeto)`, igual que `supportsRequest`.
- `src/mision/proveedores.js`:
  - **Proveedor NASA:** descarga una sola vez el JSON y da los 3 datos con su historial completo, del sol 13 al 2022.
  - **Proveedor de luz:** da el historial de toda la misión y un valor nuevo cada segundo.
- Cada dato se define como objeto con metadatos: clave, nombre, unidad, formato y `hints` de dominio (sol) y rango (valor).
- Se escriben en consola los 4 valores actuales.
- **Check:** confirma que los 4 cargaron con un número real y comprueba el tiempo de luz del día del aterrizaje.

### Fase 2: Panel "Control de misión" en el juego
- Un panel superpuesto con el estilo del juego (tonos óxido y arena, letra técnica, semitransparente sobre el paisaje), en una esquina para no tapar al rover.
- Por cada dato: nombre, valor grande con su unidad, la etiqueta del proveedor (NASA o cálculo en vivo) y una frase simple. Por ejemplo: "Percy ha recorrido 45,2 km desde que aterrizó, más que una maratón".
- Cabecera con el sol actual de la misión y la fuente de los datos.
- **T** muestra u oculta el panel, con una pista visible "T: ocultar".
- Mientras se descargan los datos, se ve "cargando…". Si la NASA no responde, el dato lo dice, en lugar de quedarse vacío.
- **Check:** pulsa T y comprueba que el panel se oculta y vuelve a aparecer.

### Fase 3: Gráficas de toda la misión
- Una gráfica pequeña por dato, dibujada en `<canvas>` sin librerías:
  - eje X en soles (fechas en el caso de la luz);
  - un punto que marca el valor actual;
  - etiquetas de mínimo y máximo.
- La gráfica del tiempo de luz muestra la curva de acercamientos y alejamientos de los dos planetas.
- `CLAUDE.md` actualizado.
- **Check:** captura con el panel visible para revisar las 4 gráficas.

## Decisión pendiente
Si la NASA no responde (sin internet o con el servidor caído), los 3 datos de la NASA no cargan y el check falla. Opciones:
- **(a) Recomendado:** usar solo los datos en vivo y que el panel muestre "sin conexión con la NASA". Es la opción más honesta.
- **(b)** Guardar una copia del JSON (603 KB) en `public/` como respaldo, indicando la fecha de la copia.

## Fuera del alcance
- Fotos.
- Mapa de la ruta.
- Telemetría del rover simulado. Por ejemplo, la velocidad del juego, que podría añadirse con el mismo patrón más adelante.
