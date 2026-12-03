import * as THREE from 'three';
import { CAMARAS } from './fotos.js';

// Puntos que brillan sobre las 4 cámaras del modelo.
// Son botones HTML (no objetos 3D): así el pulso, el nombre al pasar el ratón y el clic
// son simple CSS y eventos del navegador. Cada fotograma se colocan sobre su pieza.

const CSS = `
.punto-cam{position:fixed;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;padding:0;
  border:0;background:none;cursor:pointer;z-index:5}
.punto-cam::before{content:"";position:absolute;inset:11px;border-radius:50%;background:#fff6e0;
  box-shadow:0 0 8px 3px #ffd59a,0 0 18px 6px rgba(255,170,90,.55);transition:transform .2s}
.punto-cam::after{content:"";position:absolute;inset:6px;border-radius:50%;border:2px solid rgba(255,220,170,.8);
  animation:pulso-cam 1.8s ease-out infinite}
@keyframes pulso-cam{from{transform:scale(.6);opacity:1}to{transform:scale(1.9);opacity:0}}
.punto-cam:hover::before,.punto-cam:focus-visible::before{transform:scale(1.5)}
.punto-cam .etiqueta{position:absolute;left:50%;bottom:34px;transform:translateX(-50%);white-space:nowrap;
  padding:6px 10px;border-radius:8px;background:rgba(40,20,12,.85);border:1px solid rgba(255,190,140,.35);
  color:#f3dccb;font:13px system-ui,sans-serif;pointer-events:none;opacity:0;transition:opacity .15s}
.punto-cam .etiqueta b{color:#ffcf9e}
.punto-cam:hover .etiqueta,.punto-cam:focus-visible .etiqueta{opacity:1}
`;

export function crearPuntos(rover) {
  const estilo = document.createElement('style');
  estilo.textContent = CSS;
  document.head.appendChild(estilo);

  // Centro de cada pieza en coordenadas del rover: se calcula una vez y luego se mueve con él
  rover.updateMatrixWorld(true);
  const puntos = CAMARAS.map((camara) => {
    const pieza = rover.getObjectByName(camara.pieza);
    const centro = new THREE.Box3().setFromObject(pieza).getCenter(new THREE.Vector3());
    const local = rover.worldToLocal(centro);

    const boton = document.createElement('button');
    boton.className = 'punto-cam';
    boton.dataset.camara = camara.clave;
    boton.setAttribute('aria-label', camara.nombre);
    boton.innerHTML = '<span class="etiqueta"><b></b> · <span></span></span>';
    boton.querySelector('b').textContent = camara.nombre;
    boton.querySelector('.etiqueta span').textContent = camara.descripcion;
    document.body.appendChild(boton);
    return { camara, local, boton };
  });

  const mundo = new THREE.Vector3();
  const SEPARACION = 40; // px: en el modelo, Mastcam-Z y Navcam están casi en el mismo sitio

  // Cada fotograma: posición 3D → píxel de pantalla
  function actualizar(camera) {
    for (const p of puntos) {
      mundo.copy(p.local);
      rover.localToWorld(mundo);
      mundo.project(camera); // -1..1 dentro de la pantalla; z > 1 = detrás de la cámara
      p.visible = mundo.z < 1 && Math.abs(mundo.x) < 1.1 && Math.abs(mundo.y) < 1.1;
      p.x = (mundo.x * 0.5 + 0.5) * innerWidth;
      p.y = (-mundo.y * 0.5 + 0.5) * innerHeight;
    }
    // Si dos puntos se tocan, se apartan lo justo para poder pulsar cada uno
    for (let i = 0; i < puntos.length; i++) {
      for (let j = i + 1; j < puntos.length; j++) {
        const a = puntos[i], b = puntos[j];
        let dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d >= SEPARACION) continue;
        if (d < 1) [dx, dy] = [1, 0]; // encima del todo: separar en horizontal
        const empuje = (SEPARACION - d) / 2 / (Math.hypot(dx, dy));
        a.x -= dx * empuje; a.y -= dy * empuje;
        b.x += dx * empuje; b.y += dy * empuje;
      }
    }
    for (const p of puntos) {
      p.boton.hidden = !p.visible;
      if (p.visible) p.boton.style.transform = `translate(${p.x}px, ${p.y}px)`;
    }
  }

  return { puntos, actualizar };
}
