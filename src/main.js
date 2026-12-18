// Tarde de Óleo — Etapa 6 + nuevo diseño de pantalla: arriba solo el lienzo; la mesa de trabajo sube desde abajo.
//
// Cómo funciona (versión corta):
//  1. La pintura vive en dos texturas de WebGL del tamaño de la pantalla: el color y la altura.
//  2. Cada vez que mueves el mouse/dedo/lápiz, "estampamos" la huella del pincel en las dos.
//  3. Un shader de luz convierte la altura en relieve (brillo y sombra), pero solo en la
//     zona recién pintada, para que vaya fluido también en un celular de gama media.
//  4. Entre tu mano y el pincel hay un estabilizador (src/estabilizador.js) que quita el temblor.
//  5. La paleta (src/paleta.js) mezcla colores como pintura real y le da su color al pincel.
//  6. El sonido (src/sonido.js) se genera en vivo: roce del pincel según velocidad, carga y pincel, más un ambiente.
//  7. Deshacer y rehacer, guardar PNG y lienzo nuevo viven en pintura.js; el guardado automático (src/guardado.js)
//     deja el cuadro y la mezcla de la paleta en este navegador, así que sigue ahí al recargar.
//  8. La mesa de trabajo (src/mesa.js) guarda paleta, pinceles, ayuda de trazo, deshacer, guardar y sonido.
//     Se abre con la rueda del mouse (PC) o con una pestañita abajo (celular).

import { crearPintura } from './pintura.js';
import { crearEstabilizador } from './estabilizador.js';
import { crearPaleta } from './paleta.js';
import { COLORES } from './mezcla.js';
import { crearSonido } from './sonido.js';
import { crearMesa } from './mesa.js';
import { crearGata } from './gata.js';
import { borrarCuadro, guardarCuadro, leerCuadro, tienePaso } from './guardado.js';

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

// La mesa: el lienzo se queda limpio y la mesa sube desde abajo. No se abre mientras se pinta ni con la bienvenida.
const mesaTrabajo = crearMesa({
  mesa,
  pestana: document.getElementById('pestana'),
  interior: document.getElementById('mesa-interior'),
  ocupado: () => activos.size > 0 || !bienvenida.classList.contains('cerrada'),
  alCambiar: (abierta) => {
    if (abierta) pista.classList.add('oculta');
    document.body.classList.toggle('mesa-abierta', abierta); // los botoncitos de deshacer se apartan (ya están en la mesa)
  },
});
if (import.meta.env.DEV) window.__mesa = mesaTrabajo;

// En el celular no hay rueda: la ayuda del principio habla de la pestaña.
if (window.matchMedia('(pointer: coarse)').matches) {
  pista.textContent = 'Toca la pestaña de abajo: ahí están la paleta y los pinceles';
}
const botonDeshacer = document.getElementById('deshacer');
const botonRehacer = document.getElementById('rehacer');
// Los mismos pasos, a un toque, arriba a la izquierda (solo en pantallas táctiles; ver "atajos" en style.css).
const atajoDeshacer = document.getElementById('deshacer-rapido');
const atajoRehacer = document.getElementById('rehacer-rapido');

let pintura;
try {
  // Al pintar, el pincel se va secando: se lo contamos a la paleta y se ve en la punta de los pinceles.
  pintura = crearPintura(lienzo, {
    color: COLORES.find((c) => c.id === 'ocre').hex,
    alCambiarReserva: (r) => {
      mesa.style.setProperty('--carga', String(0.4 + 0.6 * r));
      paleta?.fijarCarga(r);
    },
    alCambiarHistorial: ({ puedeDeshacer, puedeRehacer }) => {
      botonDeshacer.disabled = !puedeDeshacer;
      botonRehacer.disabled = !puedeRehacer;
      atajoDeshacer.hidden = !puedeDeshacer;
      atajoRehacer.hidden = !puedeRehacer;
    },
    alModificar: () => marcarCambio(),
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

const PINCELES = ['fino', 'redondo', 'plano', 'grande', 'espatula', 'borrador', 'secador'];
const AYUDAS = ['apagado', 'suave', 'fuerte'];
const PELAJES = ['calico', 'tuxedo', 'naranja', 'gris', 'negra'];
const NOMBRES_PELAJE = { calico: 'calicó', tuxedo: 'esmoquin', naranja: 'naranja', gris: 'gris', negra: 'negra' };

// ---- La gata: pelaje y ronroneo (se recuerdan en este navegador) ----
let iniciado = false; // los avisos solo salen con un toque tuyo, no al abrir la página
const gata = crearGata(document.getElementById('gata'), {
  paseo: document.getElementById('paseo'),
  // Pasea solo con la bienvenida cerrada y la mesa cerrada del todo (ni a medio camino).
  puedePasear: () => bienvenida.classList.contains('cerrada'),
  mesaViva: () => mesaTrabajo.estaAbierta() || mesaTrabajo.progreso() > 0.02,
});
if (import.meta.env.DEV) window.__gata = gata;
conectarGrupo('.pelaje[data-pelaje]', 'pelaje', leer('pelaje', PELAJES, 'calico'), (v) => {
  gata.fijarPelaje(v);
  guardar('pelaje', v);
  if (iniciado) avisarSuave(`Gata ${NOMBRES_PELAJE[v]}`, 1200);
});
const botonRonroneo = document.getElementById('ronroneo');
let ronroneando = leer('ronroneo', ['si', 'no'], 'no') === 'si';
function mostrarRonroneo() {
  botonRonroneo.setAttribute('aria-pressed', String(ronroneando));
  gata.fijarRonroneo(ronroneando);
  sonido.ronronear(ronroneando);
}
mostrarRonroneo();
botonRonroneo.addEventListener('click', () => {
  ronroneando = !ronroneando;
  guardar('ronroneo', ronroneando ? 'si' : 'no');
  mostrarRonroneo();
  const sinSonido = silenciado || volumenActual === 0;
  avisarSuave(ronroneando ? (sinSonido ? 'Ronroneo activado (el sonido está silenciado)' : 'Ronroneo activado') : 'Ronroneo apagado', 1800);
});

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
  // El primer dedo de cada trazo guarda una copia del cuadro para poder deshacer (varios dedos juntos son un solo paso).
  if (activos.size === 0) { pintura.guardarPaso(); gata.pintando(true); document.body.classList.add('pintando'); }
  const pt = estabilizador.empezar(e.pointerId, punto(e), e.timeStamp);
  activos.add(e.pointerId);
  pintura.empezarTrazo(e.pointerId, pt);
  sonido.empezarRoce(e.pointerId, pintura.herramienta());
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
  if (activos.size === 0) { gata.pintando(false); document.body.classList.remove('pintando'); }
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
  alCambiar: () => marcarCambio(),
  pincel: () => pintura.herramienta(),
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

// ---- Avisos suaves ----

const toast = document.getElementById('toast');
let temporizadorToast = 0;
function avisarSuave(texto, ms = 2200) {
  toast.textContent = texto;
  toast.classList.add('visible');
  aviso.textContent = texto; // lectores de pantalla
  clearTimeout(temporizadorToast);
  temporizadorToast = setTimeout(() => toast.classList.remove('visible'), ms);
}

// ---- Deshacer, rehacer, guardar imagen y lienzo nuevo ----

function deshacer() {
  if (activos.size) return;
  if (pintura.deshacer()) avisarSuave('Deshecho', 1000);
}
function rehacer() {
  if (activos.size) return;
  if (pintura.rehacer()) avisarSuave('Rehecho', 1000);
}
botonDeshacer.addEventListener('click', deshacer);
botonRehacer.addEventListener('click', rehacer);
atajoDeshacer.addEventListener('click', deshacer);
atajoRehacer.addEventListener('click', rehacer);

async function guardarImagen() {
  try {
    const blob = await pintura.exportarPNG();
    const f = new Date();
    const dos = (n) => String(n).padStart(2, '0');
    const nombre = `tarde-de-oleo-${f.getFullYear()}${dos(f.getMonth() + 1)}${dos(f.getDate())}-${dos(f.getHours())}${dos(f.getMinutes())}.png`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    avisarSuave('Imagen guardada');
  } catch (err) {
    console.error(err);
    avisarSuave('No se pudo guardar la imagen', 3500);
  }
}
document.getElementById('guardar-png').addEventListener('click', guardarImagen);

document.getElementById('lienzo-nuevo').addEventListener('click', () => {
  if (activos.size) return;
  pintura.lienzoNuevo();
  avisarSuave('Lienzo nuevo. Puedes deshacerlo');
});

// Atajos de teclado (PC). Se ignoran mientras está la bienvenida o si se escribe en un campo.
document.addEventListener('keydown', (e) => {
  if (!bienvenida.classList.contains('cerrada')) return;
  if (e.target instanceof HTMLInputElement && e.target.type !== 'range') return;
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'z') {
    e.preventDefault();
    if (e.shiftKey) rehacer(); else deshacer();
  } else if (k === 'y') {
    e.preventDefault();
    rehacer();
  } else if (k === 's') {
    e.preventDefault();
    guardarImagen();
  }
});

// ---- Guardado automático ----
// Cuando pasan unos segundos sin cambios, el cuadro y la mezcla de la paleta se guardan en este navegador.
// También al esconder la pestaña o cerrar la página.

let hayCambios = false;
let guardando = false;
let temporizadorGuardado = 0;
let ultimoAvisoGuardado = 0;
const PASOS_GUARDADOS = 10; // cuántos pasos de deshacer sobreviven a recargar la página
let guardadoActivo = false; // se enciende cuando el cuadro anterior ya se recuperó (para no pisarlo)

function marcarCambio() {
  if (!guardadoActivo) return;
  hayCambios = true;
  clearTimeout(temporizadorGuardado);
  temporizadorGuardado = setTimeout(guardarAhora, 2000);
}

async function guardarAhora() {
  clearTimeout(temporizadorGuardado);
  if (!hayCambios || !guardadoActivo) return;
  if (guardando || activos.size) { // se espera a que termine lo que está en marcha
    temporizadorGuardado = setTimeout(guardarAhora, 1000);
    return;
  }
  hayCambios = false;
  guardando = true;
  try {
    // El cuadro y su historial se leen juntos (sin esperar entre uno y otro), para que cuadren al recuperarlos.
    const cuadro = pintura.leerEstado();
    const pasos = pintura.leerPasos(PASOS_GUARDADOS, tienePaso);
    await guardarCuadro(cuadro, paleta.estado(), pasos);
    if (Date.now() - ultimoAvisoGuardado > 30000) {
      ultimoAvisoGuardado = Date.now();
      avisarSuave('Cuadro guardado en este navegador', 1400);
    }
  } catch (err) {
    console.warn('No se pudo guardar el cuadro', err);
    hayCambios = true;
    if (Date.now() - ultimoAvisoGuardado > 30000) {
      ultimoAvisoGuardado = Date.now();
      avisarSuave('No pude guardar el cuadro en este navegador', 4000);
    }
  } finally {
    guardando = false;
  }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) guardarAhora(); });
window.addEventListener('pagehide', guardarAhora);

// ---- Bienvenida ----

const bienvenida = document.getElementById('bienvenida');
const botonEmpezar = document.getElementById('empezar');

// Se recupera el cuadro anterior (si hay) detrás de la bienvenida; el botón espera a que termine.
async function recuperar() {
  try {
    const previo = await leerCuadro();
    if (previo) {
      pintura.cargarEstado(previo.cuadro);
      pintura.cargarPasos(previo.cuadro, previo.pasos); // el historial de deshacer vuelve con el cuadro
      paleta.cargarEstado(previo.mezcla);
      document.getElementById('bienvenida-guardado').hidden = false;
      pista.classList.add('oculta');
    }
  } catch (err) {
    console.warn('No se pudo recuperar el cuadro guardado', err);
  } finally {
    guardadoActivo = true;
    botonEmpezar.disabled = false;
    botonEmpezar.focus({ preventScroll: true });
  }
}
recuperar();

botonEmpezar.addEventListener('click', () => {
  // Este clic es el gesto que Android pide para encender el audio: el primer trazo ya suena.
  sonido.despertar();
  navigator.storage?.persist?.().catch(() => {}); // pide que el navegador no borre el cuadro si falta espacio
  bienvenida.classList.add('cerrada');
  bienvenida.setAttribute('aria-hidden', 'true');
  bienvenida.inert = true;
  for (const el of detras) el.inert = false;
});
// Con la bienvenida abierta, el teclado tampoco llega a lo que hay por detrás.
const detras = ['mesa'].map((id) => document.getElementById(id));
for (const el of detras) el.inert = true;

iniciado = true;
if (import.meta.env.DEV) window.__guardado = { guardarCuadro, leerCuadro, borrarCuadro, guardarAhora, tienePaso };
