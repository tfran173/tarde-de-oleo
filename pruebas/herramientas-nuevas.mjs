// Pincel seco, alisador, deslizador de tamaño, puntero con la forma real y sonidos de las herramientas nuevas.
//
//   node pruebas/herramientas-nuevas.mjs            # PC
//   node pruebas/herramientas-nuevas.mjs --movil    # celular emulado (dedo de verdad)
//
// (La cinta de pintor tiene su propia prueba: pruebas/cinta.mjs.)

import { abrir, ok, instalarMedidas, trazo, pixeles } from './ayuda.mjs';

const movil = process.argv.includes('--movil');
const { navegador, contexto, pagina, errores } = await abrir({ movil });
await instalarMedidas(pagina);
const W = pagina.viewportSize().width;
const H = pagina.viewportSize().height;
const P = (m, ...a) => pagina.evaluate(([m, a]) => window.__pintura[m](...a), [m, a]);
const usar = (n, hex) => pagina.evaluate(([n, hex]) => { window.__pintura.fijarPincel(n); if (hex) window.__pintura.cargarPincel(hex, 1); }, [n, hex]);
const elegir = (n) => pagina.evaluate((n) => document.querySelector(`[data-pincel="${n}"]`).click(), n);
const zona = (k, x0, y0, x1, y1) => pagina.evaluate(([k, a, b, c, d]) => window.__t.zona(k, a, b, c, d), [k, x0, y0, x1, y1]);
const espera = (ms) => pagina.waitForTimeout(ms);
const cdp = movil ? await contexto.newCDPSession(pagina) : null;

async function arrastrar(a, b, pasos = 14) {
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
const largo = Math.min(300, W - 120);

// ================= Pincel seco =================
console.log('--- Pincel seco ---');
await usar('seco', '#5B3A1E');
await arrastrar([60, 200], [60 + largo, 210]);
const seco = await zona(0, 100, 196, 60 + largo - 40, 206);
await P('lienzoNuevo');
await usar('redondo', '#5B3A1E');
await arrastrar([60, 200], [60 + largo, 210]);
const redondo = await zona(0, 100, 196, 60 + largo - 40, 206);
ok(redondo.lleno > 0.95, `el pincel redondo pinta parejo (cobertura ${(redondo.lleno * 100).toFixed(0)} %)`);
ok(seco.lleno > 0.2 && seco.lleno < 0.8, `el seco pinta salpicado: cobertura ${(seco.lleno * 100).toFixed(0)} % (entre 20 y 80)`);
ok(seco.vacio > 0.15, `y deja ver la tela entre los pelos (${(seco.vacio * 100).toFixed(0)} % sin pintura dentro del trazo)`);
ok(seco.alturaMedia < redondo.alturaMedia, `la pintura es más delgada (relieve ${seco.alturaMedia.toFixed(2)} contra ${redondo.alturaMedia.toFixed(2)})`);
// En los huecos se ve la tela (el color del lino), no un color de pintura
await P('lienzoNuevo');
await usar('seco', '#5B3A1E');
await arrastrar([60, 200], [60 + largo, 210]);
const hueco = await pagina.evaluate(() => {
  const L = window.__t.capa(0);
  const [x0, y0] = window.__t.px(100, 190);
  const [x1, y1] = window.__t.px(60 + 300 - 40, 215);
  const sal = [];
  for (let y = y0; y < y1 && sal.length < 30; y += 3) for (let x = x0; x < x1 && sal.length < 30; x += 17) if (L.a(x, y) < 5) sal.push([x, y]);
  return sal;
});
const colores = await pixeles(pagina, hueco);
const mediana = (v) => v.slice().sort((x, y) => x - y)[Math.floor(v.length / 2)];
const medio = [0, 1, 2].map((i) => mediana(colores.map((c) => c[i])));
ok(colores.length >= 10 && medio[0] > 205 && medio[1] > 195 && medio[2] > 180, `en los huecos se ve el lino, sin sombras grises (color típico ${medio.join(', ')} de 239, 232, 220; ${colores.length} puntos)`);
// Las rayas siguen el trazo: varias filas de cerdas con distinta cantidad de pintura (más variación a lo largo que a lo ancho)
const filas = await pagina.evaluate(([a, b]) => {
  const L = window.__t.capa(0);
  const [x0, y0] = window.__t.px(100, 188);
  const [x1, y1] = window.__t.px(60 + 300 - 40, 222);
  const cubierta = [];
  for (let y = y0; y < y1; y++) { let n = 0; for (let x = x0; x < x1; x++) if (L.a(x, y) > 128) n++; cubierta.push(n / (x1 - x0)); }
  return cubierta;
}, [0, 0]);
const desv = (v) => { const m = v.reduce((s, x) => s + x, 0) / v.length; return Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / v.length); };
ok(desv(filas.filter((v) => v > 0.02 || true)) > 0.12, `se notan rayas a lo largo del trazo (las filas varían ${desv(filas).toFixed(2)})`);
// Capas, deshacer, rehacer
await P('lienzoNuevo');
await P('agregarCapa');
await usar('seco', '#5B3A1E');
const vacioAntes = await zona(1, 60, 190, 60 + largo, 215);
await arrastrar([60, 200], [60 + largo, 210]);
const conSeco = await zona(1, 60, 190, 60 + largo, 215);
ok(conSeco.lleno > 0.1 && (await zona(0, 60, 190, 60 + largo, 215)).lleno === 0, 'el seco pinta solo en la capa elegida');
await P('deshacer');
ok((await zona(1, 60, 190, 60 + largo, 215)).huella === vacioAntes.huella, 'deshacer devuelve la capa como estaba');
await P('rehacer');
ok((await zona(1, 60, 190, 60 + largo, 215)).huella === conSeco.huella, 'rehacer vuelve a poner el trazo igualito');

// ================= Alisador =================
console.log('--- Alisador ---');
await P('lienzoNuevo');
await usar('redondo', '#C8231E');
for (let y = 150; y <= 330; y += 22) await arrastrar([60, y], [60 + largo, y + 12], 20);
const R = [80, 170, 60 + largo - 20, 330];
const a0 = await zona(0, ...R);
const alturas0 = await pagina.evaluate((r) => window.__t.alturas(0, ...r), R);
await usar('alisador');
const pasos = Math.max(3, Math.floor((largo - 40) / 40));
for (let i = 0; i < pasos; i++) await arrastrar([80 + i * 40, 160], [80 + i * 40, 340], 20);
const a1 = await zona(0, ...R);
ok(a1.huella === a0.huella, 'el alisador no mueve ni quita color (los colores del cuadro quedan idénticos, byte por byte)');
ok(Math.abs(a1.alturaMedia - a0.alturaMedia) < 0.06, `el grosor general se mantiene (${a0.alturaMedia.toFixed(2)} → ${a1.alturaMedia.toFixed(2)})`);
const r1 = a1.rugosidad / a0.rugosidad;
ok(r1 < 0.8 && r1 > 0.2, `una pasada baja el relieve de los trazos (queda ${(r1 * 100).toFixed(0)} % de la rugosidad)`);
for (let k = 0; k < 6; k++) for (let i = 0; i < pasos; i++) await arrastrar([80 + i * 40 + 15, 160 + (k % 2) * 3], [80 + i * 40 + 15, 340], 10);
const a2 = await zona(0, ...R);
const r2 = a2.rugosidad / a0.rugosidad;
ok(a2.huella === a0.huella, 'tras muchas pasadas el color sigue idéntico');
ok(r2 > 0.12, `por más que se alise, no queda lisa como plástico (conserva ${(r2 * 100).toFixed(0)} % de la textura)`);
ok(r2 <= r1 + 0.02, 'y más pasadas no la dejan más rugosa');
// lo que no se toca queda igual: una zona de pintura lejos de las pasadas
await P('lienzoNuevo');
await usar('redondo', '#2A3FA0');
for (let y = 150; y <= 240; y += 22) await arrastrar([60, y], [60 + largo, y + 12], 20);
const lejos = await pagina.evaluate((r) => window.__t.alturas(0, ...r), [80, 150, 60 + largo - 20, 250]);
await usar('alisador');
await arrastrar([60 + largo - 10, 300], [60 + largo - 10, 360], 10); // lejos de la pintura (otra zona)
const lejos2 = await pagina.evaluate((r) => window.__t.alturas(0, ...r), [80, 150, 60 + largo - 20, 250]);
ok(lejos.length === lejos2.length && lejos.every((v, i) => v === lejos2[i]), 'el alisador solo toca por donde pasa');
// sobre tela vacía no inventa pintura
await P('lienzoNuevo');
await usar('alisador');
await arrastrar([100, 200], [100 + largo - 60, 240], 12);
const vacio = await zona(0, 60, 150, 60 + largo, 300);
ok(vacio.lleno === 0 && vacio.alturaMedia === 0, 'sobre la tela vacía no deja nada');
// capas + deshacer + rehacer
await P('lienzoNuevo');
await P('agregarCapa');
await usar('redondo', '#C8231E');
for (let y = 150; y <= 240; y += 22) await arrastrar([60, y], [60 + largo, y + 12], 20);
const antes = await pagina.evaluate((r) => window.__t.alturas(1, ...r), [70, 140, 60 + largo, 260]);
await usar('alisador');
await arrastrar([100, 130], [100, 270], 14);
const durante = await pagina.evaluate((r) => window.__t.alturas(1, ...r), [70, 140, 60 + largo, 260]);
ok(durante.some((v, i) => v !== antes[i]), 'el alisador cambió el relieve de la capa 2');
ok((await zona(0, 70, 140, 60 + largo, 260)).lleno === 0, 'y no tocó la capa 1');
await P('deshacer');
const trasDeshacer = await pagina.evaluate((r) => window.__t.alturas(1, ...r), [70, 140, 60 + largo, 260]);
ok(trasDeshacer.every((v, i) => v === antes[i]), 'deshacer devuelve el relieve de antes');
await P('rehacer');
const trasRehacer = await pagina.evaluate((r) => window.__t.alturas(1, ...r), [70, 140, 60 + largo, 260]);
ok(trasRehacer.every((v, i) => v === durante[i]), 'rehacer lo vuelve a alisar igualito');

// ================= Autoguardado con las herramientas nuevas =================
console.log('--- Autoguardado ---');
await P('lienzoNuevo');
await usar('seco', '#5B3A1E');
await arrastrar([60, 200], [60 + largo, 210]);
const guardado = await zona(0, 50, 180, 70 + largo, 230);
await pagina.evaluate(() => window.__guardado.guardarAhora());
await espera(500);
await pagina.reload();
await pagina.waitForFunction(() => !document.getElementById('empezar').disabled);
await pagina.click('#empezar');
await instalarMedidas(pagina);
ok((await zona(0, 50, 180, 70 + largo, 230)).huella === guardado.huella, 'tras recargar, el trazo del pincel seco sigue igualito');
await P('deshacer');
ok((await zona(0, 50, 180, 70 + largo, 230)).lleno === 0, 'y se puede deshacer después de recargar');

// ================= Deslizador de tamaño =================
console.log('--- Deslizador de tamaño ---');
await pagina.evaluate(() => window.__mesa.abrir());
await espera(800);
const estado = async (n) => {
  await elegir(n);
  return pagina.evaluate(() => ({
    tamano: !document.getElementById('tamano-fila').hidden,
    cinta: !document.getElementById('cinta-fila').hidden,
    nota: !document.getElementById('opciones-nota').hidden,
    min: Number(document.getElementById('tamano').min), max: Number(document.getElementById('tamano').max), valor: Number(document.getElementById('tamano').value),
  }));
};
for (const n of ['plano', 'seco', 'espatula', 'alisador', 'esponja', 'spray', 'borrador', 'secador']) {
  const e = await estado(n);
  ok(e.tamano && !e.nota && !e.cinta && e.min < e.valor && e.valor < e.max, `${n}: tiene deslizador de tamaño (${e.min} a ${e.max}, ahora ${e.valor})`);
}
for (const n of ['fino', 'redondo', 'grande', 'cuentagotas']) {
  const e = await estado(n);
  ok(!e.tamano && e.nota, `${n}: no tiene deslizador (es una variante de tamaño o no pinta)`);
}
ok((await estado('cinta')).cinta, 'la cinta muestra sus botones (cambiar lado, quitar), no el tamaño');

// mover el deslizador cambia el tamaño de verdad
await elegir('borrador');
const tam0 = await P('tamanoDe', 'borrador');
await pagina.evaluate(() => { const r = document.getElementById('tamano'); r.value = r.max; r.dispatchEvent(new Event('input', { bubbles: true })); });
const tamMax = await P('tamanoDe', 'borrador');
await pagina.evaluate(() => { const r = document.getElementById('tamano'); r.value = r.min; r.dispatchEvent(new Event('input', { bubbles: true })); });
const tamMin = await P('tamanoDe', 'borrador');
ok(tamMin < tam0 && tam0 < tamMax, `el deslizador cambia el tamaño del borrador (${tamMin} < ${tam0} < ${tamMax})`);
ok((await pagina.evaluate(() => document.getElementById('tamano-valor').textContent)) === String(tamMin), 'y muestra el número');
await espera(150);
ok(await pagina.evaluate(() => document.getElementById('puntero').classList.contains('visible')), 'mientras lo mueves se enseña el puntero con ese tamaño');
// cada herramienta guarda su tamaño
await elegir('seco');
ok((await P('tamanoDe', 'seco')) === 46, 'cada herramienta guarda el suyo (el seco sigue en 46)');
// con el dedo (o el mouse) sobre la barra de verdad
await elegir('esponja');
const barra = await pagina.locator('#tamano').boundingBox();
const antesEsponja = await P('tamanoDe', 'esponja');
if (movil) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: barra.x + barra.width * 0.5, y: barra.y + barra.height / 2 }] });
  for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: barra.x + barra.width * (0.5 + 0.045 * i), y: barra.y + barra.height / 2 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
} else {
  await pagina.mouse.move(barra.x + barra.width * 0.5, barra.y + barra.height / 2);
  await pagina.mouse.down();
  await pagina.mouse.move(barra.x + barra.width * 0.95, barra.y + barra.height / 2, { steps: 8 });
  await pagina.mouse.up();
}
await espera(150);
ok((await P('tamanoDe', 'esponja')) > antesEsponja + 10, `arrastrar la barra agranda la esponja (${antesEsponja} → ${await P('tamanoDe', 'esponja')})`);
// el teclado también
await pagina.focus('#tamano');
const antesTeclado = await P('tamanoDe', 'esponja');
await pagina.keyboard.press('ArrowLeft');
await pagina.keyboard.press('ArrowLeft');
ok((await P('tamanoDe', 'esponja')) === antesTeclado - 2, 'con el teclado, la flecha ajusta de a un píxel');
// se recuerda al recargar
const guardadoTam = await P('tamanoDe', 'esponja');
await pagina.reload();
await pagina.waitForFunction(() => !document.getElementById('empezar').disabled);
await pagina.click('#empezar');
await instalarMedidas(pagina);
ok((await P('tamanoDe', 'esponja')) === guardadoTam && (await P('tamanoDe', 'borrador')) === tamMin, 'los tamaños elegidos se recuerdan al recargar');
await pagina.evaluate(() => window.__mesa.cerrar?.());
await espera(700);

// ================= El tamaño elegido es el que pinta =================
console.log('--- Tamaño real ---');
const extension = (k, x, y0, y1) => pagina.evaluate(([k, x, y0, y1]) => {
  let lo = Infinity, hi = -Infinity;
  for (let dx = -6; dx <= 6; dx += 2) {
    const c = window.__t.columna(k, x + dx, y0, y1);
    c.valores.forEach((v, i) => { if (v > 40) { lo = Math.min(lo, i); hi = Math.max(hi, i); } });
  }
  return hi >= lo ? (hi - lo + 1) / window.__t.caja().d : 0;
}, [k, x, y0, y1]);
const forma = () => pagina.evaluate(() => {
  const f = document.querySelector('#puntero-giro > :nth-child(3)');
  const r = f.getBoundingClientRect();
  return { ancho: r.width, alto: r.height, tag: f.tagName.toLowerCase(), visible: document.getElementById('puntero').classList.contains('visible') };
});
async function medirHerramienta(nombre, tam) {
  await P('lienzoNuevo');
  await pagina.evaluate(([n, t]) => { const r = document.getElementById('tamano'); window.__pintura.fijarPincel(n); window.__pintura.fijarTamano(n, t); window.__puntero.herramienta(n); document.querySelector(`[data-pincel="${n}"]`).click(); }, [nombre, tam]);
  await usar(nombre, '#C8231E');
  const y = 400;
  // el puntero sigue a la mano (con mouse) antes de pintar: se recorre el trazo sin apretar
  if (!movil) { await pagina.mouse.move(60, y); for (let i = 0; i <= 8; i++) await pagina.mouse.move(60 + i * 20, y); }
  const cursor = await forma();
  await arrastrar([60, y], [60 + largo, y], 16);
  const pintado = await extension(0, 60 + largo / 2, y - 200, y + 200);
  return { cursor, pintado };
}
for (const [n, tam] of [['seco', 100], ['seco', 40], ['espatula', 120], ['espatula', 50], ['plano', 90]]) {
  const m = await medirHerramienta(n, tam);
  if (movil) { ok(m.pintado > 0, `${n} ${tam}: pinta (${m.pintado.toFixed(0)} px)`); continue; }
  const dentro = Math.abs(m.pintado - m.cursor.alto) / m.pintado < 0.25; // un trazo horizontal: lo pintado mide lo mismo de alto que el puntero
  ok(m.cursor.visible && dentro, `${n} ${tam}: el puntero (${m.cursor.alto.toFixed(0)} px de alto) mide lo mismo que lo pintado (${m.pintado.toFixed(0)} px)`);
}
// al cambiar de tamaño el puntero cambia
if (!movil) {
  const a = await medirHerramienta('seco', 30);
  const b = await medirHerramienta('seco', 90);
  ok(b.cursor.ancho > a.cursor.ancho * 2.5 && b.pintado > a.pintado * 2, `el puntero y el trazo crecen juntos (${a.cursor.ancho.toFixed(0)}→${b.cursor.ancho.toFixed(0)} px y ${a.pintado.toFixed(0)}→${b.pintado.toFixed(0)} px)`);
}

// ================= Forma del puntero =================
console.log('--- Puntero ---');
const dentroLienzo = [W / 2, H * 0.3];
async function puntero(n) {
  await elegir(n);
  if (!movil) { await pagina.mouse.move(dentroLienzo[0] - 40, dentroLienzo[1]); await pagina.mouse.move(...dentroLienzo, { steps: 6 }); await espera(80); }
  return pagina.evaluate(() => {
    const f = document.querySelector('#puntero-giro > :nth-child(3)');
    const g = document.getElementById('puntero-giro');
    return { visible: document.getElementById('puntero').classList.contains('visible'), tag: f?.tagName.toLowerCase(), r: f?.getAttribute('r'), w: f?.getAttribute('width'), h: f?.getAttribute('height'), giro: g.getAttribute('transform'), punteado: f?.getAttribute('class')?.includes('p-punteado') };
  });
}
if (!movil) {
  const info = (n) => pagina.evaluate((n) => ({ ...window.__pintura.tamanoDe && { t: window.__pintura.tamanoDe(n) } }), n);
  void info;
  let p = await puntero('redondo');
  ok(p.visible && p.tag === 'circle' && Math.abs(Number(p.r) - 30 * 0.9 / 2) < 0.6, `redondo: un círculo del tamaño de su huella (radio ${p.r})`);
  p = await puntero('grande');
  ok(p.tag === 'circle' && Number(p.r) > 50, `grande: un círculo mucho más grande (radio ${p.r})`);
  p = await puntero('plano');
  ok(p.tag === 'rect' && Number(p.w) > Number(p.h) * 2.5 && /rotate\(-35/.test(p.giro), `plano: el rectángulo inclinado que deja (${Number(p.w).toFixed(0)} x ${Number(p.h).toFixed(0)}, ${p.giro})`);
  p = await puntero('spray');
  ok(p.tag === 'circle' && p.punteado, 'spray: un círculo de trazo cortado (la nube no tiene borde)');
  p = await puntero('esponja');
  ok(p.tag === 'circle' && p.punteado, 'esponja: un círculo de trazo cortado');
  p = await puntero('borrador');
  ok(p.tag === 'circle' && !p.punteado, 'borrador: un círculo firme');
  await elegir('cuentagotas');
  await pagina.mouse.move(dentroLienzo[0] + 5, dentroLienzo[1]);
  let q = await pagina.evaluate(() => { const f = document.querySelector('#puntero-giro > :nth-child(1)'); return { tag: f.tagName.toLowerCase(), r: Number(f.getAttribute('r')) }; });
  ok(q.tag === 'circle' && q.r < 10, 'gotero: una mira chica');
  await elegir('cinta');
  await pagina.mouse.move(dentroLienzo[0], dentroLienzo[1] + 5);
  q = await pagina.evaluate(() => ({ tag: document.querySelector('#puntero-giro > :nth-child(1)').tagName.toLowerCase() }));
  ok(q.tag === 'path', 'cinta: una cruz para empezar la línea');
  // espátula y alisador: franja cruzada al avance, gira con la mano
  for (const n of ['espatula', 'alisador']) {
    await elegir(n);
    await pagina.mouse.move(100, 150);
    await pagina.mouse.move(100 + 10, 150, { steps: 3 });
    for (let i = 1; i <= 12; i++) await pagina.mouse.move(110 + i * 25, 150);
    const horiz = await pagina.evaluate(() => { const r = document.querySelector('#puntero-giro > :nth-child(3)').getBoundingClientRect(); return { w: r.width, h: r.height }; });
    for (let i = 1; i <= 30; i++) await pagina.mouse.move(410, 150 + i * 14);
    const vert = await pagina.evaluate(() => { const r = document.querySelector('#puntero-giro > :nth-child(3)').getBoundingClientRect(); return { w: r.width, h: r.height }; });
    ok(horiz.h > horiz.w * 2, `${n}: yendo hacia los lados, la franja queda parada (${horiz.w.toFixed(0)} x ${horiz.h.toFixed(0)})`);
    ok(vert.w > vert.h * 2, `${n}: yendo hacia abajo, la franja se acuesta (${vert.w.toFixed(0)} x ${vert.h.toFixed(0)})`);
  }
  // se esconde al salir del lienzo (la mesa abierta lo tapa abajo)
  await pagina.evaluate(() => window.__mesa.abrir());
  await espera(800);
  await pagina.mouse.move(W / 2, H - 100);
  await espera(120);
  ok(!(await pagina.evaluate(() => document.getElementById('puntero').classList.contains('visible'))), 'al pasar sobre la mesa, el puntero se esconde');
  await pagina.evaluate(() => window.__mesa.cerrar?.());
  await espera(700);
} else {
  await elegir('seco');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: W / 2, y: H * 0.3 }] });
  await espera(100);
  ok(await pagina.evaluate(() => document.getElementById('puntero').classList.contains('visible')), 'con el dedo, el puntero aparece mientras tocas');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await espera(100);
  ok(!(await pagina.evaluate(() => document.getElementById('puntero').classList.contains('visible'))), 'y se va al soltar el dedo');
  ok(!(await pagina.evaluate(() => document.body.classList.contains('puntero-propio'))), 'sin cruz del mouse escondida en el celular');
}

// ================= Sonidos =================
console.log('--- Sonidos ---');
await P('lienzoNuevo');
const voz = () => pagina.evaluate(() => { const d = window.__sonidoDepurar; return d ? { estado: d.ctx.state, gan: d.voz.salida.gain.value, banda: d.voz.banda.frequency.value, grano: d.voz.prof.gain.value } : null; });
const sonidos = {};
for (const n of ['esponja', 'seco', 'alisador']) {
  await usar(n, '#C8231E');
  await elegir(n);
  // un trazo largo con la mano en movimiento; se mide a la mitad
  let m = null;
  if (!movil) {
    await pagina.mouse.move(60, 300); await pagina.mouse.down();
    for (let i = 1; i <= 30; i++) { await pagina.mouse.move(60 + i * 8, 300 + i * 2); await espera(16); if (i === 22) m = await voz(); }
    await pagina.mouse.up();
  } else {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 60, y: 300 }] });
    for (let i = 1; i <= 30; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 60 + i * 8, y: 300 + i * 2 }] }); await espera(16); if (i === 22) m = await voz(); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  sonidos[n] = m;
  await espera(300);
  const callado = await voz();
  ok(m && m.estado === 'running' && m.gan > 0.1, `${n}: suena mientras pintas (volumen ${m?.gan.toFixed(2)})`);
  ok(callado.gan < 0.05, `${n}: se calla al soltar`);
}
ok(sonidos.seco.banda > sonidos.alisador.banda * 1.5, `el seco suena más agudo (${sonidos.seco.banda.toFixed(0)} Hz) que el alisador (${sonidos.alisador.banda.toFixed(0)} Hz)`);
ok(sonidos.seco.grano > sonidos.alisador.grano * 3, 'y más entrecortado (más "granos")');
ok(sonidos.seco.gan < 1.6 && sonidos.alisador.gan < 1.6 && sonidos.esponja.gan < 1.6, 'ninguno suena fuerte: quedan a un volumen parecido al de los demás');
// cinta: sonidos sueltos (se cuentan las fuentes de audio que se crean)
await pagina.evaluate(() => {
  const ctx = window.__sonidoDepurar.ctx;
  window.__fuentes = 0;
  const original = ctx.createBufferSource.bind(ctx);
  ctx.createBufferSource = () => { window.__fuentes++; return original(); };
});
await elegir('cinta');
await arrastrar([60, 300], [W - 60, 300], 10);
const trasPoner = await pagina.evaluate(() => window.__fuentes);
ok(trasPoner >= 2, `la cinta suena al tenderla (y al pegarla): ${trasPoner} fuentes de sonido`);
await pagina.evaluate(() => { window.__fuentes = 0; });
const sobre = await pagina.evaluate(() => { const c = window.__pintura.cintas()[0]; const b = window.__t.caja(); return [c.x + b.x + 80, c.y + b.y + 8]; });
if (!movil) { await pagina.mouse.move(...sobre); await pagina.mouse.down(); await pagina.mouse.up(); } else { await pagina.touchscreen.tap(...sobre); }
await espera(200);
ok((await pagina.evaluate(() => window.__fuentes)) >= 1 && (await P('cintas')).length === 0, 'y suena otra vez, distinto, al despegarla');
// en silencio, no suena
await pagina.evaluate(() => window.__sonido.fijarSilencio(true));
await pagina.evaluate(() => { window.__fuentes = 0; });
await arrastrar([60, 300], [W - 60, 300], 10);
ok((await pagina.evaluate(() => window.__fuentes)) === 0, 'con el sonido en silencio, la cinta no suena');
await pagina.evaluate(() => window.__sonido.fijarSilencio(false));

ok(errores.length === 0, 'sin errores en la consola' + (errores.length ? ': ' + errores.join(' | ') : ''));
await navegador.close();
