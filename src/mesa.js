// La mesa de trabajo: un panel que sube desde abajo del lienzo.
//
// - En PC se abre y se cierra con la barra espaciadora (la rueda del mouse ya no la mueve: cambia el tamaño de la herramienta;
//   ver main.js). Escape también la cierra.
// - En el celular el dedo pinta, así que hay una pestañita abajo: se toca (abre o cierra) o se arrastra
//   (el panel sigue al dedo y, al soltar, se acomoda según hacia dónde ibas). En PC también se puede hacer clic en la pestaña.
// - Con el teclado: la pestaña es un botón, y Escape cierra la mesa.
//
// El lienzo no se mueve ni cambia de tamaño (si no, se recortaría lo pintado): la mesa lo tapa desde abajo y
// deja una franja de lienzo arriba para comparar colores.

const VELOCIDAD_SOLTAR = 0.0012; // fracción de mesa por ms: más rápido que esto decide el sentido al soltar

export function crearMesa({ mesa, pestana, interior, ocupado = () => false, alCambiar = () => {} }) {
  let t = 0; // 0 = mesa escondida, 1 = mesa abierta
  let abierta = false;

  const limitar = (v) => Math.min(1, Math.max(0, v));

  function pintar(v, animar) {
    t = limitar(v);
    mesa.classList.toggle('moviendo', !animar);
    mesa.style.setProperty('--t', t.toFixed(3));
    mesa.style.transform = `translateY(${((1 - t) * 100).toFixed(2)}%)`;
  }

  function fijar(valor, { enfocar = true } = {}) {
    const quiere = valor >= 0.5;
    pintar(quiere ? 1 : 0, true);
    if (quiere === abierta) return;
    abierta = quiere;
    mesa.classList.toggle('abierta', abierta);
    interior.inert = !abierta; // escondida, el teclado no llega a lo que no se ve
    pestana.setAttribute('aria-expanded', String(abierta));
    const texto = abierta ? 'Cerrar la mesa de trabajo' : 'Abrir la mesa de trabajo';
    pestana.setAttribute('aria-label', texto);
    pestana.title = `${texto} (en PC, barra espaciadora)`;
    if (!abierta && enfocar && interior.contains(document.activeElement)) pestana.focus({ preventScroll: true });
    alCambiar(abierta);
  }

  // ---- Pestaña: toque o arrastre ----

  let arrastre = null;

  pestana.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    arrastre = { id: e.pointerId, y0: e.clientY, t0: t, mueve: false, muestras: [{ t, ms: e.timeStamp }] };
    try { pestana.setPointerCapture(e.pointerId); } catch { /* sin captura también funciona */ }
  });

  pestana.addEventListener('pointermove', (e) => {
    if (!arrastre || e.pointerId !== arrastre.id) return;
    const dy = arrastre.y0 - e.clientY; // arriba = abrir
    if (!arrastre.mueve && Math.abs(dy) < 6) return; // un toque tembloroso no cuenta como arrastre
    arrastre.mueve = true;
    pintar(arrastre.t0 + dy / Math.max(1, mesa.offsetHeight), false);
    arrastre.muestras.push({ t, ms: e.timeStamp });
    if (arrastre.muestras.length > 6) arrastre.muestras.shift();
  });

  function soltar(e) {
    if (!arrastre || e.pointerId !== arrastre.id) return;
    const { mueve, muestras } = arrastre;
    arrastre = null;
    if (e.type === 'pointercancel') { // el sistema cortó el gesto: se queda donde estaba más cerca
      if (mueve) fijar(t);
      return;
    }
    if (!mueve) {
      fijar(abierta ? 0 : 1);
      return;
    }
    // Hacia dónde iba y a qué velocidad: un gesto rápido decide solo, uno lento decide por dónde quedó.
    const a = muestras[0];
    const b = muestras[muestras.length - 1];
    const v = b.ms > a.ms ? (b.t - a.t) / (b.ms - a.ms) : 0;
    fijar(Math.abs(v) > VELOCIDAD_SOLTAR ? (v > 0 ? 1 : 0) : t);
  }
  pestana.addEventListener('pointerup', soltar);
  pestana.addEventListener('pointercancel', soltar);

  // Teclado (Enter o espacio): el clic sin puntero. El clic de mouse y dedo ya lo resolvió pointerup.
  pestana.addEventListener('click', (e) => {
    if (e.detail === 0) fijar(abierta ? 0 : 1);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && abierta && !ocupado()) fijar(0);
  });

  pintar(0, false);
  requestAnimationFrame(() => mesa.classList.remove('moviendo')); // desde aquí los cambios se animan

  return {
    abrir: () => fijar(1),
    cerrar: () => fijar(0),
    alternar: () => fijar(abierta ? 0 : 1),
    estaAbierta: () => abierta,
    // Para las pruebas: cuánto de la mesa se ve (0 a 1) y si hay un gesto en marcha.
    progreso: () => t,
    enGesto: () => !!arrastre,
  };
}
