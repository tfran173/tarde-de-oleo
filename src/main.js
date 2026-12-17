// Tarde de Óleo — Etapa 1: lienzo con textura de tela y un pincel simple.
//
// Cómo funciona (versión corta):
//  1. La pintura vive en una textura de WebGL ("capa de pintura") del mismo tamaño que la pantalla.
//  2. Cada vez que mueves el mouse/dedo, "estampamos" círculos suaves sobre esa textura.
//  3. En cada cuadro, un shader dibuja la tela de lino y pone la pintura encima.

import { crearPintura } from './pintura.js';

const lienzo = document.getElementById('lienzo');
const pista = document.getElementById('pista');

// Color de prueba de esta etapa (terracota suave). En la etapa 4 vendrá de la paleta.
const COLOR_PINCEL = '#C47A5A';
const TAMANO_PINCEL = 18; // píxeles CSS

let pintura;
try {
  pintura = crearPintura(lienzo, { color: COLOR_PINCEL, tamano: TAMANO_PINCEL });
} catch (err) {
  console.error(err);
  pista.textContent = 'Este navegador no soporta WebGL 2. Prueba con Chrome actualizado.';
  throw err;
}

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
