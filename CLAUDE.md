# Perseverancia: simulación 3D del rover Perseverance en Marte

## Contexto
Proyecto para una clase de **60 minutos**. Construimos, paso a paso y en vivo, una simulación 3D del rover Perseverance (NASA, Marte). El objetivo es que al final de la clase haya algo visual, funcional y que se pueda mostrar.

## Stack
- **Vite** (servidor de desarrollo) + **Three.js** instalado por npm, con versiones exactas en `package.json`.
- `index.html` + módulos pequeños en `src/`: `main.js` (escena, luces, cámara, bucle), `terreno.js`, `cielo.js` (cielo, lunas, geometría irregular), `rocas.js`, `polvo.js`, `rover.js` (carga del modelo de la NASA), `conduccion.js` (teclado y seguir el terreno), `ruedas.js` (separar y animar las ruedas), `polvoRuedas.js` (polvo que levantan las ruedas), `huellas.js` (marcas de cada rueda en la arena).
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

## Controles previstos
- `W/S` o `↑/↓`: avanzar / retroceder.
- `A/D` o `←/→`: girar.
- Ratón: orbitar la cámara (OrbitControls).
- La cámara sigue al rover (`seguirRover` en `main.js`): se desplaza con él y, al conducir sin orbitar, se coloca poco a poco detrás.

## Comandos útiles
- Instalar: `npm install`.
- Servidor de desarrollo: `npm run dev` y abrir `http://localhost:5173` (recarga en caliente).
- Verificación: `npm run check`. Levanta su propio Vite en el puerto 5174 y abre la página en Chrome headless (el Chrome for Testing que Playwright ya tiene en caché, ruta en `scripts/check.mjs`, o la variable `CHROME_PATH`). Guarda `capturas/check.png` y lista los errores y avisos de consola; termina con código 1 si hay alguno.

## Notas
- Archivos de prueba o ejemplo previos (p. ej. `cloud.md`) no forman parte de la simulación.
