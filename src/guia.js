// Guía corta de la primera vez: unos pocos pasos para conocer la mesa y las herramientas principales.
// Se muestra una sola vez (se recuerda en este navegador), se puede saltar en cualquier momento y se vuelve a ver desde
// la mesa con «Ver la guía de la mesa».

const PASOS = [
  { titulo: 'Un lienzo para ti', texto: 'Pinta con el dedo, el lápiz o el mouse. Arriba solo está el lienzo; todo lo demás vive en la mesa de trabajo.' },
  { titulo: 'Abre la mesa', texto: 'Toca la pestañita «Mesa» (en PC, baja con la rueda del mouse). Ahí están la paleta, las herramientas, las capas y el sonido.' },
  { titulo: 'Toma color y mezcla', texto: 'Toca una bolita de la paleta para cargar el pincel. Arrastra por el centro de la madera para mezclar: azul y amarillo dan verde, y se oye el roce espeso de la pintura.' },
  { titulo: 'Herramientas por familias', texto: 'Pinceles, espátulas, efectos y utilidades (borrador, gotero y cinta). Toca una familia para ver sus herramientas y elige una.' },
  { titulo: 'Tu cuadro está a salvo', texto: 'Hay capas, deshacer y rehacer. El cuadro se guarda solo en este navegador, y puedes salvarlo en la galería y ver cómo se pintó.' },
];

export function crearGuia({ dialogo, alAbrirMesa = () => {}, recordar = () => {}, ocupado = () => false }) {
  const paso = dialogo.querySelector('#guia-paso');
  const titulo = dialogo.querySelector('#guia-titulo');
  const texto = dialogo.querySelector('#guia-texto');
  const puntos = dialogo.querySelector('#guia-puntos');
  const siguiente = dialogo.querySelector('#guia-siguiente');
  const atras = dialogo.querySelector('#guia-atras');
  const saltar = dialogo.querySelector('#guia-saltar');
  let i = 0;

  for (let k = 0; k < PASOS.length; k++) puntos.append(document.createElement('span'));

  function mostrar() {
    const p = PASOS[i];
    paso.textContent = `Paso ${i + 1} de ${PASOS.length}`;
    titulo.textContent = p.titulo;
    texto.textContent = p.texto;
    [...puntos.children].forEach((d, k) => d.classList.toggle('actual', k === i));
    const ultimo = i === PASOS.length - 1;
    siguiente.textContent = ultimo ? 'Empezar a pintar' : 'Siguiente';
    atras.hidden = i === 0;
    saltar.hidden = ultimo;
  }

  function cerrar() {
    if (dialogo.open) dialogo.close();
    recordar();
  }

  function abrir() {
    if (dialogo.open || ocupado()) return false;
    i = 0;
    mostrar();
    alAbrirMesa(false);
    dialogo.showModal();
    siguiente.focus({ preventScroll: true });
    return true;
  }

  siguiente.addEventListener('click', () => { if (i >= PASOS.length - 1) cerrar(); else { i++; mostrar(); } });
  atras.addEventListener('click', () => { if (i > 0) { i--; mostrar(); } });
  saltar.addEventListener('click', cerrar);
  dialogo.addEventListener('cancel', () => recordar()); // Escape también cuenta como saltar

  return { abrir, estaAbierta: () => dialogo.open, pasos: PASOS.length };
}
