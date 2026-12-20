// Lienzos de otros tamaños con la galería, el speedpaint y el guardado automático: un cuadro vertical con tabla de madera y
// capas transparentes se salva, se recupera al recargar y se abre en una pantalla de otro tamaño (y desde un celular).

import { abrir, ok, pixeles, trazo } from './ayuda.mjs';

const { navegador, contexto, pagina, errores } = await abrir();
const P = (m, ...a) => pagina.evaluate(([m, a]) => window.__pintura[m](...a), [m, a]);
const ev = (f, a) => pagina.evaluate(f, a);
const color = (i) => ev((i) => document.querySelectorAll('#paleta-botones button')[i].click(), i);
const tocar = async (sel) => { await pagina.locator(sel).first().click(); await pagina.waitForTimeout(150); };
const centrado = async () => ev(() => {
  const l = document.getElementById('lienzo').getBoundingClientRect();
  const e = document.getElementById('escena').getBoundingClientRect();
  return Math.abs(l.x + l.width / 2 - (e.x + e.width / 2)) < 2 && Math.abs(l.y + l.height / 2 - (e.y + e.height / 2)) < 2;
});
const fotos = () => ev(() => window.__grabador.cantidad());

// ---- Un cuadro vertical, con tabla de madera y dos capas, una transparente
await ev(() => window.__mesa.abrir());
await pagina.waitForTimeout(700);
await tocar('#lienzo-nuevo');
await pagina.locator('#dialogo-lienzo input[value="vertical"]').check({ force: true });
await pagina.locator('#dialogo-lienzo input[value="tabla"]').check({ force: true });
await pagina.click('#lienzo-crear');
await pagina.waitForTimeout(600);
const medida = await P('medida');
ok(medida.cssAncho < medida.cssAlto && medida.tela === 'tabla', `lienzo vertical con tabla: ${medida.cssAncho} × ${medida.cssAlto}`);
await ev(() => window.__mesa.abrir());
await pagina.waitForTimeout(700);
await tocar('[data-pincel="grande"]');
await color(3);
await ev(() => window.__mesa.cerrar());
await pagina.waitForTimeout(600);
const caja = await ev(() => { const r = document.getElementById('lienzo').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
await trazo(pagina, [[caja.x + 80, caja.y + 150], [caja.x + caja.w - 80, caja.y + 180]]);
await pagina.waitForTimeout(500);
ok((await fotos()) >= 1, 'el speedpaint saca fotos del lienzo vertical');
await P('agregarCapa');
await color(5);
await trazo(pagina, [[caja.x + 120, caja.y + 100], [caja.x + 150, caja.y + 300]]);
const idArriba = (await P('capas')).find((c) => c.activa).id;
await P('fijarOpacidad', idArriba, 0.5, { final: true });
await pagina.waitForTimeout(2300);
const muestra = [[Math.round(caja.w / 2), 165], [135, 200], [60, 60]];
const original = await pixeles(pagina, muestra);

// ---- Autoguardado: recargar deja el cuadro con su forma, su tela y su transparencia
await ev(() => window.__guardado.guardarAhora());
await pagina.waitForTimeout(700);
await pagina.reload();
await pagina.waitForFunction(() => !document.getElementById('empezar').disabled);
await pagina.click('#empezar');
await pagina.waitForTimeout(600);
let m = await P('medida');
ok(m.cssAncho === medida.cssAncho && m.cssAlto === medida.cssAlto && m.tela === 'tabla', 'al recargar vuelve el lienzo vertical con su tabla');
ok(await centrado(), 'y centrado');
const capasR = await P('capas');
ok(capasR.length === 2 && Math.abs(capasR[1].opacidad - 0.5) < 0.01, 'con sus dos capas y la transparencia');
const recargado = await pixeles(pagina, muestra);
ok(original.every((p, i) => p.every((v, k) => Math.abs(v - recargado[i][k]) <= 3)), 'y se ve igual');
ok((await fotos()) >= 2, `el speedpaint también vuelve (${await fotos()} fotos)`);
// el historial vuelve (y deshacer lo de la transparencia anda)
await P('deshacer');
ok((await P('capas'))[1].opacidad === 1, 'deshacer, después de recargar, quita la transparencia');
await P('rehacer');

// ---- Salvar en la galería
await ev(() => window.__mesa.abrir());
await pagina.waitForTimeout(700);
await tocar('#guardar-galeria');
await pagina.fill('#titulo-campo', 'Cuadro vertical');
await pagina.locator('#titulo-guardar').click();
await pagina.waitForFunction(() => /está en la galería/.test(document.getElementById('toast').textContent), null, { timeout: 15000 });
const meta = await ev(async () => (await window.__galeria.listar?.()) ?? null);
await ev(() => window.__mesa.cerrar());

// ---- Otro tamaño de pantalla (y otra forma de lienzo encima): abrir el cuadro de la galería lo muestra entero y centrado
await P('lienzoNuevo', { cssAncho: 600, cssAlto: 300, escala: 1, tela: 'lino' }); // algo distinto en el lienzo
await pagina.waitForTimeout(300);
await pagina.setViewportSize({ width: 820, height: 1180 });
await pagina.waitForTimeout(500);
await ev(() => window.__guardado.guardarAhora());
await ev(() => window.__mesa.abrir());
await pagina.waitForTimeout(700);
await tocar('#abrir-galeria');
await pagina.waitForSelector('.gal-colgado');
const tarjeta = pagina.locator('.gal-colgado').first();
await tarjeta.click();
await pagina.waitForSelector('#detalle-pintar');
const ar = await ev(() => { const i = document.getElementById('detalle-imagen'); return i.naturalWidth / i.naturalHeight; });
ok(Math.abs(ar - medida.cssAncho / medida.cssAlto) < 0.02, `la galería muestra el cuadro con su forma (${ar.toFixed(2)})`);
await pagina.click('#detalle-ver');
await pagina.waitForTimeout(1200);
const ar2 = await ev(() => { const c = document.getElementById('detalle-video'); return c.width / c.height; });
ok(Math.abs(ar2 - medida.cssAncho / medida.cssAlto) < 0.03, `y el video del proceso también (${ar2.toFixed(2)})`);
const abrio = pagina.locator('#detalle-pintar');
await abrio.click();
await pagina.waitForTimeout(1500);
// si el lienzo de ahora no estaba salvado, pregunta antes de reemplazarlo
if (await ev(() => document.getElementById('dialogo-confirmar').open)) await pagina.click('#confirmar-si');
await pagina.waitForTimeout(1200);
m = await P('medida');
ok(m.cssAncho === medida.cssAncho && m.cssAlto === medida.cssAlto && m.tela === 'tabla', `se abre con su forma y su tela (${m.cssAncho} × ${m.cssAlto}, ${m.tela})`);
ok(await centrado(), 'queda centrado en la pantalla de otro tamaño');
const lienzoB = await ev(() => { const r = document.getElementById('lienzo').getBoundingClientRect(); const e = document.getElementById('escena').getBoundingClientRect(); return r.right <= e.right + 1 && r.bottom <= e.bottom + 1 && r.left >= e.left - 1; });
ok(lienzoB, 'y entra entero');
const capasG = await P('capas');
ok(capasG.length === 2 && Math.abs(capasG[1].opacidad - 0.5) < 0.01, 'con sus capas y su transparencia');
const g = await ev(() => window.__vista.estado());
const abierto = await pixeles(pagina, muestra);
ok(original.every((p, i) => p.every((v, k) => Math.abs(v - abierto[i][k]) <= 3)), 'y se ve igual que cuando se salvó');
// seguir pintando, en una pantalla que no es la de antes
await trazo(pagina, await ev(() => { const r = document.getElementById('lienzo').getBoundingClientRect(); return [[r.x + 60, r.y + 60], [r.x + 160, r.y + 60]]; }));
ok((await fotos()) >= 2, 'el speedpaint sigue con el cuadro abierto');
ok(g.zoom > 0, 'zoom válido');

ok(errores.length === 0, 'sin errores en la consola ' + errores.join(' | '));
await navegador.close();
