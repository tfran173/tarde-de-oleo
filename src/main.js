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
//  7. Deshacer y rehacer, guardar PNG, lienzo nuevo y las capas (hasta 5, cada una con su color y su altura) viven en
//     pintura.js; el guardado automático (src/guardado.js) deja las capas y la mezcla de la paleta en este navegador,
//     así que siguen ahí al recargar.
//  8. La cinta de pintor (src/cintas.js dibuja las cintas encima del lienzo; pintura.js las usa como máscara), el puntero
//     con la forma y el tamaño reales de cada herramienta (src/puntero.js) y el deslizador de tamaño viven aquí abajo.
//  9. La galería (src/galeria.js, con sus datos en src/galeria-bd.js): los cuadros que salvas a propósito, cada uno con su título
//     y su speedpaint. El speedpaint (src/proceso.js) saca fotos chicas del cuadro mientras pintas (nunca en medio de un trazo).
// 10. La mesa de trabajo (src/mesa.js) guarda paleta, pinceles, ayuda de trazo, deshacer, guardar y sonido.
//     Se abre con la rueda del mouse (PC) o con una pestañita abajo (celular).

import { crearPintura, infoHerramienta } from './pintura.js';
import { crearCintas, enderezar } from './cintas.js';
import { crearPuntero } from './puntero.js';
import { crearEstabilizador } from './estabilizador.js';
import { crearPaleta } from './paleta.js';
import { COLORES } from './mezcla.js';
import { crearSonido } from './sonido.js';
import { crearMesa } from './mesa.js';
import { crearGata } from './gata.js';
import { crearGuia } from './guia.js';
import { borrarCuadro, guardarCuadro, guardarProceso, leerCuadro, leerProceso, tienePaso, tieneCapa } from './guardado.js';
import { crearGaleria } from './galeria.js';
import * as galeriaBd from './galeria-bd.js';
import { crearGrabador, fotoABlob, LADO_FOTO } from './proceso.js';
import { descargar } from './descarga.js';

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
let guia = null;

// La mesa: el lienzo se queda limpio y la mesa sube desde abajo. No se abre mientras se pinta ni con la bienvenida.
const mesaTrabajo = crearMesa({
  mesa,
  pestana: document.getElementById('pestana'),
  interior: document.getElementById('mesa-interior'),
  ocupado: () => activos.size > 0 || !bienvenida.classList.contains('cerrada') || !!guia?.estaAbierta(),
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
let grabador = null; // el speedpaint: saca fotos del cuadro mientras pintas (se arma más abajo)
let cuadroId = null; // el id del cuadro de la galería que está en el lienzo (null: uno que todavía no se salvó)
let previoLienzo = null; // lo del cuadro de antes de "Lienzo nuevo", por si se deshace
let cintas = null; // el dibujo de las cintas sobre el lienzo (se arma más abajo)
let capasListas = false; // la lista de capas de la mesa se arma más abajo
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
    alCambiarCapas: (lista, maximo) => { if (capasListas) dibujarCapas(lista, maximo); }, // la primera vez llega antes de armar la lista
    alCambiarCintas: (lista) => { listaCintas = lista; cintas?.poner(lista); actualizarBotonesCinta?.(); }, // llega antes de armar las cintas
    alModificar: () => { marcarCambio(); grabador?.cambio(); sinSalvar(true); },
    alLienzoNuevo: (fase) => {
      if (!grabador) return;
      if (fase === 'deshecho') { // se deshizo el lienzo nuevo: vuelve el cuadro y su proceso
        if (previoLienzo) { grabador.reemplazar(previoLienzo.fotos, previoLienzo.cada); cuadroId = previoLienzo.id; guardar('galeria-id', cuadroId ?? ''); }
        return;
      }
      previoLienzo = { fotos: grabador.fotos(), cada: grabador.cada(), id: cuadroId };
      grabador.reemplazar([]);
      cuadroId = null;
      guardar('galeria-id', '');
    },
  });
} catch (err) {
  console.error(err);
  pista.textContent = 'Este navegador no soporta WebGL 2. Prueba con Chrome actualizado.';
  throw err;
}

const estabilizador = crearEstabilizador();

// ---- Speedpaint: fotos chicas del cuadro (ver proceso.js) ----
// Se guardan también en el navegador, para que el proceso sobreviva a recargar la página igual que el cuadro.
let cadenaProceso = Promise.resolve();
grabador = crearGrabador({
  capturar: () => pintura.capturarFoto(LADO_FOTO),
  ocupado: () => activos.size > 0 || !!gestoCinta || !!goteo, // con la mano en el lienzo no se saca foto: el pincel va primero
  alCambiar: (c) => {
    cadenaProceso = cadenaProceso.then(() => guardarProceso(c)).catch((err) => console.warn('No se pudo guardar el proceso', err));
  },
});
if (import.meta.env.DEV) window.__grabador = grabador;

// ¿Hay algo en el lienzo que no está en la galería? (se recuerda al recargar; sirve para avisar antes de reemplazarlo)
let hayPorSalvar = leer('sin-salvar', ['si', 'no'], 'no') === 'si';
function sinSalvar(valor) {
  if (valor === hayPorSalvar) return;
  hayPorSalvar = valor;
  guardar('sin-salvar', valor ? 'si' : 'no');
}

// ---- Sonido: tres volúmenes (pintura, ambiente, gata), silencio y ambiente elegido (se recuerdan en este navegador) ----

const CANALES_SONIDO = ['pintura', 'ambiente', 'gata'];
const AMBIENTES = ['musica', 'tarde', 'lluvia', 'chimenea', 'ninguno'];
const NOMBRES_AMBIENTE = { musica: 'Música suave', tarde: 'Tarde con pájaros', lluvia: 'Lluvia', chimenea: 'Chimenea', ninguno: 'Sin ambiente' };
const NOMBRES_CANAL = { pintura: 'Pintura', ambiente: 'Ambiente', gata: 'Gata' };
const VOLUMEN_INICIAL = { pintura: 65, ambiente: 50, gata: 70 };

function leerVolumen(canal) {
  try {
    let bruto = localStorage.getItem(`vol-${canal}`);
    // Quien ya usaba la app tenía un solo volumen: pasa a valer para la pintura y el ambiente, y la gata no baja de su nivel.
    if (bruto === null && localStorage.getItem('volumen') !== null) {
      const viejo = Number(localStorage.getItem('volumen'));
      if (viejo >= 0 && viejo <= 100) bruto = String(canal === 'gata' ? Math.max(viejo, VOLUMEN_INICIAL.gata) : viejo);
    }
    const v = Number(bruto);
    return bruto !== null && v >= 0 && v <= 100 ? v : VOLUMEN_INICIAL[canal];
  } catch {
    return VOLUMEN_INICIAL[canal];
  }
}
const volumenes = Object.fromEntries(CANALES_SONIDO.map((c) => [c, leerVolumen(c)]));
let ambienteActual = leer('ambiente', AMBIENTES, 'musica');
const sonido = crearSonido({
  volumenes: Object.fromEntries(CANALES_SONIDO.map((c) => [c, volumenes[c] / 100])),
  silenciado: leer('silencio', ['si', 'no'], 'no') === 'si',
  ambiente: ambienteActual,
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
  return elegir;
}

const PINCELES = ['fino', 'redondo', 'plano', 'grande', 'seco', 'espatula', 'alisador', 'esponja', 'spray', 'borrador', 'secador', 'cuentagotas', 'cinta'];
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
  alTocar: () => sonido.acariciar(), // si está ronroneando, ronronea más fuerte unos segundos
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
  // Encender el ronroneo con el sonido apagado no se oiría: se sube lo necesario para que se oiga, y se avisa.
  let aviso2 = '';
  if (ronroneando) {
    if (silenciado) { silenciado = false; sonido.fijarSilencio(false); guardar('silencio', 'no'); aviso2 = ' (se quitó el silencio)'; }
    if (volumenes.gata === 0) { fijarCanal('gata', VOLUMEN_INICIAL.gata); aviso2 = ' (subí su volumen)'; }
    mostrarSonido();
  }
  mostrarRonroneo();
  avisarSuave(ronroneando ? `Ronroneo activado${aviso2}` : 'Ronroneo apagado', 1800);
});

// ---- Tamaño de las herramientas (se recuerda en este navegador) ----
// Solo las que no son variantes de tamaño de otra (ver tamanoMin en pintura.js) tienen deslizador: el fino, el redondo y el
// grande ya son el mismo pincel en tres medidas.
try {
  const guardados = JSON.parse(localStorage.getItem('tamanos') ?? '{}');
  for (const [n, v] of Object.entries(guardados ?? {})) pintura.fijarTamano(n, Number(v));
} catch { /* sin almacenamiento o dato roto: se usan los tamaños de siempre */ }
function guardarTamano(nombre, px) {
  try {
    const todos = JSON.parse(localStorage.getItem('tamanos') ?? '{}') ?? {};
    todos[nombre] = px;
    localStorage.setItem('tamanos', JSON.stringify(todos));
  } catch { /* no pasa nada */ }
}

const NOMBRES_HERRAMIENTA = {
  plano: 'pincel plano', seco: 'pincel seco', espatula: 'espátula', alisador: 'alisador', esponja: 'esponja', spray: 'spray',
  borrador: 'borrador', secador: 'secador',
};
const NOTAS_HERRAMIENTA = {
  fino: 'El fino, el redondo y el grande son el mismo pincel en tres tamaños: elige el que necesites',
  redondo: 'El fino, el redondo y el grande son el mismo pincel en tres tamaños: elige el que necesites',
  grande: 'El fino, el redondo y el grande son el mismo pincel en tres tamaños: elige el que necesites',
  cuentagotas: 'Toca un color del lienzo para cargarlo en el pincel',
};

const filaTamano = document.getElementById('tamano-fila');
const filaCinta = document.getElementById('cinta-fila');
const notaOpciones = document.getElementById('opciones-nota');
const rangoTamano = document.getElementById('tamano');
const valorTamano = document.getElementById('tamano-valor');
const botonCintaLado = document.getElementById('cinta-lado');
const botonCintaQuitar = document.getElementById('cinta-quitar');
const botonCintaTodas = document.getElementById('cinta-todas');
let hintCinta = false;
let mostrarOpciones = null; // se arman más abajo (la primera elección de herramienta ocurre antes)
let puntero = null;
let listaCintas = [];

// ---- Familias de herramientas (pinceles, espátulas, efectos, utilidades) ----
// Se ve una familia a la vez. Elegir una herramienta (con un toque o desde el código) muestra sola su familia, y un puntito
// marca en qué pestaña vive la herramienta que llevas en la mano.
const pestanasFamilia = [...document.querySelectorAll('#familias .familia')];
const estantes = [...document.querySelectorAll('#pinceles .estante')];
const familiaDe = {};
for (const e of estantes) for (const b of e.querySelectorAll('[data-pincel]')) familiaDe[b.dataset.pincel] = e.dataset.familia;
let familiaConHerramienta = null;

function mostrarFamilia(familia) {
  for (const t of pestanasFamilia) {
    const esta = t.dataset.familia === familia;
    t.setAttribute('aria-selected', String(esta));
    t.tabIndex = esta ? 0 : -1;
  }
  for (const e of estantes) e.hidden = e.dataset.familia !== familia;
}
function marcarFamiliaDeHerramienta(herramienta) {
  familiaConHerramienta = familiaDe[herramienta] ?? familiaConHerramienta;
  for (const t of pestanasFamilia) t.toggleAttribute('data-con-herramienta', t.dataset.familia === familiaConHerramienta);
}
for (const t of pestanasFamilia) {
  t.addEventListener('click', () => mostrarFamilia(t.dataset.familia));
  t.addEventListener('keydown', (e) => { // flechas, inicio y fin: como en cualquier juego de pestañas
    const i = pestanasFamilia.indexOf(t);
    const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    const destino = e.key === 'Home' ? 0 : e.key === 'End' ? pestanasFamilia.length - 1 : paso ? (i + paso + pestanasFamilia.length) % pestanasFamilia.length : -1;
    if (destino < 0) return;
    e.preventDefault();
    mostrarFamilia(pestanasFamilia[destino].dataset.familia);
    pestanasFamilia[destino].focus();
  });
}

// El cuentagotas no pinta: toma un color del lienzo y, al soltar, se vuelve a la herramienta de antes. No se recuerda
// al recargar (se abriría con una herramienta que no pinta).
let herramientaAnterior = 'redondo';
const elegirHerramienta = conectarGrupo('[data-pincel]', 'pincel', leer('pincel', PINCELES.filter((n) => n !== 'cuentagotas'), 'redondo'), (v) => {
  pintura.fijarPincel(v);
  lienzo.dataset.herramienta = v;
  marcarFamiliaDeHerramienta(v);
  mostrarFamilia(familiaDe[v] ?? 'pinceles');
  if (v !== 'cuentagotas') {
    herramientaAnterior = v;
    guardar('pincel', v);
  }
  mostrarOpciones?.();
  puntero?.herramienta(v);
  if (v === 'cinta' && iniciado && !hintCinta) { // la cinta no se explica sola: la primera vez de cada visita, una pista
    hintCinta = true;
    avisarSuave('Cinta: arrastra una línea. De izquierda a derecha tapa lo de abajo', 3400);
  }
});
conectarGrupo('[data-ayuda]', 'ayuda', leer('ayuda', AYUDAS, 'suave'), (v) => {
  estabilizador.fijarNivel(v);
  guardar('ayuda', v);
});

// ---- Franja de opciones: el tamaño (solo para las herramientas que no son variantes de tamaño) o la cinta ----

function pintarRango() {
  const min = Number(rangoTamano.min);
  const max = Number(rangoTamano.max);
  const v = Number(rangoTamano.value);
  rangoTamano.style.setProperty('--lleno', `${((v - min) / Math.max(1, max - min)) * 100}%`);
  valorTamano.textContent = String(v);
  rangoTamano.setAttribute('aria-valuetext', `${v} píxeles`);
}

mostrarOpciones = function mostrarOpcionesFn() {
  const h = pintura.herramienta();
  const info = infoHerramienta(h);
  const conTamano = !!info?.ajustable;
  filaTamano.hidden = !conTamano;
  filaCinta.hidden = h !== 'cinta';
  notaOpciones.hidden = conTamano || h === 'cinta';
  if (conTamano) {
    rangoTamano.min = String(info.min);
    rangoTamano.max = String(info.max);
    rangoTamano.value = String(info.tamano);
    rangoTamano.setAttribute('aria-label', `Tamaño del ${NOMBRES_HERRAMIENTA[h] ?? h}`);
    pintarRango();
  } else {
    notaOpciones.textContent = NOTAS_HERRAMIENTA[h] ?? 'Esta herramienta no necesita ajustes';
  }
  actualizarBotonesCinta();
};

function actualizarBotonesCinta() {
  const hay = listaCintas.length > 0;
  botonCintaLado.disabled = !hay;
  botonCintaQuitar.disabled = !hay;
  botonCintaTodas.hidden = listaCintas.length < 2;
}

// El deslizador cambia el tamaño de la herramienta elegida, y el puntero lo muestra al instante.
let temporizadorVista = 0;
rangoTamano.addEventListener('input', () => {
  const h = pintura.herramienta();
  const px = pintura.fijarTamano(h, Number(rangoTamano.value));
  if (px === null) return;
  guardarTamano(h, px);
  pintarRango();
  puntero.refrescar(h);
  if (!puntero.esVisible() || puntero.tipo() === 'touch') { // sin puntero a la vista, se enseña un momento en el lienzo que queda arriba de la mesa
    const r = lienzo.getBoundingClientRect();
    const abajo = Math.min(r.bottom, mesa.getBoundingClientRect().top);
    puntero.mostrarEn(r.left + r.width / 2, r.top + Math.max(60, (abajo - r.top) / 2));
    clearTimeout(temporizadorVista);
    temporizadorVista = setTimeout(() => puntero.ocultar(), 1300);
  }
});

// ---- Puntero con la forma y el tamaño reales de la herramienta ----
puntero = crearPuntero({
  elemento: document.getElementById('puntero'),
  grupo: document.getElementById('puntero-giro'),
  info: (n) => infoHerramienta(n) ?? { forma: n, tamano: 14, huella: 1, aspecto: 1, angulo: 0, giro: 0.8 },
});
puntero.refrescar(pintura.herramienta());
mostrarOpciones();
if (import.meta.env.DEV) window.__puntero = puntero;

// ---- Cintas de pintor (el dibujo encima del lienzo) ----
cintas = crearCintas({ svg: document.getElementById('cintas'), lienzo, ancho: pintura.anchoCinta });
cintas.poner(pintura.cintas());
if (import.meta.env.DEV) window.__cintas = cintas;

// ---- Entrada: Pointer Events (mouse, dedo y lápiz con la misma API) ----

const activos = new Set(); // ids de los punteros que están pintando

function punto(e) {
  const r = lienzo.getBoundingClientRect();
  // La presión solo es real con lápiz; mouse y dedo mandan valores fijos.
  const p = e.pointerType === 'pen' ? Math.max(e.pressure, 0.05) : 1;
  return { x: e.clientX - r.left, y: e.clientY - r.top, p };
}

// ---- Cuentagotas: un toque (o arrastrar) sobre el lienzo carga el pincel con el color que se ve ahí ----
let goteo = null; // { id, hex } mientras hay un dedo tomando color

function tomarGota(e) {
  const pt = punto(e);
  const hex = pintura.tomarColor(pt.x, pt.y);
  if (hex) {
    goteo.hex = hex;
    paleta.fijarColor(hex); // la paleta avisa al pincel, a la gota de la pestaña y al guardado
  }
}

function terminarGota() {
  const hex = goteo.hex;
  goteo = null;
  if (hex) {
    sonido.gota('listo');
    avisarSuave(`Color tomado ${hex.toUpperCase()}`, 1400);
    elegirHerramienta(herramientaAnterior); // vuelve al pincel de antes, listo para pintar con ese color
  } else {
    avisarSuave('Ahí no hay pintura: toca un color del cuadro', 1800);
  }
}

// ---- Cinta de pintor: arrastra una línea recta; el lado derecho de ir de donde empiezas a donde sueltas queda tapado ----
// (de izquierda a derecha se tapa lo de abajo). Un toque sobre una cinta ya puesta la quita.
let gestoCinta = null; // { id, x0, y0, x1, y1, arrastro, sonando }

function moverCinta(e) {
  const pt = punto(e);
  const g = gestoCinta;
  [g.x1, g.y1] = enderezar(g.x0, g.y0, pt.x, pt.y);
  if (!g.arrastro && Math.hypot(pt.x - g.x0, pt.y - g.y0) < 12) return; // todavía es un toque
  g.arrastro = true;
  cintas.previsualizar(g.x0, g.y0, g.x1, g.y1);
  if (!g.sonando) { g.sonando = true; sonido.empezarRoce(g.id, 'cinta'); }
  sonido.moverRoce(g.id, { x: pt.x, y: pt.y, p: 1 }, 1);
}

function terminarCinta(e) {
  const g = gestoCinta;
  gestoCinta = null;
  cintas.previsualizar(null);
  if (g.sonando) sonido.terminarRoce(g.id);
  if (e.type === 'pointercancel') return;
  if (g.arrastro) {
    const r = pintura.ponerCinta(g.x0, g.y0, g.x1, g.y1);
    if (r === 'llena') avisarSuave(`Ya hay ${pintura.maxCintas} cintas. Quita alguna para poner otra`, 2600);
    else if (r !== 'corta') {
      sonido.cinta('poner');
      avisarSuave('Cinta puesta. Pintas del lado sin rayitas', 2200);
    }
    return;
  }
  const pt = punto(e);
  const i = pintura.cintaCerca(pt.x, pt.y, e.pointerType === 'mouse' ? 6 : 14);
  if (i >= 0) {
    pintura.quitarCinta(i);
    sonido.cinta('quitar');
    avisarSuave('Cinta quitada. Puedes deshacerlo', 2000);
  } else {
    avisarSuave('Arrastra una línea sobre el lienzo para tender la cinta', 2400);
  }
}

lienzo.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (pintura.herramienta() === 'cinta') {
    if (gestoCinta) return;
    sonido.despertar();
    try { lienzo.setPointerCapture(e.pointerId); } catch { /* puntero ya terminado */ }
    const pt = punto(e);
    gestoCinta = { id: e.pointerId, x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y, arrastro: false, sonando: false };
    pista.classList.add('oculta');
    e.preventDefault();
    return;
  }
  if (pintura.herramienta() === 'cuentagotas') {
    if (goteo) return;
    try { lienzo.setPointerCapture(e.pointerId); } catch { /* puntero ya terminado */ }
    goteo = { id: e.pointerId, hex: null };
    sonido.despertar();
    sonido.gota('sorber');
    tomarGota(e);
    pista.classList.add('oculta');
    e.preventDefault();
    return;
  }
  if (!pintura.capaActivaVisible()) { // pintar en una capa oculta no se vería: se avisa en vez de pintar a ciegas
    avisarSuave('Esta capa está oculta. Toca su ojito para verla', 2400);
    e.preventDefault();
    return;
  }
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
  if (gestoCinta && e.pointerId === gestoCinta.id) {
    moverCinta(e);
    e.preventDefault();
    return;
  }
  if (goteo && e.pointerId === goteo.id) {
    tomarGota(e);
    e.preventDefault();
    return;
  }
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
  if (gestoCinta && e.pointerId === gestoCinta.id) {
    terminarCinta(e);
    return;
  }
  if (goteo && e.pointerId === goteo.id) {
    terminarGota();
    return;
  }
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

// El puntero con la forma de la herramienta: con mouse o lápiz sigue a la mano aunque no esté apretando; con el dedo solo
// aparece mientras toca (y se va al soltar).
function moverPuntero(e) {
  if (e.pointerType === 'touch' && !(e.buttons & 1) && e.type !== 'pointerdown') return;
  document.body.classList.toggle('puntero-propio', e.pointerType !== 'touch');
  puntero.mover(e.clientX, e.clientY, { presion: e.pressure, pulsado: (e.buttons & 1) === 1, tipoPuntero: e.pointerType });
}
lienzo.addEventListener('pointermove', moverPuntero, { passive: true });
lienzo.addEventListener('pointerdown', moverPuntero, { passive: true });
lienzo.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch' || !(e.buttons & 1)) puntero.ocultar(); });
for (const tipo of ['pointerup', 'pointercancel']) lienzo.addEventListener(tipo, (e) => { if (e.pointerType === 'touch') puntero.ocultar(); });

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
  // El roce de mezclar en la madera: usa el canal «Pintura» (volumen y silencio incluidos), igual que el lienzo.
  sonido: {
    empezar: (id, voz) => sonido.empezarRoce(id, voz),
    mover: (id, pt, espesor) => sonido.moverRoce(id, pt, espesor),
    terminar: (id) => sonido.terminarRoce(id),
    gota: () => sonido.gota('sorber'),
  },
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

// ---- Botón de silencio, tres volúmenes y ambiente ----

const botonSonido = document.getElementById('sonido-boton');
const barras = Object.fromEntries(CANALES_SONIDO.map((c) => [c, document.getElementById(`volumen-${c}`)]));
let silenciado = leer('silencio', ['si', 'no'], 'no') === 'si';

const sinSonidoTotal = () => silenciado || CANALES_SONIDO.every((c) => volumenes[c] === 0);

function mostrarSonido() {
  // Con todos los volúmenes en cero también se ve el icono de silencio.
  botonSonido.setAttribute('aria-pressed', String(sinSonidoTotal()));
  for (const c of CANALES_SONIDO) {
    const b = barras[c];
    b.value = String(volumenes[c]);
    b.style.setProperty('--lleno', `${volumenes[c]}%`);
    b.setAttribute('aria-valuetext', `${volumenes[c]} por ciento`);
  }
}
mostrarSonido();

function fijarCanal(canal, valor) {
  volumenes[canal] = valor;
  sonido.fijarVolumen(canal, valor / 100);
  guardar(`vol-${canal}`, String(valor));
}

botonSonido.addEventListener('click', () => {
  if (sinSonidoTotal()) {
    silenciado = false;
    // Si todo estaba en cero, al activar el sonido suben a un nivel suave.
    if (CANALES_SONIDO.every((c) => volumenes[c] === 0)) for (const c of CANALES_SONIDO) fijarCanal(c, 40);
  } else {
    silenciado = true;
  }
  sonido.fijarSilencio(silenciado);
  guardar('silencio', silenciado ? 'si' : 'no');
  mostrarSonido();
  aviso.textContent = silenciado ? 'Sonido silenciado' : 'Sonido activado';
});

for (const c of CANALES_SONIDO) {
  barras[c].addEventListener('input', () => {
    fijarCanal(c, Number(barras[c].value));
    // Mover un volumen hacia arriba quita el silencio.
    if (silenciado && volumenes[c] > 0) {
      silenciado = false;
      sonido.fijarSilencio(false);
      guardar('silencio', 'no');
    }
    mostrarSonido();
  });
}
if (import.meta.env.DEV) window.__volumenes = volumenes;

// El ambiente: música suave, tarde con pájaros, lluvia, chimenea o ninguno.
conectarGrupo('[data-ambiente]', 'ambiente', ambienteActual, (v) => {
  ambienteActual = v;
  sonido.elegirAmbiente(v);
  guardar('ambiente', v);
  if (iniciado) avisarSuave(NOMBRES_AMBIENTE[v], 1400);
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
    descargar(blob, nombre);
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

// ---- Botones de la cinta: la última puesta cambia de lado o se quita; con 2 o más también "Quitar todas" ----
botonCintaLado.addEventListener('click', () => {
  if (activos.size || !listaCintas.length) return;
  pintura.voltearCinta(listaCintas.length - 1);
  avisarSuave('Ahora se tapa el otro lado', 1500);
});
botonCintaQuitar.addEventListener('click', () => {
  if (activos.size || !listaCintas.length) return;
  pintura.quitarCinta(listaCintas.length - 1);
  sonido.cinta('quitar');
  avisarSuave('Cinta quitada. Puedes deshacerlo', 2000);
});
botonCintaTodas.addEventListener('click', () => {
  if (activos.size || !listaCintas.length) return;
  pintura.quitarCintas();
  sonido.cinta('quitar');
  avisarSuave('Cintas quitadas. Puedes deshacerlo', 2000);
});

// ---- Galería: salvar el cuadro, abrir uno para seguir pintándolo ----

const galeria = crearGaleria({
  marco: document.getElementById('marco'),
  alAbrirParaPintar: (id) => abrirDeGaleria(id),
  alBorrar: (id) => { if (id === cuadroId) { cuadroId = null; guardar('galeria-id', ''); } }, // sigue en el lienzo, pero ya no es de la galería
});
if (import.meta.env.DEV) window.__galeria = galeria;

const botonSalvar = document.getElementById('guardar-galeria');
let salvando = false;

async function salvarEnGaleria() {
  if (activos.size || salvando) return;
  let previo = null;
  if (cuadroId) {
    try { previo = (await galeriaBd.leerMeta(cuadroId)) ?? null; } catch { /* sin datos: se salva como nuevo */ }
    if (!previo) cuadroId = null; // lo borraron desde otra pestaña
  }
  const r = await galeria.pedirTitulo({
    titulo: previo?.titulo ?? '',
    puedeNuevo: !!previo,
    nota: previo ? 'Ya está en la galería: puedes actualizarlo o guardar una copia aparte.' : 'Se guarda en este navegador, con el proceso para verlo pintándose.',
    boton: previo ? 'Actualizar' : 'Guardar',
  });
  if (!r) return;
  salvando = true;
  botonSalvar.disabled = true;
  avisarSuave('Salvando en la galería…', 8000);
  try {
    await grabador.alDia(); // la última foto del proceso es el cuadro terminado
    const cuadro = pintura.leerEstado(); // sin caché: todas las capas, con todos sus bytes
    const imagen = await pintura.exportarPNG();
    const miniatura = await fotoABlob(pintura.capturarFoto(480), 0.8);
    const id = previo && !r.comoNuevo ? previo.id : galeriaBd.nuevoId();
    await galeriaBd.salvar({
      id, titulo: r.titulo, fecha: previo && !r.comoNuevo ? previo.fecha : undefined,
      cuadro, mezcla: paleta.estado(), imagen, miniatura, fotos: grabador.fotos(), cada: grabador.cada(),
    });
    cuadroId = id;
    guardar('galeria-id', id);
    sinSalvar(false);
    avisarSuave(`«${r.titulo}» está en la galería`, 2800);
  } catch (err) {
    console.error(err);
    avisarSuave('No pude salvar el cuadro en la galería', 4000);
  } finally {
    salvando = false;
    botonSalvar.disabled = false;
  }
}

// Abre un cuadro de la galería sobre el lienzo para seguir pintándolo. Devuelve true si se abrió.
async function abrirDeGaleria(id) {
  if (activos.size) return false;
  if (hayPorSalvar) {
    const sigue = await galeria.confirmar({
      titulo: 'Lo que hay en el lienzo no está salvado',
      texto: 'Si abres este cuadro, el lienzo de ahora se reemplaza. Para conservarlo, salvalo antes en la galería.',
      si: 'Abrir igual',
      no: 'Mejor no',
    });
    if (!sigue) return false;
  }
  try {
    const d = await galeriaBd.leerParaPintar(id);
    if (!d || !pintura.cargarEstado(d.cuadro)) throw new Error('Cuadro ilegible');
    paleta.cargarEstado(d.mezcla);
    grabador.reemplazar(d.fotos, d.cada);
    previoLienzo = null;
    cuadroId = id;
    guardar('galeria-id', id);
    galeria.cerrar();
    cerrarBienvenida();
    marcarCambio(); // el guardado automático también se queda con este cuadro
    sinSalvar(false);
    avisarSuave(`Sigues pintando «${d.titulo}»`, 2600);
    return true;
  } catch (err) {
    console.error(err);
    avisarSuave('No pude abrir ese cuadro', 3500);
    return false;
  }
}

botonSalvar.addEventListener('click', salvarEnGaleria);
document.getElementById('abrir-galeria').addEventListener('click', () => { if (!activos.size) galeria.abrir(); });
document.getElementById('bienvenida-galeria').addEventListener('click', () => galeria.abrir());

// ---- Capas ----
// La lista va de arriba hacia abajo (la de arriba es la que tapa a las demás). Cada fila: ojito, nombre (se toca para
// pintar en ella), subir y bajar. Abajo: capa nueva y borrar capa.

const listaCapas = document.getElementById('capas-lista');
const botonCapaNueva = document.getElementById('capa-agregar');
const botonCapaBorrar = document.getElementById('capa-borrar');
const cuentaCapas = document.getElementById('capas-cuenta');

const SVG_OJO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="ojo-abierto" d="M2.5 12 C5 7.5 8.5 5.5 12 5.5 C15.5 5.5 19 7.5 21.5 12 C19 16.5 15.5 18.5 12 18.5 C8.5 18.5 5 16.5 2.5 12 Z" /><circle class="ojo-abierto" cx="12" cy="12" r="3" /><path class="ojo-cerrado" d="M3 9.5 C5.5 13.5 8.5 15 12 15 C15.5 15 18.5 13.5 21 9.5 M7.5 14.4 L6 17 M12 15.4 V18.2 M16.5 14.4 L18 17" /></svg>';
const SVG_SUBIR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 14.5 L12 8.5 L18 14.5" /></svg>';
const SVG_BAJAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5 L12 15.5 L18 9.5" /></svg>';

function botonCapa(clase, accion, capa, html, etiqueta, desactivado = false) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = clase;
  b.dataset.accion = accion;
  b.dataset.id = String(capa.id);
  b.innerHTML = html;
  b.setAttribute('aria-label', etiqueta);
  b.title = etiqueta;
  b.disabled = desactivado;
  return b;
}

function dibujarCapas(capas, maximo) {
  // Se vuelve a dibujar la lista entera (son pocas): el teclado no pierde el foco si se lo devolvemos al mismo botón.
  const foco = document.activeElement?.closest?.('#capas-lista') ? { accion: document.activeElement.dataset.accion, id: document.activeElement.dataset.id } : null;
  listaCapas.replaceChildren();
  const arriba = [...capas].reverse();
  arriba.forEach((c, i) => {
    const fila = document.createElement('li');
    fila.className = 'capa';
    fila.dataset.activa = String(c.activa);
    fila.dataset.oculta = String(!c.visible);
    const ojo = botonCapa('capa-ojo', 'ojo', c, SVG_OJO, c.visible ? `Ocultar ${c.nombre}` : `Mostrar ${c.nombre}`);
    ojo.setAttribute('aria-pressed', String(c.visible));
    const nombre = botonCapa('capa-nombre', 'elegir', c, '', `Pintar en ${c.nombre}${c.visible ? '' : ' (oculta)'}`);
    nombre.append(Object.assign(document.createElement('span'), { textContent: c.nombre }));
    nombre.setAttribute('aria-pressed', String(c.activa));
    const sube = botonCapa('capa-mover', 'subir', c, SVG_SUBIR, `Subir ${c.nombre}`, i === 0);
    const baja = botonCapa('capa-mover', 'bajar', c, SVG_BAJAR, `Bajar ${c.nombre}`, i === arriba.length - 1);
    fila.append(ojo, nombre, sube, baja);
    listaCapas.append(fila);
  });
  cuentaCapas.textContent = `${capas.length} de ${maximo}`;
  botonCapaNueva.disabled = capas.length >= maximo;
  botonCapaNueva.title = capas.length >= maximo ? `Ya hay ${maximo} capas (más haría pesada la app)` : 'Agregar una capa encima de la elegida';
  botonCapaBorrar.disabled = capas.length <= 1;
  if (foco) listaCapas.querySelector(`button[data-accion="${foco.accion}"][data-id="${foco.id}"]:not(:disabled)`)?.focus({ preventScroll: true });
}

listaCapas.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || activos.size) return;
  const id = Number(b.dataset.id);
  const capa = pintura.capas().find((c) => c.id === id);
  if (!capa) return;
  switch (b.dataset.accion) {
    case 'ojo': pintura.fijarVisible(id, !capa.visible); break;
    case 'elegir':
      pintura.activarCapa(id);
      if (!capa.visible) avisarSuave('Esta capa está oculta. Toca su ojito para verla', 2400);
      break;
    case 'subir': pintura.moverCapa(id, 1); break;
    case 'bajar': pintura.moverCapa(id, -1); break;
  }
});
botonCapaNueva.addEventListener('click', () => {
  if (activos.size) return;
  if (pintura.agregarCapa()) avisarSuave('Capa nueva. Pintas en ella', 1500);
});
botonCapaBorrar.addEventListener('click', () => {
  if (activos.size) return;
  if (pintura.borrarCapa()) avisarSuave('Capa borrada. Puedes deshacerlo', 2200);
});
capasListas = true;
dibujarCapas(pintura.capas(), pintura.maxCapas);

// Atajos de teclado (PC). Se ignoran mientras está la bienvenida o si se escribe en un campo.
document.addEventListener('keydown', (e) => {
  if (!bienvenida.classList.contains('cerrada') || galeria.estaAbierta()) return;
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
    const cuadro = pintura.leerEstado(tieneCapa);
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

// Las fotos del speedpaint del cuadro anterior, y a qué cuadro de la galería pertenecía (si sigue ahí).
async function recuperarProceso() {
  try {
    const p = await leerProceso();
    if (p) grabador.restaurar(p.fotos, p.cada);
  } catch (err) {
    console.warn('No se pudo recuperar el proceso', err);
  }
  try {
    const id = localStorage.getItem('galeria-id');
    if (id && (await galeriaBd.leerMeta(id))) cuadroId = id;
  } catch { /* sin galería: el cuadro se salva como nuevo */ }
}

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
      await recuperarProceso();
    }
  } catch (err) {
    console.warn('No se pudo recuperar el cuadro guardado', err);
  } finally {
    guardadoActivo = true;
    botonEmpezar.disabled = false;
    document.getElementById('bienvenida-galeria').disabled = false;
    botonEmpezar.focus({ preventScroll: true });
  }
}
recuperar();

// La guía de la primera vez (y «Ver la guía de la mesa» para repetirla).
guia = crearGuia({
  dialogo: document.getElementById('guia'),
  alAbrirMesa: () => mesaTrabajo.cerrar(),
  recordar: () => guardar('guia-vista', 'si'),
});
if (import.meta.env.DEV) window.__guia = guia;
document.getElementById('abrir-guia').addEventListener('click', () => { mesaTrabajo.cerrar(); setTimeout(() => guia.abrir(), 250); });

function cerrarBienvenida() {
  // Este clic es el gesto que Android pide para encender el audio: el primer trazo ya suena.
  sonido.despertar();
  navigator.storage?.persist?.().catch(() => {}); // pide que el navegador no borre el cuadro si falta espacio
  bienvenida.classList.add('cerrada');
  bienvenida.setAttribute('aria-hidden', 'true');
  bienvenida.inert = true;
  for (const el of detras) el.inert = false;
  if (leer('guia-vista', ['si'], 'no') !== 'si') setTimeout(() => guia.abrir(), 500); // solo la primera vez
}
botonEmpezar.addEventListener('click', cerrarBienvenida);
// Con la bienvenida abierta, el teclado tampoco llega a lo que hay por detrás.
const detras = ['mesa'].map((id) => document.getElementById(id));
for (const el of detras) el.inert = true;

iniciado = true;
if (import.meta.env.DEV) window.__guardado = { guardarCuadro, leerCuadro, borrarCuadro, guardarAhora, tienePaso, tieneCapa, salvarEnGaleria, abrirDeGaleria };
