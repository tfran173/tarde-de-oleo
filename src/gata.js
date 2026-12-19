// La gata dormilona: elige el pelaje, se queda quieta mientras pintas y, de vez en cuando, hace algo tranquilo
// (mueve una oreja, agita la punta de la cola o se estira). La respiración es pura animación CSS (transform).
//
// Tres cosas más:
//  - Si le das un clic o un toque, se estira y vuelve a acostarse (el toque no llega al lienzo ni abre la mesa).
//  - Muy de vez en cuando se levanta, camina por el borde de abajo y vuelve a su cojín a dormir. Solo lo hace si no
//    estás pintando (ni acabas de pintar), con la mesa cerrada y la pestaña a la vista.
//  - Para no molestar al pincel en el celular: mientras hay un trazo en marcha, todas sus animaciones se pausan
//    (clase "quieta"), se aclara y no se programa nada nuevo; al soltar, vuelve despacio.

const ACCIONES = ['oreja', 'cola', 'estira'];
const ESPERA = [7000, 17000]; // ms entre una acción y la siguiente

const PASEO = {
  primero: [50000, 110000], // ms hasta el primer paseo después de abrir la app
  despues: [150000, 330000], // ms entre un paseo y el siguiente
  reintento: 7000, // si no es buen momento (pintando, mesa abierta...), se vuelve a mirar cada tanto
  calma: 6000, // ms sin pintar antes de que ella se atreva a levantarse
  velocidad: 62, // px por segundo
  levantarse: 0.8, // s de pie en el cojín antes de salir
  mirar: 1.6, // s que se queda parada en el punto más lejano
  acostarse: 1.0, // s que tarda en volver a echarse al llegar
  distancia: [140, 520], // px mínimos y máximos que se aleja del cojín
};

export function crearGata(el, { paseo = null, puedePasear = () => true, mesaViva = () => false, alTocar = () => {} } = {}) {
  const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)');
  let pintando = false;
  let temporizador = 0;
  let ultima = '';
  let tAcariciada = 0;
  let ultimoTrazo = -Infinity; // cuándo soltaste el pincel por última vez (para no pasear justo después)

  // ---- Acciones tranquilas en su cojín ----

  function programar() {
    clearTimeout(temporizador);
    if (sinMovimiento.matches) return;
    temporizador = setTimeout(actuar, ESPERA[0] + Math.random() * (ESPERA[1] - ESPERA[0]));
  }

  function hacer(accion) {
    ultima = accion;
    el.classList.remove(...ACCIONES);
    void el.getBoundingClientRect(); // para que la misma acción pueda repetirse
    el.classList.add(accion);
  }

  function actuar() {
    // Con un trazo en marcha, con la pestaña escondida o si se fue de paseo no se hace nada: se vuelve a intentar al soltar.
    if (pintando || document.hidden || paseando) return;
    const opciones = ACCIONES.filter((a) => a !== ultima);
    hacer(opciones[Math.floor(Math.random() * opciones.length)]);
    programar();
  }

  // Las acciones son animaciones de una sola vez: al terminar se quita la clase.
  el.addEventListener('animationend', (e) => {
    if (e.animationName.startsWith('gata-') && e.animationName !== 'gata-respirar' && e.animationName !== 'gata-zzz') {
      el.classList.remove(...ACCIONES);
    }
  });

  // Un clic o un toque sobre su dibujo: se estira y vuelve a acostarse. (Solo el dibujo recibe el toque: ver style.css.)
  el.addEventListener('click', () => {
    if (pintando) return;
    alTocar(); // el ronroneo sube un rato aunque ya se esté estirando o paseando
    el.classList.add('acariciada');
    clearTimeout(tAcariciada);
    tAcariciada = setTimeout(() => el.classList.remove('acariciada'), 4500);
    if (paseando || el.classList.contains('estira')) return;
    hacer('estira');
    programar(); // lo que viene después de estirarse, tranquilo
  });

  // ---- Paseo por el borde de abajo ----

  let paseando = null; // el paseo en marcha (o null)
  let temporizadorPaseo = 0;
  let cuadro = 0;

  function programarPaseo(primero = false) {
    clearTimeout(temporizadorPaseo);
    if (!paseo || sinMovimiento.matches) return;
    const [a, b] = primero ? PASEO.primero : PASEO.despues;
    temporizadorPaseo = setTimeout(intentarPaseo, a + Math.random() * (b - a));
  }

  function buenMomento() {
    return !pintando && !document.hidden && !paseando && !sinMovimiento.matches && !mesaViva() && puedePasear() &&
      performance.now() - ultimoTrazo > PASEO.calma;
  }

  function intentarPaseo() {
    if (!buenMomento()) {
      temporizadorPaseo = setTimeout(intentarPaseo, PASEO.reintento); // espera sin molestar
      return;
    }
    iniciarPaseo();
  }

  // escala: solo para las pruebas (1 = a ritmo normal; 4 = cuatro veces más rápido).
  function iniciarPaseo({ escala = 1 } = {}) {
    if (!paseo || paseando) return false;
    const r = el.getBoundingClientRect();
    paseo.classList.add('activa');
    const w = paseo.offsetWidth;
    const vw = document.documentElement.clientWidth;
    const x0 = r.left + (r.width - w) / 2; // sale desde el cojín
    const margen = 10;
    const salas = { izq: x0 - margen, der: vw - (x0 + w) - margen };
    const minimo = PASEO.distancia[0];
    const posibles = Object.entries(salas).filter(([, sala]) => sala >= minimo);
    if (!posibles.length) {
      paseo.classList.remove('activa');
      programarPaseo();
      return false;
    }
    // Elige un lado con más probabilidad donde hay más sitio.
    let azar = Math.random() * posibles.reduce((t, [, sala]) => t + sala, 0);
    let lado = posibles[0];
    for (const p of posibles) { azar -= p[1]; if (azar <= 0) { lado = p; break; } }
    const dir = lado[0] === 'izq' ? -1 : 1;
    const alcance = Math.min(lado[1], PASEO.distancia[1]);
    const recorrido = minimo + Math.random() * Math.max(0, alcance - minimo);

    paseando = { fase: 'levanta', t: 0, x: x0, x0, dir, recorrido, w, escala, ultimo: 0 };
    el.classList.remove(...ACCIONES);
    el.classList.add('despierta'); // la dormida se desvanece y el cojín queda vacío
    mostrar();
    void paseo.getBoundingClientRect();
    paseo.classList.add('visible');
    paseo.classList.toggle('quieta', pintando);
    if (!pintando) cuadro = requestAnimationFrame(avanzar);
    return true;
  }

  // Pone al día la posición y hacia dónde mira (el dibujo mira a la izquierda; a la derecha se voltea).
  function mostrar() {
    const p = paseando;
    paseo.style.transform = `translate3d(${p.x.toFixed(1)}px, 0, 0)`;
    paseo.firstElementChild.style.transform = p.dir > 0 ? 'scaleX(-1)' : '';
  }

  function avanzar(ahora) {
    const p = paseando;
    if (!p) return;
    if (mesaViva()) { terminarPaseo(true); return; } // la mesa sube: se vuelve a su cojín sin hacer ruido
    const dt = p.ultimo ? Math.min(0.05, (ahora - p.ultimo) / 1000) * p.escala : 0;
    p.ultimo = ahora;
    p.t += dt;
    if (p.fase === 'levanta') {
      if (p.t >= PASEO.levantarse) fase('ida');
    } else if (p.fase === 'ida') {
      p.x += p.dir * PASEO.velocidad * dt;
      if ((p.x - p.x0) * p.dir >= p.recorrido) fase('mira');
    } else if (p.fase === 'mira') {
      if (p.t >= PASEO.mirar) { p.dir = -p.dir; fase('vuelta'); }
    } else if (p.fase === 'vuelta') {
      p.x += p.dir * PASEO.velocidad * dt;
      if ((p.x0 - p.x) * p.dir <= 0) { p.x = p.x0; fase('llega'); }
    } else if (p.fase === 'llega') {
      if (p.t >= PASEO.acostarse) { terminarPaseo(false); return; }
    }
    mostrar();
    cuadro = requestAnimationFrame(avanzar);
  }

  function fase(nombre) {
    paseando.fase = nombre;
    paseando.t = 0;
    paseo.classList.toggle('camina', nombre === 'ida' || nombre === 'vuelta');
    if (nombre === 'llega') {
      // Llegó al cojín: se echa. La dormida vuelve a verse mientras la que camina se desvanece.
      el.classList.remove('despierta');
      paseo.classList.remove('visible');
    }
  }

  function terminarPaseo(deGolpe) {
    cancelAnimationFrame(cuadro);
    paseando = null;
    el.classList.remove('despierta');
    paseo.classList.remove('visible', 'camina', 'quieta');
    const cerrar = () => { if (!paseando) paseo.classList.remove('activa'); };
    if (deGolpe) cerrar(); else setTimeout(cerrar, 600);
    programarPaseo();
    programar();
  }

  window.addEventListener('resize', () => { if (paseando) terminarPaseo(true); }); // el cojín cambió de sitio

  // ---- Arranque ----

  document.addEventListener('visibilitychange', () => { if (!document.hidden && !pintando) programar(); });
  sinMovimiento.addEventListener?.('change', () => {
    if (sinMovimiento.matches && paseando) terminarPaseo(true);
    programar();
    programarPaseo(true);
  });
  programar();
  programarPaseo(true);

  return {
    fijarPelaje(nombre) {
      el.dataset.pelaje = nombre;
      if (paseo) paseo.dataset.pelaje = nombre;
    },
    fijarRonroneo(si) { el.classList.toggle('ronronea', si); },
    // true mientras hay un trazo: la gata se queda quieta y se aclara para no tapar lo que pintas.
    pintando(si) {
      if (si === pintando) return;
      pintando = si;
      if (!si) ultimoTrazo = performance.now();
      el.classList.toggle('quieta', si);
      if (paseando) {
        paseo.classList.toggle('quieta', si);
        if (si) cancelAnimationFrame(cuadro);
        else { paseando.ultimo = 0; cuadro = requestAnimationFrame(avanzar); } // sigue donde se quedó
      }
      if (si) clearTimeout(temporizador); else programar();
    },
    // Para las pruebas: sale de paseo ahora mismo (si se puede) y dice en qué anda.
    pasear: (opciones) => iniciarPaseo(opciones),
    estado: () => (paseando ? { fase: paseando.fase, x: paseando.x, dir: paseando.dir } : null),
  };
}
