// El puntero: muestra el tamaño y la forma REALES de la herramienta elegida, justo donde va a pintar.
//  - pinceles redondos, seco, borrador, secador: un círculo del tamaño de la huella (el seco y el borrador, firmes;
//    el secador, de trazo cortado porque su soplo se apaga hacia el borde).
//  - esponja y spray: un círculo de trazo cortado (la esponja deja un contorno irregular y el spray una nube sin borde).
//  - pincel plano: el rectángulo inclinado que deja siempre.
//  - espátula y alisador: una franja cruzada al avance (se gira sola hacia donde mueves la mano, igual que la hoja).
//  - gotero y cinta: una mira chica (el gotero toma un color; la cinta se tiende desde donde empiezas).
// Con mouse o lápiz sigue al puntero (y se esconde al salir del lienzo); con el dedo aparece mientras tocas.
// Las medidas son píxeles CSS del cuadro, las mismas que usa el motor de pintura (con zoom, se multiplican por el zoom).

const NS = 'http://www.w3.org/2000/svg';

function el(nombre, atributos, clase) {
  const e = document.createElementNS(NS, nombre);
  for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, String(v));
  if (clase) e.setAttribute('class', clase);
  return e;
}

// Dos trazos de la misma figura (uno claro más ancho debajo, uno oscuro fino encima): se ve sobre cualquier color.
function doble(nombre, atributos, punteado = false) {
  const sufijo = punteado ? ' p-punteado' : '';
  return [el(nombre, atributos, `p-claro${sufijo}`), el(nombre, atributos, `p-oscuro${sufijo}`)];
}

export function crearPuntero({ elemento, grupo, info }) {
  let nombre = 'redondo';
  let datos = null;
  let x = 0;
  let y = 0;
  let visible = false;
  let escala = 1;
  let zoom = 1; // el zoom de la vista: la herramienta se ve más grande o más chica, como la pintura que deja
  let dx = 1; // hacia dónde va la mano (suavizado como lo hace el motor): la hoja de la espátula va cruzada a esto
  let dy = 0;
  let pendiente = false;
  let tipo = 'mouse';

  function figura() {
    const d = datos;
    const partes = [];
    const forma = d.forma;
    if (nombre === 'cinta') {
      partes.push(...doble('path', { d: 'M-9 0 H9 M0 -9 V9' }));
    } else if (nombre === 'cuentagotas') {
      partes.push(...doble('circle', { r: 7 }), ...doble('path', { d: 'M-12 0 H-9 M9 0 H12 M0 -12 V-9 M0 9 V12' }));
    } else if (forma === 'plano' || forma === 'espatula' || forma === 'alisador') {
      const largo = d.tamano * d.huella;
      const grueso = d.tamano * d.aspecto * d.huella;
      const r = forma === 'plano' ? 1.5 : 2;
      const atributos = { x: -largo / 2, y: -grueso / 2, width: largo, height: grueso, rx: r, ry: r };
      partes.push(el('rect', atributos, 'p-relleno'), ...doble('rect', atributos));
    } else {
      const r = (d.tamano * d.huella) / 2;
      const punteado = forma === 'esponja' || forma === 'spray' || forma === 'secador';
      partes.push(el('circle', { r }, 'p-relleno'), ...doble('circle', { r }, punteado));
    }
    partes.push(el('circle', { r: 1.1 }, 'p-oscuro'));
    grupo.replaceChildren(...partes);
    giro();
  }

  function giro() {
    let grados = 0;
    if (datos.forma === 'plano') grados = (datos.angulo * 180) / Math.PI;
    else if (datos.forma === 'espatula' || datos.forma === 'alisador') grados = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    grupo.setAttribute('transform', `rotate(${grados.toFixed(1)}) scale(${(escala * zoom).toFixed(3)})`);
  }

  function pintar() {
    pendiente = false;
    elemento.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    elemento.classList.toggle('visible', visible);
  }
  function pedir() {
    if (!pendiente) { pendiente = true; requestAnimationFrame(pintar); }
  }

  // La herramienta cambió (o su tamaño): se vuelve a dibujar la figura.
  function refrescar(n = nombre) {
    nombre = n;
    datos = info(n);
    if (datos) figura();
  }

  // La mano se mueve a (cx, cy) (píxeles de la ventana). presion: solo el lápiz la usa (más presión, trazo más ancho).
  function mover(cx, cy, { presion = 1, pulsado = false, tipoPuntero = 'mouse' } = {}) {
    if (!datos) return;
    tipo = tipoPuntero;
    const paso = Math.hypot(cx - x, cy - y);
    if (visible && paso > 0.5) { // la dirección sigue a la mano con la misma suavidad que el motor
      const ux = (cx - x) / paso;
      const uy = (cy - y) / paso;
      const k = 1 - Math.exp(-paso / (datos.tamano * datos.giro));
      let nx = dx + (ux - dx) * k;
      let ny = dy + (uy - dy) * k;
      const l = Math.hypot(nx, ny);
      if (l < 0.1) { nx = ux; ny = uy; } else { nx /= l; ny /= l; }
      dx = nx;
      dy = ny;
    }
    x = cx;
    y = cy;
    const e = tipoPuntero === 'pen' && pulsado ? 0.35 + 0.65 * Math.max(presion, 0.05) : 1;
    if (Math.abs(e - escala) > 0.01 || datos.forma === 'espatula' || datos.forma === 'alisador') { escala = e; giro(); }
    visible = true;
    pedir();
  }

  function ocultar() {
    if (!visible) return;
    visible = false;
    pedir();
  }

  // Lo deja un momento en (cx, cy), por ejemplo mientras se mueve el deslizador de tamaño.
  function mostrarEn(cx, cy) {
    x = cx;
    y = cy;
    visible = true;
    pedir();
  }

  refrescar();
  // El zoom de la vista cambió: el puntero crece o se achica con él (la medida de la herramienta es la del cuadro).
  function fijarZoom(z) {
    if (Math.abs(z - zoom) < 1e-4) return;
    zoom = z;
    if (datos) giro();
  }

  return { refrescar, mover, ocultar, mostrarEn, fijarZoom, esVisible: () => visible, tipo: () => tipo, herramienta: (n) => refrescar(n) };
}
