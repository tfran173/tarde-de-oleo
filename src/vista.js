// La vista del lienzo: cómo se ve el cuadro en la pantalla (zoom y desplazamiento). El cuadro tiene su propio tamaño (ver
// pintura.js) y no cambia al girar el celular ni al cambiar la ventana: lo que cambia es esto.
//
//  - "Vista completa": el cuadro entero, centrado en la pantalla, con su marco. Es el punto de partida y a lo que se vuelve con
//    «Vista completa», la tecla 0 o un doble toque con dos dedos. Se recalcula sola si la pantalla cambia de tamaño (al girar el
//    celular, por ejemplo), a menos que estés mirando un detalle con zoom: entonces se queda donde estabas.
//  - Zoom: de la vista completa hasta 6 veces el tamaño natural. Se hace con Ctrl + rueda (o pellizcar en el panel táctil), con
//    + y -, con los botones de la mesa o con dos dedos (el pellizco).
//  - Mover: con el botón del medio o el derecho del mouse, o con dos dedos.
//
// Todo es un `transform` de CSS sobre el escenario (el lienzo y las cintas juntos): no se vuelve a dibujar nada. Con zoom la
// imagen se agranda sin más detalle del que ya tiene el cuadro.
//
// Las cuentas: el punto (vx, vy) del cuadro (píxeles CSS del cuadro) queda en el centro del área visible, y `zoom` es cuántos
// píxeles de pantalla mide cada píxel CSS del cuadro.

export const ZOOM_MAXIMO = 6;
const MARGEN_PAN = 56; // cuántos píxeles de pantalla se pueden "tirar" más allá del borde del cuadro al moverlo

export function crearVista({ escena, escenario, alCambiar = () => {} }) {
  let cssAncho = 1;
  let cssAlto = 1;
  let zoom = 1;
  let vx = 0;
  let vy = 0;
  let ajustada = true; // sigue la vista completa (si la pantalla cambia, se vuelve a acomodar sola)
  let area = { x: 0, y: 0, w: 1, h: 1 }; // el área visible, en píxeles de la ventana
  let origen = { x: 0, y: 0 }; // dónde cae (en píxeles de la ventana) la esquina de arriba a la izquierda del cuadro
  let animar = 0;

  function medirArea() {
    const r = escena.getBoundingClientRect();
    const c = getComputedStyle(escena);
    const pi = parseFloat(c.paddingLeft) || 0;
    const pd = parseFloat(c.paddingRight) || 0;
    const ps = parseFloat(c.paddingTop) || 0;
    const pb = parseFloat(c.paddingBottom) || 0;
    area = { x: r.left + pi, y: r.top + ps, w: Math.max(1, r.width - pi - pd), h: Math.max(1, r.height - ps - pb), izq: r.left, arriba: r.top };
  }

  // El zoom de la vista completa: todo el cuadro a la vista (sin agrandarlo más allá de su tamaño natural). Si por un par de píxeles
  // casi cabe a tamaño natural, se deja a 1: un cuadro sin escalar se ve más nítido.
  function zoomCompleto() {
    let f = Math.min(area.w / cssAncho, area.h / cssAlto);
    if (f > 1) f = 1;
    else if (f > 0.985) f = 1;
    return f;
  }

  function limitar() {
    const min = zoomCompleto();
    zoom = Math.min(Math.max(ZOOM_MAXIMO, min), Math.max(min, zoom));
    const m = MARGEN_PAN / zoom;
    const mitadW = area.w / (2 * zoom);
    const mitadH = area.h / (2 * zoom);
    // Si el cuadro cabe a lo ancho (o a lo alto), se queda centrado en ese eje; si no, se puede mover hasta tirar un poco del borde.
    vx = cssAncho <= 2 * mitadW ? cssAncho / 2 : Math.min(Math.max(vx, mitadW - m), cssAncho - mitadW + m);
    vy = cssAlto <= 2 * mitadH ? cssAlto / 2 : Math.min(Math.max(vy, mitadH - m), cssAlto - mitadH + m);
  }

  function aplicar({ suave = false } = {}) {
    limitar();
    const completa = zoomCompleto();
    ajustada = Math.abs(zoom - completa) < 1e-6; // (con el zoom mínimo el cuadro siempre queda centrado)
    let tx = area.x - area.izq + area.w / 2 - vx * zoom;
    let ty = area.y - area.arriba + area.h / 2 - vy * zoom;
    if (Math.abs(zoom - 1) < 1e-6) { tx = Math.round(tx); ty = Math.round(ty); } // a tamaño natural, en píxeles enteros: nítido
    origen = { x: area.izq + tx, y: area.arriba + ty };
    escenario.classList.toggle('suave', suave);
    clearTimeout(animar);
    if (suave) animar = setTimeout(() => escenario.classList.remove('suave'), 260);
    escenario.style.transform = `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${zoom.toFixed(5)})`;
    alCambiar(estado());
  }

  const estado = () => ({ zoom, completa: zoomCompleto(), enVistaCompleta: ajustada });

  // Vista completa: el cuadro entero, centrado.
  function ajustar({ suave = false } = {}) {
    medirArea();
    ajustada = true;
    zoom = zoomCompleto();
    vx = cssAncho / 2;
    vy = cssAlto / 2;
    aplicar({ suave });
  }

  // El cuadro cambió de tamaño (lienzo nuevo, otro cuadro de la galería, deshacer un lienzo nuevo): se ve entero otra vez.
  function ponerLienzo(w, h) {
    cssAncho = Math.max(1, w);
    cssAlto = Math.max(1, h);
    escenario.style.width = `${cssAncho}px`;
    escenario.style.height = `${cssAlto}px`;
    ajustar();
  }

  // Zoom multiplicando por `factor`, sin mover el punto de la ventana (px, py): lo que está bajo el dedo o el puntero se queda ahí.
  function zoomEn(factor, px, py, { suave = false } = {}) {
    medirArea();
    const antes = aCuadro(px, py);
    ajustada = false;
    zoom *= factor;
    limitar();
    // El punto del cuadro (antes.x, antes.y) debe seguir en (px, py): se resuelve el centro de la vista.
    vx = antes.x - (px - (area.x + area.w / 2)) / zoom;
    vy = antes.y - (py - (area.y + area.h / 2)) / zoom;
    aplicar({ suave });
  }

  // Dos dedos: zoom alrededor de (px, py) y además todo se mueve (dx, dy) píxeles de la ventana.
  function zoomYMover(factor, px, py, dx, dy) {
    medirArea();
    const antes = aCuadro(px, py);
    ajustada = false;
    zoom *= factor;
    limitar();
    vx = antes.x - (px + dx - (area.x + area.w / 2)) / zoom;
    vy = antes.y - (py + dy - (area.y + area.h / 2)) / zoom;
    aplicar();
  }

  // Mueve el cuadro (dx, dy) píxeles de la ventana.
  function mover(dx, dy) {
    if (!dx && !dy) return;
    medirArea();
    ajustada = false;
    vx -= dx / zoom;
    vy -= dy / zoom;
    aplicar();
  }

  // Un punto de la ventana (clientX, clientY) → un punto del cuadro (píxeles CSS del cuadro, que es lo que usan los pinceles).
  function aCuadro(cx, cy) {
    return { x: (cx - origen.x) / zoom, y: (cy - origen.y) / zoom };
  }

  // Un pasito de zoom (los botones y las teclas): hacia el centro del área visible.
  function paso(factor) {
    medirArea();
    zoomEn(factor, area.x + area.w / 2, area.y + area.h / 2, { suave: true });
  }

  function alCambiarPantalla() {
    medirArea();
    if (ajustada) ajustar();
    else { // mirando un detalle: se queda mirando lo mismo (sin salirse del cuadro)
      aplicar();
    }
  }
  new ResizeObserver(alCambiarPantalla).observe(escena);
  window.addEventListener('resize', alCambiarPantalla);
  window.addEventListener('orientationchange', () => setTimeout(alCambiarPantalla, 250));
  medirArea();

  return {
    ponerLienzo, ajustar, zoomEn, zoomYMover, mover, aCuadro, paso, estado,
    zoom: () => zoom,
    // El área donde cabe el cuadro (píxeles CSS de la ventana).
    area: () => { medirArea(); return { w: area.w, h: area.h }; },
    contiene: (cx, cy, holgura = 0) => {
      const p = aCuadro(cx, cy);
      const h = holgura / zoom;
      return p.x >= -h && p.y >= -h && p.x <= cssAncho + h && p.y <= cssAlto + h;
    },
  };
}
