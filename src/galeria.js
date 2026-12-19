// La galería: una pared tranquila con los cuadros salvados, cada uno en su marco de madera con su placa. Desde ahí se abre un
// cuadro para seguir pintándolo, se le cambia el título, se borra (con confirmación), se baja como imagen y se ve pintándose
// solo en cámara rápida (el speedpaint), que también se puede bajar como video.
//
// Los datos viven en galeria-bd.js; las fotos del speedpaint, su reproductor y el video, en proceso.js.

import * as bd from './galeria-bd.js';
import { crearReproductor, duracionDe, formatoDeVideo, grabarVideo, medirFoto } from './proceso.js';
import { descargar, nombreDeArchivo } from './descarga.js';
import { crearZip } from './zip.js';

const $ = (id) => document.getElementById(id);

const ICONO_PAUSA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.5 V17.5 M15 6.5 V17.5" /></svg>';
const ICONO_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 6.2 L17.5 12 L8.5 17.8 Z" /></svg>';

// alAbrirParaPintar(id): carga el cuadro en el lienzo y devuelve true si se pudo (main.js la cierra la galería).
// alBorrar(id): se borró un cuadro (por si es el que está en el lienzo). alCerrar(): se cerró la galería.
export function crearGaleria({ marco, alAbrirParaPintar, alBorrar = () => {}, alCerrar = () => {} }) {
  const raiz = $('galeria');
  const pared = $('galeria-pared');
  const lista = $('galeria-lista');
  const vacia = $('galeria-vacia');
  const cargando = $('galeria-cargando');
  const estadoPared = $('galeria-estado');
  const detalle = $('galeria-detalle');
  const imagen = $('detalle-imagen');
  const lienzoVideo = $('detalle-video');
  const figura = $('detalle-figura');
  const tituloDetalle = $('detalle-titulo');
  const control = $('detalle-control');
  const botonPausa = $('video-pausa');
  const barra = $('video-barra');
  const estadoDetalle = $('detalle-estado');
  const botonVer = $('detalle-ver');
  const botonVideo = $('detalle-video-bajar');
  const dTitulo = $('dialogo-titulo');
  const dConfirmar = $('dialogo-confirmar');
  const formatoVideo = formatoDeVideo();

  let abierta = false;
  let urls = []; // las miniaturas de la pared (se sueltan al volver a dibujarla)
  let urlImagen = null;
  let actual = null; // el cuadro del detalle: { meta, fotos, cada }
  let reproductor = null;
  let grabando = null; // { cancelado } mientras se prepara un video
  let ocupado = false; // una acción larga en marcha (bajar todos, borrar...)
  const apagados = new Set(); // lo que se puso `inert` al abrir (para devolverlo igual al cerrar)

  // ---- Diálogos ----

  function dialogo(d, { enMarcha }) {
    return new Promise((resolver) => {
      d.returnValue = '';
      d.addEventListener('close', () => resolver(d.returnValue), { once: true });
      d.showModal();
      enMarcha?.();
    });
  }

  // Pide el título. Devuelve { titulo, comoNuevo } o null si se canceló. `puedeNuevo` agrega "Guardar como cuadro nuevo".
  async function pedirTitulo({ titulo = '', puedeNuevo = false, encabezado = 'Ponle un título a tu cuadro', nota = '', boton = 'Guardar' } = {}) {
    const campo = $('titulo-campo');
    $('dialogo-titulo-h').textContent = encabezado;
    $('titulo-nota').textContent = nota;
    $('titulo-nota').hidden = !nota;
    $('titulo-nuevo').hidden = !puedeNuevo;
    $('titulo-guardar').textContent = boton;
    campo.value = titulo;
    const r = await dialogo(dTitulo, { enMarcha: () => { campo.focus(); campo.select(); } });
    if (r !== 'guardar' && r !== 'nuevo') return null;
    return { titulo: campo.value.trim().slice(0, 60) || 'Sin título', comoNuevo: r === 'nuevo' };
  }

  async function confirmar({ titulo, texto = '', si = 'Aceptar', no = 'Cancelar', peligro = false }) {
    $('confirmar-titulo').textContent = titulo;
    $('confirmar-texto').textContent = texto;
    $('confirmar-texto').hidden = !texto;
    $('confirmar-si').textContent = si;
    $('confirmar-si').classList.toggle('peligro', peligro);
    $('confirmar-no').textContent = no;
    const r = await dialogo(dConfirmar, { enMarcha: () => $(peligro ? 'confirmar-no' : 'confirmar-si').focus() });
    return r === 'si';
  }

  // ---- La pared ----

  function soltarUrls() {
    for (const u of urls) URL.revokeObjectURL(u);
    urls = [];
  }

  function textoEstado(el, texto) {
    el.textContent = texto;
    el.hidden = !texto;
  }

  function dibujarPared(cuadros) {
    soltarUrls();
    lista.replaceChildren();
    vacia.hidden = cuadros.length > 0;
    for (const m of cuadros) {
      const li = document.createElement('li');
      li.className = 'gal-item';
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'gal-colgado';
      b.dataset.id = m.id;
      b.setAttribute('aria-label', `Abrir «${m.titulo}»`);
      const marcoEl = document.createElement('span');
      marcoEl.className = 'gal-marco';
      const paspartu = document.createElement('span');
      paspartu.className = 'gal-paspartu';
      const img = document.createElement('img');
      img.alt = '';
      img.decoding = 'async';
      img.style.aspectRatio = `${m.ancho} / ${m.alto}`;
      if (m.miniatura) {
        const u = URL.createObjectURL(m.miniatura);
        urls.push(u);
        img.src = u;
      }
      paspartu.append(img);
      marcoEl.append(paspartu);
      const placa = document.createElement('span');
      placa.className = 'gal-placa';
      placa.textContent = m.titulo;
      b.append(marcoEl, placa);
      li.append(b);
      lista.append(li);
    }
  }

  async function cargarPared() {
    cargando.hidden = false;
    vacia.hidden = true;
    try {
      const cuadros = await bd.listar();
      dibujarPared(cuadros);
      $('galeria-todo').disabled = cuadros.length === 0;
      textoEstado(estadoPared, '');
    } catch (err) {
      console.warn('No se pudo leer la galería', err);
      dibujarPared([]);
      vacia.hidden = true;
      textoEstado(estadoPared, 'No pude leer la galería en este navegador.');
    } finally {
      cargando.hidden = true;
    }
  }

  lista.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-id]');
    if (b) abrirDetalle(b.dataset.id);
  });

  // ---- El detalle de un cuadro ----

  function pararVideo() {
    reproductor?.detener();
    reproductor = null;
    if (grabando) grabando.cancelado = true;
    lienzoVideo.hidden = true;
    imagen.hidden = false;
    control.hidden = true;
  }

  function soltarImagen() {
    if (urlImagen) URL.revokeObjectURL(urlImagen);
    urlImagen = null;
    imagen.removeAttribute('src');
  }

  function poner(vista) {
    pared.hidden = vista !== 'pared';
    detalle.hidden = vista !== 'detalle';
    raiz.scrollTo?.({ top: 0 });
  }

  async function abrirDetalle(id) {
    if (ocupado) return;
    try {
      const [meta, imagenBlob, proceso] = await Promise.all([bd.leerMeta(id), bd.leerImagen(id), bd.leerProceso(id)]);
      if (!meta) { await cargarPared(); return; }
      actual = { meta, fotos: proceso.fotos };
      soltarImagen();
      if (imagenBlob) {
        urlImagen = URL.createObjectURL(imagenBlob);
        imagen.src = urlImagen;
      }
      imagen.alt = `Tu cuadro «${meta.titulo}»`;
      figura.style.setProperty('--ar-num', String(meta.ancho / meta.alto));
      imagen.style.aspectRatio = `${meta.ancho} / ${meta.alto}`;
      tituloDetalle.textContent = meta.titulo;
      const hayProceso = proceso.fotos.length >= 2;
      botonVer.hidden = !hayProceso;
      botonVideo.hidden = !hayProceso || !formatoVideo;
      botonVideo.disabled = false;
      textoEstado(estadoDetalle, hayProceso ? '' : 'Este cuadro no tiene el proceso grabado: se graba mientras pintas.');
      pararVideo();
      poner('detalle');
      $('detalle-pintar').focus({ preventScroll: true });
    } catch (err) {
      console.warn('No se pudo abrir el cuadro', err);
      textoEstado(estadoPared, 'No pude abrir ese cuadro.');
    }
  }

  function volverALaPared() {
    pararVideo();
    soltarImagen();
    actual = null;
    textoEstado(estadoDetalle, '');
    poner('pared');
    cargarPared();
  }

  function marcarPausa(reproduciendo) {
    botonPausa.innerHTML = reproduciendo ? ICONO_PAUSA : ICONO_PLAY;
    botonPausa.setAttribute('aria-label', reproduciendo ? 'Pausar' : 'Seguir');
  }

  async function verProceso() {
    if (!actual || actual.fotos.length < 2) return;
    pararVideo();
    const { w, h } = await medirFoto(actual.fotos[0]);
    lienzoVideo.width = w;
    lienzoVideo.height = h;
    lienzoVideo.style.aspectRatio = `${w} / ${h}`;
    imagen.hidden = true;
    lienzoVideo.hidden = false;
    control.hidden = false;
    barra.max = String(actual.fotos.length - 1);
    barra.value = '0';
    marcarPausa(true);
    reproductor = crearReproductor({
      canvas: lienzoVideo,
      fotos: actual.fotos,
      alAvanzar: (i) => { barra.value = String(i); },
      alTerminar: () => marcarPausa(false),
    });
    reproductor.reiniciar();
    textoEstado(estadoDetalle, `Cámara rápida: ${Math.round(duracionDe(actual.fotos.length) / 1000)} segundos`);
  }

  botonVer.addEventListener('click', verProceso);
  botonPausa.addEventListener('click', () => {
    if (!reproductor) return;
    if (reproductor.reproduciendo()) { reproductor.pausar(); marcarPausa(false); } else { reproductor.reproducir(); marcarPausa(true); }
  });
  $('video-otra').addEventListener('click', () => { if (reproductor) { reproductor.reiniciar(); marcarPausa(true); } });
  barra.addEventListener('input', () => {
    if (!reproductor) return;
    reproductor.ir(Number(barra.value));
    marcarPausa(false);
  });

  // ---- Acciones del detalle ----

  $('detalle-atras').addEventListener('click', volverALaPared);

  $('detalle-pintar').addEventListener('click', async () => {
    if (!actual || ocupado) return;
    const id = actual.meta.id;
    ocupado = true;
    try {
      if (await alAbrirParaPintar(id)) return; // main.js ya cerró la galería
    } finally {
      ocupado = false;
    }
  });

  $('detalle-imagen-bajar').addEventListener('click', async () => {
    if (!actual) return;
    try {
      const blob = await bd.leerImagen(actual.meta.id);
      if (!blob) throw new Error('Sin imagen');
      descargar(blob, `${nombreDeArchivo(actual.meta.titulo)}.png`);
      textoEstado(estadoDetalle, 'Imagen bajada');
    } catch (err) {
      console.warn(err);
      textoEstado(estadoDetalle, 'No pude bajar la imagen.');
    }
  });

  botonVideo.addEventListener('click', async () => {
    if (!actual || grabando) return;
    const { meta, fotos } = actual;
    reproductor?.pausar();
    marcarPausa(false);
    const estado = { cancelado: false };
    grabando = estado;
    botonVideo.disabled = true;
    textoEstado(estadoDetalle, 'Preparando el video… 0 %');
    try {
      const v = await grabarVideo(fotos, {
        estado,
        alProgreso: (k, n) => { if (!estado.cancelado) textoEstado(estadoDetalle, `Preparando el video… ${Math.round((k / n) * 100)} %`); },
      });
      descargar(v.blob, `${nombreDeArchivo(meta.titulo)}.${v.extension}`);
      textoEstado(estadoDetalle, 'Video bajado');
    } catch (err) {
      if (err.message !== 'cancelado') {
        console.warn(err);
        textoEstado(estadoDetalle, 'No pude preparar el video en este navegador.');
      }
    } finally {
      if (grabando === estado) grabando = null;
      botonVideo.disabled = false;
    }
  });

  $('detalle-titulo-cambiar').addEventListener('click', async () => {
    if (!actual) return;
    const r = await pedirTitulo({ titulo: actual.meta.titulo, encabezado: 'Cambiar el título', boton: 'Cambiar' });
    if (!r) return;
    try {
      await bd.cambiarTitulo(actual.meta.id, r.titulo);
      actual.meta.titulo = r.titulo;
      tituloDetalle.textContent = r.titulo;
      imagen.alt = `Tu cuadro «${r.titulo}»`;
      textoEstado(estadoDetalle, 'Título cambiado');
    } catch (err) {
      console.warn(err);
      textoEstado(estadoDetalle, 'No pude cambiar el título.');
    }
  });

  $('detalle-borrar').addEventListener('click', async () => {
    if (!actual) return;
    const { id, titulo } = actual.meta;
    const si = await confirmar({
      titulo: `¿Borrar «${titulo}»?`,
      texto: 'Se borra de la galería, con su proceso grabado. No se puede deshacer. Si quieres conservarlo, baja la imagen antes.',
      si: 'Borrar',
      no: 'Mejor no',
      peligro: true,
    });
    if (!si) return;
    try {
      await bd.borrar(id);
      alBorrar(id);
      volverALaPared();
    } catch (err) {
      console.warn(err);
      textoEstado(estadoDetalle, 'No pude borrar el cuadro.');
    }
  });

  // ---- Bajar todos los cuadros (un .zip con una imagen por cuadro) ----

  $('galeria-todo').addEventListener('click', async () => {
    if (ocupado) return;
    ocupado = true;
    const boton = $('galeria-todo');
    boton.disabled = true;
    try {
      const cuadros = await bd.listar();
      const archivos = [];
      for (const [i, m] of cuadros.entries()) {
        textoEstado(estadoPared, `Juntando los cuadros… ${i + 1} de ${cuadros.length}`);
        const blob = await bd.leerImagen(m.id);
        if (blob) archivos.push({ nombre: `${String(i + 1).padStart(2, '0')}-${nombreDeArchivo(m.titulo)}.png`, blob });
      }
      if (!archivos.length) { textoEstado(estadoPared, 'Todavía no hay cuadros que bajar.'); return; }
      descargar(await crearZip(archivos), 'tarde-de-oleo-galeria.zip');
      textoEstado(estadoPared, `Listo: ${archivos.length} ${archivos.length === 1 ? 'cuadro bajado' : 'cuadros bajados'} en un .zip`);
    } catch (err) {
      console.warn(err);
      textoEstado(estadoPared, 'No pude juntar los cuadros.');
    } finally {
      ocupado = false;
      boton.disabled = false;
    }
  });

  // ---- Abrir y cerrar ----

  function abrir() {
    if (abierta) return;
    abierta = true;
    // Lo que hay detrás no recibe teclado ni lectores de pantalla mientras la galería está abierta.
    for (const el of marco.children) {
      if (el === raiz || el.tagName === 'DIALOG' || !(el instanceof HTMLElement) || el.inert) continue;
      el.inert = true;
      apagados.add(el);
    }
    raiz.classList.remove('cerrada');
    raiz.inert = false;
    poner('pared');
    cargarPared();
    $('galeria-volver').focus({ preventScroll: true });
  }

  function cerrar() {
    if (!abierta) return;
    abierta = false;
    pararVideo();
    soltarImagen();
    actual = null;
    raiz.classList.add('cerrada');
    raiz.inert = true;
    for (const el of apagados) el.inert = false;
    apagados.clear();
    soltarUrls();
    alCerrar();
  }

  $('galeria-volver').addEventListener('click', cerrar);
  raiz.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    e.preventDefault();
    if (!detalle.hidden) volverALaPared(); else cerrar();
  });

  // Si la pestaña se esconde con un video a medias, se corta (el navegador frenaría el reloj y saldría un video roto).
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && grabando) grabando.cancelado = true;
  });

  return { abrir, cerrar, estaAbierta: () => abierta, pedirTitulo, confirmar };
}
