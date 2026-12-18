// Fluidez al pintar: con la CPU frenada 4x (como un celular de gama media) se hacen trazos largos con cada herramienta
// y se mide cuánto tarda cada cuadro de pantalla. Muestra la mediana y el % de cuadros que tardan más de 20 ms.
//
//   node pruebas/fluidez.mjs              # PC
//   node pruebas/fluidez.mjs --movil      # celular emulado
//   node pruebas/fluidez.mjs fino grande  # solo esas herramientas (por defecto: todas las que pintan)

import { abrir, ok, trazo } from './ayuda.mjs';

const movil = process.argv.includes('--movil');
const pedidas = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const HERRAMIENTAS = pedidas.length ? pedidas : ['fino', 'redondo', 'plano', 'grande', 'seco', 'espatula', 'alisador', 'secador', 'spray', 'esponja'];
const { navegador, contexto, pagina, errores } = await abrir({ movil });
const cdp = await contexto.newCDPSession(pagina);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

const W = pagina.viewportSize().width;
const H = pagina.viewportSize().height;
// Un fondo de pintura para que el secador y la espátula tengan algo que trabajar.
await pagina.evaluate(() => { window.__pintura.fijarPincel('grande'); window.__pintura.cargarPincel('#2A3FA0', 1); });
for (let y = 60; y < H * 0.5; y += 50) await trazo(pagina, [[20, y], [W - 20, y]], 10);

for (const h of HERRAMIENTAS) {
  await pagina.evaluate((h) => { window.__pintura.fijarPincel(h); window.__pintura.cargarPincel('#C8231E', 1); }, h);
  const medida = await pagina.evaluate(async () => {
    const tiempos = [];
    let ultimo = performance.now();
    let corre = true;
    const tic = (t) => { tiempos.push(t - ultimo); ultimo = t; if (corre) requestAnimationFrame(tic); };
    requestAnimationFrame(tic);
    window.__fluidez = { parar: () => { corre = false; return tiempos; } };
  });
  void medida;
  for (let v = 0; v < 6; v++) {
    const y = 80 + v * 40;
    const ida = v % 2 === 0;
    await pagina.mouse.move(ida ? 30 : W - 30, y);
    await pagina.mouse.down();
    for (let i = 1; i <= 40; i++) await pagina.mouse.move(ida ? 30 + ((W - 60) * i) / 40 : W - 30 - ((W - 60) * i) / 40, y + Math.sin(i / 4) * 12);
    await pagina.mouse.up();
  }
  const tiempos = await pagina.evaluate(() => window.__fluidez.parar());
  const t = tiempos.slice(2).sort((a, b) => a - b);
  const mediana = t[Math.floor(t.length / 2)];
  const lentos = (100 * t.filter((x) => x > 20).length) / t.length;
  console.log(`${h.padEnd(9)} cuadros ${String(t.length).padStart(4)}   mediana ${mediana.toFixed(1)} ms   más de 20 ms: ${lentos.toFixed(1)} %`);
}
ok(errores.length === 0, `sin errores en la consola ${errores.join(' | ')}`);
await navegador.close();
