// Sonido de mezclar en la paleta, familias de herramientas y guía de la primera vez.
//   npm run dev  /  node pruebas/mezcla-guia.mjs
import { abrir, ok } from './ayuda.mjs';

const { navegador, pagina, errores } = await abrir({ conGuia: true });
const dormir = (ms) => pagina.waitForTimeout(ms);

// ---------- Guía ----------
console.log('--- Guía ---');
await pagina.waitForFunction(() => document.getElementById('guia').open, null, { timeout: 4000 });
ok(true, 'la guía aparece sola la primera vez');
const pasos = await pagina.evaluate(() => window.__guia.pasos);
ok(pasos >= 3 && pasos <= 6, `son pocos pasos (${pasos})`);
await pagina.click('#guia-siguiente');
ok((await pagina.textContent('#guia-paso')).includes('2 de'), 'Siguiente avanza');
await pagina.click('#guia-atras');
ok((await pagina.textContent('#guia-paso')).includes('1 de'), 'Atrás vuelve');
await pagina.click('#guia-saltar');
ok(!(await pagina.evaluate(() => document.getElementById('guia').open)), 'Saltar la cierra');
ok((await pagina.evaluate(() => localStorage.getItem('guia-vista'))) === 'si', 'se recuerda que ya se vio');
await pagina.reload();
await pagina.waitForFunction(() => !document.getElementById('empezar').disabled);
await pagina.click('#empezar');
await dormir(1000);
ok(!(await pagina.evaluate(() => document.getElementById('guia').open)), 'al volver a abrir la app no sale otra vez');
await pagina.evaluate(() => window.__mesa.abrir());
await dormir(800);
await pagina.click('#abrir-guia');
await pagina.waitForFunction(() => document.getElementById('guia').open, null, { timeout: 3000 });
ok(true, '«Ver la guía de la mesa» la vuelve a mostrar');
for (let k = 0; k < pasos - 1; k++) await pagina.click('#guia-siguiente');
ok((await pagina.textContent('#guia-siguiente')).includes('Empezar'), 'el último paso dice «Empezar a pintar»');
await pagina.click('#guia-siguiente');
ok(!(await pagina.evaluate(() => document.getElementById('guia').open)), 'el último botón la cierra');

// ---------- Familias ----------
console.log('--- Familias ---');
await pagina.evaluate(() => window.__mesa.abrir());
await dormir(800);
const visibles = () => pagina.evaluate(() => [...document.querySelectorAll('#pinceles .estante:not([hidden]) .pincel')].map((b) => b.dataset.pincel).join());
ok((await visibles()) === 'fino,redondo,plano,grande,seco', 'al inicio se ven los pinceles');
await pagina.click('#familia-efectos');
ok((await visibles()) === 'esponja,spray,secador', 'la familia Efectos muestra esponja, spray y secador');
await pagina.click('[data-pincel="spray"]');
await pagina.click('#familia-utilidades');
ok((await visibles()) === 'borrador,cuentagotas,cinta', 'Utilidades: borrador, gotero y cinta');
ok(await pagina.evaluate(() => document.getElementById('familia-efectos').hasAttribute('data-con-herramienta')), 'un puntito marca la familia de la herramienta en mano (spray → Efectos)');
await pagina.evaluate(() => document.querySelector('[data-pincel="alisador"]').click());
ok((await visibles()) === 'espatula,alisador', 'elegir una herramienta por código muestra su familia');
await pagina.focus('#familia-espatulas');
await pagina.keyboard.press('ArrowRight');
ok((await visibles()) === 'esponja,spray,secador', 'las flechas del teclado cambian de familia');

// ---------- Sonido de mezclar ----------
console.log('--- Mezclar en la paleta ---');
await pagina.evaluate(() => { window.__sonido.elegirAmbiente('ninguno'); });
await dormir(3800);
await pagina.click('#familia-pinceles');
await pagina.click('[data-pincel="redondo"]');
const medir = (ms) => pagina.evaluate(async (ms) => {
  const d = window.__sonidoDepurar;
  if (!d.an) { d.an = d.ctx.createAnalyser(); d.an.fftSize = 4096; d.master.connect(d.an); }
  const buf = new Float32Array(d.an.fftSize);
  let suma = 0, n = 0;
  const fin = performance.now() + ms;
  while (performance.now() < fin) { await new Promise((r) => setTimeout(r, 50)); d.an.getFloatTimeDomainData(buf); for (const v of buf) { suma += v * v; n++; } }
  return Math.sqrt(suma / n);
}, ms);
const caja = await pagina.locator('#paleta').boundingBox();
const px = (fx, fy) => [caja.x + caja.width * fx, caja.y + caja.height * fy];
// Un movimiento que va y viene por la zona de mezcla; devuelve el volumen medido mientras se mueve.
async function frotar(vel) {
  await pagina.mouse.move(...px(0.35, 0.55));
  await pagina.mouse.down();
  const medida = medir(1200);
  const t0 = Date.now();
  while (Date.now() - t0 < 1300) {
    const f = 0.35 + 0.3 * (0.5 + 0.5 * Math.sin((Date.now() - t0) / 1000 * vel));
    await pagina.mouse.move(...px(f, 0.55 + 0.04 * Math.sin((Date.now() - t0) / 90)), { steps: 2 });
  }
  const rms = await medida;
  await pagina.mouse.up();
  await dormir(500);
  return rms;
}
// Madera pelada contra pintura gruesa, a la misma velocidad (directo al motor de sonido: el pincel de la paleta deja pintura al pasar)
const roce = async (esp) => {
  await pagina.evaluate((esp) => {
    const s = window.__sonido; s.empezarRoce(31, 'mezcla'); let x = 200, dir = 1;
    window.__iv = setInterval(() => { x += dir * 9; if (x > 600 || x < 200) dir = -dir; s.moverRoce(31, { x, y: 300, p: 1 }, esp); }, 16);
  }, esp);
  await dormir(300);
  const r = await medir(1200);
  await pagina.evaluate(() => { clearInterval(window.__iv); window.__sonido.terminarRoce(31); });
  await dormir(500);
  return r;
};
const seca = await roce(0);
const gruesa = await roce(1);
console.log(`   sobre madera ${seca.toFixed(4)}  con pintura gruesa ${gruesa.toFixed(4)}`);
ok(gruesa > seca * 1.8, 'con pintura gruesa suena más que sobre madera pelada');
await pagina.click('#limpiar');
// cargar pintura: toca una bolita y la deja espesa en el centro
await pagina.evaluate(() => document.querySelectorAll('#paleta-botones button')[5].click());
for (let k = 0; k < 3; k++) await frotar(4);
const espesa = await frotar(5);
const lenta = await frotar(1.2);
const rapida = await frotar(9);
console.log(`   madera ${seca.toFixed(4)}  espesa ${espesa.toFixed(4)}  lenta ${lenta.toFixed(4)}  rápida ${rapida.toFixed(4)}`);
ok(espesa > 0.004, 'mezclar suena');
ok(rapida > lenta * 1.2, 'más rápido suena más fuerte');
await pagina.evaluate(() => { const e = document.getElementById('volumen-pintura'); e.value = '0'; e.dispatchEvent(new Event('input', { bubbles: true })); });
await dormir(500);
ok((await frotar(5)) < 0.0015, 'con el volumen de pintura en 0 no suena');
await pagina.evaluate(() => { const e = document.getElementById('volumen-pintura'); e.value = '65'; e.dispatchEvent(new Event('input', { bubbles: true })); });
await pagina.click('#sonido-boton');
await dormir(900);
ok((await frotar(5)) < 0.0015, 'en silencio no suena');
await pagina.click('#sonido-boton');
// Sin audio no se rompe nada: la mezcla sigue funcionando
const color = await pagina.evaluate(() => window.__paleta.color());
ok(/^#[0-9a-f]{6}$/i.test(color), `la mezcla sigue cambiando el color del pincel (${color})`);
ok(errores.length === 0, 'sin errores en la consola' + (errores.length ? ': ' + errores.join(' | ') : ''));
await navegador.close();
