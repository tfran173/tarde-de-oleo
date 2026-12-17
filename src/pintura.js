// Motor de pintura WebGL 2: textura de pintura + tela de lino + pincel redondo.

const VS_PINCEL = `#version 300 es
// Cada "estampa" es un cuadrado con: x, y (píxeles), tamaño (píxeles) y opacidad.
in vec2 aEsquina;       // -1..1
in vec4 aEstampa;       // x, y, tamano, opacidad
uniform vec2 uRes;      // tamaño de la textura en píxeles
out vec2 vUv;
out float vOpacidad;
void main() {
  vec2 px = aEstampa.xy + aEsquina * aEstampa.z * 0.5;
  vec2 clip = vec2(px.x / uRes.x * 2.0 - 1.0, 1.0 - px.y / uRes.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
  vUv = aEsquina;
  vOpacidad = aEstampa.w;
}`;

const FS_PINCEL = `#version 300 es
precision highp float;
in vec2 vUv;
in float vOpacidad;
uniform vec3 uColor;
out vec4 salida;
void main() {
  float d = length(vUv);
  float a = vOpacidad * (1.0 - smoothstep(0.82, 1.0, d));
  if (a <= 0.0) discard;
  salida = vec4(uColor * a, a); // alfa premultiplicado
}`;

const VS_PANTALLA = `#version 300 es
// Un triángulo gigante que cubre toda la pantalla.
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FS_TELA = `#version 300 es
precision highp float;
uniform sampler2D uPintura;
uniform vec2 uRes;
uniform float uDpr;
out vec4 salida;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float ruido(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec4 pintura = texture(uPintura, uv);

  // --- Tela de lino: hilos que se cruzan, con irregularidades ---
  vec2 p = gl_FragCoord.xy / uDpr;            // píxeles CSS
  p += 2.5 * vec2(ruido(p * 0.03), ruido(p * 0.03 + 7.0)); // hilos un poco chuecos
  float paso = 3.4;                            // grosor de cada hilo
  vec2 celda = floor(p / paso);
  vec2 local = fract(p / paso);
  float arriba = mod(celda.x + celda.y, 2.0);  // alterna hilo vertical / horizontal
  float hiloV = sin(local.x * 3.14159);        // abultado del hilo vertical
  float hiloH = sin(local.y * 3.14159);        // abultado del hilo horizontal
  float peso = mix(hiloH, hiloV, arriba);
  peso = peso * (0.75 + 0.25 * hash(celda));   // cada hilo es distinto
  float manchas = ruido(p * 0.08) * 0.5 + ruido(p * 0.35) * 0.5; // vetas suaves

  vec3 lino = vec3(0.937, 0.910, 0.863);       // #EFE8DC
  float luz = 0.90 + 0.10 * peso + 0.04 * (manchas - 0.5);
  vec3 tela = lino * luz;

  // La pintura cubre la tela; la trama se asoma un poquito.
  float asoma = 0.94 + 0.06 * peso;
  vec3 color = pintura.rgb * asoma + tela * (1.0 - pintura.a);
  salida = vec4(color, 1.0);
}`;

const FS_COPIA = `#version 300 es
precision highp float;
uniform sampler2D uOrigen;
uniform vec2 uResNueva;
uniform vec2 uResVieja;
out vec4 salida;
void main() {
  // Alinea la pintura vieja a la esquina superior izquierda de la textura nueva.
  vec2 pxArriba = vec2(gl_FragCoord.x, uResNueva.y - gl_FragCoord.y);
  vec2 uv = vec2(pxArriba.x / uResVieja.x, 1.0 - pxArriba.y / uResVieja.y);
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { salida = vec4(0.0); return; }
  salida = texture(uOrigen, uv);
}`;

function compilar(gl, tipo, fuente) {
  const s = gl.createShader(tipo);
  gl.shaderSource(s, fuente);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error('Shader: ' + gl.getShaderInfoLog(s));
  }
  return s;
}

function programa(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compilar(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compilar(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error('Programa: ' + gl.getProgramInfoLog(p));
  }
  return p;
}

function hexARgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function crearPintura(canvas, { color = '#C47A5A', tamano = 18 } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
  if (!gl) throw new Error('WebGL 2 no disponible');

  const progPincel = programa(gl, VS_PINCEL, FS_PINCEL);
  const progTela = programa(gl, VS_PANTALLA, FS_TELA);
  const progCopia = programa(gl, VS_PANTALLA, FS_COPIA);

  // Geometría del pincel: un cuadrado instanciado.
  const vaoPincel = gl.createVertexArray();
  gl.bindVertexArray(vaoPincel);
  const bufEsquinas = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bufEsquinas);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const locEsquina = gl.getAttribLocation(progPincel, 'aEsquina');
  gl.enableVertexAttribArray(locEsquina);
  gl.vertexAttribPointer(locEsquina, 2, gl.FLOAT, false, 0, 0);
  const bufEstampas = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bufEstampas);
  const locEstampa = gl.getAttribLocation(progPincel, 'aEstampa');
  gl.enableVertexAttribArray(locEstampa);
  gl.vertexAttribPointer(locEstampa, 4, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(locEstampa, 1);
  gl.bindVertexArray(null);

  const vaoVacio = gl.createVertexArray();

  // Textura de pintura (se crea/recrea en resize).
  let ancho = 0;
  let alto = 0;
  let texPintura = null;
  let fbo = gl.createFramebuffer();

  function crearTextura(w, h) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  function ajustarTamano() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (w === ancho && h === alto) return;

    const nueva = crearTextura(w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, nueva, 0);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (texPintura) {
      // Conserva lo ya pintado al cambiar el tamaño de la ventana.
      gl.useProgram(progCopia);
      gl.bindVertexArray(vaoVacio);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texPintura);
      gl.uniform1i(gl.getUniformLocation(progCopia, 'uOrigen'), 0);
      gl.uniform2f(gl.getUniformLocation(progCopia, 'uResNueva'), w, h);
      gl.uniform2f(gl.getUniformLocation(progCopia, 'uResVieja'), ancho, alto);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.deleteTexture(texPintura);
    }
    texPintura = nueva;
    ancho = w;
    alto = h;
    canvas.width = w;
    canvas.height = h;
    pedirDibujo();
  }

  // ---- Pincel ----
  const rgb = hexARgb(color);
  const trazos = new Map(); // id -> {x, y, p, resto}
  let estampas = []; // lista plana: x, y, tamaño, opacidad

  function dpr() {
    return ancho / canvas.clientWidth;
  }

  function tamanoPara(p) {
    return tamano * dpr() * (0.45 + 0.9 * p); // lápiz: más presión, trazo más ancho
  }

  function estampar(x, y, p) {
    const d = dpr();
    estampas.push(x * d, y * d, tamanoPara(p), 1);
  }

  function empezarTrazo(id, pt) {
    trazos.set(id, { x: pt.x, y: pt.y, p: pt.p, resto: 0 });
    estampar(pt.x, pt.y, pt.p);
    pedirDibujo();
  }

  function seguirTrazo(id, pt) {
    const t = trazos.get(id);
    if (!t) return;
    const dx = pt.x - t.x;
    const dy = pt.y - t.y;
    const dist = Math.hypot(dx, dy);
    if (dist === 0) return;
    // Una estampa cada 12% del tamaño del pincel: sin huecos, trazo continuo.
    const paso = Math.max(0.6, tamano * 0.12);
    let recorrido = paso - t.resto;
    while (recorrido <= dist) {
      const k = recorrido / dist;
      estampar(t.x + dx * k, t.y + dy * k, t.p + (pt.p - t.p) * k);
      recorrido += paso;
    }
    t.resto = dist - (recorrido - paso);
    t.x = pt.x;
    t.y = pt.y;
    t.p = pt.p;
    pedirDibujo();
  }

  function terminarTrazo(id) {
    trazos.delete(id);
  }

  function volcarEstampas() {
    if (!estampas.length) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, ancho, alto);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(progPincel);
    gl.uniform2f(gl.getUniformLocation(progPincel, 'uRes'), ancho, alto);
    gl.uniform3f(gl.getUniformLocation(progPincel, 'uColor'), rgb[0], rgb[1], rgb[2]);
    gl.bindVertexArray(vaoPincel);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufEstampas);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(estampas), gl.DYNAMIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, estampas.length / 4);
    gl.disable(gl.BLEND);
    estampas = [];
  }

  // ---- Dibujo en pantalla (solo cuando hay cambios) ----
  let pendiente = false;
  function pedirDibujo() {
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(dibujar);
  }

  function dibujar() {
    pendiente = false;
    volcarEstampas();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, ancho, alto);
    gl.useProgram(progTela);
    gl.bindVertexArray(vaoVacio);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texPintura);
    gl.uniform1i(gl.getUniformLocation(progTela, 'uPintura'), 0);
    gl.uniform2f(gl.getUniformLocation(progTela, 'uRes'), ancho, alto);
    gl.uniform1f(gl.getUniformLocation(progTela, 'uDpr'), dpr());
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  new ResizeObserver(ajustarTamano).observe(canvas);
  window.addEventListener('resize', ajustarTamano);
  ajustarTamano();

  return { empezarTrazo, seguirTrazo, terminarTrazo };
}
