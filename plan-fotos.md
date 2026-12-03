# Plan · Pedido 4: las cámaras de Percy toman fotos reales de Marte

## Contexto
Cuatro puntos brillan sobre cámaras reales del modelo: `Mastcam_Z_cams`, `NavCams`, `hazcams_front` y `WATSON`. Al pasar el ratón por encima aparece el nombre de la cámara. Al hacer clic se oye un obturador, salta un flash y se revela una foto real que esa cámara tomó en Marte hace pocos días.

## Lo que encontré en la API de fotos
- `mars.nasa.gov/rss/api/?feed=raw_images…` responde 200 y envía CORS (`*`). En total tiene 1 056 252 fotos.
- Cada foto trae:
  - `camera.instrument` (cámara), `camera.filter_name` (filtro), `sol`, `date_taken_utc` y `sample_type`;
  - `extended.dimension` (tamaño);
  - `image_files` con 4 tamaños: `small` 320 px, `medium` 800 px, `large` 1200 px y `full_res`.
- **Con Chrome headless, la API responde 403, igual que el JSON del acto 2**, aunque las imágenes sí cargan. Solución: pedir la API por el proxy `/nasa` que ya tenemos. No hace falta instalar nada.
- Instrumentos que corresponden a nuestras 4 piezas:

| Pieza del modelo | Instrumentos de la API |
|---|---|
| `Mastcam_Z_cams` | `MCZ_LEFT`, `MCZ_RIGHT` |
| `NavCams` | `NAVCAM_LEFT`, `NAVCAM_RIGHT` |
| `hazcams_front` | `FRONT_HAZCAM_LEFT_A`, `FRONT_HAZCAM_RIGHT_A` |
| `WATSON` | `SHERLOC_WATSON` |

## Cómo elegí las fotos
Descargué las 100 más recientes de cada cámara y, de ellas, 144 candidatas grandes, que miré en hojas de contacto. Después revisé 20 finalistas a 800 px.

**Descartadas:**
- las Navcam del sol 2024: cielo gris vacío y en blanco y negro;
- los fotogramas en blanco y negro de los filtros de Mastcam-Z y WATSON;
- las fotos desenfocadas;
- las que solo muestran una rueda o sombra;
- las repetidas;
- las miniaturas, de menos de 1200 px.

**Elegidas, por cámara (orden de aparición; las flechas recorren la lista):**

| Cámara | Fotos |
|---|---|
| **Hazcam delantera** | 1. sol 2057: el brazo con la torreta sobre el suelo, con el horizonte detrás · 2. sol 2057: colinas en el horizonte y rocas en primer plano · 3. sol 2057: rocas claras de cerca · 4. sol 2023: el brazo sobre el suelo, contra el horizonte |
| **Navcam** | 1. sol 2057: el brazo extendido sobre el suelo pedregoso · 2. sol 2057: roca grande y piedras · 3. sol 2057: el brazo con su sombra sobre rocas |
| **Mastcam-Z** (a color) | 1. sol 2024: roca con una veta clara · 2. sol 2031: afloramiento de cerca · 3. sol 2024: roca puntiaguda · 4. sol 2024: roca sobre la arena |
| **WATSON** (microscopio del brazo) | 1. sol 2057: textura de roca con poros · 2. sol 2057: roca a la luz y en sombra · 3. sol 2023: roca con poros |

**Aviso:** la Mastcam-Z no ha enviado fotos a color desde el sol 2031 (hace ~26 soles). Son sus fotos a color más recientes; las del sol 2057 son de otras cámaras.

Guardaré en el código **solo los identificadores** de esas fotos. Su sol, su fecha y su URL se piden en vivo a la API, así que no se guarda ninguna copia de las imágenes. "Hace cuántos días" se calcula con `date_taken_utc`.

Si la NASA no responde, el visor dirá "Sin conexión con la NASA", como en el acto 2.

## Fases
Al terminar cada fase corro `npm run check`, te doy un resumen y espero tu aprobación.

### Fase 1: Las fotos (sin interfaz todavía)
- `src/fotos/fotos.js`: la lista elegida por cámara y una función que pide a la API, por el proxy, los datos de cada foto: URL, sol y fecha.
- En consola: cada cámara con sus fotos y "sol N · hace X días".
- **Check:** las 4 cámaras tienen al menos una foto con URL, sol y fecha reales.

### Fase 2: Puntos que brillan sobre el modelo
- Un punto luminoso con un pulso suave sobre cada una de las 4 piezas del modelo. Siguen al rover mientras conduce.
- Al pasar el ratón, el punto crece y aparece el nombre de la cámara, por ejemplo "Mastcam-Z · los ojos a color del mástil". El cursor cambia a una mano.
- **Check:** los 4 puntos existen y se ven dentro de la pantalla.

### Fase 3: Visor de fotos
- **Clic en un punto:** sonido de obturador generado con Web Audio (sin archivos), un flash blanco y la foto que se revela poco a poco, de borrosa y oscura a nítida.
- **Mientras está abierto:** la foto queda quieta y grande en el centro, con un pie que dice cámara, sol y "hace X días".
- **Controles del visor:**
  - **Clic:** amplía la foto a pantalla completa, en mayor resolución.
  - **Esc:** vuelve al juego.
  - **← / →:** foto anterior o siguiente de esa cámara.
  - Mientras el visor está abierto, las flechas y WASD no mueven el rover.
- **`CLAUDE.md`:** actualizado.
- **Check:** hace clic en una cámara, espera la foto revelada, guarda `capturas/check-foto.png` y prueba ← / → y Esc.

## Fuera del alcance
- Un buscador o galería de toda la misión.
- Descargar o guardar fotos.
- Una vista desde la cámara del modelo 3D.
