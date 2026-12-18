// Guardado automático: el cuadro (color, altura y la mezcla de la paleta) vive en IndexedDB, en este navegador.
// No sale de tu aparato. IndexedDB aguanta varios megas (localStorage no), y los bytes se comprimen con gzip
// cuando el navegador puede, porque un lienzo casi vacío se achica muchísimo.

const BD = 'tarde-de-oleo';
const TIENDA = 'cuadro';
const CLAVE = 'actual';
const VERSION = 1;

function abrir() {
  return new Promise((resolver, rechazar) => {
    if (!('indexedDB' in window)) {
      rechazar(new Error('Sin IndexedDB'));
      return;
    }
    const pedido = indexedDB.open(BD, 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore(TIENDA);
    pedido.onsuccess = () => resolver(pedido.result);
    pedido.onerror = () => rechazar(pedido.error);
    pedido.onblocked = () => rechazar(new Error('Base de datos bloqueada'));
  });
}

async function conTienda(modo, hacer) {
  const bd = await abrir();
  try {
    return await new Promise((resolver, rechazar) => {
      const tx = bd.transaction(TIENDA, modo);
      const pedido = hacer(tx.objectStore(TIENDA));
      tx.oncomplete = () => resolver(pedido?.result);
      tx.onerror = () => rechazar(tx.error);
      tx.onabort = () => rechazar(tx.error ?? new Error('Guardado cancelado'));
    });
  } finally {
    bd.close();
  }
}

const hayGzip = typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

async function pasar(bytes, flujo) {
  const salida = new Blob([bytes]).stream().pipeThrough(flujo);
  return new Uint8Array(await new Response(salida).arrayBuffer());
}

function bytesDe(vista) {
  return new Uint8Array(vista.buffer, vista.byteOffset, vista.byteLength);
}

// Los pasos de deshacer ya comprimidos, por id: un paso no cambia una vez hecho, así que se lee y se comprime una sola vez
// aunque el cuadro se guarde muchas veces. Solo se guardan los rectángulos que cambió cada trazo (ver pintura.leerPasos).
const cachePasos = new Map();
export const tienePaso = (id) => cachePasos.has(id);

async function comprimirPaso(p) {
  let color = bytesDe(p.color);
  let altura = bytesDe(p.altura);
  let gz = false;
  if (hayGzip) {
    try {
      [color, altura] = await Promise.all([pasar(color, new CompressionStream('gzip')), pasar(altura, new CompressionStream('gzip'))]);
      gz = true;
    } catch {
      color = bytesDe(p.color);
      altura = bytesDe(p.altura);
    }
  }
  return { x: p.x, y: p.y, w: p.w, h: p.h, gz, color: color.slice().buffer, altura: altura.slice().buffer };
}

// Guarda un cuadro: { ancho, alto, flotante, color, altura } de pintura.leerEstado(), la mezcla de la paleta y, si se
// quiere, los últimos pasos de deshacer de pintura.leerPasos() (del más reciente al más viejo).
export async function guardarCuadro(cuadro, mezcla, pasos = []) {
  let color = bytesDe(cuadro.color);
  let altura = bytesDe(cuadro.altura);
  let gz = false;
  if (hayGzip) {
    try {
      [color, altura] = await Promise.all([pasar(color, new CompressionStream('gzip')), pasar(altura, new CompressionStream('gzip'))]);
      gz = true;
    } catch {
      color = bytesDe(cuadro.color);
      altura = bytesDe(cuadro.altura);
    }
  }
  // Pasos de deshacer: los nuevos se comprimen; los que ya se guardaron antes salen del caché.
  const ids = new Set(pasos.map((p) => p.id));
  for (const id of cachePasos.keys()) if (!ids.has(id)) cachePasos.delete(id);
  const guardados = [];
  for (const p of pasos) {
    if (!cachePasos.has(p.id) && p.color) cachePasos.set(p.id, await comprimirPaso(p));
    const c = cachePasos.get(p.id);
    if (!c) break; // sin datos no hay cadena: el resto (más viejo) tampoco sirve
    guardados.push(c);
  }
  const registro = {
    version: VERSION,
    fecha: Date.now(),
    ancho: cuadro.ancho,
    alto: cuadro.alto,
    flotante: cuadro.flotante,
    gz,
    color: color.slice().buffer,
    altura: altura.slice().buffer,
    mezcla,
    pasos: guardados,
  };
  await conTienda('readwrite', (t) => t.put(registro, CLAVE));
  return color.byteLength + altura.byteLength + guardados.reduce((n, c) => n + c.color.byteLength + c.altura.byteLength, 0);
}

// Devuelve { cuadro, mezcla, pasos } o null si no hay nada guardado (o no se puede leer).
// pasos: los pasos de deshacer guardados, del más reciente al más viejo (puede estar vacío).
export async function leerCuadro() {
  const r = await conTienda('readonly', (t) => t.get(CLAVE));
  if (!r || r.version !== VERSION) return null;
  let color = new Uint8Array(r.color);
  let altura = new Uint8Array(r.altura);
  if (r.gz) {
    [color, altura] = await Promise.all([pasar(color, new DecompressionStream('gzip')), pasar(altura, new DecompressionStream('gzip'))]);
  }
  const pasos = [];
  try {
    for (const p of r.pasos ?? []) {
      let c = new Uint8Array(p.color);
      let a = new Uint8Array(p.altura);
      if (p.gz) [c, a] = await Promise.all([pasar(c, new DecompressionStream('gzip')), pasar(a, new DecompressionStream('gzip'))]);
      pasos.push({ x: p.x, y: p.y, w: p.w, h: p.h, color: c, altura: r.flotante ? new Uint16Array(a.slice().buffer) : a });
    }
  } catch {
    pasos.length = 0; // el cuadro vale aunque el historial no se pueda leer
  }
  return {
    pasos,
    cuadro: {
      ancho: r.ancho,
      alto: r.alto,
      flotante: r.flotante,
      color,
      // La altura de 16 bits son números de 2 bytes: se arma una vista nueva sobre bytes alineados.
      altura: r.flotante ? new Uint16Array(altura.slice().buffer) : altura,
    },
    mezcla: r.mezcla,
    fecha: r.fecha,
  };
}

export async function borrarCuadro() {
  await conTienda('readwrite', (t) => t.delete(CLAVE));
}
