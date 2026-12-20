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
export async function abrir({ movil = false, ancho = 1280, alto = 800, limpio = true, conGuia = false } = {}) {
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
  // La guía de la primera vez es un diálogo que tapa todo: las pruebas la dan por vista (guia.mjs la prueba aparte).
  if (!conGuia) await pagina.evaluate(() => localStorage.setItem('guia-vista', 'si'));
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

// ---- Medidas dentro del navegador (para las herramientas nuevas) ----
// Instala window.__t: lee las capas de la app y mide zonas del cuadro. Todas las medidas usan píxeles CSS de la pantalla.
export async function instalarMedidas(pagina) {
  await pagina.evaluate(() => {
    const mitad = (u) => { const s = u & 0x8000 ? -1 : 1, ex = (u >> 10) & 31, m = u & 1023; return ex === 0 ? s * m * 2 ** -24 : s * (1 + m / 1024) * 2 ** (ex - 15); };
    const lienzo = document.getElementById('lienzo');
    const caja = () => { const r = lienzo.getBoundingClientRect(); return { x: r.left, y: r.top, d: lienzo.width / lienzo.clientWidth }; };
    // Una capa como { W, H, a(x, y), h(x, y), rgb(x, y) } en píxeles del cuadro (y hacia abajo).
    const capa = (k) => {
      const e = window.__pintura.leerEstado();
      const c = e.capas[k];
      const { ancho: W, alto: H, flotante } = e;
      const i = (x, y) => (H - 1 - y) * W + x;
      return {
        W, H,
        a: (x, y) => c.color[i(x, y) * 4 + 3],
        h: (x, y) => (flotante ? mitad(c.altura[i(x, y)]) : c.altura[i(x, y)] / 255),
        rgb: (x, y) => [c.color[i(x, y) * 4], c.color[i(x, y) * 4 + 1], c.color[i(x, y) * 4 + 2]],
        bytes: c.color,
      };
    };
    window.__t = {
      caja,
      px: (x, y) => { const b = caja(); return [Math.round((x - b.x) * b.d), Math.round((y - b.y) * b.d)]; },
      capa,
      // Estadísticas de una zona (x0, y0, x1, y1 en píxeles CSS de la pantalla) de la capa k.
      zona(k, x0, y0, x1, y1) {
        const L = capa(k);
        const [a0, b0] = window.__t.px(x0, y0);
        const [a1, b1] = window.__t.px(x1, y1);
        let n = 0, lleno = 0, vacio = 0, suma = 0, nAlt = 0, rug = 0, nRug = 0, huella = 2166136261;
        for (let y = Math.max(1, b0); y < Math.min(L.H - 1, b1); y++) {
          for (let x = Math.max(1, a0); x < Math.min(L.W - 1, a1); x++) {
            const al = L.a(x, y);
            n++;
            if (al > 128) lleno++;
            if (al < 20) vacio++;
            if (al > 200) {
              const h = L.h(x, y);
              suma += h; nAlt++;
              rug += Math.abs(L.h(x + 1, y) - L.h(x - 1, y)) + Math.abs(L.h(x, y + 1) - L.h(x, y - 1));
              nRug++;
            }
            const q = ((L.H - 1 - y) * L.W + x) * 4;
            for (let j = 0; j < 4; j++) huella = Math.imul(huella ^ L.bytes[q + j], 16777619) >>> 0;
          }
        }
        return { n, lleno: lleno / n, vacio: vacio / n, alturaMedia: nAlt ? suma / nAlt : 0, rugosidad: nRug ? rug / nRug : 0, nRug, huella };
      },
      // La altura de toda la zona, para compararla antes y después: una lista plana.
      alturas(k, x0, y0, x1, y1) {
        const L = capa(k);
        const [a0, b0] = window.__t.px(x0, y0);
        const [a1, b1] = window.__t.px(x1, y1);
        const salida = [];
        for (let y = b0; y < b1; y++) for (let x = a0; x < a1; x++) salida.push(L.a(x, y) > 200 ? L.h(x, y) : -1);
        return salida;
      },
      // Alfa a lo largo de una columna (x fija, de y0 a y1, en píxeles CSS).
      columna(k, x, y0, y1) {
        const L = capa(k);
        const [a, b0] = window.__t.px(x, y0);
        const [, b1] = window.__t.px(x, y1);
        const s = [];
        for (let y = b0; y <= b1; y++) s.push(L.a(a, y));
        return { desde: b0, valores: s };
      },
      alfa(k, x, y) { const [a, b] = window.__t.px(x, y); return capa(k).a(a, b); },
    };
  });
}
