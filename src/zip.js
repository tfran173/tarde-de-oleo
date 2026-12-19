// Un .zip sencillo (sin comprimir: los PNG ya vienen comprimidos), para bajar todos los cuadros de una vez.

const TABLA = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = TABLA[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// archivos: [{ nombre, blob }]. Devuelve un Blob application/zip.
export async function crearZip(archivos) {
  const texto = new TextEncoder();
  const f = new Date();
  const hora = (f.getHours() << 11) | (f.getMinutes() << 5) | (f.getSeconds() >> 1);
  const dia = ((Math.max(1980, f.getFullYear()) - 1980) << 9) | ((f.getMonth() + 1) << 5) | f.getDate();
  const partes = [];
  const central = [];
  let posicion = 0;
  for (const { nombre, blob } of archivos) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const nom = texto.encode(nombre);
    const crc = crc32(bytes);
    const cab = new DataView(new ArrayBuffer(30));
    cab.setUint32(0, 0x04034b50, true);
    cab.setUint16(4, 20, true);
    cab.setUint16(6, 0x0800, true); // nombres en UTF-8
    cab.setUint16(8, 0, true); // sin comprimir
    cab.setUint16(10, hora, true);
    cab.setUint16(12, dia, true);
    cab.setUint32(14, crc, true);
    cab.setUint32(18, bytes.length, true);
    cab.setUint32(22, bytes.length, true);
    cab.setUint16(26, nom.length, true);
    cab.setUint16(28, 0, true);
    partes.push(cab.buffer, nom, bytes);
    const ent = new DataView(new ArrayBuffer(46));
    ent.setUint32(0, 0x02014b50, true);
    ent.setUint16(4, 20, true);
    ent.setUint16(6, 20, true);
    ent.setUint16(8, 0x0800, true);
    ent.setUint16(10, 0, true);
    ent.setUint16(12, hora, true);
    ent.setUint16(14, dia, true);
    ent.setUint32(16, crc, true);
    ent.setUint32(20, bytes.length, true);
    ent.setUint32(24, bytes.length, true);
    ent.setUint16(28, nom.length, true);
    ent.setUint32(42, posicion, true);
    central.push(ent.buffer, nom);
    posicion += 30 + nom.length + bytes.length;
  }
  const tamanoCentral = central.reduce((s, p) => s + (p.byteLength ?? p.length), 0);
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true);
  fin.setUint16(8, archivos.length, true);
  fin.setUint16(10, archivos.length, true);
  fin.setUint32(12, tamanoCentral, true);
  fin.setUint32(16, posicion, true);
  return new Blob([...partes, ...central, fin.buffer], { type: 'application/zip' });
}
