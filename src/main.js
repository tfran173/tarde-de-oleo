// Tarde de Óleo — Etapa 5: sonidos (roce del pincel y ambiente) sobre la paleta, los pinceles y la ayuda de trazo.
//
// Cómo funciona (versión corta):
//  1. La pintura vive en dos texturas de WebGL del tamaño de la pantalla: el color y la altura.
//  2. Cada vez que mueves el mouse/dedo/lápiz, "estampamos" la huella del pincel en las dos.
//  3. Un shader de luz convierte la altura en relieve (brillo y sombra), pero solo en la
//     zona recién pintada, para que vaya fluido también en un celular de gama media.
//  4. Entre tu mano y el pincel hay un estabilizador (src/estabilizador.js) que quita el temblor.
//  5. La paleta (src/paleta.js) mezcla colores como pintura real y le da su color al pincel.
//  6. El sonido (src/sonido.js) se genera en vivo: roce del pincel según velocidad, carga y pincel, más un ambiente.

import { crearPintura } from './pintura.js';
import { crearEstabilizador } from './estabilizador.js';
import { crearPaleta } from './paleta.js';
import { COLORES } from './mezcla.js';
import { crearSonido } from './sonido.js';

const lienzo = document.getElementById('lienzo');
const pista = document.getElementById('pista');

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

const mesa = document.getElementById('mesa');
let paleta = null;

let pintura;
try {
  // Al pintar, el pincel se va secando: se lo contamos a la paleta y se ve en la punta de los pinceles.
  pintura = crearPintura(lienzo, {
    color: COLORES.find((c) => c.id === 'ocre').hex,
    alCambiarReserva: (r) => {
      mesa.style.setProperty('--carga', String(0.4 + 0.6 * r));
      paleta?.fijarCarga(r);
    },
  });
} catch (err) {
  console.error(err);
  pista.textContent = 'Este navegador no soporta WebGL 2. Prueba con Chrome actualizado.';
  throw err;
}

const estabilizador = crearEstabilizador();

// ---- Sonido: volumen y silencio (se recuerdan en este navegador) ----

function leerVolumen() {
  try {
    const v = Number(localStorage.getItem('volumen'));
    return localStorage.getItem('volumen') !== null && v >= 0 && v <= 100 ? v / 100 : 0.6;
  } catch {
    return 0.6;
  }
}
const sonido = crearSonido({
  volumen: leerVolumen(),
  silenciado: leer('silencio', ['si', 'no'], 'no') === 'si',
});
if (import.meta.env.DEV) window.__sonido = sonido;

// El pincel va un poco detrás del puntero (ayuda de trazo): el sonido sigue al pincel, no a la mano.
function seguir(id, pt) {
  pintura.seguirTrazo(id, pt);
  sonido.moverRoce(id, pt, pintura.reserva());
}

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
  sonido.empezarRoce(e.pointerId, pintura.pincel());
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
    seguir(e.pointerId, estabilizador.mover(e.pointerId, punto(ev), ev.timeStamp));
  }
  e.preventDefault();
});

function terminar(e) {
  if (!activos.has(e.pointerId)) return;
  activos.delete(e.pointerId);
  if (e.type === 'pointerup') estabilizador.mover(e.pointerId, punto(e), e.timeStamp);
  // Con ayuda, el pincel todavía va un poco atrás: termina el camino hasta donde soltaste.
  for (const pt of estabilizador.terminar(e.pointerId, e.timeStamp)) {
    seguir(e.pointerId, pt);
  }
  pintura.terminarTrazo(e.pointerId);
  sonido.terminarRoce(e.pointerId);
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
    if (pt) seguir(id, pt);
  }
  if (activos.size) pedirRelajar();
}

// ---- Paleta de madera ----

const cajaBotones = document.getElementById('paleta-botones');
const aviso = document.getElementById('aviso');
const botonesColor = COLORES.map((c) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('aria-label', `Cargar el pincel con ${c.nombre}`);
  cajaBotones.append(b);
  return b;
});

paleta = crearPaleta(document.getElementById('paleta'), botonesColor, {
  colorInicial: 'ocre',
  pincel: () => pintura.pincel(),
  alCargar: (hex, carga) => {
    // El color y la carga que sale de la paleta pasan al pincel del lienzo.
    pintura.cargarPincel(hex, carga);
    mesa.style.setProperty('--tinta', hex);
  },
});
paleta.cargarInicial();
document.getElementById('limpiar').addEventListener('click', () => {
  paleta.limpiar();
  aviso.textContent = 'Zona de mezcla limpia';
});
if (import.meta.env.DEV) window.__paleta = paleta;

// Esconder o mostrar la mesa (para pintar con toda la pantalla). Se recuerda en el navegador.
const botonMesa = document.getElementById('mesa-boton');
function abrirMesa(abierta) {
  mesa.classList.toggle('abierta', abierta);
  botonMesa.setAttribute('aria-expanded', String(abierta));
  guardar('mesa', abierta ? 'abierta' : 'cerrada');
}
botonMesa.addEventListener('click', () => abrirMesa(!mesa.classList.contains('abierta')));
abrirMesa(leer('mesa', ['abierta', 'cerrada'], 'abierta') === 'abierta');

// ---- Botón de silencio y volumen ----

const botonSonido = document.getElementById('sonido-boton');
const barraVolumen = document.getElementById('volumen');
let silenciado = leer('silencio', ['si', 'no'], 'no') === 'si';
let volumenActual = Math.round(leerVolumen() * 100);

function mostrarSonido() {
  // Con el volumen en cero también se ve el icono de silencio.
  const sinSonido = silenciado || volumenActual === 0;
  botonSonido.setAttribute('aria-pressed', String(sinSonido));
  barraVolumen.value = String(volumenActual);
  barraVolumen.style.setProperty('--lleno', `${volumenActual}%`);
  barraVolumen.setAttribute('aria-valuetext', `${volumenActual} por ciento`);
}
mostrarSonido();

botonSonido.addEventListener('click', () => {
  const estabaSinSonido = silenciado || volumenActual === 0;
  if (estabaSinSonido) {
    silenciado = false;
    // Si el volumen estaba en cero, al activar el sonido sube a un nivel suave.
    if (volumenActual === 0) {
      volumenActual = 40;
      sonido.fijarVolumen(0.4);
      guardar('volumen', String(volumenActual));
    }
  } else {
    silenciado = true;
  }
  sonido.fijarSilencio(silenciado);
  guardar('silencio', silenciado ? 'si' : 'no');
  mostrarSonido();
  aviso.textContent = silenciado ? 'Sonido silenciado' : 'Sonido activado';
});

barraVolumen.addEventListener('input', () => {
  volumenActual = Number(barraVolumen.value);
  sonido.fijarVolumen(volumenActual / 100);
  guardar('volumen', String(volumenActual));
  // Mover el volumen hacia arriba quita el silencio.
  if (silenciado && volumenActual > 0) {
    silenciado = false;
    sonido.fijarSilencio(false);
    guardar('silencio', 'no');
  }
  mostrarSonido();
});
