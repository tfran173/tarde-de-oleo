// Spray (nubecita de color que se acumula) y esponja (patrón poroso con relieve): cómo se ven, cómo se mezclan y que
// funcionan con las capas, deshacer y rehacer, el guardado automático y guardar PNG.
//
//   node pruebas/spray-esponja.mjs            # PC (mouse)
//   node pruebas/spray-esponja.mjs --movil    # celular emulado (el spray se mantiene con un dedo de verdad)

import { abrir, ok, pintura, pixeles, trazo } from './ayuda.mjs';

const movil = process.argv.includes('--movil');
const { navegador, contexto, pagina, errores } = await abrir({ movil });
const P = (m, ...a) => pintura(pagina, m, ...a);
const usar = (n, hex) => pagina.evaluate(([n, hex]) => { window.__pintura.fijarPincel(n); if (hex) window.__pintura.cargarPincel(hex, 1); }, [n, hex]);
const espera = (ms) => pagina.waitForTimeout(ms);
const W = pagina.viewportSize().width;

// Un punto del lienzo (píxeles de pantalla) y los pixeles reales del cuadro (el motor llega hasta 2x).
const caja = await pagina.evaluate(() => { const r = document.getElementById('lienzo').getBoundingClientRect(); const c = document.getElementById('lienzo'); return { x: r.left, y: r.top, d: c.width / c.clientWidth }; });
const enLienzo = (x, y) => [Math.round((x - caja.x) * caja.d), Math.round((y - caja.y) * caja.d)];

// Mantener apretado en un punto: con mouse o con un dedo (celular).
async function mantener(x, y, ms) {
  if (!movil) {
    await pagina.mouse.move(x, y);
    await pagina.mouse.down();
    await espera(ms);
    await pagina.mouse.up();
  } else {
    const cdp = await contexto.newCDPSession(pagina);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await espera(ms);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  }
  await espera(120);
}
const toque = async (x, y) => { await pagina.mouse.move(x, y); await pagina.mouse.down(); await pagina.mouse.up(); await espera(120); };

// Mide la capa de arriba (la elegida) alrededor de un punto: lee color y altura del cuadro, dentro del navegador.
// devuelve { alfaCentro, perfil[0..10] (alfa a 0,0 / 0,1 / ... 1,0 del radio), alturaMax, alturaMedia, cobertura, huecos, mascara }
const medir = (x, y, radioCss) => pagina.evaluate(([cx, cy, R]) => {
  const e = window.__pintura.leerEstado();
  const capa = e.capas.find((c) => c.id === e.activa);
  const { ancho, alto } = e;
  const mitad = (u) => { const s = u & 0x8000 ? -1 : 1, ex = (u >> 10) & 31, m = u & 1023; return ex === 0 ? s * m * 2 ** -24 : s * (1 + m / 1024) * 2 ** (ex - 15); };
  const alfa = (px, py) => (px < 0 || py < 0 || px >= ancho || py >= alto ? 0 : capa.color[((alto - 1 - py) * ancho + px) * 4 + 3] / 255);
  const alt = (px, py) => (px < 0 || py < 0 || px >= ancho || py >= alto ? 0 : mitad(capa.altura[(alto - 1 - py) * ancho + px]));
  const r = R * (ancho / document.getElementById('lienzo').clientWidth);
  const media = (f) => {
    let s = 0, n = 0;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { s += f(cx + dx, cy + dy); n++; }
    return s / n;
  };
  const perfil = [];
  for (let k = 0; k <= 10; k++) {
    const rr = (r * k) / 10;
    let s = 0, n = 0;
    for (let a = 0; a < 360; a += 6) { const t = (a * Math.PI) / 180; s += alfa(Math.round(cx + rr * Math.cos(t)), Math.round(cy + rr * Math.sin(t))); n++; }
    perfil.push(s / n);
  }
  let aMax = 0, aSuma = 0, cubiertos = 0, total = 0, huecos = 0, dentro = 0;
  const mascara = [];
  for (let dy = -Math.round(r); dy <= Math.round(r); dy++) {
    for (let dx = -Math.round(r); dx <= Math.round(r); dx++) {
      const h = alt(cx + dx, cy + dy);
      const a = alfa(cx + dx, cy + dy);
      aMax = Math.max(aMax, h);
      if (Math.hypot(dx, dy) <= r) {
        total++;
        if (a > 0.5) { cubiertos++; aSuma += h; }
        if (Math.hypot(dx, dy) <= r * 0.45) { dentro++; if (a < 0.1) huecos++; }
        mascara.push(a > 0.5 ? 1 : 0);
      }
    }
  }
  return { alfaCentro: media(alfa), perfil, alturaMax: aMax, alturaMedia: cubiertos ? aSuma / cubiertos : 0, cobertura: cubiertos / total, huecos: huecos / Math.max(1, dentro), mascara };
}, [...enLienzo(x, y), radioCss]);

// Una "huella" de cada capa (su color y su altura) para comparar sin traer todos los bytes.
const huella = () => pagina.evaluate(() => {
  const e = window.__pintura.leerEstado();
  const h = (arr) => { let x = 2166136261; for (let i = 0; i < arr.length; i += 3) { x ^= arr[i]; x = Math.imul(x, 16777619); } return x >>> 0; };
  return Object.fromEntries(e.capas.map((c) => [c.id, { color: h(c.color), todo: `${h(c.color)}/${h(c.altura)}` }]));
});

const XC = Math.round(W * 0.5);
const YC = 100;

// ============================ Bandeja de la mesa ============================
await pagina.evaluate(() => window.__mesa.abrir());
await espera(800);
for (const h of ['esponja', 'spray']) {
  await pagina.click('#familia-efectos'); // las herramientas van en familias: se muestra la que toca
  const b = pagina.locator(`[data-pincel="${h}"]`);
  await b.scrollIntoViewIfNeeded();
  if (movil) await b.tap(); else await b.click();
  await espera(100);
  ok((await b.getAttribute('aria-pressed')) === 'true' && (await P('herramienta')) === h, `el botón de la bandeja elige ${h}`);
}
const anchos = [];
for (const f of ['pinceles', 'espatulas', 'efectos', 'utilidades']) {
  await pagina.click(`#familia-${f}`);
  anchos.push(...(await pagina.evaluate(() => [...document.querySelectorAll('#pinceles .estante:not([hidden]) .pincel')].map((b) => Math.round(b.getBoundingClientRect().width)))));
}
ok(anchos.length === 13 && anchos.every((w) => w >= 40), `las 4 familias suman 13 herramientas, todas de 40 px o más de ancho (${anchos.join(',')})`);
ok(await pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sin scroll horizontal');
await pagina.reload();
await pagina.waitForFunction(() => !document.getElementById('empezar').disabled);
ok((await P('herramienta')) === 'spray', 'al recargar se recuerda la herramienta elegida');
await pagina.click('#empezar');
await pagina.evaluate(() => window.__mesa.cerrar());
await espera(800);

// ============================ Spray ============================
await P('lienzoNuevo');
await usar('spray', '#C8231E');
const reservaAntes = await P('reserva');
await mantener(XC, YC, 450);
const s1 = await medir(XC, YC, 55);
await mantener(XC, YC, 1500);
const s2 = await medir(XC, YC, 55);
ok(s1.alfaCentro > 0.04, `un toque corto deja una nubecita (alfa del centro ${s1.alfaCentro.toFixed(2)})`);
ok(s2.alfaCentro > s1.alfaCentro + 0.15 && s2.alfaCentro > 0.85, `mantenerlo apretado la va acumulando (de ${s1.alfaCentro.toFixed(2)} a ${s2.alfaCentro.toFixed(2)} en 2 segundos)`);
const bajan = s2.perfil.every((v, i) => i === 0 || v <= s2.perfil[i - 1] + 0.04);
const saltoMax = Math.max(...s2.perfil.slice(1).map((v, i) => Math.abs(v - s2.perfil[i])));
ok(bajan && s2.perfil[10] < 0.03 && saltoMax < 0.4, `sin bordes: el alfa baja suave hasta cero (${s2.perfil.map((v) => v.toFixed(2)).join(' ')})`);
ok(s2.alturaMax < 0.1, `casi sin relieve (altura máxima ${s2.alturaMax.toFixed(3)} de 1; un pincel redondo llega a 0,9)`);
ok(Math.abs((await P('reserva')) - reservaAntes) < 1e-6, 'el spray no gasta la pintura del pincel');
await P('lienzoNuevo');
await usar('spray', '#C8231E');
await toque(XC, YC);
ok((await medir(XC, YC, 55)).alfaCentro > 0.02, 'un toque rapidísimo también deja marca');

// Mezcla espectral: amarillo sobre azul da verde (con "color encima" quedaría un gris apagado)
await P('lienzoNuevo');
await usar('grande', '#2A3FA0');
await trazo(pagina, [[W * 0.15, YC], [W * 0.85, YC]], 8);
await usar('spray', '#F2D21E');
await mantener(XC, YC, 1200);
const [anillo] = await pixeles(pagina, [enLienzo(XC + 28, YC)]);
ok(anillo[1] > anillo[2] + 25 && anillo[1] > anillo[0] + 15, `amarillo sobre azul se mezcla en verde en el borde de la nube (${anillo})`);
await mantener(XC, YC, 2200); // el azul pesa mucho en la mezcla: con unos segundos más el centro queda amarillo
const [centro] = await pixeles(pagina, [enLienzo(XC, YC)]);
ok(centro[0] > 150 && centro[1] > 150 && centro[2] < 120, `y en el centro, ya acumulado, queda el amarillo (${centro})`);

// Capas, deshacer y rehacer
await P('lienzoNuevo');
await usar('grande', '#C8231E');
await trazo(pagina, [[W * 0.2, YC], [W * 0.8, YC]], 8);
const c1 = (await P('capas'))[0].id;
await P('agregarCapa');
const c2 = (await P('capas')).find((c) => c.activa).id;
const h0 = await huella();
const pruebaHerramienta = async (nombre, hex, gesto) => {
  await usar(nombre, hex);
  const antes = await huella();
  await gesto();
  const tras = await huella();
  ok(tras[c1].todo === antes[c1].todo && tras[c2].todo !== antes[c2].todo, `${nombre}: pinta solo en la capa elegida`);
  await P('deshacer');
  const des = await huella();
  ok(des[c1].todo === antes[c1].todo && des[c2].todo === antes[c2].todo, `${nombre}: deshacer deja todo idéntico`);
  await P('rehacer');
  const reh = await huella();
  ok(reh[c1].todo === tras[c1].todo && reh[c2].todo === tras[c2].todo, `${nombre}: rehacer devuelve todo idéntico`);
  return tras;
};
await pruebaHerramienta('spray', '#2A3FA0', () => mantener(XC, YC + 20, 900));
await pruebaHerramienta('esponja', '#2F6B2A', () => trazo(pagina, [[W * 0.2, YC + 40], [W * 0.8, YC + 40]], 20));
void h0;

// Capa oculta: avisa en vez de pintar
await P('fijarVisible', c2, false);
const antesOculta = await huella();
await usar('spray', '#2A3FA0');
await mantener(XC, YC, 300);
ok((await huella())[c2].todo === antesOculta[c2].todo && /oculta/.test(await pagina.evaluate(() => document.getElementById('toast').textContent)), 'en una capa oculta no pinta y avisa');
await P('fijarVisible', c2, true);

// Guardado automático: recargar deja el color idéntico; guardar PNG
const antes = await huella();
await pagina.evaluate(() => window.__guardado.guardarAhora());
await espera(500);
await pagina.reload();
await pagina.waitForFunction(() => !document.getElementById('empezar').disabled);
const despues = await huella();
ok(Object.keys(antes).every((k) => antes[k].color === despues[k]?.color), 'tras recargar el color de cada capa vuelve idéntico (con spray y esponja)');
await pagina.click('#empezar');
const png = await pagina.evaluate(async () => { const b = await window.__pintura.exportarPNG(); return b.type + ':' + b.size; });
ok(/^image\/png:\d+$/.test(png), `guardar PNG funciona (${png})`);
let pasos = 0;
while (await P('deshacer')) pasos++;
ok(pasos >= 3, `el historial con spray y esponja sobrevive a recargar (${pasos} pasos)`);

// ============================ Esponja ============================
await P('lienzoNuevo');
await usar('esponja', '#C8231E');
const resEsp = await P('reserva');
await toque(W * 0.25, YC);
await toque(W * 0.5, YC);
await toque(W * 0.75, YC);
const e1 = await medir(W * 0.25, YC, 30);
const e2 = await medir(W * 0.5, YC, 30);
ok(e1.cobertura > 0.2 && e1.cobertura < 0.75 && e1.huecos > 0.03, `deja un parche poroso, no liso (cubre ${(e1.cobertura * 100).toFixed(0)} % de su huella, ${(e1.huecos * 100).toFixed(0)} % de huecos adentro)`);
ok(e1.alturaMedia > 0.2 && e1.alturaMax > 0.4, `con relieve (altura media ${e1.alturaMedia.toFixed(2)}, máxima ${e1.alturaMax.toFixed(2)})`);
let distintos = 0;
for (let i = 0; i < e1.mascara.length; i++) if (e1.mascara[i] !== e2.mascara[i]) distintos++;
ok(distintos / e1.mascara.length > 0.15, `cada toque es distinto (${((distintos / e1.mascara.length) * 100).toFixed(0)} % de los puntos cambian entre dos toques)`);
ok(Math.abs((await P('reserva')) - resEsp) < 0.05, 'tres toques casi no gastan la pintura');
await P('lienzoNuevo');
await usar('esponja', '#2F6B2A');
await trazo(pagina, [[W * 0.1, YC], [W * 0.9, YC]], 30);
const arrastre = await pagina.evaluate(([y]) => {
  const e = window.__pintura.leerEstado();
  const capa = e.capas.find((c) => c.id === e.activa);
  const { ancho, alto } = e;
  let minX = ancho, maxX = 0;
  for (let py = 0; py < alto; py++) for (let px = 0; px < ancho; px++) if (capa.color[((alto - 1 - py) * ancho + px) * 4 + 3] > 128) { minX = Math.min(minX, px); maxX = Math.max(maxX, px); }
  return { largo: (maxX - minX) / (ancho / document.getElementById('lienzo').clientWidth), y };
}, [YC]);
ok(arrastre.largo > W * 0.8 * 0.9, `arrastrarla deja toques a lo largo del trazo (${Math.round(arrastre.largo)} px de ${Math.round(W * 0.8)})`);

ok(errores.length === 0, `sin errores en la consola ${errores.join(' | ')}`);
await navegador.close();
