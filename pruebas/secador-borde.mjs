// El secador no debe oscurecer la orilla de la pintura (error visto por Tomas: una mancha negra al secar donde hay
// pintura cerca del borde).
//
// Causa: el cuadro guarda el color multiplicado por el alfa en 8 bits. Donde casi no hay pintura (alfa de 2 a 10 sobre
// 255), al dividir por el alfa el color sale desfigurado (un rojo pasa a un rojo más oscuro y más puro) y en cada pasada
// del secador el error crecía. Ahora el secador solo cree en el color de un píxel con pintura de verdad (src/secador.js).
//
// Caso 1 (el shader solo): un parche rojo con un borde que se desvanece sobre tela vacía, 40 pasadas del secador encima.
// Caso 2 (la app): un parche rojo pintado con el pincel, secado muchas veces sobre su borde.

import { abrir, ok, trazo } from './ayuda.mjs';

const { navegador, pagina, errores } = await abrir();
const luminancia = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

// ---- Caso 1: el shader con datos hechos a mano ----
const solo = await pagina.evaluate(async () => {
  const { FS_SECADOR } = await import('/tarde-de-oleo/src/secador.js');
  const W = 160, H = 24;
  const hoja = document.createElement('canvas');
  hoja.width = W;
  hoja.height = H;
  const gl = hoja.getContext('webgl2');
  gl.getExtension('EXT_color_buffer_float');
  const sombreador = (tipo, fuente) => {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, fuente);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const VS = `#version 300 es
    in vec2 aEsquina; uniform vec2 uRes, uCentro, uEje, uMedida; out vec2 vUv;
    void main(){ vec2 v=vec2(-uEje.y,uEje.x); vec2 px=uCentro+uEje*aEsquina.x*uMedida.x+v*aEsquina.y*uMedida.y;
      gl_Position=vec4(px.x/uRes.x*2.0-1.0,1.0-px.y/uRes.y*2.0,0.0,1.0); vUv=aEsquina; }`;
  const prog = gl.createProgram();
  gl.attachShader(prog, sombreador(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, sombreador(gl.FRAGMENT_SHADER, FS_SECADOR));
  gl.linkProgram(prog);
  const U = (n) => gl.getUniformLocation(prog, n);
  const textura = (altura) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, altura ? gl.R16F : gl.RGBA8, W, H, 0, altura ? gl.RED : gl.RGBA, altura ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const A = [textura(false), textura(true)];
  const B = [textura(false), textura(true)];
  const fb = gl.createFramebuffer();
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.bindVertexArray(gl.createVertexArray());
  const loc = gl.getAttribLocation(prog, 'aEsquina');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  // Rojo cadmio sólido a la izquierda, un borde cuyo alfa baja de 1 a 0 y una salpicadura casi invisible; todo cuantizado a 8 bits.
  const rojo = [200, 35, 30];
  const datos = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let a = x < 50 ? 1 : x < 80 ? 1 - (x - 50) / 30 : 0;
      if (x >= 80 && x < 90 && (x + y) % 3 === 0) a = 0.02;
      const i = (y * W + x) * 4;
      datos[i] = Math.round(rojo[0] * a);
      datos[i + 1] = Math.round(rojo[1] * a);
      datos[i + 2] = Math.round(rojo[2] * a);
      datos[i + 3] = Math.round(a * 255);
    }
  }
  gl.bindTexture(gl.TEXTURE_2D, A[0]);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, datos);
  gl.bindTexture(gl.TEXTURE_2D, A[1]);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RED, gl.HALF_FLOAT, new Uint16Array(W * H));

  let origen = A, destino = B;
  for (let n = 0; n < 40; n++) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, destino[0], 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, destino[1], 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.viewport(0, 0, W, H);
    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, origen[0]);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, origen[1]);
    gl.uniform1i(U('uColor'), 0);
    gl.uniform1i(U('uAltura'), 1);
    gl.uniform2f(U('uRes'), W, H);
    gl.uniform2f(U('uCentro'), 80, 12);
    gl.uniform2f(U('uEje'), 1, 0);
    gl.uniform2f(U('uMedida'), 78, 78);
    gl.uniform1f(U('uRadio'), 18);
    gl.uniform1f(U('uFuerza'), 0.55);
    gl.uniform1f(U('uRelieve'), 1.6);
    gl.uniform1f(U('uGiro'), n * 1.3);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    [origen, destino] = [destino, origen];
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, origen[0], 0);
  const salida = new Uint8Array(W * H * 4);
  gl.readBuffer(gl.COLOR_ATTACHMENT0);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, salida);
  // Color sin multiplicar por el alfa de cada píxel con pintura visible
  const lista = [];
  for (let i = 0; i < W * H; i++) {
    const a = salida[i * 4 + 3];
    if (a >= 8) lista.push([a, salida[i * 4] / a * 255, salida[i * 4 + 1] / a * 255, salida[i * 4 + 2] / a * 255]);
  }
  return { rojo, lista };
});
const lumRojo = luminancia(...solo.rojo);
const oscuros = solo.lista.filter(([, r, g, b]) => luminancia(r, g, b) < lumRojo - 12);
const peor = Math.min(...solo.lista.map(([, r, g, b]) => luminancia(r, g, b)));
ok(solo.lista.length > 1000, `el shader dejó ${solo.lista.length} píxeles con pintura`);
ok(oscuros.length === 0, `ningún píxel del borde queda más oscuro que el rojo (luminancia del rojo ${lumRojo.toFixed(0)}, la más baja ${peor.toFixed(0)}, sin el arreglo bajaba a ~48)`);

// ---- Caso 2: la app, con el pincel y el secador ----
await pagina.evaluate(() => { window.__pintura.cargarPincel('#C8231E', 1); window.__pintura.fijarPincel('redondo'); });
for (let y = 200; y <= 300; y += 12) await trazo(pagina, [[256, y], [896, y]]);
await pagina.evaluate(() => window.__pintura.fijarPincel('secador'));
for (let i = 0; i < 30; i++) await trazo(pagina, [[794, 170], [960, 250], [794, 330]], 4);
const estado = await pagina.evaluate(() => {
  const e = window.__pintura.leerEstado();
  const c = e.capas[0].color;
  let visibles = 0, oscuros = 0, peor = 255;
  for (let i = 0; i < e.ancho * e.alto; i++) {
    const a = c[i * 4 + 3];
    if (a < 25) continue; // con más de ~10 % de pintura ya se podría notar
    visibles++;
    const r = c[i * 4] / a * 255;
    peor = Math.min(peor, r);
    if (r < 150) oscuros++; // el rojo del parche tiene r = ~200: más abajo es un rojo que se oscureció
  }
  return { visibles, oscuros, peor };
});
ok(estado.visibles > 50000, `la app pintó y secó el parche (${estado.visibles} píxeles visibles)`);
ok(estado.oscuros === 0, `ningún píxel con pintura visible se oscureció tras 30 pasadas (rojo más bajo: ${estado.peor.toFixed(0)} de 255)`);

// ---- Azul + amarillo sigue dando verde, sin negro ----
await pagina.evaluate(() => { window.__pintura.fijarPincel('grande'); window.__pintura.cargarPincel('#2A3FA0', 1); });
for (let y = 460; y <= 560; y += 30) await trazo(pagina, [[300, y], [500, y]]);
await pagina.evaluate(() => window.__pintura.cargarPincel('#F2C200', 1));
for (let y = 460; y <= 560; y += 30) await trazo(pagina, [[500, y], [700, y]]);
await pagina.evaluate(() => window.__pintura.fijarPincel('secador'));
for (let i = 0; i < 3; i++) await trazo(pagina, [[420, 440], [580, 440], [580, 600], [420, 600]]);
const fila = await pagina.evaluate(async () => {
  const png = await window.__pintura.exportarPNG();
  const im = await createImageBitmap(png);
  const h = document.createElement('canvas'); h.width = im.width; h.height = im.height;
  const x = h.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
  return Array.from({ length: 140 }, (_, k) => Array.from(x.getImageData(380 + k, 456, 1, 1).data).slice(0, 3));
});
const verdes = fila.filter(([r, g, b]) => g > r + 25 && g > b + 25);
ok(verdes.length > 5, `entre el azul y el amarillo, secados, aparece el verde (${verdes.length} puntos verdes de ${fila.length})`);
ok(fila.every(([r, g, b]) => r + g + b > 150), 'y en ningún punto de la transición hay negro');

ok(errores.length === 0, `sin errores en la consola ${errores.join(' | ')}`);
await navegador.close();
