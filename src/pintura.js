// Motor de pintura WebGL 2: textura de pintura + tela de lino + pincel redondo.

const VS_PINCEL = `#version 300 es
// Cada "estampa" es un cuadrado con: x, y (píxeles), tamaño (píxeles), opacidad
// y, del trazo: dirección (x, y), carga de pintura y semilla de las cerdas.
in vec2 aEsquina;       // -1..1
in vec4 aEstampa;       // x, y, tamano, opacidad
in vec4 aTrazo;         // dirx, diry, carga, semilla
uniform vec2 uRes;      // tamaño de la textura en píxeles
out vec2 vUv;
out float vOpacidad;
out vec4 vTrazo;
void main() {
  vec2 px = aEstampa.xy + aEsquina * aEstampa.z * 0.5;
  vec2 clip = vec2(px.x / uRes.x * 2.0 - 1.0, 1.0 - px.y / uRes.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
  vUv = aEsquina;
  vOpacidad = aEstampa.w;
  vTrazo = aTrazo;
}`;

// Cada estampa escribe en DOS texturas a la vez: el color y la altura de la pintura.
const FS_PINCEL = `#version 300 es
precision highp float;
in vec2 vUv;
in float vOpacidad;
in vec4 vTrazo;
uniform vec3 uColor;
uniform float uCerdas;  // cuántas cerdas caben a lo ancho del pincel
layout(location = 0) out vec4 salidaColor;   // alfa premultiplicado
layout(location = 1) out vec4 salidaAltura;  // r = altura * alfa

float azar(float n) { return fract(sin(n * 127.1) * 43758.5453); }

void main() {
  vec2 dir = vTrazo.xy;
  float carga = vTrazo.z;
  float semilla = vTrazo.w;
  float d = length(vUv);

  // Posición a lo ancho del trazo: cada cerda deja su propia línea.
  float lat = dot(vUv, vec2(-dir.y, dir.x));
  float idx = (lat * 0.5 + 0.5) * uCerdas;
  float celda = floor(idx);
  float r1 = azar(celda + semilla * 13.0);        // altura propia de la cerda
  float r2 = azar(celda * 1.7 + semilla * 7.0 + 3.0);
  float lomo = pow(sin(fract(idx) * 3.14159), 0.6);  // 1 sobre la cerda, 0 en el surco

  // Bordes algo irregulares: cada cerda llega a una distancia distinta.
  float dd = d + (r2 - 0.5) * 0.10;
  float a = vOpacidad * (1.0 - smoothstep(0.80, 1.0, dd));

  // Con poca pintura (pincel casi seco) algunas cerdas dejan de pintar.
  float seca = 1.0 - carga;
  a *= 1.0 - step(r1, seca * 0.5) * 0.85 * lomo;
  if (a <= 0.0) discard;

  // Altura: más carga, más grueso. Surcos entre cerdas y un reborde en los costados.
  float espesor = 0.30 + 0.70 * carga;
  float h = espesor * (0.80 + 0.20 * r1);
  h -= (1.0 - lomo) * (0.10 + 0.22 * seca);
  float reborde = smoothstep(0.50, 0.82, dd) * (1.0 - smoothstep(0.86, 1.0, dd));
  h += reborde * 0.22 * espesor;
  h = clamp(h, 0.0, 1.0);

  vec3 color = uColor * (0.96 + 0.08 * r1);
  salidaColor = vec4(color * a, a);
  salidaAltura = vec4(h * a, 0.0, 0.0, a);
}`;

const VS_PANTALLA = `#version 300 es
// Un triángulo gigante que cubre toda la pantalla.
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

// Shader de luz: tela de lino + pintura con relieve (normal mapping).
// Solo se ejecuta sobre la zona recién pintada (ver "luz()" más abajo).
const FS_LUZ = `#version 300 es
precision highp float;
uniform sampler2D uPintura;
uniform sampler2D uAltura;
uniform vec2 uRes;
uniform float uDpr;
out vec4 salida;

const float ALTURA = 4.0;   // grosor máximo de la pintura, en píxeles CSS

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

float alt(ivec2 q) {
  return texelFetch(uAltura, clamp(q, ivec2(0), ivec2(uRes) - 1), 0).r;
}

void main() {
  ivec2 q = ivec2(gl_FragCoord.xy);
  vec4 pintura = texelFetch(uPintura, q, 0);
  float a = pintura.a;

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
  float luzTela = 0.90 + 0.10 * peso + 0.04 * (manchas - 0.5);
  vec3 tela = lino * luzTela;

  // --- Relieve: la normal sale de cómo cambia la altura entre vecinos ---
  float h0 = alt(q);
  float hx = (alt(q + ivec2(1, 0)) - alt(q - ivec2(1, 0))) * 0.5;
  float hy = (alt(q + ivec2(0, 1)) - alt(q - ivec2(0, 1))) * 0.5;
  float k = ALTURA * uDpr;                     // pendiente real en píxeles CSS
  vec3 N = normalize(vec3(-hx * k, -hy * k, 1.0));

  // Luz de la ventana: llega desde arriba a la izquierda.
  vec3 L = normalize(vec3(-0.55, 0.65, 0.55));

  // Luz suave: 1.0 donde la pintura está plana, más clara o más oscura según la inclinación.
  float ndl = max(dot(N, L), 0.0);
  float suave = (0.50 + 0.80 * ndl) / (0.50 + 0.80 * L.z);

  // Brillo húmedo: más fuerte donde la pintura es más gruesa.
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float brillo = pow(max(dot(N, H), 0.0), 48.0) * 0.45 * smoothstep(0.05, 0.5, h0);

  // Sombra proyectada: ¿algo más alto tapa la luz en el camino?
  vec2 haciaLuz = normalize(L.xy);
  float subida = L.z / length(L.xy);           // cuánto sube el rayo por píxel
  float oclusion = 0.0;
  for (int i = 1; i <= 5; i++) {
    float s = float(i) * 1.6;                  // distancia en píxeles CSS
    float hs = alt(q + ivec2(floor(haciaLuz * s * uDpr + 0.5)));
    float tope = h0 + s * subida / ALTURA;
    oclusion = max(oclusion, smoothstep(0.0, 0.12, hs - tope));
  }
  float sombra = 1.0 - 0.30 * oclusion;

  // La pintura cubre la tela; la trama se asoma un poquito.
  float asoma = 0.94 + 0.06 * peso;
  vec3 color = pintura.rgb * asoma * suave
             + vec3(1.0, 0.97, 0.92) * brillo * a
             + tela * (1.0 - a);
  salida = vec4(clamp(color * sombra, 0.0, 1.0), 1.0);
}`;

// Copia pintura y altura a texturas nuevas (al cambiar el tamaño de la ventana).
const FS_COPIA = `#version 300 es
precision highp float;
uniform sampler2D uOrigen;
uniform sampler2D uOrigenAltura;
uniform vec2 uResNueva;
uniform vec2 uResVieja;
layout(location = 0) out vec4 salidaColor;
layout(location = 1) out vec4 salidaAltura;
void main() {
  // Alinea la pintura vieja a la esquina superior izquierda de la textura nueva.
  vec2 pxArriba = vec2(gl_FragCoord.x, uResNueva.y - gl_FragCoord.y);
  vec2 uv = vec2(pxArriba.x / uResVieja.x, 1.0 - pxArriba.y / uResVieja.y);
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    salidaColor = vec4(0.0);
    salidaAltura = vec4(0.0);
    return;
  }
  salidaColor = texture(uOrigen, uv);
  salidaAltura = texture(uOrigenAltura, uv);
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

function uniformes(gl, prog, nombres) {
  const u = {};
  for (const n of nombres) u[n] = gl.getUniformLocation(prog, n);
  return u;
}

// Cuántos píxeles CSS alrededor de lo pintado se recalcula la luz (por la sombra proyectada).
const MARGEN_LUZ = 10;

export function crearPintura(canvas, { color = '#C47A5A', tamano = 18 } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
  if (!gl) throw new Error('WebGL 2 no disponible');

  // La altura necesita decimales (16 bits). Si el aparato no puede, usa 8 bits (menos fino).
  const flotante = !!gl.getExtension('EXT_color_buffer_float');
  const fmtAltura = flotante
    ? { interno: gl.R16F, formato: gl.RED, tipo: gl.HALF_FLOAT }
    : { interno: gl.R8, formato: gl.RED, tipo: gl.UNSIGNED_BYTE };
  const fmtColor = { interno: gl.RGBA8, formato: gl.RGBA, tipo: gl.UNSIGNED_BYTE };

  const progPincel = programa(gl, VS_PINCEL, FS_PINCEL);
  const progLuz = programa(gl, VS_PANTALLA, FS_LUZ);
  const progCopia = programa(gl, VS_PANTALLA, FS_COPIA);
  const uPincel = uniformes(gl, progPincel, ['uRes', 'uColor', 'uCerdas']);
  const uLuz = uniformes(gl, progLuz, ['uPintura', 'uAltura', 'uRes', 'uDpr']);
  const uCopia = uniformes(gl, progCopia, ['uOrigen', 'uOrigenAltura', 'uResNueva', 'uResVieja']);

  // Geometría del pincel: un cuadrado instanciado.
  const vaoPincel = gl.createVertexArray();
  gl.bindVertexArray(vaoPincel);
  const bufEsquinas = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bufEsquinas);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const locEsquina = gl.getAttribLocation(progPincel, 'aEsquina');
  gl.enableVertexAttribArray(locEsquina);
  gl.vertexAttribPointer(locEsquina, 2, gl.FLOAT, false, 0, 0);
  // Cada estampa: 8 números (x, y, tamaño, opacidad, dirx, diry, carga, semilla).
  const FLOATS = 8;
  const bufEstampas = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bufEstampas);
  const locEstampa = gl.getAttribLocation(progPincel, 'aEstampa');
  gl.enableVertexAttribArray(locEstampa);
  gl.vertexAttribPointer(locEstampa, 4, gl.FLOAT, false, FLOATS * 4, 0);
  gl.vertexAttribDivisor(locEstampa, 1);
  const locTrazo = gl.getAttribLocation(progPincel, 'aTrazo');
  gl.enableVertexAttribArray(locTrazo);
  gl.vertexAttribPointer(locTrazo, 4, gl.FLOAT, false, FLOATS * 4, 16);
  gl.vertexAttribDivisor(locTrazo, 1);
  gl.bindVertexArray(null);

  const vaoVacio = gl.createVertexArray();

  // Texturas (se crean de nuevo al cambiar el tamaño):
  //  - pintura: el color (con alfa)
  //  - altura:  cuánta pintura hay en cada punto
  //  - luz:     la imagen ya iluminada; solo se recalcula donde se pintó
  let ancho = 0;
  let alto = 0;
  let texPintura = null;
  let texAltura = null;
  let texLuz = null;
  const fbo = gl.createFramebuffer(); // escribe en pintura + altura a la vez
  const fboLuz = gl.createFramebuffer();

  function crearTextura(fmt, w, h) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, fmt.interno, w, h, 0, fmt.formato, fmt.tipo, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  function conectarPintura(tColor, tAltura) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tColor, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, tAltura, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('Framebuffer de pintura incompleto');
    }
  }

  function ajustarTamano() {
    const dprActual = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(canvas.clientWidth * dprActual));
    const h = Math.max(1, Math.round(canvas.clientHeight * dprActual));
    if (w === ancho && h === alto) return;

    const nuevaPintura = crearTextura(fmtColor, w, h);
    const nuevaAltura = crearTextura(fmtAltura, w, h);
    const nuevaLuz = crearTextura(fmtColor, w, h);

    conectarPintura(nuevaPintura, nuevaAltura);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (texPintura) {
      // Conserva lo ya pintado (color y altura) al cambiar el tamaño de la ventana.
      gl.useProgram(progCopia);
      gl.bindVertexArray(vaoVacio);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texPintura);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, texAltura);
      gl.uniform1i(uCopia.uOrigen, 0);
      gl.uniform1i(uCopia.uOrigenAltura, 1);
      gl.uniform2f(uCopia.uResNueva, w, h);
      gl.uniform2f(uCopia.uResVieja, ancho, alto);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.deleteTexture(texPintura);
      gl.deleteTexture(texAltura);
    }
    if (texLuz) gl.deleteTexture(texLuz);
    texPintura = nuevaPintura;
    texAltura = nuevaAltura;
    texLuz = nuevaLuz;
    ancho = w;
    alto = h;
    canvas.width = w;
    canvas.height = h;

    gl.bindFramebuffer(gl.FRAMEBUFFER, fboLuz);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texLuz, 0);
    luz(0, 0, w, h); // al cambiar de tamaño se ilumina todo una vez
    pedirDibujo();
  }

  // ---- Luz: solo la zona recién pintada ----
  // Estadística para pruebas: cuántos píxeles se iluminaron la última vez.
  const estadistica = { ultimaZona: 0, total: 0 };

  function luz(x0, y0, x1, y1) {
    // (x0, y0)-(x1, y1) en píxeles, con y hacia abajo, como las estampas.
    x0 = Math.max(0, Math.floor(x0));
    y0 = Math.max(0, Math.floor(y0));
    x1 = Math.min(ancho, Math.ceil(x1));
    y1 = Math.min(alto, Math.ceil(y1));
    if (x1 <= x0 || y1 <= y0) return;
    estadistica.ultimaZona = (x1 - x0) * (y1 - y0);
    estadistica.total = ancho * alto;

    gl.bindFramebuffer(gl.FRAMEBUFFER, fboLuz);
    gl.viewport(0, 0, ancho, alto);
    gl.disable(gl.BLEND);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x0, alto - y1, x1 - x0, y1 - y0); // en WebGL la y cuenta desde abajo
    gl.useProgram(progLuz);
    gl.bindVertexArray(vaoVacio);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texPintura);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texAltura);
    gl.uniform1i(uLuz.uPintura, 0);
    gl.uniform1i(uLuz.uAltura, 1);
    gl.uniform2f(uLuz.uRes, ancho, alto);
    gl.uniform1f(uLuz.uDpr, dpr());
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
  }

  // ---- Pincel ----
  const rgb = hexARgb(color);
  const trazos = new Map(); // id -> estado del trazo
  let estampas = []; // lista plana, FLOATS números por estampa
  // Zona tocada desde la última luz (píxeles, y hacia abajo).
  let zona = null;

  // Una cerda cada ~3 píxeles CSS, entre 5 y 24.
  const cerdas = Math.min(24, Math.max(5, Math.round(tamano / 3)));

  function dpr() {
    return ancho / canvas.clientWidth;
  }

  function tamanoPara(p) {
    return tamano * dpr() * (0.45 + 0.9 * p); // lápiz: más presión, trazo más ancho
  }

  // La carga baja poco a poco al avanzar: el trazo empieza grueso y termina más seco.
  // (En la etapa 3 vendrá la carga real, que se gasta y se recarga.)
  function cargaPara(recorrido, p) {
    const gastada = 1 - Math.exp(-recorrido / 700);
    return (1 - 0.7 * gastada) * (0.75 + 0.25 * p);
  }

  function estampar(x, y, p, t, recorrido) {
    const d = dpr();
    const tam = tamanoPara(p);
    estampas.push(x * d, y * d, tam, 1, t.dx, t.dy, cargaPara(recorrido, p), t.semilla);
    const r = tam * 0.5 + MARGEN_LUZ * d;
    if (!zona) zona = { x0: x * d - r, y0: y * d - r, x1: x * d + r, y1: y * d + r };
    else {
      zona.x0 = Math.min(zona.x0, x * d - r);
      zona.y0 = Math.min(zona.y0, y * d - r);
      zona.x1 = Math.max(zona.x1, x * d + r);
      zona.y1 = Math.max(zona.y1, y * d + r);
    }
  }

  function empezarTrazo(id, pt) {
    // La primera estampa espera a saber hacia dónde va el trazo (para orientar las cerdas).
    trazos.set(id, {
      x: pt.x, y: pt.y, p: pt.p, resto: 0, recorrido: 0,
      dx: 1, dy: 0, conDireccion: false, semilla: Math.random() * 100,
    });
  }

  function seguirTrazo(id, pt) {
    const t = trazos.get(id);
    if (!t) return;
    const dx = pt.x - t.x;
    const dy = pt.y - t.y;
    const dist = Math.hypot(dx, dy);
    if (dist === 0) return;
    const ux = dx / dist;
    const uy = dy / dist;
    if (!t.conDireccion) {
      t.dx = ux;
      t.dy = uy;
      t.conDireccion = true;
      estampar(t.x, t.y, t.p, t, 0);
    } else {
      // La dirección se va ajustando con suavidad (un temblor no gira las cerdas).
      const k = 1 - Math.exp(-dist / (tamano * 0.8));
      let nx = t.dx + (ux - t.dx) * k;
      let ny = t.dy + (uy - t.dy) * k;
      const largo = Math.hypot(nx, ny);
      if (largo < 0.1) { nx = ux; ny = uy; } else { nx /= largo; ny /= largo; }
      t.dx = nx;
      t.dy = ny;
    }
    // Una estampa cada 12% del tamaño del pincel: sin huecos, trazo continuo.
    const paso = Math.max(0.6, tamano * 0.12);
    let recorrido = paso - t.resto;
    while (recorrido <= dist) {
      const k = recorrido / dist;
      estampar(t.x + dx * k, t.y + dy * k, t.p + (pt.p - t.p) * k, t, t.recorrido + recorrido);
      recorrido += paso;
    }
    t.resto = dist - (recorrido - paso);
    t.recorrido += dist;
    t.x = pt.x;
    t.y = pt.y;
    t.p = pt.p;
    pedirDibujo();
  }

  function terminarTrazo(id) {
    const t = trazos.get(id);
    // Un toque sin movimiento deja una mancha redonda.
    if (t && !t.conDireccion) {
      estampar(t.x, t.y, t.p, t, 0);
      pedirDibujo();
    }
    trazos.delete(id);
  }

  function volcarEstampas() {
    if (!estampas.length) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, ancho, alto);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(progPincel);
    gl.uniform2f(uPincel.uRes, ancho, alto);
    gl.uniform3f(uPincel.uColor, rgb[0], rgb[1], rgb[2]);
    gl.uniform1f(uPincel.uCerdas, cerdas);
    gl.bindVertexArray(vaoPincel);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufEstampas);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(estampas), gl.DYNAMIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, estampas.length / FLOATS);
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
    if (zona) {
      luz(zona.x0, zona.y0, zona.x1, zona.y1); // solo la zona recién pintada
      zona = null;
    }
    // La imagen ya iluminada se copia tal cual a la pantalla.
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fboLuz);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.blitFramebuffer(0, 0, ancho, alto, 0, 0, ancho, alto, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  }

  new ResizeObserver(ajustarTamano).observe(canvas);
  window.addEventListener('resize', ajustarTamano);
  ajustarTamano();

  return { empezarTrazo, seguirTrazo, terminarTrazo, estadistica };
}
