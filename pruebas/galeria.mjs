// Galería y speedpaint: salvar un cuadro con título, verlo colgado en su marco, abrirlo para seguir pintando, cambiar el título,
// bajar imagen y video, ver el proceso, borrar con confirmación, bajar todos en un .zip y que el proceso sobreviva a recargar.
// Se prueba por los botones de verdad. Con --movil se corre en un Pixel 7 emulado.
//
//   npm run dev   (en una terminal)
//   node pruebas/galeria.mjs [--movil]

import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { abrir, ok, trazo } from './ayuda.mjs';

const movil = process.argv.includes('--movil');
const salida = process.env.PRUEBA_SALIDA ?? '/tmp/prueba-galeria';
mkdirSync(salida, { recursive: true });
const { navegador, pagina, errores } = await abrir({ movil });
const W = pagina.viewportSize().width;
const tocar = async (sel) => {
  const el = pagina.locator(sel).first();
  await el.scrollIntoViewIfNeeded();
  await el.click();
  await pagina.waitForTimeout(150);
};
const fotos = () => pagina.evaluate(() => window.__grabador.cantidad());
const color = (i) => pagina.evaluate((i) => document.querySelectorAll('#paleta-botones button')[i].click(), i);

// ---- Pintar con varias capas y deshacer ----
await pagina.evaluate(() => window.__mesa.abrir());
await pagina.waitForTimeout(700);
await tocar('[data-pincel="grande"]');
await color(3);
await pagina.evaluate(() => window.__mesa.cerrar?.());
await pagina.waitForTimeout(700);
await trazo(pagina, [[W * 0.15, 90], [W * 0.85, 120]]);
await pagina.waitForTimeout(500);
ok((await fotos()) === 1, `la primera foto del proceso sale enseguida (${await fotos()})`);
await color(5);
for (let i = 0; i < 5; i++) await trazo(pagina, [[W * 0.2 + i * 20, 160 + i * 25], [W * 0.8 - i * 20, 170 + i * 25]]);
await pagina.waitForTimeout(2200);
const antes = await fotos();
ok(antes >= 2 && antes <= 5, `hay fotos del proceso, pero no una por trazo (${antes} fotos para 6 trazos)`);
await pagina.evaluate(() => window.__pintura.agregarCapa());
await color(1);
await trazo(pagina, [[W * 0.3, 300], [W * 0.7, 330]]);
await pagina.waitForTimeout(2200);
ok((await fotos()) > antes, `un trazo en la capa nueva queda en el proceso (${await fotos()} fotos)`);
const conCapa = await fotos();
await pagina.evaluate(() => window.__pintura.deshacer());
await pagina.waitForTimeout(2200);
ok((await fotos()) > conCapa, `deshacer también queda en el proceso (${await fotos()} fotos)`);
const conDeshacer = await fotos();
await pagina.evaluate(() => window.__pintura.fijarVisible(window.__pintura.capas()[1].id, false));
await pagina.waitForTimeout(2200);
ok((await fotos()) === conDeshacer, 'una foto igual a la anterior no se guarda dos veces');

// ---- Salvar con título ----
await pagina.evaluate(() => window.__mesa.abrir());
await pagina.waitForTimeout(700);
await tocar('#guardar-galeria');
ok(await pagina.locator('#dialogo-titulo').evaluate((d) => d.open), 'al salvar se pide un título');
await pagina.locator('#titulo-guardar').click(); // vacío: no deja
ok(await pagina.locator('#dialogo-titulo').evaluate((d) => d.open), 'sin título no se guarda');
await pagina.fill('#titulo-campo', 'Tarde de otoño');
await pagina.keyboard.press('Enter');
await pagina.waitForFunction(() => /galería/.test(document.getElementById('toast').textContent) && !/Salvando/.test(document.getElementById('toast').textContent), null, { timeout: 15000 });
ok(true, 'el cuadro quedó salvado en la galería');

// ---- La pared ----
await tocar('#abrir-galeria');
await pagina.waitForSelector('.gal-colgado');
ok((await pagina.locator('.gal-colgado').count()) === 1, 'la pared muestra un cuadro');
ok((await pagina.locator('.gal-placa').first().textContent()) === 'Tarde de otoño', 'la placa lleva el título');
await pagina.waitForTimeout(500);
await pagina.screenshot({ path: `${salida}/pared.png` });
ok(/se pierden/.test(await pagina.locator('#galeria-aviso').textContent()), 'avisa que si se borran los datos del navegador se pierden');

// ---- Detalle, proceso, video, imagen ----
await tocar('.gal-colgado');
ok(await pagina.locator('#galeria-detalle').isVisible(), 'abrir un cuadro muestra el detalle');
await pagina.screenshot({ path: `${salida}/detalle.png` });
await tocar('#detalle-ver');
await pagina.waitForTimeout(600);
ok(await pagina.locator('#detalle-video').isVisible() && !(await pagina.locator('#detalle-imagen').isVisible()), 'el cuadro se ve pintándose solo');
const pinta = await pagina.evaluate(() => { const c = document.getElementById('detalle-video'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 239) > 25 || Math.abs(d[i + 2] - 220) > 25) n++; return n / (d.length / 4); });
console.log('   (lo pintado en el último momento del video:', pinta.toFixed(3), ')');
await pagina.waitForTimeout(3000);
const fin = await pagina.evaluate(() => { const c = document.getElementById('detalle-video'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 239) > 25 || Math.abs(d[i + 2] - 220) > 25) n++; return n / (d.length / 4); });
ok(fin > 0.02, `al terminar se ve el cuadro pintado (${(fin * 100).toFixed(1)} % de pintura)`);
ok(Number(await pagina.locator('#video-barra').inputValue()) === Number(await pagina.locator('#video-barra').getAttribute('max')), 'la barra llegó al final');
await pagina.screenshot({ path: `${salida}/proceso.png` });

let [bajada] = await Promise.all([pagina.waitForEvent('download'), tocar('#detalle-imagen-bajar')]);
await bajada.saveAs(`${salida}/cuadro.png`);
const png = readFileSync(`${salida}/cuadro.png`);
ok(png.subarray(1, 4).toString() === 'PNG' && png.length > 2000, `la imagen baja como PNG (${png.length} bytes, ${bajada.suggestedFilename()})`);

[bajada] = await Promise.all([pagina.waitForEvent('download', { timeout: 60000 }), tocar('#detalle-video-bajar')]);
await bajada.saveAs(`${salida}/proceso.webm`);
const video = readFileSync(`${salida}/proceso.webm`);
ok(video.subarray(0, 4).toString('hex') === '1a45dfa3' && video.length > 3000, `el video baja como WebM (${video.length} bytes, ${bajada.suggestedFilename()})`);
try { console.log('   ', execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height,codec_name:format=duration', '-of', 'default=nw=1', `${salida}/proceso.webm`]).toString().replace(/\n/g, ' ')); } catch { /* sin ffprobe */ }

// ---- Cambiar título ----
await tocar('#detalle-titulo-cambiar');
await pagina.fill('#titulo-campo', 'Lago al atardecer');
await pagina.keyboard.press('Enter');
await pagina.waitForTimeout(300);
ok((await pagina.locator('#detalle-titulo').textContent()) === 'Lago al atardecer', 'se cambia el título');

// ---- Seguir pintando (con la misma foto del lienzo) ----
await tocar('#detalle-atras');
await pagina.waitForSelector('.gal-colgado');
ok((await pagina.locator('.gal-placa').first().textContent()) === 'Lago al atardecer', 'la pared muestra el título nuevo');
await pagina.evaluate(() => window.__pintura.lienzoNuevo());
await pagina.waitForTimeout(300);
const nFotosNuevo = await fotos();
await tocar('.gal-colgado');
await tocar('#detalle-pintar');
await pagina.waitForTimeout(500);
ok(await pagina.locator('#dialogo-confirmar').evaluate((d) => d.open), 'si el lienzo no está salvado, antes de reemplazarlo se pregunta');
await tocar('#confirmar-si');
await pagina.waitForTimeout(800);
ok(await pagina.locator('#galeria').evaluate((g) => g.classList.contains('cerrada')), 'la galería se cierra al seguir pintando');
ok((await fotos()) >= 2 && nFotosNuevo <= 1, `el proceso del cuadro vuelve con él (${await fotos()} fotos; el lienzo nuevo tenía ${nFotosNuevo})`);
const capas = await pagina.evaluate(() => window.__pintura.capas().length);
ok(capas >= 1, `las capas vuelven (${capas})`);
await pagina.screenshot({ path: `${salida}/lienzo-abierto.png` });
await color(7);
await trazo(pagina, [[W * 0.4, 400], [W * 0.6, 420]]);
await pagina.waitForTimeout(2200);
const n2 = await fotos();
await pagina.evaluate(() => window.__mesa.abrir());
await pagina.waitForTimeout(700);
await tocar('#guardar-galeria');
ok(await pagina.locator('#titulo-nuevo').isVisible(), 'al salvar un cuadro que ya está en la galería se ofrece actualizarlo o guardar copia');
await pagina.fill('#titulo-campo', 'Lago al atardecer (copia)');
await tocar('#titulo-nuevo');
await pagina.waitForFunction(() => /galería/.test(document.getElementById('toast').textContent) && !/Salvando/.test(document.getElementById('toast').textContent), null, { timeout: 15000 });
await tocar('#abrir-galeria');
await pagina.waitForFunction(() => document.querySelectorAll('.gal-colgado').length === 2);
ok(true, 'la copia nueva queda junto al original (2 cuadros)');

// ---- Bajar todos ----
[bajada] = await Promise.all([pagina.waitForEvent('download'), tocar('#galeria-todo')]);
await bajada.saveAs(`${salida}/galeria.zip`);
let prueba = '';
try { prueba = execFileSync('unzip', ['-t', `${salida}/galeria.zip`]).toString(); } catch (e) { prueba = String(e.stdout ?? e); }
ok(/No errors detected/.test(prueba) && (prueba.match(/OK/g) ?? []).length >= 2, 'el .zip es válido y trae las dos imágenes');

// ---- Recargar: el proceso del cuadro actual sigue ahí ----
await pagina.evaluate(() => window.__guardado.guardarAhora());
await pagina.waitForTimeout(500);
const antesRecarga = await fotos();
await pagina.reload();
await pagina.waitForFunction(() => !document.getElementById('empezar').disabled);
const despues = await pagina.evaluate(() => window.__grabador.cantidad());
ok(despues === antesRecarga && despues > 0, `las fotos del proceso sobreviven a recargar (${antesRecarga} → ${despues})`);
await pagina.click('#empezar');

// ---- Borrar con confirmación ----
await pagina.evaluate(() => window.__mesa.abrir());
await pagina.waitForTimeout(700);
await tocar('#abrir-galeria');
await pagina.waitForSelector('.gal-colgado');
await tocar('.gal-colgado');
await tocar('#detalle-borrar');
ok(await pagina.locator('#dialogo-confirmar').evaluate((d) => d.open), 'borrar pide confirmación');
await tocar('#confirmar-no');
ok((await pagina.locator('#detalle-titulo').textContent()).length > 0 && !(await pagina.locator('#galeria-detalle').isHidden()), 'si te arrepientes no se borra');
await tocar('#detalle-borrar');
await tocar('#confirmar-si');
await pagina.waitForTimeout(500);
ok((await pagina.locator('.gal-colgado').count()) === 1, 'al confirmar, el cuadro se borra de la pared');
await tocar('.gal-colgado');
await tocar('#detalle-borrar');
await tocar('#confirmar-si');
await pagina.waitForTimeout(500);
ok((await pagina.locator('.gal-colgado').count()) === 0 && await pagina.locator('#galeria-vacia').isVisible(), 'sin cuadros se ve la pared vacía');
await pagina.screenshot({ path: `${salida}/vacia.png` });
await tocar('#galeria-volver');
await pagina.waitForTimeout(500);
ok(await pagina.locator('#galeria').evaluate((g) => g.classList.contains('cerrada')), 'volver al lienzo cierra la galería');

const reales = errores.filter((e) => !/Failed to load resource/.test(e));
ok(reales.length === 0, `sin errores en la consola${reales.length ? ': ' + reales.join(' | ') : ''}`);
await navegador.close();
