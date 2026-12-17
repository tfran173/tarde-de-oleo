// Tarde de Óleo — Etapa 2: lienzo con tela y un pincel que deja pintura con relieve.
//
// Cómo funciona (versión corta):
//  1. La pintura vive en dos texturas de WebGL del tamaño de la pantalla: el color y la altura.
//  2. Cada vez que mueves el mouse/dedo, "estampamos" círculos con marcas de cerdas en las dos.
//  3. Un shader de luz convierte la altura en relieve (brillo y sombra), pero solo en la
//     zona recién pintada, para que vaya fluido también en un celular de gama media.

import { crearPintura } from './pintura.js';

const lienzo = document.getElementById('lienzo');
const pista = document.getElementById('pista');

// Color de prueba de esta etapa (terracota suave). En la etapa 4 vendrá de la paleta.
const COLOR_PINCEL = '#C47A5A';
const TAMANO_PINCEL = 26; // píxeles CSS

let pintura;
try {
  pintura = crearPintura(lienzo, { color: COLOR_PINCEL, tamano: TAMANO_PINCEL });
} catch (err) {
  console.error(err);
  pista.textContent = 'Este navegador no soporta WebGL 2. Prueba con Chrome actualizado.';
  throw err;
}

if (import.meta.env.DEV) window.__pintura = pintura; // solo para pruebas en desarrollo

// ---- Entrada: Pointer Events (mouse, dedo y lápiz con la misma API) ----

const activos = new Map(); // pointerId -> último punto {x, y, p}

function punto(e) {
  const r = lienzo.getBoundingClientRect();
  // La presión solo es real con lápiz; mouse y dedo mandan valores fijos.
  const p = e.pointerType === 'pen' ? Math.max(e.pressure, 0.05) : 1;
  return { x: e.clientX - r.left, y: e.clientY - r.top, p };
}

lienzo.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  lienzo.setPointerCapture(e.pointerId);
  const pt = punto(e);
  activos.set(e.pointerId, pt);
  pintura.empezarTrazo(e.pointerId, pt);
  pista.classList.add('oculta');
  e.preventDefault();
});

lienzo.addEventListener('pointermove', (e) => {
  if (!activos.has(e.pointerId)) return;
  // getCoalescedEvents da todos los puntos intermedios: trazos más suaves.
  const eventos = e.getCoalescedEvents?.() ?? [];
  const lista = eventos.length ? eventos : [e];
  for (const ev of lista) {
    const pt = punto(ev);
    pintura.seguirTrazo(e.pointerId, pt);
    activos.set(e.pointerId, pt);
  }
  e.preventDefault();
});

function terminar(e) {
  if (!activos.has(e.pointerId)) return;
  activos.delete(e.pointerId);
  pintura.terminarTrazo(e.pointerId);
}
lienzo.addEventListener('pointerup', terminar);
lienzo.addEventListener('pointercancel', terminar);
lienzo.addEventListener('contextmenu', (e) => e.preventDefault());
