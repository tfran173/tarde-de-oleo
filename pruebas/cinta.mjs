// Cinta de pintor: marca una zona para pintar encima sin pasarse (bordes rectos como un horizonte) y se puede quitar.
//
//   node pruebas/cinta.mjs            # PC
//   node pruebas/cinta.mjs --movil    # celular emulado (dedo de verdad)
//
// Comprueba: el borde recto (horizontal y en diagonal), que la pintura no entra en lo tapado, que al quitar la cinta se pinta
// de nuevo, deshacer y rehacer, capas, borrador / secador / spray / alisador, lienzo nuevo, autoguardado (y recargar), y los
// gestos de verdad (arrastrar para tender, enderezar un horizonte, tocar para quitar).

import { abrir, ok, instalarMedidas, trazo } from './ayuda.mjs';

const movil = process.argv.includes('--movil');
const { navegador, contexto, pagina, errores } = await abrir({ movil });
await instalarMedidas(pagina);
const W = pagina.viewportSize().width;
const H = pagina.viewportSize().height;
const P = (m, ...a) => pagina.evaluate(([m, a]) => window.__pintura[m](...a), [m, a]);
const usar = (n, hex) => pagina.evaluate(([n, hex]) => { window.__pintura.fijarPincel(n); if (hex) window.__pintura.cargarPincel(hex, 1); }, [n, hex]);
const espera = (ms) => pagina.waitForTimeout(ms);
const cdp = movil ? await contexto.newCDPSession(pagina) : null;
// Las cintas viven en coordenadas del lienzo (que tiene un margen en la pantalla); los trazos y las medidas, en las de la pantalla.
const caja = await pagina.evaluate(() => window.__t.caja());
const cinta = (ax, ay, bx, by) => P('ponerCinta', ax - caja.x, ay - caja.y, bx - caja.x, by - caja.y);
const alfa = (k, x, y) => pagina.evaluate(([k, x, y]) => window.__t.alfa(k, x, y), [k, x, y]);
const zona = (k, x0, y0, x1, y1) => pagina.evaluate(([k, a, b, c, d]) => window.__t.zona(k, a, b, c, d), [k, x0, y0, x1, y1]);

// Un arrastre de verdad: con mouse, o con un dedo en el celular.
async function arrastrar(a, b, pasos = 12) {
  if (!movil) {
    await pagina.mouse.move(...a);
    await pagina.mouse.down();
    for (let i = 1; i <= pasos; i++) await pagina.mouse.move(a[0] + ((b[0] - a[0]) * i) / pasos, a[1] + ((b[1] - a[1]) * i) / pasos);
    await pagina.mouse.up();
  } else {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a[0], y: a[1] }] });
    for (let i = 1; i <= pasos; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a[0] + ((b[0] - a[0]) * i) / pasos, y: a[1] + ((b[1] - a[1]) * i) / pasos }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  await espera(120);
}
const pintar = (a, b, ancho = 30) => (movil ? arrastrar(a, b, 14) : trazo(pagina, [a, b], 14));
const elegir = async (n) => { await pagina.evaluate((n) => document.querySelector(`[data-pincel="${n}"]`).click(), n); };

// ---- Cinta horizontal (un horizonte): de izquierda a derecha tapa lo de abajo ----
const yH = Math.round(H * 0.45);
const x0 = 40, x1 = W - 40;
ok((await cinta(x0, yH, x1, yH)) === 0, 'se tiende una cinta horizontal');
let c = await P('cintas');
ok(c.length === 1 && Math.abs(c[0].nx) < 1e-9 && Math.abs(c[0].ny - 1) < 1e-9, 'de izquierda a derecha tapa lo de abajo (la normal mira hacia abajo)');
await usar('grande', '#C8231E');
await pintar([x0 + 100, yH - 120], [x0 + 100, yH + 120]);
await pintar([x0 + 220, yH - 90], [x0 + 330, yH + 100]);
const col = await pagina.evaluate(([x, y]) => window.__t.columna(0, x, y - 40, y + 40), [x0 + 100, yH]);
const yBorde = col.valores.findIndex((v, i) => i > 0 && v < 128 && col.valores[i - 1] >= 128);
const d = caja.d;
const esperado = await pagina.evaluate((y) => window.__t.px(0, y)[1], yH);
ok(col.valores[2] > 250, 'arriba de la cinta se pinta de verdad');
ok(col.valores.slice(-20).every((v) => v === 0), 'debajo de la cinta no entra ni un poquito de pintura');
ok(yBorde >= 0 && Math.abs(col.desde + yBorde - esperado) <= 1.5 * d, `la pintura se corta justo en la cinta (borde en ${col.desde + yBorde}, cinta en ${esperado})`);
const tapado = await zona(0, x0 + 10, yH + 2, x1 - 10, yH + 150);
ok(tapado.lleno === 0 && tapado.vacio === 1, 'toda la zona tapada queda sin pintura');

// ---- El borde es recto también en diagonal ----
await P('lienzoNuevo');
const A = [60, 80], B = [W - 80, 80 + Math.round((H * 0.4) * 0.8)];
ok((await cinta(A[0], A[1], B[0], B[1])) === 0, 'se tiende una cinta en diagonal');
c = await P('cintas');
await usar('grande', '#2A3FA0');
await pintar(A, B); // un trazo grueso justo sobre la recta: la mitad cae de cada lado
// puntos a ambos lados de la recta, a 4 px de ella
const lados = await pagina.evaluate(([ci, cj, xs]) => xs.map((x) => {
  const t = [ci.ny, -ci.nx];
  const px = ci.x + cj.x + t[0] * (x - ci.x - cj.x) / (t[0] || 1); // pantalla = lienzo + margen
  const py = ci.y + cj.y + t[1] * (x - ci.x - cj.x) / (t[0] || 1);
  return { libre: window.__t.alfa(0, px - ci.nx * 4, py - ci.ny * 4), tapado: window.__t.alfa(0, px + ci.nx * 4, py + ci.ny * 4) };
}), [c[0], { x: caja.x, y: caja.y }, [0.2, 0.35, 0.5, 0.65, 0.8].map((t) => A[0] + t * (B[0] - A[0]))]);
ok(lados.every((l) => l.libre > 200 && l.tapado === 0), 'en diagonal: 4 px antes de la cinta hay pintura y 4 px después, nada (' + lados.map((l) => `${l.libre}/${l.tapado}`).join(' ') + ')');

// ---- Quitar la cinta: se puede pintar de nuevo ----
ok(await P('quitarCinta', 0), 'se quita la cinta');
ok((await P('cintas')).length === 0, 'ya no hay cintas');
await pintar([B[0] - 60, B[1] - 30], [B[0] - 60, B[1] + 140]);
ok((await alfa(0, B[0] - 60, B[1] + 60)) > 200, 'sin cinta, se pinta donde antes estaba tapado');

// ---- Deshacer y rehacer (la cinta es un paso del historial) ----
await P('lienzoNuevo');
const yD = Math.round(H * 0.4);
await cinta(30, yD, W - 30, yD);
ok((await P('cintas')).length === 1, 'cinta puesta');
await P('deshacer');
ok((await P('cintas')).length === 0, 'deshacer quita la cinta');
await P('rehacer');
ok((await P('cintas')).length === 1, 'rehacer la vuelve a poner');
await pintar([200, yD - 60], [200, yD + 60]);
ok((await alfa(0, 200, yD + 30)) === 0, 'tras rehacer vuelve a tapar');
await P('deshacer'); // el trazo
await P('deshacer'); // la cinta
await pintar([200, yD - 60], [200, yD + 60]);
ok((await alfa(0, 200, yD + 30)) > 200, 'con la cinta deshecha el trazo pasa de largo');

// ---- Capas: la cinta tapa lo mismo en cualquier capa ----
await P('lienzoNuevo');
await cinta(30, yD, W - 30, yD);
await P('agregarCapa');
await usar('grande', '#2A3FA0');
await pintar([300, yD - 60], [300, yD + 60]);
ok((await alfa(1, 300, yD - 20)) > 200 && (await alfa(1, 300, yD + 20)) === 0, 'en la capa 2 también se corta en la cinta');

// ---- Lo tapado no se borra, no se mezcla, no se alisa ni recibe spray ----
await P('lienzoNuevo');
await usar('grande', '#C8231E');
await pintar([100, yD - 50], [W - 100, yD - 50]);
await pintar([100, yD + 50], [W - 100, yD + 50]);
await cinta(30, yD, W - 30, yD);
const antes = await zona(0, 120, yD + 36, W - 120, yD + 90);       // pintura que ya estaba debajo de la cinta (tapada)
const antesLibre = await zona(0, 120, yD - 70, W - 120, yD - 30);   // y la que está del lado libre
await usar('borrador');
await pintar([110, yD + 50], [W - 110, yD + 50]);
await pintar([110, yD - 50], [W - 110, yD - 50]);
const trasBorrar = await zona(0, 120, yD + 36, W - 120, yD + 90);
const trasBorrarLibre = await zona(0, 120, yD - 70, W - 120, yD - 30);
ok(trasBorrar.huella === antes.huella, 'el borrador no borra lo que está tapado');
ok(trasBorrarLibre.lleno < antesLibre.lleno * 0.5, 'pero sí borra del lado libre (control)');
await usar('secador');
await pintar([110, yD + 40], [W - 110, yD + 60]);
const trasSecar = await zona(0, 120, yD + 36, W - 120, yD + 90);
ok(trasSecar.huella === antes.huella, 'el secador no toca lo tapado');
await usar('alisador');
await pintar([110, yD + 40], [W - 110, yD + 60]);
const trasAlisar = await zona(0, 120, yD + 36, W - 120, yD + 90);
ok(trasAlisar.huella === antes.huella, 'el alisador no toca lo tapado');
await usar('spray', '#2A3FA0');
await pintar([110, yD + 70], [W - 110, yD + 75]);
const yS = yD + 190; // un lugar donde no había pintura (el pincel grande llegó hasta yD + 115)
await pagina.evaluate(([x, y]) => { window.__pintura.empezarTrazo(99, { x: x - 16, y: y - 16, p: 1 }); }, [W / 2, yS]);
await espera(500);
await pagina.evaluate(() => window.__pintura.terminarTrazo(99));
const trasRociar = await zona(0, 120, yD + 36, W - 120, yD + 90);
ok(trasRociar.huella === antes.huella, 'el spray no pinta lo tapado');
ok((await alfa(0, W / 2, yS)) === 0, 'ni siquiera con el spray quieto un buen rato');
// control: el mismo spray del lado libre sí pinta
await pagina.evaluate(([x, y]) => { window.__pintura.empezarTrazo(98, { x: x - 16, y: y - 16, p: 1 }); }, [W / 2, 40]);
await espera(500);
await pagina.evaluate(() => window.__pintura.terminarTrazo(98));
ok((await alfa(0, W / 2, 40)) > 60, 'y el spray del lado libre sí pinta (control)');

// ---- Lienzo nuevo quita las cintas (y se puede deshacer) ----
await P('lienzoNuevo');
ok((await P('cintas')).length === 0, 'lienzo nuevo no trae cinta');
await P('deshacer');
ok((await P('cintas')).length === 1, 'deshacer el lienzo nuevo devuelve la cinta');

// ---- Autoguardado: la cinta y su historial sobreviven a recargar ----
await P('lienzoNuevo');
await cinta(30, yD, W - 30, yD);
await pagina.evaluate(() => window.__guardado.guardarAhora());
await espera(400);
await pagina.reload();
await pagina.waitForFunction(() => !document.getElementById('empezar').disabled);
await pagina.click('#empezar');
await instalarMedidas(pagina);
ok((await P('cintas')).length === 1, 'tras recargar, la cinta sigue en su lugar');
ok(await pagina.evaluate(() => document.querySelectorAll('#cintas .tira').length === 1), 'y se vuelve a ver sobre el lienzo');
await usar('grande', '#2A3FA0');
await pintar([W / 2, yD - 60], [W / 2, yD + 60]);
ok((await alfa(0, W / 2, yD - 30)) > 200 && (await alfa(0, W / 2, yD + 30)) === 0, 'después de recargar sigue tapando (y pinta del lado libre)');
await P('deshacer'); // el trazo
await P('deshacer'); // la cinta (paso guardado)
ok((await P('cintas')).length === 0, 'el paso de poner la cinta también se pudo deshacer tras recargar');
await P('rehacer');
await P('rehacer');
ok((await P('cintas')).length === 1, 'y se puede rehacer');

// ---- Gestos de verdad con la herramienta Cinta ----
await P('lienzoNuevo');
await elegir('cinta');
await pagina.evaluate(() => window.__mesa.cerrar?.());
const yG = Math.round(H * 0.3);
await arrastrar([60, yG], [W - 60, yG + 4]); // casi horizontal: se endereza solo
c = await P('cintas');
ok(c.length === 1, 'arrastrar con la herramienta tiende una cinta');
ok(c.length === 1 && c[0].nx === 0 && Math.abs(c[0].ny - 1) === 0, 'una línea casi horizontal queda exactamente horizontal');
ok(await pagina.evaluate(() => document.querySelectorAll('#cintas .tira').length === 1), 'se ve la tira de cinta sobre el lienzo');
await arrastrar([W / 2, yG + 100], [W / 2 + 120, yG + 100 + 90]);
ok((await P('cintas')).length === 2, 'se pueden tender varias cintas');
await arrastrar([W - 100, yG + 200], [W - 100, yG + 260]);
ok((await P('cintas')).length === 3, 'también una línea vertical (de arriba abajo tapa la izquierda)');
ok((await P('cintas'))[2].nx === -1, 'la normal de una línea que baja mira a la izquierda');
// tocar una cinta con la herramienta la quita
await pagina.evaluate(() => { window.__toque = true; });
const sobre = await pagina.evaluate(() => { const c = window.__pintura.cintas()[0]; const b = window.__t.caja(); return [c.x + b.x + 300, c.y + b.y + 8]; });
if (!movil) { await pagina.mouse.move(...sobre); await pagina.mouse.down(); await pagina.mouse.up(); } else { await pagina.touchscreen.tap(...sobre); }
await espera(150);
ok((await P('cintas')).length === 2, 'un toque sobre una cinta la quita');
await P('deshacer');
ok((await P('cintas')).length === 3, 'y se puede deshacer');
// un toque en el vacío no hace nada raro
const antesToque = (await P('cintas')).length;
if (!movil) { await pagina.mouse.move(120, H * 0.7); await pagina.mouse.down(); await pagina.mouse.up(); } else { await pagina.touchscreen.tap(120, H * 0.7); }
await espera(150);
ok((await P('cintas')).length === antesToque, 'un toque en el vacío no pone ni quita cintas');

// tope de cintas
for (let i = 0; i < 8; i++) await P('ponerCinta', 20, 40 + i * 5, 200, 40 + i * 5);
const maxC = await pagina.evaluate(() => window.__pintura.maxCintas);
ok((await P('cintas')).length === maxC, `no pasa del máximo (${maxC})`);
ok((await P('ponerCinta', 20, 300, 200, 300)) === 'llena', 'pasarse del máximo avisa y no pone otra');
await pagina.evaluate(() => document.getElementById('cinta-todas').click());
ok((await P('cintas')).length === 0, '"Quitar todas" las saca de un golpe');

// ---- Cuatro cintas hacen una ventana ----
await P('lienzoNuevo');
const v = { x0: 150, y0: 120, x1: W - 150, y1: Math.round(H * 0.5) };
await cinta(v.x1, v.y0, v.x0, v.y0); // der -> izq tapa arriba
await cinta(v.x0, v.y1, v.x1, v.y1); // izq -> der tapa abajo
await cinta(v.x0, v.y0, v.x0, v.y1); // arriba -> abajo tapa a la izquierda
await cinta(v.x1, v.y1, v.x1, v.y0); // abajo -> arriba tapa a la derecha
await usar('grande', '#C8231E');
await pintar([20, 20], [W - 20, H * 0.6]);
await pintar([W - 20, 20], [20, H * 0.6]);
await pintar([20, (v.y0 + v.y1) / 2], [W - 20, (v.y0 + v.y1) / 2]);
ok((await alfa(0, W / 2, (v.y0 + v.y1) / 2)) > 200, 'dentro de la ventana de cuatro cintas sí se pinta');
ok((await alfa(0, W / 2, v.y0 - 30)) === 0 && (await alfa(0, W / 2, v.y1 + 30)) === 0, 'fuera de la ventana (arriba y abajo) no hay pintura');
ok((await alfa(0, v.x0 - 30, (v.y0 + v.y1) / 2)) === 0 && (await alfa(0, v.x1 + 30, (v.y0 + v.y1) / 2)) === 0, 'fuera de la ventana (izquierda y derecha) tampoco');
console.log('   (la ventana con las cuatro cintas queda como en la imagen)');
await pagina.screenshot({ path: process.env.CAPTURA ?? '/tmp/claude-0/s/311417142033/scratchpad/caps/cinta-ventana.png' });

ok(errores.length === 0, 'sin errores en la consola' + (errores.length ? ': ' + errores.join(' | ') : ''));
await navegador.close();
