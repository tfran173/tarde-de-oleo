// Las cintas de pintor, dibujadas encima del lienzo (un SVG del mismo tamaño que el lienzo, dentro de su escenario; no recibe toques ni sale en el PNG).
//
// Cada cinta es una recta que parte el lienzo en dos: el lado de rayitas está TAPADO (ahí no se pinta) y el otro está libre.
// La tira de cinta va pegada al lado tapado, y la pintura se corta justo en su borde. El motor (pintura.js) guarda las cintas
// y las usa como máscara; aquí solo se dibujan. Una cinta es { x, y, nx, ny }: un punto de la recta y hacia dónde queda lo tapado.

const NS = 'http://www.w3.org/2000/svg';
const LARGO = 6000; // las rectas cruzan todo el lienzo, sea cual sea su tamaño

function el(nombre, atributos = {}, clase = '') {
  const e = document.createElementNS(NS, nombre);
  for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, String(v));
  if (clase) e.setAttribute('class', clase);
  return e;
}

const puntos = (...p) => p.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');

// Si la recta casi es horizontal o vertical (a menos de ~3 grados), se endereza: así un horizonte sale derecho sin esfuerzo.
export function enderezar(x0, y0, x1, y1) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const TOL = Math.tan((3 * Math.PI) / 180);
  if (Math.abs(dy) < Math.abs(dx) * TOL) return [x1, y0];
  if (Math.abs(dx) < Math.abs(dy) * TOL) return [x0, y1];
  return [x1, y1];
}

export function crearCintas({ svg, lienzo, ancho = 16 }) {
  const defs = el('defs');
  defs.innerHTML = `
    <pattern id="cinta-rayas" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="9" height="9" fill="rgba(46,42,38,0.07)" />
      <line x1="0" y1="0" x2="0" y2="9" stroke="rgba(46,42,38,0.13)" stroke-width="3" />
    </pattern>
    <pattern id="cinta-trama" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
      <line x1="0" y1="0" x2="0" y2="5" stroke="rgba(150,120,60,0.28)" stroke-width="0.8" />
    </pattern>`;
  const capa = el('g');
  const vista = el('g'); // la cinta que se está tendiendo ahora (todavía no es parte del cuadro)
  svg.append(defs, capa, vista);

  // El SVG va dentro del mismo escenario que el lienzo (se mueven y se agrandan juntos) y mide lo mismo que el lienzo, en
  // píxeles CSS del cuadro: las coordenadas de las cintas son las del lienzo, con el zoom que tenga.
  function ubicar() {
    const w = lienzo.offsetWidth;
    const h = lienzo.offsetHeight;
    svg.style.width = `${w}px`;
    svg.style.height = `${h}px`;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  }

  function dibujar(c, clase = '') {
    const tx = c.ny; // la recta va en la dirección perpendicular a su normal
    const ty = -c.nx;
    const A = [c.x - tx * LARGO, c.y - ty * LARGO];
    const B = [c.x + tx * LARGO, c.y + ty * LARGO];
    const lado = (k) => [[A[0] + c.nx * k, A[1] + c.ny * k], [B[0] + c.nx * k, B[1] + c.ny * k]];
    const [a0, b0] = lado(0);
    const [a1, b1] = lado(LARGO);
    const [a2, b2] = lado(ancho);
    const [a3, b3] = lado(ancho + 1.6);
    const g = el('g', {}, clase);
    g.append(
      el('polygon', { points: puntos(a0, b0, b1, a1) }, 'velo'),
      el('line', { x1: a3[0], y1: a3[1], x2: b3[0], y2: b3[1] }, 'sombra-tira'), // la sombra de la tira, sin filtros (un filtro sobre un polígono tan largo pesaría en un celular)
      el('polygon', { points: puntos(a0, b0, b2, a2) }, 'tira'),
      el('polygon', { points: puntos(a0, b0, b2, a2), fill: 'url(#cinta-trama)' }),
      el('line', { x1: a0[0], y1: a0[1], x2: b0[0], y2: b0[1] }, 'borde-libre'),
    );
    return g;
  }

  // Dibuja la lista de cintas del cuadro.
  function poner(lista) {
    capa.replaceChildren(...lista.map((c) => dibujar(c)));
  }

  // La cinta que se está tendiendo (con la mano a medio camino). null la quita.
  function previsualizar(x0, y0, x1, y1) {
    if (x0 === null) { vista.replaceChildren(); return; }
    const largo = Math.hypot(x1 - x0, y1 - y0);
    if (largo < 12) { vista.replaceChildren(); return; }
    const dx = (x1 - x0) / largo;
    const dy = (y1 - y0) / largo;
    vista.replaceChildren(dibujar({ x: x0, y: y0, nx: -dy, ny: dx }, 'nueva'));
  }

  ubicar();
  new ResizeObserver(ubicar).observe(lienzo);
  window.addEventListener('resize', ubicar);
  return { poner, previsualizar, ubicar };
}
