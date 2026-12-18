// La gata dormilona: elige el pelaje, se queda quieta mientras pintas y, de vez en cuando, hace algo tranquilo
// (mueve una oreja, agita la punta de la cola o se estira). La respiración es pura animación CSS (transform).
//
// Para no molestar al pincel en el celular: mientras hay un trazo en marcha, todas sus animaciones se pausan
// (clase "quieta") y no se programa ninguna acción nueva; al soltar, vuelve despacio.

const ACCIONES = ['oreja', 'cola', 'estira'];
const ESPERA = [7000, 17000]; // ms entre una acción y la siguiente

export function crearGata(el) {
  const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)');
  let pintando = false;
  let temporizador = 0;
  let ultima = '';

  function programar() {
    clearTimeout(temporizador);
    if (sinMovimiento.matches) return;
    temporizador = setTimeout(actuar, ESPERA[0] + Math.random() * (ESPERA[1] - ESPERA[0]));
  }

  function actuar() {
    // Con un trazo en marcha o con la pestaña escondida no se hace nada: se vuelve a intentar al soltar.
    if (pintando || document.hidden) return;
    const opciones = ACCIONES.filter((a) => a !== ultima);
    const accion = opciones[Math.floor(Math.random() * opciones.length)];
    ultima = accion;
    el.classList.remove(...ACCIONES);
    void el.getBoundingClientRect(); // para que la misma acción pueda repetirse
    el.classList.add(accion);
    programar();
  }
  // Las acciones son animaciones de una sola vez: al terminar se quita la clase.
  el.addEventListener('animationend', (e) => {
    if (e.animationName.startsWith('gata-') && e.animationName !== 'gata-respirar' && e.animationName !== 'gata-zzz') {
      el.classList.remove(...ACCIONES);
    }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !pintando) programar(); });
  sinMovimiento.addEventListener?.('change', programar);
  programar();

  return {
    fijarPelaje(nombre) { el.dataset.pelaje = nombre; },
    fijarRonroneo(si) { el.classList.toggle('ronronea', si); },
    // true mientras hay un trazo: la gata se queda quieta y se aclara para no tapar lo que pintas.
    pintando(si) {
      if (si === pintando) return;
      pintando = si;
      el.classList.toggle('quieta', si);
      if (si) clearTimeout(temporizador); else programar();
    },
  };
}
