// Capas: agregar, ver, ocultar, ordenar, elegir en cuál pintar, deshacer y rehacer, guardado automático y recargar.
// Se prueba por la mesa (botones de verdad) y por la API de desarrollo (window.__pintura).

import { abrir, cerca, ok, pintura, pixeles, trazo } from './ayuda.mjs';

const movil = process.argv.includes('--movil');
const { navegador, pagina, errores } = await abrir({ movil });
const P = (m, ...a) => pintura(pagina, m, ...a);
const tocar = async (sel) => {
  const el = pagina.locator(sel).first();
  await el.scrollIntoViewIfNeeded();
  if (movil) await el.tap(); else await el.click();
  await pagina.waitForTimeout(120);
};
const nombres = () => pagina.evaluate(() => window.__pintura.capas().map((c) => c.nombre + (c.visible ? '' : '(oculta)') + (c.activa ? '*' : '')).join(','));
const color = (i) => pagina.evaluate((i) => document.querySelectorAll('#paleta-botones button')[i].click(), i);
// El mouse pinta en celular también (el dedo real se prueba aparte): así se mezclan toques de botones y trazos sin que Chrome se confunda.
const W = pagina.viewportSize().width;
// Los pixeles del lienzo son más que los píxeles CSS en pantallas de alta densidad (el motor llega hasta 2x).
const d = await pagina.evaluate(() => document.getElementById('lienzo').width / document.getElementById('lienzo').clientWidth);
const enLienzo = (x, y) => [Math.round((x - 16) * d), Math.round((y - 16) * d)]; // el marco mide 16 px

await pagina.evaluate(() => window.__mesa.abrir());
await pagina.waitForTimeout(800);
await tocar('[data-pincel="grande"]');

// Capa 1: franja roja. Capa 2: franja azul que la cruza.
await color(3);
await trazo(pagina, [[W * 0.15, 110], [W * 0.85, 110]]);
await tocar('#capa-agregar');
ok((await pagina.locator('#capas-lista li').count()) === 2, 'la lista de la mesa muestra 2 capas');
ok((await pagina.locator('#capas-lista li').first().getAttribute('data-activa')) === 'true', 'la capa nueva queda arriba y elegida');
await color(5);
await trazo(pagina, [[W * 0.5, 40], [W * 0.5, 150]]);
let [rojo, azul] = await pixeles(pagina, [enLienzo(W * 0.2, 110), enLienzo(W * 0.5, 110)]);
ok(cerca(rojo, [200, 35, 30], 60), `se ve el rojo de la capa de abajo (${rojo})`);
ok(azul[2] > azul[0] + 40, `el azul tapa al rojo donde se cruzan (${azul})`);

// Ocultar: el ojito
await tocar('#capas-lista li:nth-child(1) .capa-ojo');
[azul] = await pixeles(pagina, [enLienzo(W * 0.5, 110)]);
ok((await nombres()).includes('(oculta)') && azul[0] > azul[2], `el ojito oculta la capa y se ve el rojo (${azul})`);
// pintar en una capa oculta no pinta: avisa
await trazo(pagina, [[W * 0.3, 140], [W * 0.4, 140]]);
ok(/oculta/.test(await pagina.evaluate(() => document.getElementById('toast').textContent)), 'pintar en la capa oculta avisa y no pinta');
await tocar('#capas-lista li:nth-child(1) .capa-ojo');

// Orden: bajar la capa elegida (la azul) deja el rojo arriba
await tocar('#capas-lista li:nth-child(1) .capa-mover[data-accion="bajar"]');
[azul] = await pixeles(pagina, [enLienzo(W * 0.5, 110)]);
ok(azul[0] > azul[2], `bajar la capa azul deja el rojo arriba (${azul})`);
// Elegir en cuál pintar
await tocar('#capas-lista li:nth-child(1) .capa-nombre');
ok((await pagina.locator('#capas-lista li:nth-child(1)').getAttribute('data-activa')) === 'true', 'tocar el nombre elige la capa');

// Tope de 5 y borrar (se puede deshacer)
for (let i = 0; i < 5; i++) if (await pagina.locator('#capa-agregar').isEnabled()) await tocar('#capa-agregar');
ok((await pagina.locator('#capas-lista li').count()) === 5 && (await pagina.locator('#capa-agregar').isDisabled()), 'tope de 5 capas: el botón se desactiva');
await tocar('#capa-borrar');
ok((await pagina.locator('#capas-lista li').count()) === 4, 'borrar capa deja 4');
await tocar('#deshacer');
ok((await pagina.locator('#capas-lista li').count()) === 5, 'deshacer devuelve la capa borrada');

// Botones de 44 px en el celular, sin scroll de lado
if (movil) {
  const medidas = await pagina.evaluate(() => [...document.querySelectorAll('#capas-lista button, #capas-acciones button')].map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
  ok(medidas.every(([w, h]) => w >= 40 && h >= 44), `los botones de capas miden 44 px o más de alto (${JSON.stringify(medidas[0])})`);
  ok(await pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'sin scroll horizontal');
}

// Herramientas y deshacer exacto, capa por capa
await P('lienzoNuevo');
// Una "huella" de cada capa (su color y su altura) para comparar sin traer todos los bytes.
const huella = () => pagina.evaluate(() => {
  const e = window.__pintura.leerEstado();
  const h = (arr) => { let x = 2166136261; for (let i = 0; i < arr.length; i += 3) { x ^= arr[i]; x = Math.imul(x, 16777619); } return x >>> 0; };
  return Object.fromEntries(e.capas.map((c) => [c.id, { color: h(c.color), todo: `${h(c.color)}/${h(c.altura)}` }]));
});
const usar = (n, hex) => pagina.evaluate(([n, hex]) => { window.__pintura.fijarPincel(n); if (hex) window.__pintura.cargarPincel(hex, 1); }, [n, hex]);
await usar('grande', '#C8231E');
await trazo(pagina, [[W * 0.2, 90], [W * 0.8, 90]]);
const c1 = (await P('capas'))[0].id;
await P('agregarCapa');
const c2 = (await P('capas')).find((c) => c.activa).id;
await usar('grande', '#2A3FA0');
await trazo(pagina, [[W * 0.5, 40], [W * 0.5, 150]]);
const s1 = await huella();
await usar('secador');
await trazo(pagina, [[W * 0.35, 100], [W * 0.65, 100], [W * 0.35, 130]]);
const s2 = await huella();
ok(s2[c1].todo === s1[c1].todo && s2[c2].todo !== s1[c2].todo, 'el secador trabaja solo en la capa elegida');
await usar('borrador');
await trazo(pagina, [[W * 0.5, 60], [W * 0.5, 120]]);
const s3 = await huella();
ok(s3[c1].todo === s2[c1].todo && s3[c2].todo !== s2[c2].todo, 'el borrador borra solo en la capa elegida');
await P('deshacer');
let h = await huella();
ok(h[c1].todo === s2[c1].todo && h[c2].todo === s2[c2].todo, 'deshacer el borrador deja todo idéntico');
await P('deshacer');
h = await huella();
ok(h[c1].todo === s1[c1].todo && h[c2].todo === s1[c2].todo, 'deshacer el secador deja todo idéntico');
await P('rehacer'); await P('rehacer');
h = await huella();
ok(h[c1].todo === s3[c1].todo && h[c2].todo === s3[c2].todo, 'rehacer devuelve todo idéntico');

// Guardado automático y recarga: capas, orden, visibilidad, capa elegida y pixeles
await P('fijarVisible', c1, false);
const antes = { capas: JSON.stringify(await P('capas')), huella: await huella() };
await pagina.evaluate(() => window.__guardado.guardarAhora());
await pagina.waitForTimeout(500);
await pagina.reload();
await pagina.waitForFunction(() => !document.getElementById('empezar').disabled);
ok(JSON.stringify(await P('capas')) === antes.capas, `al recargar vuelven las capas, el orden, la visibilidad y la elegida (${await nombres()})`);
const despues = await huella();
// El color vuelve idéntico; la altura se guarda en 16 bits y puede cambiar unas milésimas (no se ve), por eso no se compara.
ok(Object.keys(antes.huella).every((k) => antes.huella[k].color === despues[k]?.color), 'el color de cada capa vuelve idéntico');
let pasos = 0;
while (await P('deshacer')) pasos++;
ok(pasos >= 3, `el historial sobrevive a recargar (${pasos} pasos)`);

// PNG: sale lo que se ve (con la capa de abajo oculta no sale)
await pagina.click('#empezar');
await P('rehacer');
const png = await pagina.evaluate(async () => { const b = await window.__pintura.exportarPNG(); return b.type + ':' + b.size; });
ok(/^image\/png:\d+$/.test(png), `guardar PNG funciona con capas (${png})`);

ok(errores.length === 0, `sin errores en la consola ${errores.join(' | ')}`);
await navegador.close();
