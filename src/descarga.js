// Bajar un archivo (un Blob) con un nombre. Funciona en PC y en Chrome de Android.
export function descargar(blob, nombre) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

// Un nombre de archivo sano a partir de un título ("Tarde de otoño" -> "tarde-de-otono").
export function nombreDeArchivo(titulo, respaldo = 'cuadro') {
  const base = String(titulo ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return base || respaldo;
}
