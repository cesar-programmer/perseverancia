# Perseverancia: simulación 3D del rover Perseverance en Marte

## Contexto
Proyecto para una clase de **60 minutos**. Construimos, paso a paso y en vivo, una simulación 3D del rover Perseverance (NASA, Marte). El objetivo es que al final de la clase haya algo visual, funcional y que se pueda mostrar.

## Stack
- **Vite** (servidor de desarrollo) + **Three.js** instalado por npm, con versiones exactas en `package.json`.
- `index.html` + módulos pequeños en `src/`: `main.js` (escena, luces, cámara, bucle), `terreno.js`, `cielo.js` (cielo, lunas, geometría irregular), `rocas.js`, `polvo.js`, `rover.js` (carga del modelo de la NASA), `conduccion.js` (teclado y seguir el terreno), `ruedas.js` (separar y animar las ruedas), `polvoRuedas.js` (polvo que levantan las ruedas), `huellas.js` (marcas de cada rueda en la arena). En `src/mision/`: el control de misión; en `src/fotos/`: las fotos reales de las cámaras (ver abajo).
- Dependencias mínimas: `three`, `vite` y `playwright-core` (este último solo para la verificación).
- Paisaje con geometrías y shaders propios. El rover es el **modelo 3D oficial de la NASA** (`public/models/perseverance.glb`, de [NASA-3D-Resources](https://github.com/nasa/NASA-3D-Resources)), comprimido con Draco; su decodificador está en `public/draco/` (copiado de `three/examples/jsm/libs/draco/gltf`).

## Plan de la clase (60 min)
1. **0–5 min**: escena base: renderer, cámara, luces, cielo marciano.
2. **5–15 min**: terreno marciano (plano con ruido, color rojizo/anaranjado, niebla).
3. **15–35 min**: el rover: chasis, 6 ruedas, mástil con cámara (Mastcam-Z), brazo robótico, antena.
4. **35–50 min**: movimiento: control con teclado (WASD/flechas), ruedas que giran, cámara que sigue al rover.
5. **50–60 min**: extras y pulido (polvo, sombras, HUD, panel de información), repaso.

Si vamos retrasados, recortar los extras, nunca el rover ni el movimiento.

## Reglas de trabajo
- **Hablar en español** (código, nombres de variables y comentarios en español o inglés simple; mensajes al usuario siempre en español).
- **Cambios pequeños e incrementales**: cada paso debe dejar algo visible en pantalla.
- Después de cada paso, indicar cómo verlo (recargar el navegador) y qué debería aparecer.
- Código **simple y legible**, con comentarios breves que expliquen el "por qué"; es material didáctico.
- No sobreingeniar: nada de frameworks, TypeScript ni abstracciones innecesarias. La única verificación es `npm run check`.
- No añadir funciones que no se hayan pedido.
- Módulos pequeños por tema; dividir un archivo si supera ~300 líneas.
- Tras cada mejora grande, correr `npm run check`, mirar `capturas/check.png` y corregir (máximo 3 rondas).

## Rover (referencia)
- `src/rover.js` carga el GLB, lo orienta mirando a **+Z** (de `hazcams_rear` a `hazcams_front`), lo escala a **3,0 m de largo** (1 unidad = 1 m; queda en 2,67 × 1,76 × 3,00 m) y apoya las ruedas en y = 0.
- Reflejos: `main.js` genera un mapa de entorno con el propio cielo (`PMREMGenerator`) y **solo el rover** lo usa (`envMap`); si lo usara todo el paisaje, su luz ambiental borraría las sombras. Los materiales del modelo conservan su metal/rugosidad originales.
- Sol a ~15° de elevación: más bajo, la llanura queda a la sombra de las dunas y no se ven las sombras del rover ni de las rocas.
- Piezas útiles del modelo: `head` (cabeza del mástil), `Mastcam_Z_cams`, `NavCams`, `hazcams_front`, `hazcams_rear`, `Up_Look_Camera`, `Down_Look_Camera`, `WATSON`, `Wheels_objs` (las 6 ruedas vienen fusionadas; `src/ruedas.js` las separa al cargar en 6 ruedas de 0,5 m de diámetro con su propio eje: giran según el avance y las 4 de las esquinas se orientan al girar), `rtg`, `antenna_hg`.
- Paleta del paisaje: suelo `#b5532e`–`#c97a4a`, cielo `#d9a37a` degradando a `#8a5a44`.

## Control de misión (`src/mision/`)
- Patrón de Open MCT en pequeño: `telemetria.js` registra **proveedores** (`puedeDar`, `pedir` = request, `suscribir` = subscribe) y cada dato es un objeto con **metadatos** (dominio = sol, rango = valor con unidad y decimales).
- `proveedores.js`: los 4 datos y 2 proveedores. **NASA**: `M20_waypoints.json` (distancia `dist_total_m`, altura `elev_geoid`, inclinación `tilt`); descarta `-9999` y las distancias a 0 (no calculadas); ignora las fotos (`images`, son del acto 3). **Luz**: `orbitas.js` (elementos orbitales del JPL + Kepler), valor nuevo cada segundo; el día del aterrizaje da 682 s, como lo publicado.
- La NASA no envía CORS: `vite.config.js` hace de **proxy** `/nasa` → `mars.nasa.gov` y se identifica con un User-Agent propio (la NASA da 403 a "HeadlessChrome").
- `panel.js`: panel en la esquina con valor, proveedor, gráfica de toda la misión (sol 0 a hoy) y una frase; **T** lo oculta. Si la NASA no responde, lo dice ("Sin conexión con la NASA") y el check falla.

## Fotos de las cámaras (`src/fotos/`)
- `fotos.js`: 4 cámaras (`Mastcam_Z_cams`, `NavCams`, `hazcams_front`, `WATSON`) con **identificadores de fotos elegidas a mano** tras mirarlas (a color, horizonte, brazo sobre el suelo, rocas de cerca; nada de cielo vacío, sol, calibración ni miniaturas). Sol, fecha e imagen se piden en vivo a la API `raw_images` por el proxy `/nasa` (da 403 a Chrome headless); por id, la API devuelve `image` como lista. Detalle de la elección en `plan-fotos.md`.
- `puntos.js`: botones HTML que brillan sobre cada pieza (se proyectan cada fotograma); si dos se tocan en pantalla se apartan (Mastcam-Z y Navcam están casi en el mismo sitio del modelo). Nombre al pasar el ratón.
- `visor.js`: clic en un punto → obturador (Web Audio, sin archivos), flash y revelado de la foto (1200 px); pie con cámara, sol y "hace X días". Clic amplía, ←/→ otras fotos de esa cámara, Esc vuelve al juego. Con el visor abierto, el teclado no llega al rover (listener en captura + `soltarTeclas`).

## Controles previstos
- `W/S` o `↑/↓`: avanzar / retroceder.
- `A/D` o `←/→`: girar.
- `T`: ocultar / mostrar el control de misión.
- Clic en un punto brillante del rover: foto real de esa cámara (en el visor: clic ampliar, `←/→` más fotos, `Esc` volver).
- Ratón: orbitar la cámara (OrbitControls).
- La cámara sigue al rover (`seguirRover` en `main.js`): se desplaza con él y, al conducir sin orbitar, se coloca poco a poco detrás.

## Comandos útiles
- Instalar: `npm install`.
- Servidor de desarrollo: `npm run dev` y abrir `http://localhost:5173` (recarga en caliente).
- Verificación: `npm run check`. Levanta su propio Vite en el puerto 5174 y abre la página en Chrome headless (el Chrome for Testing que Playwright ya tiene en caché, ruta en `scripts/check.mjs`, o la variable `CHROME_PATH`). Guarda `capturas/check.png` y lista los errores y avisos de consola; termina con código 1 si hay alguno. También comprueba: los 4 datos de misión con número real, el tiempo de luz del aterrizaje (±2 %), las 4 gráficas y la tecla T; las 4 cámaras con fotos reales, sus puntos en pantalla y su nombre al pasar el ratón (`capturas/check-puntos.png`); clic en cada cámara hasta ver la foto revelada (`capturas/check-foto.png`), flechas (sin mover el rover), ampliar y Esc. Necesita internet (datos de la NASA).

## Notas
- Archivos de prueba o ejemplo previos (p. ej. `cloud.md`) no forman parte de la simulación.
