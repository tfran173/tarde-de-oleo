// Tarde de Óleo — Etapa 3: pinceles (redondo, plano y espátula) y ayuda de trazo.
//
// Cómo funciona (versión corta):
//  1. La pintura vive en dos texturas de WebGL del tamaño de la pantalla: el color y la altura.
//  2. Cada vez que mueves el mouse/dedo/lápiz, "estampamos" la huella del pincel en las dos.
//  3. Un shader de luz convierte la altura en relieve (brillo y sombra), pero solo en la
//     zona recién pintada, para que vaya fluido también en un celular de gama media.
//  4. Entre tu mano y el pincel hay un estabilizador (src/estabilizador.js) que quita el temblor.

import { crearPintura } from './pintura.js';
import { crearEstabilizador } from './estabilizador.js';

const lienzo = document.getElementById('lienzo');
const pista = document.getElementById('pista');

// Color de prueba (terracota suave). En la etapa 4 vendrá de la paleta.
const COLOR_PINCEL = '#C47A5A';

// Lo último que elegiste se recuerda en este navegador (si se puede).
function leer(clave, valido, defecto) {
  try {
    const v = localStorage.getItem(clave);
    return valido.includes(v) ? v : defecto;
  } catch {
    return defecto;
  }
}
function guardar(clave, valor) {
  try { localStorage.setItem(clave, valor); } catch { /* sin almacenamiento: no pasa nada */ }
}

let pintura;
try {
  pintura = crearPintura(lienzo, { color: COLOR_PINCEL });
} catch (err) {
  console.error(err);
  pista.textContent = 'Este navegador no soporta WebGL 2. Prueba con Chrome actualizado.';
  throw err;
}

const estabilizador = crearEstabilizador();

if (import.meta.env.DEV) window.__pintura = pintura; // solo para pruebas en desarrollo

// ---- Selector de pincel y de ayuda de trazo ----

function conectarGrupo(selector, atributo, inicial, alElegir) {
  const botones = [...document.querySelectorAll(selector)];
  function elegir(valor) {
    for (const b of botones) b.setAttribute('aria-pressed', String(b.dataset[atributo] === valor));
    alElegir(valor);
  }
  for (const b of botones) b.addEventListener('click', () => elegir(b.dataset[atributo]));
  elegir(inicial);
}

const PINCELES = ['redondo', 'plano', 'espatula'];
const AYUDAS = ['apagado', 'suave', 'fuerte'];

conectarGrupo('[data-pincel]', 'pincel', leer('pincel', PINCELES, 'redondo'), (v) => {
  pintura.fijarPincel(v);
  guardar('pincel', v);
});
conectarGrupo('[data-ayuda]', 'ayuda', leer('ayuda', AYUDAS, 'suave'), (v) => {
  estabilizador.fijarNivel(v);
  guardar('ayuda', v);
});

// ---- Entrada: Pointer Events (mouse, dedo y lápiz con la misma API) ----

const activos = new Set(); // ids de los punteros que están pintando

function punto(e) {
  const r = lienzo.getBoundingClientRect();
  // La presión solo es real con lápiz; mouse y dedo mandan valores fijos.
  const p = e.pointerType === 'pen' ? Math.max(e.pressure, 0.05) : 1;
  return { x: e.clientX - r.left, y: e.clientY - r.top, p };
}

lienzo.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  try { lienzo.setPointerCapture(e.pointerId); } catch { /* puntero ya terminado: se sigue sin captura */ }
  const pt = estabilizador.empezar(e.pointerId, punto(e), e.timeStamp);
  activos.add(e.pointerId);
  pintura.empezarTrazo(e.pointerId, pt);
  pista.classList.add('oculta');
  pedirRelajar();
  e.preventDefault();
});

lienzo.addEventListener('pointermove', (e) => {
  if (!activos.has(e.pointerId)) return;
  // getCoalescedEvents da todos los puntos intermedios: trazos más suaves.
  const eventos = e.getCoalescedEvents?.() ?? [];
  const lista = eventos.length ? eventos : [e];
  for (const ev of lista) {
    pintura.seguirTrazo(e.pointerId, estabilizador.mover(e.pointerId, punto(ev), ev.timeStamp));
  }
  e.preventDefault();
});

function terminar(e) {
  if (!activos.has(e.pointerId)) return;
  activos.delete(e.pointerId);
  if (e.type === 'pointerup') estabilizador.mover(e.pointerId, punto(e), e.timeStamp);
  // Con ayuda, el pincel todavía va un poco atrás: termina el camino hasta donde soltaste.
  for (const pt of estabilizador.terminar(e.pointerId, e.timeStamp)) {
    pintura.seguirTrazo(e.pointerId, pt);
  }
  pintura.terminarTrazo(e.pointerId);
}
lienzo.addEventListener('pointerup', terminar);
lienzo.addEventListener('pointercancel', terminar);
lienzo.addEventListener('contextmenu', (e) => e.preventDefault());

// Si la mano se queda quieta sin soltar, el pincel alcanza al puntero poco a poco.
let relajando = false;
function pedirRelajar() {
  if (relajando) return;
  relajando = true;
  requestAnimationFrame(relajar);
}
function relajar(ahora) {
  relajando = false;
  for (const id of activos) {
    const pt = estabilizador.relajar(id, ahora);
    if (pt) pintura.seguirTrazo(id, pt);
  }
  if (activos.size) pedirRelajar();
}
