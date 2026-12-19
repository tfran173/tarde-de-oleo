// La galería en IndexedDB: cada cuadro salvado vive en cuatro tiendas (ver guardado.js) con el mismo id. Solo se guardan
// los cuadros que el pintor salva a propósito con "Salvar en la galería".

import { abrirRegistro, comprimirCuadro, transaccion } from './guardado.js';

const T_META = 'galeria';
const T_DATOS = 'galeria-datos';
const T_IMAGEN = 'galeria-imagen';
const T_PROCESO = 'galeria-proceso';
const TODAS = [T_META, T_DATOS, T_IMAGEN, T_PROCESO];

export const nuevoId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

// Salva (o actualiza, si el id ya existe) un cuadro.
//  - cuadro, mezcla: lo de pintura.leerEstado() (con todos los bytes) y paleta.estado()
//  - imagen: el PNG a tamaño completo; miniatura: un JPEG chico; fotos: los Blob del speedpaint; cada: cada cuántos cambios hubo foto
export async function salvar({ id, titulo, fecha, cuadro, mezcla, imagen, miniatura, fotos, cada }) {
  const registro = await comprimirCuadro(cuadro, mezcla); // comprime antes de abrir la transacción (no puede esperar adentro)
  const meta = { id, titulo, fecha: fecha ?? Date.now(), modificado: Date.now(), miniatura, ancho: cuadro.ancho, alto: cuadro.alto, fotos: fotos.length };
  await transaccion(TODAS, 'readwrite', (tx) => {
    tx.objectStore(T_DATOS).put({ registro }, id);
    tx.objectStore(T_IMAGEN).put(imagen, id);
    tx.objectStore(T_PROCESO).put({ fotos, cada }, id);
    return tx.objectStore(T_META).put(meta, id);
  });
  return meta;
}

// Los cuadros salvados, del más nuevo al más viejo (solo lo liviano: título, fecha, miniatura).
export async function listar() {
  const todos = await transaccion(T_META, 'readonly', (tx) => tx.objectStore(T_META).getAll());
  return (todos ?? []).sort((a, b) => b.modificado - a.modificado);
}

export const leerMeta = (id) => transaccion(T_META, 'readonly', (tx) => tx.objectStore(T_META).get(id));

export const leerImagen = (id) => transaccion(T_IMAGEN, 'readonly', (tx) => tx.objectStore(T_IMAGEN).get(id));

// { fotos: Blob[], cada } (puede estar vacío)
export async function leerProceso(id) {
  const r = await transaccion(T_PROCESO, 'readonly', (tx) => tx.objectStore(T_PROCESO).get(id));
  return { fotos: r?.fotos ?? [], cada: r?.cada ?? 3 };
}

// Todo lo necesario para seguir pintando: { cuadro, mezcla, titulo, fotos, cada } o null
export async function leerParaPintar(id) {
  const [meta, datos, proceso] = await Promise.all([
    leerMeta(id),
    transaccion(T_DATOS, 'readonly', (tx) => tx.objectStore(T_DATOS).get(id)),
    leerProceso(id),
  ]);
  const abierto = datos?.registro ? await abrirRegistro(datos.registro) : null;
  if (!meta || !abierto) return null;
  return { cuadro: abierto.cuadro, mezcla: abierto.mezcla, titulo: meta.titulo, fotos: proceso.fotos, cada: proceso.cada };
}

export async function cambiarTitulo(id, titulo) {
  await transaccion(T_META, 'readwrite', (tx) => {
    const t = tx.objectStore(T_META);
    const pedido = t.get(id);
    pedido.onsuccess = () => { if (pedido.result) t.put({ ...pedido.result, titulo }, id); };
    return pedido;
  });
}

export async function borrar(id) {
  await transaccion(TODAS, 'readwrite', (tx) => {
    for (const t of TODAS) tx.objectStore(t).delete(id);
  });
}
