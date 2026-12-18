// La mesa con 13 herramientas en distintos tamaños de pantalla: celular chico, celular normal, celular acostado, tablet, laptop y PC.
// Comprueba que no hay scroll de lado, que cada herramienta se ve entera y se puede tocar (36 px o más de ancho, 44 de alto),
// y que la franja de opciones (tamaño / cinta) se ve sin tener que bajar.
//
//   node pruebas/mesa-pantallas.mjs

import { abrir, ok } from './ayuda.mjs';

const PANTALLAS = [
  ['celular chico 360 x 640', 360, 640, true],
  ['celular 412 x 915', 412, 915, true],
  ['celular acostado 915 x 412', 915, 412, true],
  ['tablet 768 x 1024', 768, 1024, false],
  ['tablet acostada 1024 x 768', 1024, 768, false],
  ['laptop 1280 x 800', 1280, 800, false],
  ['PC 1920 x 1080', 1920, 1080, false],
];

const { navegador, contexto, pagina, errores } = await abrir({ movil: true });
const espera = (ms) => pagina.waitForTimeout(ms);
for (const [nombre, w, h, tactil] of PANTALLAS) {
  void tactil;
  await pagina.setViewportSize({ width: w, height: h });
  await pagina.evaluate(() => window.__mesa.abrir());
  await espera(900);
  const m = await pagina.evaluate(() => {
    const ventana = { w: innerWidth, h: innerHeight };
    const interior = document.getElementById('mesa-interior');
    const botones = [...document.querySelectorAll('#pinceles .pincel')].map((b) => { const r = b.getBoundingClientRect(); return { w: r.width, h: r.height, x0: r.left, x1: r.right, y0: r.top, y1: r.bottom }; });
    const opc = document.getElementById('opciones').getBoundingClientRect();
    const mesa = document.getElementById('mesa').getBoundingClientRect();
    return {
      ventana, n: botones.length,
      minAncho: Math.min(...botones.map((b) => b.w)), minAlto: Math.min(...botones.map((b) => b.h)),
      dentro: botones.every((b) => b.x0 >= 0 && b.x1 <= ventana.w + 0.5),
      ladoMesa: interior.scrollWidth <= interior.clientWidth + 1,
      ladoPagina: document.documentElement.scrollWidth <= ventana.w,
      opcionesVisibles: opc.top >= mesa.top && opc.bottom <= ventana.h,
      mesaAlto: mesa.height, estantes: new Set(botones.map((b) => Math.round(b.y0 / 10))).size,
      solapados: botones.some((a, i) => botones.some((b, j) => j > i && Math.abs(a.y0 - b.y0) < 5 && a.x1 > b.x0 + 2 && b.x1 > a.x0 + 2)),
    };
  });
  ok(m.n === 13, `${nombre}: 13 herramientas`);
  ok(m.dentro && m.ladoMesa && m.ladoPagina, `${nombre}: nada se sale por los lados`);
  ok(m.minAncho >= 36 && m.minAlto >= 44 && !m.solapados, `${nombre}: cada herramienta mide al menos ${m.minAncho.toFixed(0)} x ${m.minAlto.toFixed(0)} px y no se pisan`);
  ok(m.opcionesVisibles, `${nombre}: la franja de tamaño se ve sin bajar la mesa`);
  await pagina.screenshot({ path: `/tmp/claude-0/s/311417142033/scratchpad/caps/pantalla-${w}x${h}.png` });
  await pagina.evaluate(() => window.__mesa.cerrar());
  await espera(700);
}
ok(errores.length === 0, 'sin errores en la consola' + (errores.length ? ': ' + errores.join(' | ') : ''));
void contexto;
await navegador.close();
