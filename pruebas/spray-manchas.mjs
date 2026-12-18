// Regresión del spray: sin manchas blancas con relieve ni bloques rotos.
//  - un spray en diagonal solo toca píxeles cerca de su camino (antes las esquinas pegaban una copia vieja de otro lugar);
//  - ningún píxel tiene color sin alfa (color premultiplicado mayor que el alfa = luz blanca);
//  - ningún píxel tiene relieve sin pintura.
//
//   node pruebas/spray-manchas.mjs
import { abrir, ok, trazo } from './ayuda.mjs';

const { navegador, pagina, errores } = await abrir();
const usar = (n, hex) => pagina.evaluate(([n, hex]) => { window.__pintura.fijarPincel(n); if (hex) window.__pintura.cargarPincel(hex, 1); }, [n, hex]);

// Pintura de otro color en otro lugar (para que la copia vieja tenga algo que pegar mal).
await usar('redondo', '#d0301a');
await trazo(pagina, [[900, 200], [1100, 260], [900, 330], [1100, 400]]);
await usar('spray', '#2060d0');
for (let i = 0; i < 4; i++) await trazo(pagina, [[150 + i * 40, 250], [380 + i * 40, 520]], 30);
await usar('spray', '#f0f0f0'); // y un spray muy suave de otro color encima de lo azul
await trazo(pagina, [[200, 300], [420, 560]], 30);
await pagina.waitForTimeout(300);

const r = await pagina.evaluate(() => {
  const e = window.__pintura.leerEstado();
  const capa = e.capas.find((c) => c.id === e.activa);
  const { ancho, alto } = e;
  const mitad = (u) => { const s = u & 0x8000 ? -1 : 1, ex = (u >> 10) & 31, m = u & 1023; return ex === 0 ? s * m * 2 ** -24 : s * (1 + m / 1024) * 2 ** (ex - 15); };
  const k = ancho / document.getElementById('lienzo').clientWidth;
  const b = document.getElementById('lienzo').getBoundingClientRect();
  let sueltos = 0, relieveSolo = 0, lejos = 0;
  // Todo lo que no sea lo rojo (x > 850) debe estar cerca de las rayas del spray (x en 100..520, y en 190..620).
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
    const i = (alto - 1 - y) * ancho + x;
    const [R, G, B, A] = [capa.color[i * 4], capa.color[i * 4 + 1], capa.color[i * 4 + 2], capa.color[i * 4 + 3]];
    const h = mitad(capa.altura[i]);
    if (Math.max(R, G, B) > A) sueltos++;
    const cx = x / k + b.left, cy = y / k + b.top;
    if (A === 0 && h > 1e-3 && cx < 850) relieveSolo++; // solo la zona del spray (el pincel rojo está a la derecha)
    if ((A > 0 || h > 1e-3) && cx < 850 && (cx < 80 || cx > 560 || cy < 170 || cy > 650)) lejos++;
  }
  return { sueltos, relieveSolo, lejos };
});
ok(r.sueltos === 0, `ningún píxel con color más fuerte que su alfa (${r.sueltos})`);
ok(r.relieveSolo === 0, `ningún relieve donde no hay pintura (${r.relieveSolo})`);
ok(r.lejos === 0, `el spray no toca píxeles lejos de su camino (${r.lejos})`);
ok(errores.length === 0, 'sin errores en la consola ' + errores.join(' | '));
await navegador.close();
