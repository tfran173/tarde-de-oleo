// Ayuda de trazo: suaviza el temblor de la mano antes de que el pincel pinte.
//
// Usa un filtro "One Euro": cuando la mano va despacio (donde más se nota el temblor) suaviza fuerte,
// y cuando va rápido suaviza menos, para que el pincel no se quede muy atrás.
// Funciona igual con mouse, dedo y lápiz, porque solo mira posición y tiempo.
//
// Ejemplo: con "fuerte", una línea que tiembla un par de píxeles a los lados sale casi recta.

export const NIVELES = {
  apagado: null,
  // minCorte: Hz a velocidad cero (más bajo = más suave). beta: cuánto se abre el filtro al ir rápido.
  suave: { minCorte: 3.5, beta: 0.006, presion: 8 },
  fuerte: { minCorte: 1.2, beta: 0.002, presion: 4 },
};

const CORTE_VELOCIDAD = 4; // Hz con que se suaviza la velocidad medida

// Cuánto pesa el dato nuevo (0..1) para un filtro de corte `hz` y un intervalo `dt` en segundos.
function alfa(hz, dt) {
  const tau = 1 / (2 * Math.PI * hz);
  return 1 / (1 + tau / dt);
}

export function crearEstabilizador() {
  let nivel = 'apagado';
  const estados = new Map(); // id del puntero -> estado del filtro

  // Un paso del filtro: entra el punto crudo `crudo` en el tiempo `t` (ms), sale el punto suave.
  function paso(e, crudo, t) {
    const dt = Math.max(t - e.t, 1) / 1000;
    const vx = (crudo.x - e.crudoX) / dt;
    const vy = (crudo.y - e.crudoY) / dt;
    const av = alfa(CORTE_VELOCIDAD, dt);
    e.vx += (vx - e.vx) * av;
    e.vy += (vy - e.vy) * av;
    const corte = e.cfg.minCorte + e.cfg.beta * Math.hypot(e.vx, e.vy);
    const a = alfa(corte, dt);
    e.x += (crudo.x - e.x) * a;
    e.y += (crudo.y - e.y) * a;
    e.p += (crudo.p - e.p) * alfa(e.cfg.presion, dt);
    e.crudoX = crudo.x;
    e.crudoY = crudo.y;
    e.crudo = crudo;
    e.t = t;
    return { x: e.x, y: e.y, p: e.p };
  }

  return {
    fijarNivel(n) {
      if (n in NIVELES) nivel = n;
    },
    nivel: () => nivel,

    // Al apoyar: el primer punto pasa tal cual.
    empezar(id, pt, t) {
      const cfg = NIVELES[nivel];
      if (cfg) {
        estados.set(id, {
          cfg, t, x: pt.x, y: pt.y, p: pt.p, vx: 0, vy: 0, crudoX: pt.x, crudoY: pt.y, crudo: pt,
        });
      }
      return pt;
    },

    // Cada movimiento: devuelve el punto suavizado (o el mismo punto si la ayuda está apagada).
    mover(id, pt, t) {
      const e = estados.get(id);
      if (!e) return pt;
      if (t <= e.t) { // dos eventos en el mismo instante: se queda el último dato crudo
        e.crudo = pt;
        return { x: e.x, y: e.y, p: e.p };
      }
      return paso(e, pt, t);
    },

    // Si la mano se detiene sin soltar, el pincel va alcanzando al puntero con suavidad.
    // Devuelve un punto nuevo, o null si ya no hay nada que alcanzar.
    relajar(id, t) {
      const e = estados.get(id);
      if (!e || t - e.t < 24) return null;
      if (Math.hypot(e.crudo.x - e.x, e.crudo.y - e.y) < 0.3) return null;
      return paso(e, e.crudo, t);
    },

    // Al soltar: el pincel termina justo donde estaba el puntero. Devuelve los puntos que faltan.
    terminar(id, t) {
      const e = estados.get(id);
      estados.delete(id);
      if (!e) return [];
      const puntos = [];
      let tt = Math.max(t, e.t);
      for (let i = 0; i < 60; i++) {
        tt += 8;
        const sale = paso(e, e.crudo, tt);
        puntos.push(sale);
        if (Math.hypot(e.crudo.x - sale.x, e.crudo.y - sale.y) < 0.4) break;
      }
      puntos.push({ x: e.crudo.x, y: e.crudo.y, p: e.crudo.p });
      return puntos;
    },
  };
}
