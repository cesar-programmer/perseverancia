# Paisaje de Marte cinematográfico (Vite + Three.js)

## Contexto
Primer paso del proyecto del rover: un paisaje de Marte "de película" (dunas, rocas, cielo caramelo con polvo, sol de tarde cálido con sombra suave y las 2 lunas, Fobos y Deimos). El usuario lo ve en vivo en su navegador mientras trabajo, así que el servidor tiene que estar arriba en cuanto sea posible y algo visible en < 2 min tras aprobar. Verificación automática con `npm run check` (Playwright headless, sin descargar navegadores). La carpeta solo tiene `CLAUDE.md` y un repo git con 1 commit.

Decisiones confirmadas:
- Navegador del check: el Chrome for Testing 156 ya en caché → `~/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome` (no hay Google Chrome del sistema). Se usa `playwright-core` (no descarga nada) con `executablePath`.
- Actualizar `CLAUDE.md` (Stack/Reglas) a Vite + three por npm + `npm run check`.
- La escena queda preparada para añadir el rover después; hoy no se hace el rover.

## Archivos
- `package.json` — deps: `three@0.187.0`; dev: `vite@8.4.1`, `playwright-core@1.65.2` (versiones exactas). Scripts: `dev` (`vite --port 5173`), `check` (`node scripts/check.mjs`).
- `index.html` — canvas a pantalla completa, `<script type="module" src="/src/main.js">`.
- `src/main.js` — escena (dividir a `src/terreno.js` solo si supera ~300 líneas).
- `scripts/check.mjs` — verificación.
- `.gitignore` — `node_modules/`, `capturas/`, `dist/`.
- `CLAUDE.md` — actualizar Stack, comandos y quitar "sin dependencias/sin tests".

## Pasos
**Antes de todo**: copiar este plan tal cual a `plan.md` en la raíz del proyecto (pedido del usuario).

**0. Arranque (< 2 min)**: crear `package.json`, `index.html`, `src/main.js` mínimo (renderer, cámara, cielo degradado caramelo, suelo con ruido rojizo, sol direccional cálido), `npm install`, lanzar `npm run dev` en segundo plano y dar al usuario `http://localhost:5173`.

**1. Terreno y luz** (luego `npm run check`):
- Plano 400×400 con ~256 segmentos; altura = fbm de value-noise propio + crestas de duna (ruido "ridged" estirado en una dirección). Colores por vértice entre `#b5532e` y `#c97a4a` según altura/pendiente.
- Sol bajo de tarde: `DirectionalLight` cálido (`#ffb477`), sombras `PCFSoftShadowMap` con `shadow.radius`, + `HemisphereLight` cielo caramelo / suelo rojizo. Tone mapping ACES, sRGB.
- Niebla `FogExp2` color caramelo para profundidad.

**2. Rocas y cielo** (check):
- `InstancedMesh` de ~300 rocas (dodecaedros con vértices deformados), escalas variadas, apoyadas en la altura del terreno, con sombras.
- Cúpula de cielo con `ShaderMaterial`: degradado `#d9a37a` → `#8a5a44`, halo alrededor del sol y disco solar pequeño y pálido.
- Lunas: Fobos (más grande, irregular, alargada) y Deimos (punto pequeño), lejos en el cielo, iluminadas por el sol.

**3. Polvo y acabado de película** (check):
- `Points` de polvo flotando con deriva lenta (aditivo, tenue) + bruma baja.
- Post-proceso ligero: `UnrealBloomPass` suave para el sol + viñeta (EffectComposer de `three/examples/jsm`).
- `OrbitControls` con límites (no pasar bajo el suelo), cámara a altura de ojo mirando hacia el sol.
- `window.__escenaLista = true` tras los primeros frames (lo usa el check).

## `npm run check` (scripts/check.mjs)
1. Levanta un servidor Vite propio por API (`createServer`, puerto 5174) para no depender del `dev`.
2. `chromium.launch({ executablePath: <caché>, headless: true, args: ['--use-angle=swiftshader','--enable-unsafe-swiftshader'] })` para que WebGL funcione sin GPU.
3. Viewport 1280×720; recoge `console` tipo error/warning, `pageerror` y `requestfailed`.
4. Espera `window.__escenaLista` (timeout 20 s), guarda `capturas/check.png`.
5. Imprime la lista de errores; código de salida 1 si hay alguno. Cierra navegador y servidor.

## Verificación
- Tras cada paso grande: `npm run check`, leer `capturas/check.png` con Read y comprobar visualmente: dunas, rocas, cielo caramelo con polvo, sol cálido con sombras suaves, 2 lunas visibles.
- Máximo 3 rondas de corrección. Listo cuando el check sale sin errores y la captura muestra todo lo pedido.
- Al final: decirle al usuario qué debería ver en `http://localhost:5173` (recargar si no hay HMR) y cómo orbitar con el ratón. Sin commit salvo que lo pida.
