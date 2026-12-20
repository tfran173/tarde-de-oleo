// Guardado automático: el cuadro (las capas, cada una con su color y su altura, las cintas de pintor y la mezcla de la paleta)
// vive en IndexedDB, en este navegador.
// No sale de tu aparato. IndexedDB aguanta varios megas (localStorage no), y los bytes se comprimen con gzip
// cuando el navegador puede, porque un lienzo casi vacío se achica muchísimo.

const BD = 'tarde-de-oleo';
const TIENDA = 'cuadro';
const CLAVE = 'actual';
// La base de datos tiene varias "tiendas" (como cajones):
//  - cuadro: el guardado automático del cuadro que se está pintando (la clave 'actual').
//  - proceso: las fotos del speedpaint del cuadro actual (una por clave) y su índice.
//  - galeria: de cada cuadro salvado, lo liviano para mostrarlo en la pared (título, fecha, miniatura).
//  - galeria-datos / galeria-imagen / galeria-proceso: lo pesado de cada cuadro salvado (las capas, la imagen y el speedpaint),
//    aparte para que abrir la galería no tenga que leer todo.
const TIENDAS = ['cuadro', 'proceso', 'galeria', 'galeria-datos', 'galeria-imagen', 'galeria-proceso'];
const VERSION = 2; // 1 = un solo cuadro sin capas (se sigue pudiendo leer). Las cintas, la transparencia de cada capa, la tela y la medida del lienzo (cssAncho, cssAlto, escala) se agregaron después sin cambiar la versión: un cuadro sin ellas usa lo de siempre (capas opacas, lino fino, medida de esta pantalla).
const VERSION_BD = 2; // la base de datos: la 1 solo tenía la tienda 'cuadro'

export function abrir() {
  return new Promise((resolver, rechazar) => {
    if (!('indexedDB' in window)) {
      rechazar(new Error('Sin IndexedDB'));
      return;
    }
    const pedido = indexedDB.open(BD, VERSION_BD);
    pedido.onupgradeneeded = () => {
      for (const t of TIENDAS) if (!pedido.result.objectStoreNames.contains(t)) pedido.result.createObjectStore(t);
    };
    pedido.onsuccess = () => {
      pedido.result.onversionchange = () => pedido.result.close(); // otra pestaña más nueva puede actualizar la base
      resolver(pedido.result);
    };
    pedido.onerror = () => rechazar(pedido.error);
    pedido.onblocked = () => rechazar(new Error('Base de datos bloqueada'));
  });
}

// Una transacción sobre una o varias tiendas. `hacer(tx)` pide lo que necesite y devuelve una petición (o una función que
// da el resultado una vez terminada la transacción).
export async function transaccion(tiendas, modo, hacer) {
  const bd = await abrir();
  try {
    return await new Promise((resolver, rechazar) => {
      const tx = bd.transaction(tiendas, modo);
      let salida;
      try {
        salida = hacer(tx);
      } catch (err) {
        try { tx.abort(); } catch { /* ya terminada */ }
        rechazar(err);
        return;
      }
      tx.oncomplete = () => resolver(typeof salida === 'function' ? salida() : salida?.result);
      tx.onerror = () => rechazar(tx.error);
      tx.onabort = () => rechazar(tx.error ?? new Error('Guardado cancelado'));
    });
  } finally {
    bd.close();
  }
}

const conTienda = (modo, hacer) => transaccion(TIENDA, modo, (tx) => hacer(tx.objectStore(TIENDA)));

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
  return { capa: p.capa, x: p.x, y: p.y, w: p.w, h: p.h, gz, color: color.slice().buffer, altura: altura.slice().buffer };
}

// Cada capa ya comprimida, con la versión con la que se guardó: una capa que no cambió no se lee ni se comprime otra vez.
const cacheCapas = new Map();
export const tieneCapa = (id, version) => cacheCapas.get(id)?.version === version;

async function comprimirCapa(c) {
  let color = bytesDe(c.color);
  let altura = bytesDe(c.altura);
  let gz = false;
  if (hayGzip) {
    try {
      [color, altura] = await Promise.all([pasar(color, new CompressionStream('gzip')), pasar(altura, new CompressionStream('gzip'))]);
      gz = true;
    } catch {
      color = bytesDe(c.color);
      altura = bytesDe(c.altura);
    }
  }
  return { version: c.version, gz, color: color.slice().buffer, altura: altura.slice().buffer };
}

// Los pasos que no llevan pixeles (agregar una capa, poner o quitar cintas) se guardan tal cual.
const sinPixeles = (p) => p.tipo === 'agregar' || p.tipo === 'cinta' || p.tipo === 'opacidad';

function armarRegistro(cuadro, mezcla, capas, pasos) {
  return {
    version: VERSION,
    fecha: Date.now(),
    ancho: cuadro.ancho,
    alto: cuadro.alto,
    cssAncho: cuadro.cssAncho,
    cssAlto: cuadro.cssAlto,
    escala: cuadro.escala,
    tela: cuadro.tela,
    flotante: cuadro.flotante,
    activa: cuadro.activa,
    capas,
    cintas: cuadro.cintas ?? [],
    mezcla,
    pasos,
  };
}

// Un cuadro completo (con todos los bytes de cada capa, de pintura.leerEstado() sin caché) listo para la galería: sin
// historial de deshacer, y sin tocar el caché del guardado automático.
export async function comprimirCuadro(cuadro, mezcla) {
  const capas = [];
  for (const c of cuadro.capas) {
    if (!c.color) throw new Error('Falta una capa para guardar');
    const z = await comprimirCapa(c);
    capas.push({ id: c.id, nombre: c.nombre, visible: c.visible, opacidad: c.opacidad, gz: z.gz, color: z.color, altura: z.altura });
  }
  return armarRegistro(cuadro, mezcla, capas, []);
}

// Guarda un cuadro: { ancho, alto, flotante, activa, capas, cintas } de pintura.leerEstado(), la mezcla de la paleta y, si se
// quiere, los últimos pasos de deshacer de pintura.leerPasos() (del más reciente al más viejo). De una capa que no cambió
// (sin color) se usa lo que ya se había comprimido antes.
export async function guardarCuadro(cuadro, mezcla, pasos = []) {
  const ids = new Set(cuadro.capas.map((c) => c.id));
  for (const id of cacheCapas.keys()) if (!ids.has(id)) cacheCapas.delete(id);
  const capas = [];
  for (const c of cuadro.capas) {
    if (c.color) cacheCapas.set(c.id, await comprimirCapa(c));
    const z = cacheCapas.get(c.id);
    if (!z || z.version !== c.version) throw new Error('Falta una capa para guardar');
    capas.push({ id: c.id, nombre: c.nombre, visible: c.visible, opacidad: c.opacidad, gz: z.gz, color: z.color, altura: z.altura });
  }
  // Pasos de deshacer: los nuevos se comprimen; los que ya se guardaron antes salen del caché.
  const idsPasos = new Set(pasos.filter((p) => !sinPixeles(p)).map((p) => p.id));
  for (const id of cachePasos.keys()) if (!idsPasos.has(id)) cachePasos.delete(id);
  const guardados = [];
  for (const p of pasos) {
    if (p.tipo === 'agregar') { // un cambio de capas sin pixeles
      guardados.push({ tipo: 'agregar', capa: p.capa, indice: p.indice, antes: p.antes });
      continue;
    }
    if (p.tipo === 'cinta') { // un cambio de cintas: cómo estaban y cómo quedaron
      guardados.push({ tipo: 'cinta', antes: p.antes, despues: p.despues });
      continue;
    }
    if (p.tipo === 'opacidad') { // un cambio de transparencia de una capa
      guardados.push({ tipo: 'opacidad', capa: p.capa, antes: p.antes, despues: p.despues });
      continue;
    }
    if (!cachePasos.has(p.id) && p.color) cachePasos.set(p.id, await comprimirPaso(p));
    const c = cachePasos.get(p.id);
    if (!c) break; // sin datos no hay cadena: el resto (más viejo) tampoco sirve
    guardados.push(c);
  }
  const registro = armarRegistro(cuadro, mezcla, capas, guardados);
  await conTienda('readwrite', (t) => t.put(registro, CLAVE));
  const bytes = (c) => (c.color ? c.color.byteLength + c.altura.byteLength : 0);
  return capas.reduce((n, c) => n + bytes(c), 0) + guardados.reduce((n, c) => n + bytes(c), 0);
}

// Devuelve { cuadro, mezcla, pasos } o null si no hay nada guardado (o no se puede leer).
// cuadro.capas: las capas de abajo hacia arriba. pasos: los pasos de deshacer guardados, del más reciente al más viejo
// (puede estar vacío), cada uno con la `capa` (id) a la que pertenece.
export async function leerCuadro() {
  return abrirRegistro(await conTienda('readonly', (t) => t.get(CLAVE)));
}

// Lo mismo, a partir de un registro ya leído (el del guardado automático o el de un cuadro de la galería).
export async function abrirRegistro(r) {
  if (!r || (r.version !== 1 && r.version !== 2)) return null;
  const abrirBytes = async (gz, c, a) => {
    let color = new Uint8Array(c);
    let altura = new Uint8Array(a);
    if (gz) [color, altura] = await Promise.all([pasar(color, new DecompressionStream('gzip')), pasar(altura, new DecompressionStream('gzip'))]);
    // La altura de 16 bits son números de 2 bytes: se arma una vista nueva sobre bytes alineados.
    return { color, altura: r.flotante ? new Uint16Array(altura.slice().buffer) : altura };
  };
  // Versión 1: un solo cuadro (sin capas): pasa a ser la capa 1.
  const origen = r.version === 1 ? [{ id: 1, nombre: 'Capa 1', visible: true, gz: r.gz, color: r.color, altura: r.altura }] : r.capas;
  const capas = [];
  for (const c of origen) capas.push({ id: c.id, nombre: c.nombre, visible: c.visible !== false, opacidad: Number.isFinite(c.opacidad) ? c.opacidad : 1, ...(await abrirBytes(c.gz, c.color, c.altura)) });
  const pasos = [];
  try {
    for (const p of r.pasos ?? []) {
      if (sinPixeles(p)) { pasos.push(p); continue; }
      const { color, altura } = await abrirBytes(p.gz, p.color, p.altura);
      pasos.push({ capa: p.capa ?? 1, x: p.x, y: p.y, w: p.w, h: p.h, color, altura });
    }
  } catch {
    pasos.length = 0; // el cuadro vale aunque el historial no se pueda leer
  }
  return {
    pasos,
    cuadro: { ancho: r.ancho, alto: r.alto, cssAncho: r.cssAncho, cssAlto: r.cssAlto, escala: r.escala, tela: r.tela, flotante: r.flotante, activa: r.activa ?? capas[capas.length - 1].id, capas, cintas: r.cintas ?? [] },
    mezcla: r.mezcla,
    fecha: r.fecha,
  };
}

export async function borrarCuadro() {
  await conTienda('readwrite', (t) => t.delete(CLAVE));
}

// ---- Las fotos del speedpaint del cuadro actual ----
// Cada foto (un Blob chico) va con su propia clave 'f<id>', y la clave 'indice' dice cuáles son y en qué orden: así, al
// sumar una foto solo se escribe esa foto, no todas.

// `cambio`: { nuevas: [{ id, blob }], quitadas: [ids], ids: [todos los ids en orden], cada }
export async function guardarProceso(cambio) {
  await transaccion('proceso', 'readwrite', (tx) => {
    const t = tx.objectStore('proceso');
    for (const id of cambio.quitadas) t.delete(`f${id}`);
    for (const f of cambio.nuevas) t.put(f.blob, `f${f.id}`);
    return t.put({ ids: cambio.ids, cada: cambio.cada }, 'indice');
  });
}

// Devuelve { fotos: [{ id, blob }], cada } o null si no hay nada.
export async function leerProceso() {
  return transaccion('proceso', 'readonly', (tx) => {
    const t = tx.objectStore('proceso');
    const indice = t.get('indice');
    const pedidos = [];
    indice.onsuccess = () => {
      for (const id of indice.result?.ids ?? []) pedidos.push([id, t.get(`f${id}`)]);
    };
    return () => {
      const ids = indice.result?.ids ?? [];
      const fotos = pedidos.filter(([, p]) => p.result instanceof Blob).map(([id, p]) => ({ id, blob: p.result }));
      return ids.length && fotos.length === ids.length ? { fotos, cada: indice.result.cada ?? 1 } : null;
    };
  });
}
