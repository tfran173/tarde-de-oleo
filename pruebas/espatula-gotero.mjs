// Espátula (capa gruesa y plana con rebordes) y gotero (toma un color del lienzo).

import { abrir, cerca, ok, pintura, trazo } from './ayuda.mjs';

const { navegador, pagina, errores } = await abrir();
const P = (m, ...a) => pintura(pagina, m, ...a);
const usar = (n, hex) => pagina.evaluate(([n, hex]) => { window.__pintura.fijarPincel(n); if (hex) window.__pintura.cargarPincel(hex, 1); }, [n, hex]);

// ---- Espátula: perfil de la altura a lo ancho del trazo, contra el pincel redondo ----
await usar('espatula', '#C8231E');
await trazo(pagina, [[200, 200], [600, 200]], 20);
await usar('redondo', '#C8231E');
await trazo(pagina, [[200, 400], [600, 400]], 20);
const perfil = await pagina.evaluate(() => {
  const e = window.__pintura.leerEstado();
  const { ancho, alto } = e;
  const capa = e.capas[0];
  const mitad = (u) => { const s = u & 0x8000 ? -1 : 1, ex = (u >> 10) & 31, m = u & 1023; return ex === 0 ? s * m * 2 ** -24 : s * (1 + m / 1024) * 2 ** (ex - 15); };
  const lienzo = document.getElementById('lienzo');
  const r = lienzo.getBoundingClientRect();
  const d = ancho / lienzo.clientWidth;
  const x = Math.round((400 - r.left) * d);
  const salida = {};
  for (const [nombre, y0] of [['espatula', 200], ['redondo', 400]]) {
    const h = [], a = [];
    for (let y = Math.round((y0 - 60 - r.top) * d); y < Math.round((y0 + 60 - r.top) * d); y++) {
      const i = (alto - 1 - y) * ancho + x; // las filas van de abajo hacia arriba
      h.push(mitad(capa.altura[i]));
      a.push(capa.color[i * 4 + 3]);
    }
    salida[nombre] = { h, a };
  }
  return salida;
});
const analiza = ({ h, a }) => {
  const idx = a.map((v, i) => (v > 250 ? i : -1)).filter((i) => i >= 0);
  const ini = idx[0], fin = idx[idx.length - 1], largo = fin - ini + 1;
  const centro = h.slice(ini + Math.round(largo * 0.25), ini + Math.round(largo * 0.75));
  const media = centro.reduce((s, v) => s + v, 0) / centro.length;
  const sd = Math.sqrt(centro.reduce((s, v) => s + (v - media) ** 2, 0) / centro.length);
  const borde = Math.max(...h.slice(ini, ini + Math.round(largo * 0.2)), ...h.slice(fin - Math.round(largo * 0.2), fin + 1));
  return { largo, media, sd, borde };
};
const E = analiza(perfil.espatula);
const R = analiza(perfil.redondo);
ok(E.largo > 60, `la hoja de la espátula deja una franja de ${E.largo} px de ancho`);
ok(E.media > 0.7, `pintura gruesa (altura del centro ${E.media.toFixed(2)} de 1)`);
ok(E.sd / E.media < 0.03 && E.sd / E.media < R.sd / R.media / 2, `pintura plana (variación ${(E.sd / E.media).toFixed(3)}; el pincel redondo ${(R.sd / R.media).toFixed(3)})`);
ok(E.borde > E.media + 0.1, `rebordes marcados a los costados (${E.borde.toFixed(2)} contra ${E.media.toFixed(2)} en el centro)`);

// ---- Gotero ----
await P('lienzoNuevo');
await usar('grande', '#C8231E');
await trazo(pagina, [[80, 80], [330, 80]]);
await P('agregarCapa');
await usar('grande', '#2A3FA0');
await trazo(pagina, [[200, 30], [200, 110]]);
await pagina.evaluate(() => window.__mesa.abrir());
await pagina.waitForTimeout(800);
const gotero = async () => { await pagina.click('#familia-utilidades'); await pagina.locator('[data-pincel="cuentagotas"]').click(); };
const toque = async (x, y) => { await pagina.mouse.move(x, y); await pagina.mouse.down(); await pagina.mouse.up(); await pagina.waitForTimeout(100); };
const hex2 = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const colorCargado = () => pagina.evaluate(() => window.__paleta.color());

await pagina.evaluate(() => document.querySelectorAll('#paleta-botones button')[2].click()); // ocre
await pagina.click('#familia-pinceles');
await pagina.locator('[data-pincel="grande"]').click();
await gotero();
await toque(100, 80);
let c = await colorCargado();
ok(cerca(hex2(c), [200, 35, 30], 45), `el gotero toma el rojo del lienzo (${c})`);
ok((await P('herramienta')) === 'grande', 'después vuelve a la herramienta de antes');
ok(/Color tomado/.test(await pagina.evaluate(() => document.getElementById('toast').textContent)), 'avisa el color que tomó');
ok((await pagina.evaluate(() => getComputedStyle(document.getElementById('mesa')).getPropertyValue('--tinta').trim())).toLowerCase() === c.toLowerCase(), 'la gota de la pestaña cambia al color tomado');
await gotero();
await toque(200, 70);
c = await colorCargado();
ok(parseInt(c.slice(5), 16) > 80 && parseInt(c.slice(1, 3), 16) < 90, `sobre el azul (capa de arriba) toma el azul (${c})`);
await P('fijarVisible', (await P('capas'))[1].id, false);
await gotero();
await toque(200, 80);
c = await colorCargado();
ok(cerca(hex2(c), [200, 35, 30], 45), `con la capa azul oculta toma el rojo de abajo (${c})`);
await gotero();
const antes = await colorCargado();
const pasosAntes = await pagina.evaluate(() => document.getElementById('deshacer').disabled);
await toque(600, 40);
ok(/no hay pintura/.test(await pagina.evaluate(() => document.getElementById('toast').textContent)), 'en la tela vacía avisa que no hay pintura');
ok((await colorCargado()) === antes && (await P('herramienta')) === 'cuentagotas', 'y no cambia el color ni suelta el gotero');
ok(pasosAntes === (await pagina.evaluate(() => document.getElementById('deshacer').disabled)), 'tomar un color no crea pasos de deshacer');

ok(errores.length === 0, `sin errores en la consola ${errores.join(' | ')}`);
await navegador.close();
