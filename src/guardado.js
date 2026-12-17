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

// Guarda un cuadro: { ancho, alto, flotante, color, altura } de pintura.leerEstado() y la mezcla de la paleta.
export async function guardarCuadro(cuadro, mezcla) {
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
  };
  await conTienda('readwrite', (t) => t.put(registro, CLAVE));
  return color.byteLength + altura.byteLength;
}

// Devuelve { cuadro, mezcla } o null si no hay nada guardado (o no se puede leer).
export async function leerCuadro() {
  const r = await conTienda('readonly', (t) => t.get(CLAVE));
  if (!r || r.version !== VERSION) return null;
  let color = new Uint8Array(r.color);
  let altura = new Uint8Array(r.altura);
  if (r.gz) {
    [color, altura] = await Promise.all([pasar(color, new DecompressionStream('gzip')), pasar(altura, new DecompressionStream('gzip'))]);
  }
  return {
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
