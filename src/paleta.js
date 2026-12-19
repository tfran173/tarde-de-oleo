// Paleta de madera: ocho colores base en el borde y una zona de mezcla en el centro.
//
// Cómo se usa: toca o arrastra sobre una bolita de color y el pincel se carga con ella.
// Arrastra por la zona de mezcla para dejar pintura; con otro color encima, se mezclan
// como pintura de verdad (spectral.js). Si pasas el pincel por una mezcla, se la lleva.
//
// Todo va en coordenadas "virtuales" de 400 x 260: así la paleta se ve igual en cualquier tamaño.

import { COLORES, Color, crearMezcla, hexDe, mezclar } from './mezcla.js';

const ANCHO = 400;
const ALTO = 260;
const CELDA = 2.5; // unidades virtuales por celda de la mezcla
const COLUMNAS = ANCHO / CELDA;
const FILAS = ALTO / CELDA;
const RADIO_BOLA = 19;

// Dónde va cada bolita de color (unidades virtuales), en el mismo orden que COLORES.
const POSICIONES = [
  [78, 104], [122, 66], [180, 50], [240, 48], [296, 60], [337, 94], [355, 142], [346, 190],
  [300, 217], [248, 221],
];

// Tamaño de la huella de cada pincel sobre la mezcla (unidades virtuales).
const RADIO_MEZCLA = { fino: 6, redondo: 16, plano: 22, grande: 34, seco: 16, espatula: 26, alisador: 26, esponja: 18, spray: 24, borrador: 20, secador: 30, cuentagotas: 5, cinta: 5 };

// Contorno de la paleta (un riñón); con `conHueco` se le agrega el agujero para el pulgar.
function formaPaleta(conHueco) {
  const f = new Path2D();
  f.moveTo(70, 62);
  f.bezierCurveTo(105, 22, 215, 6, 300, 26);
  f.bezierCurveTo(365, 42, 396, 94, 388, 148);
  f.bezierCurveTo(380, 202, 322, 246, 248, 248);
  f.bezierCurveTo(190, 250, 152, 226, 120, 214);
  f.bezierCurveTo(92, 206, 62, 216, 40, 190);
  f.bezierCurveTo(12, 158, 14, 104, 70, 62);
  f.closePath();
  if (conHueco) {
    f.moveTo(HUECO.x + HUECO.r, HUECO.y);
    f.arc(HUECO.x, HUECO.y, HUECO.r, 0, Math.PI * 2, true);
  }
  return f;
}
const HUECO = { x: 84, y: 184, r: 17 };

function aRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function tono(hex, k) {
  // k > 0 aclara hacia blanco, k < 0 oscurece hacia negro
  const [r, g, b] = aRgb(hex).map((v) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)));
  return `rgb(${r},${g},${b})`;
}

// Qué voz usa cada herramienta al pasar por la paleta (sonido.js). null = esa herramienta no hace nada ahí, así que no suena.
const VOZ_EN_PALETA = { borrador: 'borrador', secador: 'secador', cuentagotas: null, alisador: null, cinta: null };

// `sonido` (opcional): { empezar(id, voz), mover(id, punto, espesor), terminar(id), gota() }. La paleta no sabe de audio:
// solo avisa qué voz toca, dónde va la mano y cuánta pintura hay debajo (0 madera, 1 pintura gruesa).
export function crearPaleta(canvas, botones, { alCargar, alCambiar, pincel = () => 'redondo', colorInicial = 'ocre', sonido = null } = {}) {
  const ctx = canvas.getContext('2d');
  const mezcla = crearMezcla(COLUMNAS, FILAS);

  // Color y carga del pincel (la fuente de verdad del color es esta paleta).
  const base = COLORES.find((c) => c.id === colorInicial) ?? COLORES[0];
  const brocha = { color: new Color(base.hex), carga: 1 };
  let bolaElegida = COLORES.indexOf(base); // bolita con la que se cargó (se apaga al mezclar)

  // Qué celdas son parte de la paleta (dentro del contorno, sin el hueco ni las bolitas).
  const valida = new Uint8Array(COLUMNAS * FILAS);
  {
    const lienzo = document.createElement('canvas').getContext('2d');
    const forma = formaPaleta(false);
    for (let y = 0; y < FILAS; y++) {
      for (let x = 0; x < COLUMNAS; x++) {
        const px = (x + 0.5) * CELDA;
        const py = (y + 0.5) * CELDA;
        let ok = lienzo.isPointInPath(forma, px, py);
        // un margen: que la pintura no llegue al mismo borde de la madera
        for (const [dx, dy] of [[-7, 0], [7, 0], [0, -7], [0, 7]]) ok = ok && lienzo.isPointInPath(forma, px + dx, py + dy);
        if (Math.hypot(px - HUECO.x, py - HUECO.y) < HUECO.r + 12) ok = false;
        for (const [bx, by] of POSICIONES) if (Math.hypot(px - bx, py - by) < RADIO_BOLA + 3) ok = false;
        valida[y * COLUMNAS + x] = ok ? 1 : 0;
      }
    }
  }
  const esValida = (x, y) => valida[y * COLUMNAS + x] === 1;

  // ---- Dibujo ----
  let escala = 1; // píxeles de pantalla por unidad virtual
  let madera = null; // la madera ya dibujada (se rehace solo al cambiar de tamaño)
  const capaMezcla = document.createElement('canvas');
  capaMezcla.width = COLUMNAS;
  capaMezcla.height = FILAS;
  const ctxMezcla = capaMezcla.getContext('2d');
  const imagen = ctxMezcla.createImageData(COLUMNAS, FILAS);
  let puntero = null; // dónde está el puntero (virtual), para dibujar la huella
  let sucio = true;
  let pendiente = false;

  function pedirDibujo() {
    sucio = true;
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(() => {
      pendiente = false;
      if (sucio) dibujar();
    });
  }

  function dibujarMadera(w, h, dpr) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    g.scale(escala * dpr, escala * dpr);
    // contorno con el hueco del pulgar (regla par-impar)
    const forma = formaPaleta(true);

    g.save();
    g.clip(forma, 'evenodd');
    // arce: color base con un degradado suave
    const fondo = g.createLinearGradient(0, 0, ANCHO, ALTO);
    fondo.addColorStop(0, '#D3B28A');
    fondo.addColorStop(0.55, '#C9A57B');
    fondo.addColorStop(1, '#BC9569');
    g.fillStyle = fondo;
    g.fillRect(0, 0, ANCHO, ALTO);
    // vetas: líneas finas que ondulan, siempre las mismas (azar con semilla fija)
    let s = 7;
    const azar = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 70; i++) {
      const y0 = azar() * ALTO;
      const oscura = azar() < 0.65;
      g.strokeStyle = oscura ? `rgba(120, 84, 48, ${0.05 + azar() * 0.13})` : `rgba(245, 232, 208, ${0.05 + azar() * 0.1})`;
      g.lineWidth = 0.5 + azar() * 1.6;
      g.beginPath();
      const a1 = (azar() - 0.5) * 24;
      const a2 = (azar() - 0.5) * 24;
      g.moveTo(-10, y0);
      g.bezierCurveTo(ANCHO * 0.3, y0 + a1, ANCHO * 0.65, y0 + a2, ANCHO + 10, y0 + (a1 + a2) * 0.4);
      g.stroke();
    }
    // brillo de barniz arriba a la izquierda
    const brillo = g.createRadialGradient(120, 40, 10, 120, 40, 260);
    brillo.addColorStop(0, 'rgba(255, 244, 224, 0.28)');
    brillo.addColorStop(1, 'rgba(255, 244, 224, 0)');
    g.fillStyle = brillo;
    g.fillRect(0, 0, ANCHO, ALTO);
    g.restore();
    // canto: borde oscuro por fuera y claro por dentro, para que se vea gruesa
    g.save();
    g.clip(forma, 'evenodd');
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(92, 62, 34, 0.55)';
    g.lineWidth = 5;
    g.stroke(forma);
    g.strokeStyle = 'rgba(255, 240, 214, 0.55)';
    g.lineWidth = 1.4;
    g.translate(-0.8, -1);
    g.stroke(forma);
    g.restore();
    return c;
  }

  function dibujarBola(g, x, y, hex, k, i) {
    const r = RADIO_BOLA;
    g.save();
    g.translate(x, y);
    // sombra
    g.shadowColor = 'rgba(52, 34, 16, 0.5)';
    g.shadowBlur = 5 * escala;
    g.shadowOffsetY = 2.5 * escala;
    // cuerpo: círculo con borde algo irregular (cada bolita distinta)
    g.beginPath();
    const lados = 14;
    for (let j = 0; j <= lados; j++) {
      const ang = (j / lados) * Math.PI * 2;
      const rr = r * (0.95 + 0.07 * Math.sin(ang * 3 + i * 1.7) + 0.04 * Math.sin(ang * 5 + i));
      const px = Math.cos(ang) * rr * 1.04;
      const py = Math.sin(ang) * rr * 0.9;
      if (j === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    const grad = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.1);
    grad.addColorStop(0, tono(hex, 0.38));
    grad.addColorStop(0.45, hex);
    grad.addColorStop(1, tono(hex, -0.32));
    g.fillStyle = grad;
    g.fill();
    g.shadowColor = 'transparent';
    // brillo húmedo
    g.rotate(-0.5);
    g.beginPath();
    g.ellipse(-r * 0.22, -r * 0.5, r * 0.34, r * 0.13, 0, 0, Math.PI * 2);
    g.fillStyle = 'rgba(255, 255, 255, 0.5)';
    g.fill();
    g.restore();
    if (k) {
      // aro de la bolita con la que está cargado el pincel
      g.save();
      g.beginPath();
      g.arc(x, y, r + 5, 0, Math.PI * 2);
      g.strokeStyle = '#F5EFE6';
      g.lineWidth = 2.2;
      g.stroke();
      g.strokeStyle = '#C47A5A';
      g.lineWidth = 1;
      g.stroke();
      g.restore();
    }
  }

  // La mezcla se pasa a una imagen chica; al estirarla queda suave, como pintura blanda.
  function actualizarMezcla() {
    const d = imagen.data;
    const { colores, cantidad } = mezcla;
    for (let y = 0; y < FILAS; y++) {
      for (let x = 0; x < COLUMNAS; x++) {
        const i = y * COLUMNAS + x;
        const o = i * 4;
        const a = cantidad[i];
        if (a < 0.04 || !colores[i]) {
          d[o + 3] = 0;
          continue;
        }
        const c = colores[i].sRGB;
        // relieve: la luz viene de arriba a la izquierda
        const aa = x > 0 && y > 0 ? cantidad[i - COLUMNAS - 1] : a;
        const bb = x < COLUMNAS - 1 && y < FILAS - 1 ? cantidad[i + COLUMNAS + 1] : a;
        const luz = (aa - bb) * 70 + a * 14 - 8;
        d[o] = Math.max(0, Math.min(255, c[0] + luz));
        d[o + 1] = Math.max(0, Math.min(255, c[1] + luz));
        d[o + 2] = Math.max(0, Math.min(255, c[2] + luz));
        const t = Math.min(1, Math.max(0, (a - 0.04) / 0.14));
        d[o + 3] = t * t * (3 - 2 * t) * 255;
      }
    }
    ctxMezcla.putImageData(imagen, 0, 0);
  }

  function dibujar() {
    sucio = false;
    const dpr = canvas.width / (ANCHO * escala);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (madera) ctx.drawImage(madera, 0, 0);

    ctx.save();
    ctx.scale(escala * dpr, escala * dpr);
    // pintura de la mezcla, con una sombrita para que se vea gruesa
    actualizarMezcla();
    ctx.save();
    ctx.shadowColor = 'rgba(60, 38, 18, 0.45)';
    ctx.shadowBlur = 3 * escala * dpr;
    ctx.shadowOffsetY = 1.5 * escala * dpr;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(capaMezcla, 0, 0, ANCHO, ALTO);
    ctx.restore();

    COLORES.forEach((c, i) => dibujarBola(ctx, POSICIONES[i][0], POSICIONES[i][1], c.hex, i === bolaElegida, i));

    // huella del pincel bajo el puntero
    if (puntero) {
      const r = RADIO_MEZCLA[pincel()];
      ctx.beginPath();
      ctx.arc(puntero.x, puntero.y, r, 0, Math.PI * 2);
      ctx.fillStyle = hexDe(brocha.color) + '55';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(245, 239, 230, 0.9)';
      ctx.stroke();
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = 'rgba(46, 42, 38, 0.7)';
      ctx.beginPath();
      ctx.arc(puntero.x, puntero.y, r + 1.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function ajustarTamano() {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    escala = r.width / ANCHO;
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round((r.width * ALTO / ANCHO) * dpr);
    madera = dibujarMadera(canvas.width, canvas.height, dpr);
    pedirDibujo();
  }
  new ResizeObserver(ajustarTamano).observe(canvas);

  // ---- Entrada ----

  function aVirtual(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * ANCHO, y: ((e.clientY - r.top) / r.height) * ALTO };
  }

  // Bolita bajo el puntero (con un poco de margen, para el dedo).
  function bolaEn(p) {
    let mejor = -1;
    let dMejor = RADIO_BOLA * 1.55;
    POSICIONES.forEach(([x, y], i) => {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < dMejor) { dMejor = d; mejor = i; }
    });
    return mejor;
  }

  function avisar() {
    alCargar?.(hexDe(brocha.color), brocha.carga);
  }

  // Toque o paso sobre una bolita: el pincel se carga con ese color.
  function cargarDeBola(i, primera) {
    const bola = new Color(COLORES[i].hex);
    // Al tocar una bolita el pincel se carga limpio con ese color; si solo pasas por encima
    // arrastrando desde otro lado, se tiñe poco a poco (como mojar el pincel sin limpiarlo).
    brocha.color = primera ? bola : mezclar(brocha.color, 0.65, bola, 0.35);
    brocha.carga = 1;
    bolaElegida = i;
    avisar();
    alCambiar?.();
  }

  let arrastre = null; // { id, ultimo: {x, y}, resto, voz }

  const vozDe = (h) => (h in VOZ_EN_PALETA ? VOZ_EN_PALETA[h] : 'mezcla');
  // Cuánta pintura hay bajo la herramienta en el punto p (virtual). Sobre una bolita de color, pintura fresca y gruesa.
  function espesorEn(p, herramienta) {
    if (bolaEn(p) >= 0) return 0.85;
    return mezcla.espesor(p.x / CELDA, p.y / CELDA, RADIO_MEZCLA[herramienta] / CELDA, esValida);
  }

  function estampar(p, dir, primera) {
    const herramienta = pincel();
    const radio = RADIO_MEZCLA[herramienta] / CELDA;
    const cx = p.x / CELDA;
    const cy = p.y / CELDA;
    // El borrador y el secador solo trabajan la mezcla: no cargan color de las bolitas.
    if (herramienta === 'borrador') {
      mezcla.borrar(cx, cy, radio, esValida);
      return;
    }
    if (herramienta === 'secador') {
      mezcla.soplar(cx, cy, radio, esValida);
      return;
    }
    // El cuentagotas carga el pincel con lo que toca: una bolita o el color de la mezcla (si ahí hay pintura).
    if (herramienta === 'cuentagotas') {
      const bola = bolaEn(p);
      if (bola >= 0) { cargarDeBola(bola, true); sonido?.gota?.(); return; }
      const muestra = mezcla.muestrear(cx, cy, radio, esValida);
      if (muestra) {
        brocha.color = muestra.color;
        brocha.carga = 1;
        bolaElegida = -1;
        avisar();
        alCambiar?.();
        sonido?.gota?.();
      }
      return;
    }
    const bola = bolaEn(p);
    if (bola >= 0) {
      cargarDeBola(bola, primera);
      return;
    }
    // El alisador solo baja relieve (no mueve color) y la cinta no pinta: sobre la mezcla no hacen nada.
    if (herramienta === 'alisador' || herramienta === 'cinta') return;
    if (herramienta === 'espatula') {
      mezcla.espatular(cx, cy, radio, dir.x, dir.y, esValida);
    } else {
      const antes = brocha.color;
      const nuevo = mezcla.pasarPincel(cx, cy, radio, brocha, esValida);
      brocha.color = nuevo.color;
      brocha.carga = nuevo.carga;
      if (nuevo.color !== antes) bolaElegida = -1; // ya no es un color puro
      avisar();
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (arrastre) return;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* puntero ya terminado */ }
    const p = aVirtual(e);
    const herramienta = pincel();
    arrastre = { id: e.pointerId, ultimo: p, resto: 0, dir: { x: 1, y: 0 }, voz: vozDe(herramienta), herramienta };
    puntero = p;
    const espesor0 = arrastre.voz ? espesorEn(p, herramienta) : 0; // la pintura que había antes de este toque
    estampar(p, arrastre.dir, true);
    if (arrastre.voz) {
      sonido?.empezar?.(`paleta-${e.pointerId}`, arrastre.voz);
      sonido?.mover?.(`paleta-${e.pointerId}`, { x: e.clientX, y: e.clientY, p: tocar(e) }, espesor0);
    }
    pedirDibujo();
    e.preventDefault();
  });

  canvas.addEventListener('pointermove', (e) => {
    const eventos = arrastre && e.pointerId === arrastre.id ? (e.getCoalescedEvents?.() ?? []) : [];
    const lista = eventos.length ? eventos : [e];
    for (const ev of lista) {
      const p = aVirtual(ev);
      puntero = p;
      if (!arrastre || e.pointerId !== arrastre.id) continue;
      const dx = p.x - arrastre.ultimo.x;
      const dy = p.y - arrastre.ultimo.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0) continue;
      arrastre.dir = { x: dx / dist, y: dy / dist };
      // una huella cada pocas unidades: sin huecos en el trazo
      const paso = 3;
      let t = paso - arrastre.resto;
      while (t <= dist) {
        estampar({ x: arrastre.ultimo.x + arrastre.dir.x * t, y: arrastre.ultimo.y + arrastre.dir.y * t }, arrastre.dir, false);
        t += paso;
      }
      arrastre.resto = dist - (t - paso);
      arrastre.ultimo = p;
    }
    if (arrastre && e.pointerId === arrastre.id && arrastre.voz) {
      sonido?.mover?.(`paleta-${e.pointerId}`, { x: e.clientX, y: e.clientY, p: tocar(e) }, espesorEn(arrastre.ultimo, arrastre.herramienta));
    }
    pedirDibujo();
    if (arrastre) e.preventDefault();
  });

  // Presión del lápiz (el mouse y el dedo valen 1).
  const tocar = (e) => (e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 1);

  function soltar(e) {
    if (arrastre && e.pointerId === arrastre.id) {
      if (arrastre.voz) sonido?.terminar?.(`paleta-${e.pointerId}`);
      arrastre = null;
    }
    if (e.pointerType !== 'mouse') puntero = null;
    pedirDibujo();
    alCambiar?.(); // la mezcla pudo cambiar: el guardado automático lo anota
  }
  canvas.addEventListener('pointerup', soltar);
  canvas.addEventListener('pointercancel', soltar);
  canvas.addEventListener('pointerleave', (e) => {
    if (!arrastre) { puntero = null; pedirDibujo(); }
    void e;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Teclado y lectores de pantalla: un botón invisible sobre cada bolita.
  botones.forEach((b, i) => {
    b.style.left = `${(POSICIONES[i][0] / ANCHO) * 100}%`;
    b.style.top = `${(POSICIONES[i][1] / ALTO) * 100}%`;
    b.addEventListener('click', () => {
      cargarDeBola(i, true);
      pedirDibujo();
    });
  });

  function limpiar() {
    mezcla.vaciar();
    pedirDibujo();
    alCambiar?.();
  }

  // Estado para el guardado automático: la zona de mezcla (color y cantidad por celda) y el pincel cargado.
  function estado() {
    const n = COLUMNAS * FILAS;
    const rgb = new Uint8Array(n * 3);
    const cantidad = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      if (mezcla.cantidad[i] < 0.03 || !mezcla.colores[i]) continue;
      const c = mezcla.colores[i].sRGB;
      rgb[i * 3] = Math.round(c[0]);
      rgb[i * 3 + 1] = Math.round(c[1]);
      rgb[i * 3 + 2] = Math.round(c[2]);
      cantidad[i] = Math.max(1, Math.round(mezcla.cantidad[i] * 255));
    }
    return { columnas: COLUMNAS, filas: FILAS, rgb, cantidad, brocha: { hex: hexDe(brocha.color), carga: brocha.carga }, bola: bolaElegida };
  }

  function cargarEstado(e) {
    if (!e || e.columnas !== COLUMNAS || e.filas !== FILAS) return false;
    mezcla.vaciar();
    for (let i = 0; i < COLUMNAS * FILAS; i++) {
      if (!e.cantidad[i]) continue;
      mezcla.colores[i] = new Color([e.rgb[i * 3], e.rgb[i * 3 + 1], e.rgb[i * 3 + 2]]);
      mezcla.cantidad[i] = e.cantidad[i] / 255;
    }
    if (e.brocha?.hex) {
      brocha.color = new Color(e.brocha.hex);
      brocha.carga = Math.max(0, Math.min(1, e.brocha.carga ?? 1));
    }
    bolaElegida = Number.isInteger(e.bola) && e.bola < COLORES.length ? e.bola : -1;
    avisar();
    pedirDibujo();
    return true;
  }

  // El lienzo avisa cuando el pincel se va secando (para que la paleta lo sepa).
  function fijarCarga(carga) {
    brocha.carga = carga;
  }

  // Un color de afuera (el cuentagotas del lienzo): el pincel se carga limpio con ese color.
  function fijarColor(hex) {
    brocha.color = new Color(hex);
    brocha.carga = 1;
    bolaElegida = -1;
    avisar();
    pedirDibujo();
    alCambiar?.();
  }

  return {
    limpiar,
    fijarCarga,
    fijarColor,
    cargarInicial: avisar,
    estado,
    cargarEstado,
    color: () => hexDe(brocha.color),
    // Solo para pruebas: el color de la zona de mezcla bajo un punto virtual.
    _mezcla: mezcla,
  };
}
