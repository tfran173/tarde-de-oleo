// Teclas, rueda, zoom y mover, transparencia y unir capas, lienzos de otros tamaños y telas (en PC).
// Se corre contra `npm run dev` (ver ayuda.mjs). El celular (dos dedos) se prueba en pruebas/vista-celular.mjs.

import { abrir, cerca, ok, pixeles, trazo } from './ayuda.mjs';

const { navegador, pagina, errores } = await abrir();
const P = (m, ...a) => pagina.evaluate(([m, a]) => window.__pintura[m](...a), [m, a]);
const evaluar = (f, a) => pagina.evaluate(f, a);
const color = (i) => pagina.evaluate((i) => document.querySelectorAll('#paleta-botones button')[i].click(), i);
const tocar = async (sel) => { await pagina.locator(sel).first().click(); await pagina.waitForTimeout(120); };
const herramienta = () => P('herramienta');
const centro = (r) => [r.x + r.width / 2, r.y + r.height / 2];
const cajaLienzo = () => evaluar(() => { const r = document.getElementById('lienzo').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
const cajaEscena = () => evaluar(() => { const r = document.getElementById('escena').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });

// ---------------------------------------------------------------- Teclas
console.log('— Teclas');
await pagina.mouse.move(600, 300);
await pagina.keyboard.press('Space');
await pagina.waitForTimeout(500);
ok(await evaluar(() => window.__mesa.estaAbierta()), 'Espacio abre la mesa');
await pagina.keyboard.press('Space');
await pagina.waitForTimeout(500);
ok(!(await evaluar(() => window.__mesa.estaAbierta())), 'Espacio vuelve a cerrar la mesa');
await pagina.mouse.wheel(0, 400);
await pagina.waitForTimeout(500);
ok((await evaluar(() => window.__mesa.progreso())) === 0, 'la ruedita ya no abre la mesa');

const letras = { f: 'fino', r: 'redondo', p: 'plano', g: 'grande', d: 'seco', e: 'espatula', a: 'alisador', o: 'esponja', s: 'spray', b: 'borrador', m: 'secador', i: 'cinta' };
let todas = true;
for (const [tecla, nombre] of Object.entries(letras)) {
  await pagina.keyboard.press(tecla);
  if ((await herramienta()) !== nombre) { todas = false; console.log('   la letra', tecla, 'dejó', await herramienta(), 'y se esperaba', nombre); }
}
ok(todas, 'cada letra elige su herramienta');
await pagina.keyboard.press('r');
await pagina.keyboard.press('c');
ok((await herramienta()) === 'cuentagotas', 'C elige el cuentagotas');
await pagina.keyboard.press('r');
ok((await pagina.locator('.tecla-rapida').count()) === 13, 'las 13 herramientas muestran su letra en la mesa');
ok((await pagina.locator('[data-pincel="plano"] .tecla-rapida').textContent()) === 'P', 'la letra del plano es P');

// Rueda: tamaño de la herramienta (el plano tiene deslizador)
await pagina.keyboard.press('p');
const t0 = await evaluar(() => window.__pintura.tamanoDe('plano'));
await pagina.mouse.wheel(0, -100);
await pagina.waitForTimeout(100);
const t1 = await evaluar(() => window.__pintura.tamanoDe('plano'));
ok(t1 > t0, `rueda hacia arriba agranda el plano (${t0} → ${t1})`);
await pagina.mouse.wheel(0, 100);
await pagina.mouse.wheel(0, 100);
await pagina.waitForTimeout(100);
const t2 = await evaluar(() => window.__pintura.tamanoDe('plano'));
ok(t2 < t1, `rueda hacia abajo lo achica (${t1} → ${t2})`);
// ...también mientras pintas
await pagina.mouse.move(300, 300);
await pagina.mouse.down();
await pagina.mouse.move(400, 330, { steps: 4 });
await pagina.mouse.wheel(0, -100);
await pagina.mouse.move(500, 330, { steps: 4 });
await pagina.mouse.up();
const t3 = await evaluar(() => window.__pintura.tamanoDe('plano'));
ok(t3 > t2, `la rueda cambia el tamaño mientras pintas (${t2} → ${t3})`);
ok((await evaluar(() => window.__mesa.progreso())) === 0, 'la rueda no abrió la mesa');
// fino / redondo / grande: la rueda pasa de uno a otro
await pagina.keyboard.press('r');
await pagina.mouse.wheel(0, -100);
await pagina.waitForTimeout(80);
ok((await herramienta()) === 'grande', 'rueda arriba: del redondo al grande');
await pagina.mouse.wheel(0, 100);
await pagina.mouse.wheel(0, 100);
await pagina.waitForTimeout(80);
ok((await herramienta()) === 'fino', 'rueda abajo: del grande al fino');
await pagina.keyboard.press(']');
await pagina.keyboard.press('r');

// Con la mesa abierta, la rueda sobre la mesa la desplaza y no cambia el tamaño
await pagina.keyboard.press('p');
await pagina.keyboard.press('Space');
await pagina.waitForTimeout(500);
const antesMesa = await evaluar(() => window.__pintura.tamanoDe('plano'));
await pagina.mouse.move(640, 700);
await pagina.mouse.wheel(0, 100);
await pagina.waitForTimeout(100);
ok((await evaluar(() => window.__pintura.tamanoDe('plano'))) === antesMesa, 'sobre la mesa la rueda no toca el tamaño');
await pagina.keyboard.press('Space');
await pagina.waitForTimeout(400);

// Deshacer y rehacer con el teclado
await pagina.keyboard.press('g');
await color(3);
await trazo(pagina, [[200, 150], [500, 150]]);
const hayAzul = async () => (await pixeles(pagina, [[300 - 16, 150 - 16]]))[0];
let px = await hayAzul();
ok(px[0] > px[2] + 40, `hay pintura roja (${px})`);
await pagina.keyboard.press('ControlOrMeta+z');
await pagina.waitForTimeout(150);
px = await hayAzul();
ok(cerca(px, [239, 232, 220], 40), `Ctrl+Z deshace (${px})`);
await pagina.keyboard.press('ControlOrMeta+y');
await pagina.waitForTimeout(150);
px = await hayAzul();
ok(px[0] > px[2] + 40, 'Ctrl+Y rehace');
await pagina.keyboard.press('ControlOrMeta+z');
await pagina.keyboard.press('ControlOrMeta+Shift+z');
await pagina.waitForTimeout(150);
px = await hayAzul();
ok(px[0] > px[2] + 40, 'Ctrl+Mayús+Z también rehace');

// ---------------------------------------------------------------- Zoom y mover
console.log('— Zoom y mover');
const e0 = await evaluar(() => window.__vista.estado());
ok(e0.enVistaCompleta && !(await pagina.locator('#vista-completa').isVisible()), 'al empezar se ve el cuadro entero y no hay botón de vista completa');
await pagina.mouse.move(600, 400);
await pagina.keyboard.down('Control');
await pagina.mouse.wheel(0, -300);
await pagina.keyboard.up('Control');
await pagina.waitForTimeout(100);
const e1 = await evaluar(() => window.__vista.estado());
ok(e1.zoom > e0.zoom * 1.5, `Ctrl + rueda acerca (${e0.zoom} → ${e1.zoom.toFixed(2)})`);
ok(await pagina.locator('#vista-completa').isVisible(), 'sale el botón «Vista completa»');
// el punto bajo el puntero se queda ahí
const bajo = await evaluar(() => { const a = window.__vista.aCuadro(600, 400); return [a.x, a.y]; });
await pagina.keyboard.down('Control');
await pagina.mouse.wheel(0, -200);
await pagina.keyboard.up('Control');
const bajo2 = await evaluar(() => { const a = window.__vista.aCuadro(600, 400); return [a.x, a.y]; });
ok(Math.abs(bajo[0] - bajo2[0]) < 1 && Math.abs(bajo[1] - bajo2[1]) < 1, 'el zoom se hace hacia donde está el puntero');
// pintar con zoom: el trazo cae donde se toca
await color(5);
await pagina.keyboard.press('f');
const objetivo = await evaluar(() => { const a = window.__vista.aCuadro(640, 420); return [a.x, a.y]; });
await trazo(pagina, [[600, 420], [680, 420]]);
const [hay] = await pixeles(pagina, [[Math.round(objetivo[0]), Math.round(objetivo[1])]]);
ok(hay[2] > hay[0] + 30, `con zoom, pintar cae justo en el punto tocado (${hay})`);
// mover con el botón del medio
const antesPan = await evaluar(() => window.__vista.aCuadro(100, 100));
await pagina.mouse.move(500, 300);
await pagina.mouse.down({ button: 'middle' });
await pagina.mouse.move(600, 350, { steps: 5 });
await pagina.mouse.up({ button: 'middle' });
const despuesPan = await evaluar(() => window.__vista.aCuadro(100, 100));
ok(Math.abs(despuesPan.x - antesPan.x) > 5, 'el botón del medio mueve el lienzo');
ok(!(await evaluar(() => document.querySelector('#escena').classList.contains('moviendo-vista'))), 'al soltar deja de mover');
await pagina.mouse.move(500, 300);
await pagina.mouse.down({ button: 'right' });
await pagina.mouse.move(450, 280, { steps: 5 });
await pagina.mouse.up({ button: 'right' });
const despuesPan2 = await evaluar(() => window.__vista.aCuadro(100, 100));
ok(Math.abs(despuesPan2.x - despuesPan.x) > 5, 'el botón derecho también mueve el lienzo');
// teclas + y -
const zA = (await evaluar(() => window.__vista.estado())).zoom;
await pagina.keyboard.press('+');
const zB = (await evaluar(() => window.__vista.estado())).zoom;
ok(zB > zA, 'la tecla + acerca');
await pagina.keyboard.press('-');
await pagina.keyboard.press('-');
ok((await evaluar(() => window.__vista.estado())).zoom < zB, 'la tecla - aleja');
// volver a la vista completa
await tocar('#vista-completa');
await pagina.waitForTimeout(400);
let ev = await evaluar(() => window.__vista.estado());
ok(ev.enVistaCompleta && Math.abs(ev.zoom - ev.completa) < 1e-6, 'el botón «Vista completa» vuelve al cuadro entero');
ok(!(await pagina.locator('#vista-completa').isVisible()), 'el botón se esconde en la vista completa');
await pagina.keyboard.down('Control');
await pagina.mouse.wheel(0, -300);
await pagina.keyboard.up('Control');
await pagina.keyboard.press('0');
await pagina.waitForTimeout(400);
ev = await evaluar(() => window.__vista.estado());
ok(ev.enVistaCompleta, 'la tecla 0 también');
// no se puede alejar más que la vista completa
await pagina.keyboard.down('Control');
await pagina.mouse.wheel(0, 800);
await pagina.keyboard.up('Control');
ev = await evaluar(() => window.__vista.estado());
ok(ev.enVistaCompleta, 'no se aleja más que la vista completa');
// la mesa: botones de zoom
await pagina.keyboard.press('Space');
await pagina.waitForTimeout(500);
await tocar('#zoom-mas');
ok((await evaluar(() => window.__vista.estado())).zoom > ev.zoom, 'el botón + de la mesa acerca');
await tocar('#zoom-ajustar');
await pagina.waitForTimeout(400);
ok((await evaluar(() => window.__vista.estado())).enVistaCompleta, 'y «Vista completa» de la mesa vuelve');
await pagina.keyboard.press('Space');
await pagina.waitForTimeout(400);

// ---------------------------------------------------------------- Capas: transparencia y unir
console.log('— Capas: transparencia y unir');
await pagina.keyboard.press('ControlOrMeta+z'); // deja la capa 1 vacía otra vez (se deshace el trazo azul y el rojo)
await pagina.keyboard.press('ControlOrMeta+z');
await pagina.waitForTimeout(150);
await evaluar(() => window.__mesa.abrir());
await pagina.waitForTimeout(600);
await pagina.keyboard.press('g');
await color(3); // rojo
await trazo(pagina, [[250, 110], [700, 110]]);
await tocar('#capa-agregar');
await color(5); // azul
await trazo(pagina, [[480, 70], [480, 150]]);
const enLienzo = (x, y) => [x - 16, y - 16];
let [rojo, azul] = await pixeles(pagina, [enLienzo(300, 110), enLienzo(480, 110)]);
ok(azul[2] > azul[0] + 40, `la capa de arriba (azul) tapa al rojo (${azul})`);
// transparencia de la capa elegida (la de arriba): 60 %
await evaluar(() => { const r = document.getElementById('capa-transparencia'); r.value = '60'; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); });
await pagina.waitForTimeout(200);
[rojo, azul] = await pixeles(pagina, [enLienzo(300, 110), enLienzo(480, 110)]);
ok(azul[0] > 100 && azul[0] < 200 && azul[2] > 50 && azul[2] < 130, `con 60 % de transparencia el azul deja ver el rojo debajo (${azul})`);
const [azulSobreLino] = await pixeles(pagina, [enLienzo(480, 190)]);
ok(azulSobreLino[2] > 150 && azulSobreLino[0] > 120, `y sobre la tela solita queda claro (${azulSobreLino})`);
ok(/60 %/.test(await pagina.locator('#capa-transparencia-valor').textContent()), 'el control dice 60 %');
ok(/60 % transparente/.test(await pagina.locator('#capas-lista li:nth-child(1) .capa-nombre').textContent()), 'la capa muestra cuánto es transparente');
// deshacer / rehacer la transparencia
await pagina.keyboard.press('ControlOrMeta+z');
await pagina.waitForTimeout(150);
let [azulDesh] = await pixeles(pagina, [enLienzo(480, 110)]);
ok(azulDesh[2] > azulDesh[0] + 40, `deshacer devuelve la capa opaca (${azulDesh})`);
ok((await pagina.locator('#capa-transparencia').inputValue()) === '0', 'y el control vuelve a 0 %');
await pagina.keyboard.press('ControlOrMeta+Shift+z');
await pagina.waitForTimeout(150);
[, azul] = await pixeles(pagina, [enLienzo(300, 110), enLienzo(480, 110)]);
ok(azul[0] > 100, 'rehacer vuelve a los 60 %');
// unir con la de abajo
const antesUnir = await pixeles(pagina, [enLienzo(300, 110), enLienzo(480, 110), enLienzo(480, 75), enLienzo(600, 300)]);
await tocar('#capa-unir');
await pagina.waitForTimeout(250);
ok((await pagina.locator('#capas-lista li').count()) === 1, 'unir deja una sola capa');
const despuesUnir = await pixeles(pagina, [enLienzo(300, 110), enLienzo(480, 110), enLienzo(480, 75), enLienzo(600, 300)]);
ok(antesUnir.every((p, i) => cerca(p, despuesUnir[i], 6)), `el cuadro se ve igual después de unir (${JSON.stringify(antesUnir[1])} → ${JSON.stringify(despuesUnir[1])})`);
ok((await pagina.locator('#capa-transparencia').inputValue()) === '0', 'la capa unida es opaca');
ok(await pagina.locator('#capa-unir').isDisabled(), 'con una sola capa «Unir» se desactiva');
await pagina.keyboard.press('ControlOrMeta+z');
await pagina.waitForTimeout(250);
ok((await pagina.locator('#capas-lista li').count()) === 2, 'deshacer separa las dos capas');
const trasDeshacer = await pixeles(pagina, [enLienzo(300, 110), enLienzo(480, 110), enLienzo(480, 75), enLienzo(600, 300)]);
ok(antesUnir.every((p, i) => cerca(p, trasDeshacer[i], 6)), 'y el cuadro sigue igual');
ok((await pagina.locator('#capa-transparencia').inputValue()) === '60', 'la capa de arriba recupera su 60 %');
await pagina.keyboard.press('ControlOrMeta+Shift+z');
await pagina.waitForTimeout(250);
ok((await pagina.locator('#capas-lista li').count()) === 1, 'rehacer vuelve a unirlas');
const trasRehacer = await pixeles(pagina, [enLienzo(300, 110), enLienzo(480, 110), enLienzo(480, 75), enLienzo(600, 300)]);
ok(antesUnir.every((p, i) => cerca(p, trasRehacer[i], 6)), 'y sigue igual');
await pagina.keyboard.press('ControlOrMeta+z'); // separadas otra vez

// Unir con una capa oculta avisa y no hace nada
await tocar('#capas-lista li:nth-child(2) .capa-ojo'); // oculta la de abajo
await tocar('#capa-unir');
ok((await pagina.locator('#capas-lista li').count()) === 2 && /visibles/.test(await evaluar(() => document.getElementById('toast').textContent)), 'si una capa está oculta, avisa y no une');
await tocar('#capas-lista li:nth-child(2) .capa-ojo');

// La transparencia y el historial sobreviven a recargar
await evaluar(() => window.__guardado.guardarAhora());
await pagina.waitForTimeout(500);
await pagina.reload();
await pagina.waitForFunction(() => !document.getElementById('empezar').disabled);
await pagina.click('#empezar');
await pagina.waitForTimeout(400);
const capasRecargadas = await P('capas');
ok(capasRecargadas.length === 2 && Math.abs(capasRecargadas[1].opacidad - 0.4) < 0.01, `al recargar vuelve la transparencia de cada capa (${capasRecargadas.map((c) => c.opacidad)})`);
[, azul] = await pixeles(pagina, [enLienzo(300, 110), enLienzo(480, 110)]);
ok(azul[0] > 100, 'y el cuadro se ve igual');

// ---------------------------------------------------------------- Lienzos de otros tamaños y telas
console.log('— Lienzos de otros tamaños y telas');
const medidas = {};
async function nuevo(forma, tela) {
  await evaluar(() => window.__mesa.abrir());
  await pagina.waitForTimeout(600);
  await tocar('#lienzo-nuevo');
  ok(await pagina.locator('#dialogo-lienzo').isVisible(), 'Lienzo nuevo pregunta la forma y la tela');
  await pagina.locator(`#dialogo-lienzo input[value="${forma}"]`).check({ force: true });
  await pagina.locator(`#dialogo-lienzo input[value="${tela}"]`).check({ force: true });
  await pagina.click('#lienzo-crear');
  await pagina.waitForTimeout(500);
  return P('medida');
}
const centrado = async () => {
  const l = await cajaLienzo();
  const e = await cajaEscena();
  const [cx, cy] = centro(l);
  const [ex, ey] = centro(e);
  return Math.abs(cx - ex) < 2 && Math.abs(cy - ey) < 2;
};
const inicial = await P('medida');
medidas.cuadrado = await nuevo('cuadrado', 'gruesa');
ok(medidas.cuadrado.cssAncho === medidas.cuadrado.cssAlto, `cuadrado: ${medidas.cuadrado.cssAncho} × ${medidas.cuadrado.cssAlto}`);
ok(medidas.cuadrado.tela === 'gruesa', 'la tela elegida es la gruesa');
ok(await centrado(), 'el cuadrado queda centrado en la pantalla');
await evaluar(() => window.__mesa.cerrar());
await pagina.screenshot({ path: process.env.CAPTURAS ? `${process.env.CAPTURAS}/cuadrado-gruesa.png` : undefined });
medidas.vertical = await nuevo('vertical', 'tabla');
ok(Math.abs(medidas.vertical.cssAncho / medidas.vertical.cssAlto - 0.75) < 0.01, `vertical 3:4: ${medidas.vertical.cssAncho} × ${medidas.vertical.cssAlto}`);
ok(medidas.vertical.tela === 'tabla' && (await centrado()), 'vertical con tabla de madera, centrado');
await evaluar(() => window.__mesa.cerrar());
await pagina.screenshot({ path: process.env.CAPTURAS ? `${process.env.CAPTURAS}/vertical-tabla.png` : undefined });
medidas.pano = await nuevo('panoramico', 'lino');
ok(Math.abs(medidas.pano.cssAncho / medidas.pano.cssAlto - 2) < 0.01, `panorámico 2:1: ${medidas.pano.cssAncho} × ${medidas.pano.cssAlto}`);
ok(await centrado(), 'el panorámico queda centrado');
await evaluar(() => window.__mesa.cerrar());
await pagina.screenshot({ path: process.env.CAPTURAS ? `${process.env.CAPTURAS}/panoramico-lino.png` : undefined });

// Pintar en el lienzo panorámico: cae donde se toca
await color(5);
await pagina.keyboard.press('g');
const caja = await cajaLienzo();
await trazo(pagina, [[caja.x + 100, caja.y + caja.height / 2], [caja.x + 300, caja.y + caja.height / 2]]);
const [enTrazo] = await pixeles(pagina, [[200, Math.round(caja.height / 2)]]);
ok(enTrazo[2] > enTrazo[0] + 30, `en el panorámico se pinta donde se toca (${enTrazo})`);

// Deshacer el lienzo nuevo vuelve al tamaño y la tela de antes (con lo que estaba pintado)
await pagina.keyboard.press('ControlOrMeta+z'); // el trazo
await pagina.keyboard.press('ControlOrMeta+z'); // el lienzo panorámico
await pagina.waitForTimeout(500);
let m = await P('medida');
ok(m.cssAncho === medidas.vertical.cssAncho && m.cssAlto === medidas.vertical.cssAlto && m.tela === 'tabla', `deshacer vuelve al vertical con tabla (${m.cssAncho} × ${m.cssAlto}, ${m.tela})`);
ok(await centrado(), 'y se ve centrado');
await pagina.keyboard.press('ControlOrMeta+z'); // el vertical
await pagina.keyboard.press('ControlOrMeta+z'); // el cuadrado
await pagina.waitForTimeout(500);
m = await P('medida');
ok(m.cssAncho === inicial.cssAncho && m.cssAlto === inicial.cssAlto && m.tela === 'lino', `y hasta el tamaño de pantalla del principio (${m.cssAncho} × ${m.cssAlto}, ${m.tela})`);
ok((await P('capas')).length === 2, 'con sus dos capas de antes');
[, azul] = await pixeles(pagina, [enLienzo(300, 110), enLienzo(480, 110)]);
ok(azul[0] > 100, 'y el cuadro de antes intacto');
for (let i = 0; i < 3; i++) await pagina.keyboard.press('ControlOrMeta+Shift+z'); // cuadrado, vertical, panorámico
await pagina.waitForTimeout(600);
m = await P('medida');
ok(m.cssAncho === medidas.pano.cssAncho && m.tela === 'lino', `rehacer vuelve hasta el panorámico (${m.cssAncho} × ${m.cssAlto})`);

// El cuadro y su tela sobreviven a recargar (autoguardado)
await evaluar(() => window.__guardado.guardarAhora());
await pagina.waitForTimeout(600);
await pagina.reload();
await pagina.waitForFunction(() => !document.getElementById('empezar').disabled);
await pagina.click('#empezar');
await pagina.waitForTimeout(500);
m = await P('medida');
ok(m.cssAncho === medidas.pano.cssAncho && m.cssAlto === medidas.pano.cssAlto, 'al recargar vuelve el lienzo con su forma');
ok(await centrado(), 'y centrado');

// Girar la pantalla (o cambiar la ventana): el lienzo no cambia, solo se acomoda su vista
await pagina.setViewportSize({ width: 700, height: 1100 });
await pagina.waitForTimeout(500);
m = await P('medida');
ok(m.cssAncho === medidas.pano.cssAncho, 'al girar la pantalla el lienzo conserva su tamaño');
ok(await centrado(), 'y sigue centrado');
const lGirado = await cajaLienzo();
const eGirada = await cajaEscena();
ok(lGirado.x >= eGirada.x - 1 && lGirado.x + lGirado.width <= eGirada.x + eGirada.width + 1, 'y entra entero en la pantalla');
await pagina.setViewportSize({ width: 1280, height: 800 });
await pagina.waitForTimeout(500);
ok(await centrado(), 'al volver, otra vez centrado');

// Tela: el color de fondo cambia (lino claro, gruesa más cruda, tabla de madera)
const fondo = {};
for (const tela of ['lino', 'gruesa', 'tabla']) {
  await nuevo('pantalla', tela);
  await evaluar(() => window.__mesa.cerrar());
  await pagina.waitForTimeout(300);
  const v = await pixeles(pagina, Array.from({ length: 400 }, (_, i) => [100 + (i % 20) * 7, 100 + Math.floor(i / 20) * 5]));
  const media = [0, 1, 2].map((c) => v.reduce((s, p) => s + p[c], 0) / v.length);
  const varianza = v.reduce((s, p) => s + Math.abs(p[0] - media[0]), 0) / v.length;
  fondo[tela] = { media, varianza };
}
console.log('   fondos:', JSON.stringify(fondo));
ok(fondo.tabla.media[2] < fondo.lino.media[2] - 25, 'la tabla de madera es más oscura y cálida que el lino');
ok(fondo.gruesa.varianza > fondo.lino.varianza * 1.3, 'la tela gruesa tiene más relieve que el lino fino');
ok(fondo.gruesa.media[2] < fondo.lino.media[2], 'y es de un crudo más oscuro');

ok(errores.length === 0, 'sin errores en la consola ' + errores.join(' | '));
await navegador.close();
