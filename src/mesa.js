// La mesa de trabajo: un panel que sube desde abajo del lienzo.
//
// - En PC se baja y se sube con la rueda del mouse (o el panel táctil). Sigue a la rueda y, al parar, se acomoda
//   arriba o abajo, así que una sola vuelta de rueda basta.
// - En el celular el dedo pinta, así que hay una pestañita abajo: se toca (abre o cierra) o se arrastra
//   (el panel sigue al dedo y, al soltar, se acomoda según hacia dónde ibas).
// - Con el teclado: la pestaña es un botón, y Escape cierra la mesa.
//
// El lienzo no se mueve ni cambia de tamaño (si no, se recortaría lo pintado): la mesa lo tapa desde abajo y
// deja una franja de lienzo arriba para comparar colores.

// Rueda: un roce suelto no debe abrir la mesa, pero una vuelta de verdad (un "clic" de rueda son ~100 px) sí.
const DISTANCIA_RUEDA = 360; // píxeles de rueda para recorrer la mesa entera
const UMBRAL_RUEDA = 0.25; // cuánto hay que recorrer (de 0 a 1) para que se abra o se cierre; menos que eso, vuelve
const RUIDO_RUEDA = 4; // px: un hormigueo más chico que esto no empieza un gesto
const PAUSA_RUEDA = 150; // ms sin ruedita para dar por terminado el gesto
const ENFRIAR_RUEDA = 350; // ms después de acomodarse en que se ignora lo que sigue girando en el mismo sentido (inercia)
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
    pestana.title = abierta ? `${texto} (en PC, sube con la rueda)` : `${texto} (en PC, baja con la rueda)`;
    if (!abierta && enfocar && interior.contains(document.activeElement)) pestana.focus({ preventScroll: true });
    alCambiar(abierta);
  }

  // ---- Rueda del mouse / panel táctil ----

  let enRueda = false;
  let sentido = 0;
  let temporizador = 0;
  let enfriarHasta = 0; // la rueda o el panel táctil siguen girando un rato solos: no cuenta como un gesto nuevo
  let sentidoAnterior = 0;

  window.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.metaKey || ocupado()) return; // ctrl + rueda es zoom del navegador
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 16;
      else if (e.deltaMode === 2) dy *= window.innerHeight;
      if (!dy) return;
      // Si la mesa tiene más cosas de las que caben (pantallas bajitas), primero se recorre por dentro.
      if (abierta && interior.contains(e.target) && interior.scrollHeight > interior.clientHeight + 1) {
        const alInicio = interior.scrollTop <= 0;
        const alFinal = interior.scrollTop + interior.clientHeight >= interior.scrollHeight - 1;
        if ((dy < 0 && !alInicio) || (dy > 0 && !alFinal)) return;
      }
      e.preventDefault();
      // La inercia del panel táctil (o una rueda libre) sigue girando después del gesto: se ignora, salvo que
      // vaya al revés (quien gira al revés quiere cerrar lo que acaba de abrir).
      if (!enRueda && performance.now() < enfriarHasta && Math.sign(dy) === sentidoAnterior) return;
      if (!enRueda && Math.abs(dy) < RUIDO_RUEDA) return;
      enRueda = true;
      sentido = Math.sign(dy);
      pintar(t + dy / DISTANCIA_RUEDA, false);
      clearTimeout(temporizador);
      temporizador = setTimeout(() => {
        enRueda = false;
        sentidoAnterior = sentido;
        enfriarHasta = performance.now() + ENFRIAR_RUEDA;
        // Hacia abajo se abre si pasó del umbral; hacia arriba se cierra si bajó del umbral. Si no, vuelve a donde estaba.
        fijar(sentido > 0 ? (t > UMBRAL_RUEDA ? 1 : 0) : t < 1 - UMBRAL_RUEDA ? 0 : 1);
      }, PAUSA_RUEDA);
    },
    { passive: false },
  );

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
    enGesto: () => enRueda || !!arrastre,
  };
}
