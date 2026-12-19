// Speedpaint: mientras pintas, la app va sacando fotos chicas del cuadro (nada de grabar video: sería pesado en un celular).
// Con las fotos se puede ver el cuadro pintándose solo en cámara rápida y bajar ese video.
//
//  - crearGrabador: decide cuándo sacar una foto (cada pocos cambios y siempre con la mano quieta, nunca en medio de un
//    trazo), la comprime a JPEG sin frenar el pincel y no deja que sean demasiadas.
//  - crearReproductor: pasa las fotos una tras otra sobre un <canvas>.
//  - grabarVideo: pasa las fotos por un canvas y lo graba con MediaRecorder (WebM en Chrome).
//
// Como las fotos son del cuadro ya compuesto (lo que se ve), funciona igual con capas, ocultar capas y deshacer: después de
// un deshacer simplemente hay una foto del cuadro como quedó.

export const LADO_FOTO = 600; // el lado mayor de cada foto, en píxeles
const CALIDAD_FOTO = 0.66; // JPEG
const MAX_FOTOS = 90; // al pasarse, se tiran las fotos alternas (y se saca una foto cada el doble de cambios)
const CADA_INICIAL = 3; // una foto cada 3 cambios (trazos, deshacer, capas...)
const ESPERA_RAPIDA = 250; // ms de calma antes de sacar la foto cuando ya tocaba
const ESPERA_LENTA = 1500; // ms de calma para que el último cambio también quede (aunque no tocara)

// ---- Foto (píxeles de la GPU) a JPEG ----

let hoja = null;
let hojaCtx = null;
export function fotoABlob(foto, calidad = CALIDAD_FOTO) {
  if (!hoja) {
    hoja = document.createElement('canvas');
    hojaCtx = hoja.getContext('2d');
  }
  if (hoja.width !== foto.w || hoja.height !== foto.h) {
    hoja.width = foto.w;
    hoja.height = foto.h;
  }
  hojaCtx.putImageData(new ImageData(foto.datos, foto.w, foto.h), 0, 0);
  // toBlob toma la imagen en el momento de la llamada y codifica aparte: se puede reusar la hoja enseguida.
  return new Promise((resolver, rechazar) => {
    hoja.toBlob((b) => (b ? resolver(b) : rechazar(new Error('No se pudo crear la foto'))), 'image/jpeg', calidad);
  });
}

// Una huella barata de la foto, para no guardar dos veces el mismo cuadro (por ejemplo al cambiar de capa elegida).
function huella(datos) {
  const v = new Uint32Array(datos.buffer, datos.byteOffset, datos.byteLength >> 2);
  let h = 2166136261;
  for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v[i], 16777619);
  return h >>> 0;
}

// ---- El grabador ----
// capturar(): { w, h, datos } (pintura.capturarFoto). ocupado(): true si hay un trazo en marcha (no se saca foto entonces).
// alCambiar({ nuevas, quitadas, ids, cada }): para guardar las fotos en el navegador.
export function crearGrabador({ capturar, ocupado = () => false, alCambiar = () => {}, lado = LADO_FOTO }) {
  let fotos = []; // { id, blob }
  let siguienteId = 1;
  let cada = CADA_INICIAL;
  let pendientes = 0; // cambios desde la última foto
  let temporizador = 0;
  let rapido = false; // el temporizador es el de "ya tocaba" (no se reinicia con cada cambio)
  let ultimaHuella = null;
  let cola = Promise.resolve();

  function avisar(nuevas, quitadas) {
    try {
      alCambiar({ nuevas, quitadas, ids: fotos.map((f) => f.id), cada });
    } catch (err) {
      console.warn('No se pudo avisar el cambio del proceso', err);
    }
  }

  function agregar(blob) {
    const nueva = { id: siguienteId++, blob };
    fotos.push(nueva);
    const quitadas = [];
    if (fotos.length > MAX_FOTOS) {
      // Se tiran las fotos alternas (menos la primera y la última): el video queda parejo, solo más corto.
      const ultima = fotos.length - 1;
      fotos = fotos.filter((f, i) => {
        const queda = i % 2 === 0 || i === ultima;
        if (!queda) quitadas.push(f.id);
        return queda;
      });
      cada *= 2;
    }
    avisar([nueva], quitadas);
  }

  // Saca una foto ahora. Lo caro (leer la GPU y comprimir) pasa aquí; la compresión corre aparte del hilo del pincel.
  function sacar(forzar = false) {
    clearTimeout(temporizador);
    rapido = false;
    if (!pendientes && !forzar) return cola;
    pendientes = 0;
    let foto;
    try {
      foto = capturar();
    } catch (err) {
      console.warn('No se pudo sacar la foto del proceso', err);
      return cola;
    }
    const h = huella(foto.datos);
    if (h === ultimaHuella && fotos.length) return cola; // el cuadro se ve igual
    ultimaHuella = h;
    const lista = fotoABlob(foto);
    cola = cola.then(async () => {
      try { agregar(await lista); } catch (err) { console.warn('No se pudo guardar la foto del proceso', err); }
    });
    return cola;
  }

  function intentar() {
    rapido = false;
    if (ocupado()) { // se sigue pintando: no se frena el pincel, se vuelve a intentar más tarde
      temporizador = setTimeout(intentar, 400);
      return;
    }
    sacar();
  }

  function programar() {
    const toca = !fotos.length || pendientes >= cada;
    if (toca && rapido) return; // ya hay una foto en camino: no se la atrasa con cada trazo nuevo
    clearTimeout(temporizador);
    rapido = toca;
    temporizador = setTimeout(intentar, toca ? ESPERA_RAPIDA : ESPERA_LENTA);
  }

  return {
    // El cuadro cambió (un trazo, deshacer, una capa...).
    cambio() {
      pendientes++;
      programar();
    },
    // Saca la foto que falte y espera a que todas estén listas (antes de salvar el cuadro en la galería).
    async alDia() {
      clearTimeout(temporizador);
      rapido = false;
      await sacar(pendientes > 0 || !fotos.length);
      await cola;
    },
    fotos: () => fotos.map((f) => f.blob),
    cantidad: () => fotos.length,
    cada: () => cada,
    // Cambia todas las fotos por otras (al abrir un cuadro de la galería, o al empezar un lienzo nuevo).
    reemplazar(blobs, cadaNuevo = CADA_INICIAL) {
      clearTimeout(temporizador);
      rapido = false;
      const quitadas = fotos.map((f) => f.id);
      fotos = blobs.map((blob) => ({ id: siguienteId++, blob }));
      cada = cadaNuevo;
      pendientes = 0;
      ultimaHuella = null;
      avisar(fotos, quitadas);
    },
    // Pone las fotos que ya estaban guardadas en el navegador (sin volver a guardarlas).
    restaurar(lista, cadaGuardado = CADA_INICIAL) {
      fotos = lista.map((f) => ({ id: f.id, blob: f.blob }));
      siguienteId = Math.max(1, ...fotos.map((f) => f.id + 1), siguienteId);
      cada = cadaGuardado;
      pendientes = 0;
      ultimaHuella = null;
    },
  };
}

// ---- El reproductor ----
// Pasa las fotos sobre un canvas. Cada foto se decodifica justo antes de mostrarla (y la siguiente ya empieza a decodificarse),
// así que nunca hay un montón de imágenes grandes en memoria.

const MS_POR_FOTO = 110;
export const duracionDe = (n) => Math.min(14000, Math.max(2000, n * MS_POR_FOTO)); // lo que dura la cámara rápida
const decodificar = (blob) => createImageBitmap(blob);

// Dibuja `img` en el canvas, entera y centrada.
function dibujarFoto(ctx, w, h, img) {
  const esc = Math.min(w / img.width, h / img.height);
  const dw = img.width * esc;
  const dh = img.height * esc;
  if (dw < w || dh < h) {
    ctx.fillStyle = '#efe8dc';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

export async function medirFoto(blob) {
  const img = await decodificar(blob);
  const medida = { w: img.width, h: img.height };
  img.close?.();
  return medida;
}

export function crearReproductor({ canvas, fotos, alAvanzar = () => {}, alTerminar = () => {} }) {
  const ctx = canvas.getContext('2d');
  const n = fotos.length;
  const dt = duracionDe(n) / Math.max(1, n);
  let i = 0;
  let reproduciendo = false;
  let inicio = 0; // el momento (performance.now) en que la foto 0 habría salido
  let temporizador = 0;
  let giro = 0; // cada orden nueva invalida lo que quedaba en marcha
  let siguiente = null; // { i, promesa }: la próxima foto, ya decodificándose

  async function foto(k) {
    if (siguiente?.i === k) {
      const p = siguiente.promesa;
      siguiente = null;
      return p;
    }
    return decodificar(fotos[k]);
  }

  async function mostrar(k, mio) {
    const img = await foto(k);
    if (mio !== giro) { img.close?.(); return false; }
    dibujarFoto(ctx, canvas.width, canvas.height, img);
    img.close?.();
    i = k;
    alAvanzar(k, n);
    return true;
  }

  async function paso(mio) {
    if (!(await mostrar(i, mio))) return;
    if (i >= n - 1) {
      reproduciendo = false;
      alTerminar();
      return;
    }
    siguiente = { i: i + 1, promesa: decodificar(fotos[i + 1]) };
    const espera = inicio + (i + 1) * dt - performance.now();
    temporizador = setTimeout(() => {
      if (mio !== giro) return;
      i++;
      paso(mio);
    }, Math.max(0, espera));
  }

  function arrancar(desde) {
    giro++;
    clearTimeout(temporizador);
    siguiente = null;
    i = desde;
    inicio = performance.now() - i * dt;
    reproduciendo = true;
    paso(giro);
  }

  return {
    total: n,
    reproduciendo: () => reproduciendo,
    indice: () => i,
    reproducir() { arrancar(i >= n - 1 ? 0 : i); },
    reiniciar() { arrancar(0); },
    pausar() {
      giro++;
      clearTimeout(temporizador);
      siguiente = null;
      reproduciendo = false;
    },
    // Salta a una foto (el control deslizante) y se queda ahí.
    async ir(k) {
      this.pausar();
      await mostrar(Math.max(0, Math.min(n - 1, k)), giro);
    },
    detener() {
      this.pausar();
    },
  };
}

// ---- El video ----

const FORMATOS_VIDEO = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4;codecs=avc1', 'video/mp4'];
export function formatoDeVideo() {
  if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return null;
  return FORMATOS_VIDEO.find((f) => MediaRecorder.isTypeSupported?.(f)) ?? null;
}

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

// Graba el video de las fotos (en tiempo real: dura lo mismo que la cámara rápida, más un momento con el cuadro terminado).
// Devuelve { blob, tipo, extension }. `estado.cancelado = true` lo corta (rechaza con un error 'cancelado').
export async function grabarVideo(fotos, { alProgreso = () => {}, estado = { cancelado: false } } = {}) {
  const tipo = formatoDeVideo();
  if (!tipo) throw new Error('Este navegador no sabe grabar video');
  if (fotos.length < 2) throw new Error('Faltan fotos');
  const primera = await medirFoto(fotos[0]);
  const par = (v) => Math.max(2, Math.round(v / 2) * 2);
  const lienzo = document.createElement('canvas');
  lienzo.width = par(primera.w);
  lienzo.height = par(primera.h);
  const ctx = lienzo.getContext('2d');
  ctx.fillStyle = '#efe8dc';
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  const flujo = lienzo.captureStream(0);
  const pista = flujo.getVideoTracks()[0];
  const manual = typeof pista?.requestFrame === 'function';
  const fuente = manual ? flujo : lienzo.captureStream(30); // sin requestFrame, el navegador toma 30 cuadros por segundo
  const grabador = new MediaRecorder(fuente, { mimeType: tipo, videoBitsPerSecond: 2_500_000 });
  const trozos = [];
  grabador.ondataavailable = (e) => { if (e.data?.size) trozos.push(e.data); };
  const terminado = new Promise((resolver, rechazar) => {
    grabador.onstop = resolver;
    grabador.onerror = (e) => rechazar(e.error ?? new Error('Falló la grabación'));
  });
  grabador.start(500);
  const n = fotos.length;
  const dt = duracionDe(n) / n;
  const inicio = performance.now();
  try {
    for (let k = 0; k < n; k++) {
      if (estado.cancelado) throw new Error('cancelado');
      const img = await decodificar(fotos[k]);
      dibujarFoto(ctx, lienzo.width, lienzo.height, img);
      img.close?.();
      if (manual) pista.requestFrame();
      alProgreso(k + 1, n);
      await dormir(Math.max(0, inicio + (k + 1) * dt - performance.now()));
    }
    if (manual) pista.requestFrame();
    await dormir(1200); // el cuadro terminado se queda un momento
  } catch (err) {
    if (grabador.state !== 'inactive') grabador.stop();
    for (const p of flujo.getTracks()) p.stop();
    await terminado.catch(() => {});
    throw err;
  }
  grabador.stop();
  for (const p of flujo.getTracks()) p.stop();
  await terminado;
  return { blob: new Blob(trozos, { type: tipo.split(';')[0] }), tipo, extension: tipo.startsWith('video/mp4') ? 'mp4' : 'webm' };
}
