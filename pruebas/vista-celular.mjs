// Zoom y mover con dos dedos en el celular (un Pixel 7 emulado), girar la pantalla y lienzos de otras formas.
// Los dedos se simulan con el protocolo de Chrome (Input.dispatchTouchEvent): son toques de verdad.

import { abrir, ok } from './ayuda.mjs';

const { navegador, contexto, pagina, errores } = await abrir({ movil: true });
const cdp = await contexto.newCDPSession(pagina);
const evaluar = (f, a) => pagina.evaluate(f, a);
const P = (m, ...a) => pagina.evaluate(([m, a]) => window.__pintura[m](...a), [m, a]);
const esperar = (ms) => pagina.waitForTimeout(ms);

// Una mano con varios dedos: cada dedo es { id, x, y }.
async function tocar(tipo, dedos) {
  await cdp.send('Input.dispatchTouchEvent', { type: tipo, touchPoints: dedos.map((d) => ({ x: d.x, y: d.y, id: d.id, radiusX: 4, radiusY: 4, force: 1 })) });
}
async function arrastrar(dedos, haciaDedos, pasos = 6, pausa = 16) {
  for (let s = 1; s <= pasos; s++) {
    const k = s / pasos;
    await tocar('touchMove', dedos.map((d, i) => ({ id: d.id, x: d.x + (haciaDedos[i].x - d.x) * k, y: d.y + (haciaDedos[i].y - d.y) * k })));
    if (pausa) await esperar(pausa);
  }
}
const estado = () => evaluar(() => window.__vista.estado());
const alfaEn = (x, y) => evaluar(([x, y]) => {
  const c = window.__vista.aCuadro(x, y);
  const e = window.__pintura.leerEstado();
  const px = Math.round(c.x * e.escala);
  const py = Math.round(c.y * e.escala);
  const capa = e.capas[e.capas.length - 1];
  return capa.color[((e.alto - 1 - py) * e.ancho + px) * 4 + 3];
}, [x, y]);
const deshacerDisponible = () => evaluar(() => !document.getElementById('deshacer').disabled);
const cajaLienzo = () => evaluar(() => { const r = document.getElementById('lienzo').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
const cajaEscena = () => evaluar(() => { const r = document.getElementById('escena').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
const centrado = async () => {
  const l = await cajaLienzo();
  const e = await cajaEscena();
  return Math.abs(l.x + l.w / 2 - (e.x + e.w / 2)) < 2 && Math.abs(l.y + l.h / 2 - (e.y + e.h / 2)) < 2;
};

await pagina.keyboard.press('g').catch(() => {});
await evaluar(() => document.querySelector('[data-pincel="grande"]').click());

// ---- Un dedo pinta
console.log('— Un dedo');
await tocar('touchStart', [{ id: 1, x: 100, y: 300 }]);
await arrastrar([{ id: 1, x: 100, y: 300 }], [{ x: 300, y: 300 }]);
await tocar('touchEnd', []);
await esperar(150);
ok((await alfaEn(200, 300)) > 200, 'un dedo pinta como siempre');
ok(await deshacerDisponible(), 'y queda en el historial');
await P('deshacer');
ok(!(await deshacerDisponible()), '(se deshace)');

// ---- Pellizcar: acerca, y el primer dedo no deja una mancha
console.log('— Dos dedos: acercar');
const z0 = (await estado()).zoom;
await tocar('touchStart', [{ id: 1, x: 150, y: 400 }]);
await esperar(30);
await tocar('touchStart', [{ id: 1, x: 150, y: 400 }, { id: 2, x: 260, y: 400 }]);
await arrastrar([{ id: 1, x: 150, y: 400 }, { id: 2, x: 260, y: 400 }], [{ x: 90, y: 400 }, { x: 320, y: 400 }]);
await tocar('touchEnd', []);
await esperar(200);
const z1 = (await estado()).zoom;
ok(z1 > z0 * 1.8, `pellizcar acerca (${z0.toFixed(2)} → ${z1.toFixed(2)})`);
ok(!(await deshacerDisponible()), 'el primer dedo no dejó ningún trazo ni paso en el historial');
ok((await alfaEn(150, 400)) === 0, 'ni una mancha donde tocó');
ok(await evaluar(() => !document.getElementById('vista-completa').hidden), 'sale «Vista completa»');

// ---- Dos dedos mueven
console.log('— Dos dedos: mover');
const antes = await evaluar(() => window.__vista.aCuadro(200, 400));
await tocar('touchStart', [{ id: 1, x: 150, y: 450 }]);
await tocar('touchStart', [{ id: 1, x: 150, y: 450 }, { id: 2, x: 250, y: 450 }]);
await arrastrar([{ id: 1, x: 150, y: 450 }, { id: 2, x: 250, y: 450 }], [{ x: 210, y: 400 }, { x: 310, y: 400 }]);
await tocar('touchEnd', []);
await esperar(200);
const despues = await evaluar(() => window.__vista.aCuadro(200, 400));
ok(Math.abs(despues.x - antes.x) > 10, `dos dedos mueven el lienzo (${antes.x.toFixed(0)} → ${despues.x.toFixed(0)})`);
ok(Math.abs((await estado()).zoom - z1) < 0.02, 'y mover no cambia el zoom');
ok(!(await deshacerDisponible()), 'sin trazos de más');

// ---- Con zoom, un dedo pinta donde toca
console.log('— Pintar con zoom');
await tocar('touchStart', [{ id: 1, x: 120, y: 600 }]);
await arrastrar([{ id: 1, x: 120, y: 600 }], [{ x: 280, y: 600 }]);
await tocar('touchEnd', []);
await esperar(150);
ok((await alfaEn(200, 600)) > 200, 'con zoom, el dedo pinta justo donde toca');
await P('deshacer');

// ---- Si ya vas en un trazo largo, un segundo dedo se ignora
console.log('— Trazo largo + segundo dedo');
await tocar('touchStart', [{ id: 1, x: 100, y: 700 }]);
await arrastrar([{ id: 1, x: 100, y: 700 }], [{ x: 180, y: 700 }], 8, 16);
await esperar(700);
const zq = (await estado()).zoom;
await tocar('touchStart', [{ id: 1, x: 180, y: 700 }, { id: 2, x: 300, y: 500 }]);
await arrastrar([{ id: 1, x: 180, y: 700 }, { id: 2, x: 300, y: 500 }], [{ x: 300, y: 700 }, { x: 380, y: 450 }]);
await tocar('touchEnd', []);
await esperar(200);
ok(Math.abs((await estado()).zoom - zq) < 0.01, 'el segundo dedo no hace zoom en medio de un trazo largo');
ok((await alfaEn(250, 700)) > 200, 'y el trazo sigue');
await P('deshacer');

// ---- Volver a la vista completa
console.log('— Vista completa');
await evaluar(() => document.getElementById('vista-completa').click());
await esperar(500);
const ev = await estado();
ok(ev.enVistaCompleta, 'el botón vuelve al cuadro entero');
ok(await evaluar(() => document.getElementById('vista-completa').hidden), 'y se esconde');

// ---- Lienzo vertical, girar el celular
console.log('— Girar la pantalla');
await evaluar(() => window.__mesa.abrir());
await esperar(700);
await pagina.locator('#lienzo-nuevo').tap();
await esperar(200);
await pagina.locator('#dialogo-lienzo input[value="panoramico"]').check({ force: true });
await pagina.locator('#dialogo-lienzo input[value="gruesa"]').check({ force: true });
await pagina.locator('#lienzo-crear').tap();
await esperar(600);
const pano = await P('medida');
ok(Math.abs(pano.cssAncho / pano.cssAlto - 2) < 0.02 && pano.tela === 'gruesa', `panorámico en el celular: ${pano.cssAncho} × ${pano.cssAlto}`);
ok(await centrado(), 'queda centrado');
await pagina.setViewportSize({ width: 915, height: 412 });
await esperar(600);
const girado = await P('medida');
ok(girado.cssAncho === pano.cssAncho && girado.cssAlto === pano.cssAlto, 'al girar el celular el lienzo conserva su tamaño');
ok(await centrado(), 'y se ve centrado en la pantalla horizontal');
const lg = await cajaLienzo();
const eg = await cajaEscena();
ok(lg.w <= eg.w + 1 && lg.h <= eg.h + 1, 'y entra entero');
await pagina.setViewportSize({ width: 412, height: 915 });
await esperar(600);
ok(await centrado(), 'al volver a vertical, otra vez centrado');

ok(errores.length === 0, 'sin errores en la consola ' + errores.join(' | '));
await navegador.close();
