// Ayudas para las pruebas en el navegador (Chrome con Playwright). Se corren contra `npm run dev` (la app expone
// `window.__pintura` y compañía solo en desarrollo):
//
//   npm run dev                       # en una terminal
//   node pruebas/secador-borde.mjs    # en otra (necesita `playwright` instalado, con Chromium)
//
// La dirección se puede cambiar con la variable PRUEBA_URL.

import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
function cargarPlaywright() {
  for (const ruta of ['playwright', process.env.PLAYWRIGHT_DIR].filter(Boolean)) {
    try { return require(ruta); } catch { /* se prueba la siguiente */ }
  }
  throw new Error('Falta Playwright: instálalo (npm i -D playwright && npx playwright install chromium) o apunta PLAYWRIGHT_DIR a su carpeta.');
}
const { chromium } = cargarPlaywright();

export const URL_APP = process.env.PRUEBA_URL ?? 'http://127.0.0.1:5173/tarde-de-oleo/';

let fallas = 0;
export function ok(condicion, mensaje) {
  console.log(`${condicion ? 'OK   ' : 'FALLA'} ${mensaje}`);
  if (!condicion) { fallas++; process.exitCode = 1; }
}
export const hubo = () => fallas;

// La GPU por software (SwiftShader) basta para estas pruebas.
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

// Abre la app y toca "Empezar a pintar". movil = un Pixel 7 emulado (412 x 915, dedo).
export async function abrir({ movil = false, ancho = 1280, alto = 800, limpio = true } = {}) {
  const navegador = await chromium.launch({ args: ARGS });
  const contexto = await navegador.newContext(movil
    ? { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true }
    : { viewport: { width: ancho, height: alto }, acceptDownloads: true });
  const pagina = await contexto.newPage();
  const errores = [];
  pagina.on('console', (m) => {
    // El aviso de rendimiento de Chrome por leer píxeles de la GPU ya existía y no es un error.
    if (['error', 'warning'].includes(m.type()) && !/ReadPixels|willReadFrequently/.test(m.text())) { errores.push(`${m.type()}: ${m.text()}`); if (process.env.PRUEBA_DEPURAR) console.log('   !!', m.text().slice(0, 120)); }
  });
  pagina.on('pageerror', (e) => errores.push(`pageerror: ${e.message}`));
  await pagina.goto(URL_APP);
  if (limpio) { // sin cuadro guardado de pruebas anteriores
    await pagina.evaluate(() => indexedDB.deleteDatabase('tarde-de-oleo'));
    await pagina.reload();
  }
  await pagina.waitForFunction(() => !document.getElementById('empezar').disabled);
  await pagina.click('#empezar');
  return { navegador, contexto, pagina, errores };
}

// Un trazo con el mouse por varios puntos [[x, y], ...].
export async function trazo(pagina, puntos, pasos = 6) {
  await pagina.mouse.move(...puntos[0]);
  await pagina.mouse.down();
  for (let i = 1; i < puntos.length; i++) {
    const [x0, y0] = puntos[i - 1];
    const [x1, y1] = puntos[i];
    for (let s = 1; s <= pasos; s++) await pagina.mouse.move(x0 + ((x1 - x0) * s) / pasos, y0 + ((y1 - y0) * s) / pasos);
  }
  await pagina.mouse.up();
  await pagina.waitForTimeout(80);
}

// Llama a un método de window.__pintura.
export const pintura = (pagina, metodo, ...args) => pagina.evaluate(([m, a]) => window.__pintura[m](...a), [metodo, args]);

// El color final (con luz) de algunos píxeles del cuadro: [[x, y], ...] en píxeles del lienzo.
export const pixeles = (pagina, puntos) => pagina.evaluate(async (pts) => {
  const png = await window.__pintura.exportarPNG();
  const imagen = await createImageBitmap(png);
  const hoja = document.createElement('canvas');
  hoja.width = imagen.width;
  hoja.height = imagen.height;
  const g = hoja.getContext('2d', { willReadFrequently: true });
  g.drawImage(imagen, 0, 0);
  return pts.map(([x, y]) => Array.from(g.getImageData(x, y, 1, 1).data).slice(0, 3));
}, puntos);

export const cerca = (a, b, tolerancia = 40) => a.every((v, i) => Math.abs(v - b[i]) <= tolerancia);
