# Plan · Pedido 2: el rover Perseverance de verdad

## Contexto
Sobre el paisaje ya hecho (Vite + Three.js, `src/`), traer el modelo 3D oficial de la NASA, ponerlo a tamaño real, manejarlo con WASD, dejar huellas, que la cámara lo siga y listar en consola las piezas que son cámaras (se usarán al final).

**URL corregida.** La del pedido tenía erratas (`githubusexrcontent`, `Perseverancef`, `. g 1b`). La buena, comprobada (HTTP 200, 4,99 MB):
`https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models/Mars%202020%20Perseverance%20Rover/Mars%202020%20Perseverance%20Rover.glb`

**Escala:** 1 unidad = 1 metro. Perseverance mide unos 3,0 m de largo, 2,7 m de ancho y 2,2 m de alto.

**Regla de trabajo:** una fase cada vez. Al terminar cada fase corro `npm run check`, te doy un resumen y espero tu aprobación.

---

## Fase 1: Descargar y colocar el rover
- Descargar el GLB a `public/models/perseverance.glb`, con nombre sin espacios. Vite sirve `public/` tal cual.
- Nuevo módulo `src/rover.js`:
  - Carga el modelo con `GLTFLoader`.
  - Mide su caja con `Box3`, lo escala para que mida 3,0 m de largo y apoya las ruedas en el suelo.
  - Activa sombras en todas sus mallas.
- Colocarlo en el centro llano del terreno, que ya está reservado para él.
- Apuntar la cámara al rover.
- Averiguar hacia dónde mira el modelo (su eje "adelante") e imprimir una vez el árbol de nombres de las piezas, para usarlo en las fases siguientes.
- El check espera a que el modelo termine de cargar antes de hacer la captura.
- Actualizar `CLAUDE.md`: ahora se usa un modelo externo (el GLB de la NASA) en lugar del rover hecho con primitivas.
- **Verás:** el rover blanco a tamaño real sobre la arena, con sombra, y la cámara mirándolo.

## Fase 2: Nombres de las cámaras en consola
- Recorrer el modelo y filtrar las piezas cuyo nombre indique una cámara: `cam`, `mastcam`, `navcam`, `hazcam`, `supercam`, `cachecam` y similares. Ajustaré el filtro según los nombres reales que salgan en la Fase 1.
- Escribirlas en consola como lista clara (`console.log`).
- Hacer que `npm run check` muestre también esas líneas, para poder revisarlas sin abrir el navegador.
- **Verás:** en la consola del navegador (F12), la lista de piezas que son cámaras.

## Fase 3: Conducir con WASD
- `W/S` avanza y retrocede, `A/D` gira, con aceleración y frenado suaves. Las flechas también funcionan, como indica `CLAUDE.md`.
- El rover sigue la altura del terreno y se inclina según la pendiente: se mide la altura bajo las 4 esquinas y se calcula su inclinación.
- Velocidad realista pero ágil, unos 3 m/s, mucho más rápido que el real para que sea jugable.
- El check simula pulsar `W` y `A` unos segundos y comprueba que el rover se movió.
- **Verás:** el rover avanzando y girando, adaptándose a las dunas.

## Fase 3b: Embellecer (pedido antes de la Fase 4)
Lo que encontré al revisar:
- **Ruedas:** `Wheels_objs` trae **las 6 ruedas fusionadas** en 3 mallas, una por material (aluminio, aluminio negro y buje). No se pueden girar tal cual.
- **Reflejos:** la escena no tiene mapa de entorno, así que el metal no refleja nada. Para disimularlo, en la Fase 1 bajé el `metalness` a 0,3, y por eso el rover se ve plano y "de plástico". El modelo sí trae texturas con normal map: la base es buena.

Sub-pasos, con check y resumen al final de cada uno:
1. **Luz y reflejos:**
   - Generar un mapa de entorno a partir del propio cielo caramelo con el sol (`PMREMGenerator`) y usarlo como `scene.environment`.
   - Devolver al modelo sus valores originales de metal y rugosidad.
   - Reajustar la luz de cielo para que el paisaje no quede sobreexpuesto.
   - **Verás:** el aluminio y las piezas metálicas brillan con tonos cálidos del atardecer, y la pintura blanca recibe luz del cielo.
2. **Ruedas que giran:**
   - Al cargar el modelo, separar las 6 ruedas, agrupando la geometría por posición (izquierda/derecha × delante/centro/detrás).
   - Cada rueda queda con su propio eje y gira según la distancia recorrida.
   - Al girar sobre sí mismo, las ruedas de cada lado giran en sentido contrario.
   - Las 4 ruedas de las esquinas se orientan al girar, como en el rover real.
   - **Verás:** las ruedas rodando al conducir y las de las esquinas virando al girar.
3. **Polvo de las ruedas** (opcional):
   - Pequeñas nubes de polvo que se levantan detrás de las ruedas al moverse y se desvanecen.

Fuera de esta fase: la suspensión rocker-bogie animada, en la que cada rueda sigue el suelo por separado. Es compleja y daría poco a la vista de la clase.

## Fase 4: Cámara que sigue al rover
- La cámara se mueve con el rover y conserva su posición relativa. Así puedes seguir orbitando con el ratón (OrbitControls) mientras lo manejas.
- La cámara no puede meterse bajo el suelo, igual que ahora.
- El sol, sus sombras y el polvo ya siguen a la cámara, así que no hay que cambiarlos.
- **Verás:** al conducir, la cámara acompaña al rover sin perderlo.

## Fase 5: Huellas en la arena
- Dos rastros, uno por cada lado de ruedas: tiras oscuras y planas apoyadas en el terreno.
- Se dejan cada ~0,25 m recorridos, a partir de la posición de las ruedas en el modelo.
- Se dibujan todas juntas con un `InstancedMesh` reciclado: unas 3000 marcas, y al llegar al límite se reutilizan las más viejas.
- Las huellas siguen la forma del terreno y se desvanecen con la distancia gracias a la niebla.
- El check conduce unos segundos y la captura debe mostrar las huellas detrás del rover.
- **Verás:** surcos oscuros detrás de las ruedas al conducir.

---

## Archivos
- **Nuevos:** `public/models/perseverance.glb`, `src/rover.js` (carga, escala, conducción y lista de cámaras), `src/huellas.js`.
- **Cambian:** `src/main.js` (integración, cámara que sigue), `scripts/check.mjs` (esperar a que cargue el modelo, mostrar logs de cámaras, simular teclas) y `CLAUDE.md`.

## Fuera de este pedido (no se hace salvo que lo pidas)
- Ruedas que giran.
- Choques con las rocas.
- Usar las cámaras del rover como vistas (eso es "al final").
- HUD.

## Riesgos
- Si el modelo trae texturas pesadas o muchas mallas, cargará más lento. Son 5 MB, lo que se acepta bien.
- Puede que los nombres de las piezas no digan "cam" de forma clara. En ese caso, en la Fase 2 te muestro los candidatos y decides tú.
