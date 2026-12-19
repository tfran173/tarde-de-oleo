// Sonidos: una voz por herramienta, tres volúmenes, ambientes que no se cortan, ronroneo audible y que todo siga
// funcionando con capas, deshacer y autoguardado.
//
//   npm run dev                  # en una terminal
//   node pruebas/sonido.mjs      # en otra
//
// El audio se mide en vivo con un AnalyserNode pegado a la salida (Chromium sin pantalla sí produce audio).

import { abrir, ok, trazo, pintura } from './ayuda.mjs';

const { navegador, pagina, errores } = await abrir({ ancho: 1280, alto: 800 });
const dormir = (ms) => pagina.waitForTimeout(ms);

// Mide la salida durante ms: volumen (RMS), centro de los agudos (Hz) y qué parte de la energía cae por encima de 300 Hz.
const medir = (ms) => pagina.evaluate(async (ms) => {
  const d = window.__sonidoDepurar;
  if (!d.analizador) { d.analizador = d.ctx.createAnalyser(); d.analizador.fftSize = 4096; d.analizador.smoothingTimeConstant = 0; d.master.connect(d.analizador); }
  const an = d.analizador;
  const buf = new Float32Array(an.fftSize);
  const fb = new Float32Array(an.frequencyBinCount);
  let suma = 0, n = 0, num = 0, den = 0, sobre = 0, total = 0;
  const fin = performance.now() + ms;
  while (performance.now() < fin) {
    await new Promise((r) => setTimeout(r, 50));
    an.getFloatTimeDomainData(buf);
    for (const v of buf) { suma += v * v; n++; }
    an.getFloatFrequencyData(fb);
    for (let i = 1; i < fb.length; i++) {
      const f = (i * d.ctx.sampleRate) / an.fftSize;
      const m = Math.pow(10, fb[i] / 20);
      num += f * m; den += m; total += m * m;
      if (f > 300) sobre += m * m;
    }
  }
  return { rms: Math.sqrt(suma / n), centro: num / (den || 1), sobre300: sobre / (total || 1) };
}, ms);

const estado = () => pagina.evaluate(() => window.__sonido.estado());
const fijar = (id, v) => pagina.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = String(v); e.dispatchEvent(new Event('input', { bubbles: true })); }, [id, v]);
const clic = (sel) => pagina.evaluate((sel) => document.querySelector(sel).click(), sel);

// ---------- Volúmenes separados y guardados ----------
console.log('--- Tres volúmenes ---');
await pagina.evaluate(() => window.__sonido.elegirAmbiente('ninguno'));
await fijar('volumen-pintura', 80);
await fijar('volumen-ambiente', 20);
await fijar('volumen-gata', 55);
let e = await estado();
ok(Math.abs(e.volumenes.pintura - 0.8) < 0.01 && Math.abs(e.volumenes.ambiente - 0.2) < 0.01 && Math.abs(e.volumenes.gata - 0.55) < 0.01, `cada control mueve solo lo suyo (${JSON.stringify(e.volumenes)})`);
const ganancias = await pagina.evaluate(() => Object.fromEntries(Object.entries(window.__sonidoDepurar.buses).map(([k, g]) => [k, g.gain.value])));
await dormir(400);
const g2 = await pagina.evaluate(() => Object.fromEntries(Object.entries(window.__sonidoDepurar.buses).map(([k, g]) => [k, g.gain.value])));
ok(g2.pintura > g2.gata && g2.gata > g2.ambiente, `en el audio quedan en ese orden (pintura ${g2.pintura.toFixed(2)}, gata ${g2.gata.toFixed(2)}, ambiente ${g2.ambiente.toFixed(2)})`);
await pagina.reload();
await pagina.waitForFunction(() => !document.getElementById('empezar').disabled);
await pagina.click('#empezar');
const guardados = await pagina.evaluate(() => ['pintura', 'ambiente', 'gata'].map((c) => document.getElementById(`volumen-${c}`).value));
ok(guardados.join() === '80,20,55', `los tres volúmenes se guardan y vuelven al abrir (${guardados})`);
// quien tenía el volumen único de antes no se queda sin sonido
await pagina.evaluate(() => { for (const c of ['pintura', 'ambiente', 'gata']) localStorage.removeItem(`vol-${c}`); localStorage.setItem('volumen', '30'); });
await pagina.reload();
await pagina.waitForFunction(() => !document.getElementById('empezar').disabled);
await pagina.click('#empezar');
const migrados = await pagina.evaluate(() => ['pintura', 'ambiente', 'gata'].map((c) => document.getElementById(`volumen-${c}`).value));
ok(migrados[0] === '30' && migrados[1] === '30' && Number(migrados[2]) >= 70, `el volumen único de antes se reparte (${migrados})`);

// ---------- Una voz por herramienta ----------
console.log('--- Voces ---');
await pagina.evaluate(() => { window.__sonido.elegirAmbiente('ninguno'); });
for (const [c, v] of [['pintura', 65], ['ambiente', 50], ['gata', 70]]) await fijar(`volumen-${c}`, v);
await dormir(3800); // el ambiente que sonaba se despide
const trazoSonoro = (herr, vel, ms, humedad = 1) => pagina.evaluate(async ([herr, vel, ms, humedad]) => {
  const s = window.__sonido;
  s.empezarRoce(7, herr);
  let x = 200, dir = 1;
  const iv = setInterval(() => { x += (dir * vel) / 60; if (x > 700 || x < 200) dir = -dir; s.moverRoce(7, { x, y: 300 + Math.sin(x / 40) * 2, p: 0.8 }, humedad); }, 16);
  await new Promise((r) => setTimeout(r, 250));
  return { parar: () => { clearInterval(iv); s.terminarRoce(7); } };
}, [herr, vel, ms, humedad]).then(async (h) => h);
async function sonarHerramienta(herr, vel = 600) {
  await pagina.evaluate(([herr, vel]) => {
    const s = window.__sonido;
    s.empezarRoce(7, herr);
    let x = 200, dir = 1;
    window.__iv = setInterval(() => { x += (dir * vel) / 60; if (x > 700 || x < 200) dir = -dir; s.moverRoce(7, { x, y: 300 + Math.sin(x / 40) * 2, p: 0.8 }, 1); }, 16);
  }, [herr, vel]);
  await dormir(250);
  const m = await medir(1300);
  await pagina.evaluate(() => { clearInterval(window.__iv); window.__sonido.terminarRoce(7); });
  await dormir(400);
  return m;
}
const HERRAMIENTAS = ['fino', 'redondo', 'plano', 'grande', 'seco', 'espatula', 'alisador', 'esponja', 'spray', 'borrador', 'secador', 'cinta'];
const voces = {};
for (const h of HERRAMIENTAS) voces[h] = await sonarHerramienta(h);
for (const h of HERRAMIENTAS) ok(voces[h].rms > 0.008 && voces[h].rms < 0.09, `${h}: se oye y no estalla (${voces[h].rms.toFixed(3)}, centro ${voces[h].centro.toFixed(0)} Hz)`);
// Cada una tiene su carácter: ninguna pareja (volumen y centro) se parece demasiado.
let parecidas = [];
for (let i = 0; i < HERRAMIENTAS.length; i++) for (let j = i + 1; j < HERRAMIENTAS.length; j++) {
  const a = voces[HERRAMIENTAS[i]], b = voces[HERRAMIENTAS[j]];
  if (Math.abs(Math.log(a.centro / b.centro)) < 0.12 && Math.abs(a.sobre300 - b.sobre300) < 0.05) parecidas.push(`${HERRAMIENTAS[i]}~${HERRAMIENTAS[j]}`);
}
ok(parecidas.length <= 2, `casi todas suenan distinto entre sí (parecidas: ${parecidas.join(', ') || 'ninguna'})`);
ok(voces.espatula.centro < 1500 && voces.seco.centro > 3500 && voces.spray.centro > 4500, 'la espátula es grave, el pincel seco y el spray agudos');
ok(voces.secador.sobre300 < 0.85 && voces.secador.centro < voces.spray.centro * 0.6, 'el secador (motor y aire) no se confunde con el siseo del spray');
// Velocidad: más rápido, más fuerte; y dos trazos iguales no repiten el sonido
const lento = await sonarHerramienta('redondo', 100);
const rapido = await sonarHerramienta('redondo', 1200);
ok(rapido.rms > lento.rms * 1.8, `rápido suena más fuerte que lento (${lento.rms.toFixed(3)} → ${rapido.rms.toFixed(3)})`);
const tonos = [];
for (let i = 0; i < 6; i++) {
  await pagina.evaluate(() => window.__sonido.empezarRoce(9, 'redondo'));
  await pagina.evaluate(() => { const s = window.__sonido; let x = 100; for (let k = 0; k < 20; k++) { x += 30; s.moverRoce(9, { x, y: 200, p: 0.7 }, 1); } });
  await dormir(1000);
  tonos.push(await pagina.evaluate(() => { const v = window.__sonidoDepurar.voz; return v.fuente.playbackRate.value; }));
  await pagina.evaluate(() => window.__sonido.terminarRoce(9));
  await dormir(150);
}
ok(new Set(tonos.map((t) => t.toFixed(3))).size >= 4, `cada trazo nace con su propio tono (${tonos.map((t) => t.toFixed(2)).join(' ')})`);

// ---------- Ambientes ----------
console.log('--- Ambientes ---');
const AMB = { musica: 0.012, tarde: 0.006, lluvia: 0.012, chimenea: 0.01 };
for (const a of Object.keys(AMB)) {
  await clic(`[data-ambiente="${a}"]`);
  await dormir(a === 'lluvia' || a === 'chimenea' ? 4500 : 3500);
  const m = await medir(a === 'tarde' ? 6000 : 2500);
  e = await estado();
  ok(e.ambiente === a && m.rms > AMB[a], `${a}: suena (${m.rms.toFixed(3)})`);
}
const elegido = await pagina.evaluate(() => localStorage.getItem('ambiente'));
ok(elegido === 'chimenea', 'el ambiente elegido se guarda');
await clic('[data-ambiente="ninguno"]');
await dormir(4500);
ok((await medir(1200)).rms < 0.004, 'sin ambiente no suena nada');

// ---------- El ambiente no se corta ----------
console.log('--- Ambiente sin cortes ---');
await clic('[data-ambiente="lluvia"]');
await dormir(4500);
const antes = (await medir(1500)).rms;
// el sistema pausa el audio sin avisar (otra app, llamada): el vigilante lo reanuda solo
await pagina.evaluate(() => {
  const ctx = window.__sonidoDepurar.ctx;
  window.__estados = [];
  ctx.addEventListener('statechange', () => window.__estados.push(ctx.state));
  ctx.suspend();
});
await dormir(3000);
ok((await pagina.evaluate(() => window.__estados)).includes('suspended'), 'se simuló una pausa del sistema');
ok((await pagina.evaluate(() => window.__sonidoDepurar.ctx.state)) === 'running', 'el vigilante reanuda el audio con la pestaña a la vista');
const despues = (await medir(1500)).rms;
ok(despues > antes * 0.5, `la lluvia sigue sonando tras la pausa (${antes.toFixed(3)} → ${despues.toFixed(3)})`);
// pestaña oculta y de vuelta
await pagina.evaluate(() => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
  document.dispatchEvent(new Event('visibilitychange'));
});
await dormir(400);
ok((await pagina.evaluate(() => window.__sonidoDepurar.ctx.state)) === 'suspended', 'con la pestaña oculta se pausa (no gasta batería)');
await pagina.evaluate(() => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
  document.dispatchEvent(new Event('visibilitychange'));
});
await dormir(900);
ok((await pagina.evaluate(() => window.__sonidoDepurar.ctx.state)) === 'running', 'al volver a la pestaña, el ambiente se reanuda');
// silencio y de vuelta
await clic('#sonido-boton');
await dormir(1200);
ok((await estado()).silenciado && (await medir(800)).rms < 0.003, 'el botón de silencio calla todo');
await clic('#sonido-boton');
await dormir(1800);
ok(!(await estado()).silenciado && (await medir(1500)).rms > 0.01, 'y al quitarlo, el ambiente vuelve');

// ---------- Ronroneo ----------
console.log('--- Ronroneo ---');
await clic('[data-ambiente="ninguno"]');
await dormir(4500);
await pagina.evaluate(() => localStorage.setItem('ronroneo', 'no'));
// peor caso: sonido silenciado y volumen de la gata en cero
await fijar('volumen-gata', 0);
await clic('#sonido-boton');
await dormir(900);
ok((await estado()).silenciado, 'partimos con el sonido silenciado y la gata en 0');
if (await pagina.evaluate(() => document.getElementById('ronroneo').getAttribute('aria-pressed') === 'true')) await clic('#ronroneo');
await dormir(1500);
await clic('#ronroneo');
await dormir(2800);
e = await estado();
ok(e.ronroneo && !e.silenciado && e.volumenes.gata > 0, 'la patita lo enciende de verdad: quita el silencio y sube el volumen de la gata');
const ron = await medir(2500);
ok(ron.rms > 0.02, `el ronroneo se oye (${ron.rms.toFixed(3)})`);
ok(ron.sobre300 > 0.35, `con tonos medios para parlantes chicos: ${(ron.sobre300 * 100).toFixed(0)} % de la energía pasa de 300 Hz`);
ok((await pagina.evaluate(() => document.getElementById('ronroneo').getAttribute('aria-pressed'))) === 'true' && (await pagina.evaluate(() => localStorage.getItem('ronroneo'))) === 'si', 'el botón queda marcado y se guarda');
// tocarla: ronronea más
await pagina.evaluate(() => document.getElementById('gata').dispatchEvent(new MouseEvent('click', { bubbles: true })));
await dormir(900);
const fuerte = await medir(1500);
ok(fuerte.rms > ron.rms * 1.4, `al tocar a la gata ronronea más fuerte (${ron.rms.toFixed(3)} → ${fuerte.rms.toFixed(3)})`);
ok(await pagina.evaluate(() => document.getElementById('gata').classList.contains('acariciada')), 'y ella lo muestra (respira más hondo)');
await dormir(6500);
const vuelta = await medir(1500);
ok(vuelta.rms < fuerte.rms * 0.8, `después vuelve a su nivel (${vuelta.rms.toFixed(3)})`);
await clic('#ronroneo');
await dormir(3500);
ok(!(await estado()).ronroneo && (await medir(1200)).rms < 0.004, 'al apagar la patita se calla');
// con el ronroneo apagado, tocarla no lo enciende
await pagina.evaluate(() => document.getElementById('gata').dispatchEvent(new MouseEvent('click', { bubbles: true })));
await dormir(1500);
ok(!(await estado()).ronroneo, 'tocarla con el ronroneo apagado no lo enciende');

// ---------- Capas, deshacer y autoguardado con sonido ----------
console.log('--- Capas, deshacer, autoguardado ---');
await clic('[data-ambiente="tarde"]');
await clic('#ronroneo');
await pintura(pagina, 'fijarColor', '#B23A2A').catch(() => {});
const antesPasos = await pagina.evaluate(() => window.__pintura.puedeDeshacer?.() ?? null);
await trazo(pagina, [[300, 300], [600, 340], [900, 300]], 12);
await pagina.click('#capa-agregar').catch(() => clic('#capa-agregar'));
await dormir(200);
await trazo(pagina, [[300, 420], [700, 460]], 12);
e = await estado();
ok(e.contexto === 'running' && e.ambiente === 'tarde' && e.ronroneo, 'pintando en capas, el ambiente y el ronroneo siguen sonando');
await clic('#deshacer');
await dormir(300);
e = await estado();
ok(e.contexto === 'running' && e.ambiente === 'tarde', 'deshacer no corta el sonido');
await pagina.evaluate(() => window.__guardado.guardarAhora?.());
await dormir(800);
await pagina.reload();
await pagina.waitForFunction(() => !document.getElementById('empezar').disabled);
await pagina.click('#empezar');
await dormir(1500);
e = await estado();
ok(e.ambiente === 'tarde' && e.ronroneo && e.contexto === 'running', 'al reabrir (autoguardado) vuelven el ambiente, el ronroneo y el audio');
ok(await pagina.evaluate(() => window.__pintura.capas?.().length >= 2 ?? true), 'y las capas siguen ahí');

ok(errores.length === 0, `sin errores en la consola ${errores.join(' | ')}`);
await navegador.close();
