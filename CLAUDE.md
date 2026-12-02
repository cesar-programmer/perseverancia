# Perseverancia: simulación 3D del rover Perseverance en Marte

## Contexto
Proyecto para una clase de **60 minutos**. Construimos, paso a paso y en vivo, una simulación 3D del rover Perseverance (NASA, Marte). El objetivo es que al final de la clase haya algo visual, funcional y que se pueda mostrar.

## Stack
- **Three.js** (versión fija, cargada por CDN con import map; sin build ni bundler).
- Un solo `index.html` + `main.js` (y módulos pequeños solo si hace falta).
- Sin dependencias que instalar. Debe abrirse con un servidor estático (`python -m http.server`) o directamente en el navegador.
- Geometrías primitivas (cajas, cilindros, esferas); no se usan modelos externos.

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
- No sobreingeniar: nada de frameworks, TypeScript, tests ni abstracciones innecesarias.
- No añadir funciones que no se hayan pedido.
- Mantener un solo archivo de JS mientras sea razonable; dividir solo si supera ~300 líneas.

## Diseño del rover (referencia)
- Chasis rectangular blanco/gris claro, a unos 0.5 de altura sobre el suelo.
- 6 ruedas metálicas (cilindros) con suspensión rocker-bogie simplificada.
- Mástil con "cabeza" de cámaras en la parte delantera superior.
- Brazo robótico plegado al frente.
- Antena de alta ganancia (disco) y generador MMRTG (cilindro oscuro) en la parte trasera.
- Paleta: suelo `#b5532e`–`#c97a4a`, cielo `#d9a37a` degradando a `#8a5a44`, rover `#e8e8e8`, ruedas `#555`.

## Controles previstos
- `W/S` o `↑/↓`: avanzar / retroceder.
- `A/D` o `←/→`: girar.
- Ratón: orbitar la cámara (OrbitControls).

## Comandos útiles
- Servidor local: `python -m http.server 8000` en esta carpeta y abrir `http://localhost:8000`.

## Notas
- Archivos de prueba o ejemplo previos (p. ej. `cloud.md`) no forman parte de la simulación.
