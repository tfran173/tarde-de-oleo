// Motor de pintura WebGL 2: textura de pintura + tela de lino + pinceles (redondo, plano y espátula).

const VS_PINCEL = `#version 300 es
// Cada "estampa" es un rectángulo (que puede estar girado) con: x, y (píxeles), tamaño (el lado largo),
// opacidad, del trazo: dirección (x, y), carga de pintura y semilla de las cerdas,
// y de la forma del pincel: giro (cos, sin), aspecto (alto / largo) y tipo (0 redondo, 1 plano).
in vec2 aEsquina;       // -1..1
in vec4 aEstampa;       // x, y, tamano, opacidad
in vec4 aTrazo;         // dirx, diry, carga, semilla
in vec4 aForma;         // cos, sin, aspecto, plano
in vec2 aCerdas;        // cerdas a lo largo, dónde empieza a suavizarse el borde
in vec3 aColor;         // color de la pintura de este trazo
uniform vec2 uRes;      // tamaño de la textura en píxeles
out vec2 vUv;
out float vOpacidad;
out vec4 vTrazo;
out vec4 vForma;
out vec2 vCerdas;
out vec3 vColor;
void main() {
  vec2 u = aForma.xy;
  vec2 v = vec2(-u.y, u.x);
  vec2 px = aEstampa.xy + (u * aEsquina.x + v * aEsquina.y * aForma.z) * aEstampa.z * 0.5;
  vec2 clip = vec2(px.x / uRes.x * 2.0 - 1.0, 1.0 - px.y / uRes.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
  vUv = aEsquina;
  vOpacidad = aEstampa.w;
  vTrazo = aTrazo;
  vForma = aForma;
  vCerdas = aCerdas;
  vColor = aColor;
}`;

// Cada estampa escribe en DOS texturas a la vez: el color y la altura de la pintura.
const FS_PINCEL = `#version 300 es
precision highp float;
in vec2 vUv;
in float vOpacidad;
in vec4 vTrazo;
in vec4 vForma;
in vec2 vCerdas;
in vec3 vColor;
layout(location = 0) out vec4 salidaColor;   // alfa premultiplicado
layout(location = 1) out vec4 salidaAltura;  // r = altura * alfa

float azar(float n) { return fract(sin(n * 127.1) * 43758.5453); }

void main() {
  vec2 dir = vTrazo.xy;
  float carga = vTrazo.z;
  float semilla = vTrazo.w;
  float plano = vForma.w;

  // Forma: círculo (redondo) o rectángulo de esquinas suaves (plano).
  vec2 q = abs(vUv);
  float dCirculo = length(vUv);
  float dRect = pow(pow(q.x, 6.0) + pow(q.y, 6.0), 1.0 / 6.0);
  float d = mix(dCirculo, dRect, plano);

  // Posición a lo ancho del trazo: cada cerda deja su propia línea.
  // Redondo: perpendicular a la dirección. Plano: a lo largo del filo del pincel.
  float lat = mix(dot(vUv, vec2(-dir.y, dir.x)), vUv.x, plano);
  float idx = (lat * 0.5 + 0.5) * vCerdas.x;
  float celda = floor(idx);
  float r1 = azar(celda + semilla * 13.0);        // altura propia de la cerda
  float r2 = azar(celda * 1.7 + semilla * 7.0 + 3.0);
  float lomo = pow(sin(fract(idx) * 3.14159), 0.6);  // 1 sobre la cerda, 0 en el surco

  // Bordes algo irregulares: cada cerda llega a una distancia distinta.
  float dd = d + (r2 - 0.5) * 0.10;
  float a = vOpacidad * (1.0 - smoothstep(vCerdas.y, 1.0, dd));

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

  vec3 color = vColor * (0.96 + 0.08 * r1);
  salidaColor = vec4(color * a, a);
  salidaAltura = vec4(h * a, 0.0, 0.0, a);
}`;

// Espátula: no echa pintura, arrastra la que ya está en el lienzo.
// Cada pasada copia la pintura de un poco más atrás y la pone bajo la hoja, aplanándola.
const VS_ESPATULA = `#version 300 es
in vec2 aEsquina;       // -1..1
uniform vec2 uRes;
uniform vec2 uCentro;   // píxeles (y hacia abajo)
uniform vec2 uEje;      // cos, sin del largo de la hoja
uniform vec2 uMedida;   // medio largo, medio alto (píxeles)
out vec2 vUv;
void main() {
  vec2 v = vec2(-uEje.y, uEje.x);
  vec2 px = uCentro + uEje * aEsquina.x * uMedida.x + v * aEsquina.y * uMedida.y;
  gl_Position = vec4(px.x / uRes.x * 2.0 - 1.0, 1.0 - px.y / uRes.y * 2.0, 0.0, 1.0);
  vUv = aEsquina;
}`;

const FS_ESPATULA = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uColor;    // copia de la pintura antes de esta pasada
uniform sampler2D uAltura;
uniform vec2 uRes;
uniform vec2 uArrastre;      // cuánto se corre la pintura (píxeles, y hacia arriba como gl_FragCoord)
uniform float uFuerza;
layout(location = 0) out vec4 salidaColor;
layout(location = 1) out vec4 salidaAltura;
void main() {
  ivec2 q = ivec2(gl_FragCoord.xy);
  vec4 cViejo = texelFetch(uColor, q, 0);
  float hViejo = texelFetch(uAltura, q, 0).r;

  // La pintura que estaba un poco más atrás pasa a ocupar este lugar.
  vec2 uv = (gl_FragCoord.xy - uArrastre) / uRes;
  vec4 cOrigen = texture(uColor, uv);
  float hOrigen = texture(uAltura, uv).r;
  vec2 e = 1.5 / uRes;
  float hMedia = 0.25 * (texture(uAltura, uv + vec2(e.x, 0.0)).r + texture(uAltura, uv - vec2(e.x, 0.0)).r
                       + texture(uAltura, uv + vec2(0.0, e.y)).r + texture(uAltura, uv - vec2(0.0, e.y)).r);
  float hNueva = mix(hOrigen, hMedia, 0.5);   // la hoja alisa las cerdas

  vec2 a = abs(vUv);
  float d = pow(pow(a.x, 6.0) + pow(a.y, 6.0), 1.0 / 6.0);
  float m = (1.0 - smoothstep(0.78, 1.0, d)) * uFuerza;

  // En los extremos del filo se junta un poco de pintura.
  float filo = smoothstep(0.72, 0.95, a.x) * (1.0 - smoothstep(0.95, 1.0, a.x));
  hNueva += filo * 0.10 * smoothstep(0.02, 0.25, cOrigen.a);

  salidaColor = mix(cViejo, cOrigen, m);
  salidaAltura = vec4(mix(hViejo, clamp(hNueva, 0.0, 1.0), m), 0.0, 0.0, 1.0);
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

// Los tres pinceles. Todos los tamaños son píxeles CSS (con mouse o dedo, presión = 1).
//  forma:    'redondo' | 'plano' | 'espatula'
//  aspecto:  alto / largo de la huella (1 = círculo)
//  angulo:   giro fijo de la huella en radianes (solo el plano lo usa; el redondo es simétrico)
//  vida:     cuántos píxeles de trazo gasta la mayor parte de la carga (más grande = dura más)
//  giro:     qué tan rápido sigue las curvas (más chico = gira más rápido)
//  cadaCerda: un píxel de ancho por cerda, aproximadamente
//  nitidez:  dónde empieza a suavizarse el borde (más cerca de 1 = borde más firme)
//  fuerza, arrastre: solo la espátula. Cuánta pintura se lleva en cada pasada y cuánto la corre (en pasos del pincel)
export const PINCELES = {
  redondo: { nombre: 'Redondo', forma: 'redondo', tamano: 30, aspecto: 1, angulo: 0, vida: 850, giro: 0.8, cadaCerda: 3, nitidez: 0.80 },
  plano: { nombre: 'Plano', forma: 'plano', tamano: 52, aspecto: 0.3, angulo: -0.62, vida: 650, giro: 0.8, cadaCerda: 2.6, nitidez: 0.88 },
  espatula: { nombre: 'Espátula', forma: 'espatula', tamano: 64, aspecto: 0.26, angulo: 0, vida: 1, giro: 0.45, cadaCerda: 3, nitidez: 0.9, fuerza: 0.5, arrastre: 1.5 },
};

export function crearPintura(canvas, { color = '#C47A5A', pincel = 'redondo', alCambiarReserva = null } = {}) {
  // Cuántas cerdas caben a lo largo de cada pincel.
  for (const c of Object.values(PINCELES)) c.cerdas = Math.min(30, Math.max(5, Math.round(c.tamano / c.cadaCerda)));
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
  if (!gl) throw new Error('WebGL 2 no disponible');

  // La altura necesita decimales (16 bits). Si el aparato no puede, usa 8 bits (menos fino).
  const flotante = !!gl.getExtension('EXT_color_buffer_float');
  const fmtAltura = flotante
    ? { interno: gl.R16F, formato: gl.RED, tipo: gl.HALF_FLOAT }
    : { interno: gl.R8, formato: gl.RED, tipo: gl.UNSIGNED_BYTE };
  const fmtColor = { interno: gl.RGBA8, formato: gl.RGBA, tipo: gl.UNSIGNED_BYTE };

  const progPincel = programa(gl, VS_PINCEL, FS_PINCEL);
  const progEspatula = programa(gl, VS_ESPATULA, FS_ESPATULA);
  const progLuz = programa(gl, VS_PANTALLA, FS_LUZ);
  const progCopia = programa(gl, VS_PANTALLA, FS_COPIA);
  const uPincel = uniformes(gl, progPincel, ['uRes']);
  const uEspatula = uniformes(gl, progEspatula, ['uRes', 'uCentro', 'uEje', 'uMedida', 'uColor', 'uAltura', 'uArrastre', 'uFuerza']);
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
  // Cada estampa: 17 números (x, y, tamaño, opacidad, dirx, diry, carga, semilla,
  // cos, sin, aspecto, plano, cerdas, nitidez, r, g, b).
  const FLOATS = 17;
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
  const locForma = gl.getAttribLocation(progPincel, 'aForma');
  gl.enableVertexAttribArray(locForma);
  gl.vertexAttribPointer(locForma, 4, gl.FLOAT, false, FLOATS * 4, 32);
  gl.vertexAttribDivisor(locForma, 1);
  const locCerdas = gl.getAttribLocation(progPincel, 'aCerdas');
  gl.enableVertexAttribArray(locCerdas);
  gl.vertexAttribPointer(locCerdas, 2, gl.FLOAT, false, FLOATS * 4, 48);
  gl.vertexAttribDivisor(locCerdas, 1);
  const locColor = gl.getAttribLocation(progPincel, 'aColor');
  gl.enableVertexAttribArray(locColor);
  gl.vertexAttribPointer(locColor, 3, gl.FLOAT, false, FLOATS * 4, 56);
  gl.vertexAttribDivisor(locColor, 1);
  gl.bindVertexArray(null);

  // La espátula dibuja un solo rectángulo por pasada (comparte las esquinas).
  const vaoEspatula = gl.createVertexArray();
  gl.bindVertexArray(vaoEspatula);
  gl.bindBuffer(gl.ARRAY_BUFFER, bufEsquinas);
  const locEsquinaE = gl.getAttribLocation(progEspatula, 'aEsquina');
  gl.enableVertexAttribArray(locEsquinaE);
  gl.vertexAttribPointer(locEsquinaE, 2, gl.FLOAT, false, 0, 0);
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
  //  - copia*:  copia de pintura y altura que lee la espátula mientras escribe en las originales
  let texCopiaPintura = null;
  let texCopiaAltura = null;
  const fbo = gl.createFramebuffer(); // escribe en pintura + altura a la vez
  const fboLuz = gl.createFramebuffer();
  const fboCopia = gl.createFramebuffer();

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
    const nuevaCopiaPintura = crearTextura(fmtColor, w, h);
    const nuevaCopiaAltura = crearTextura(fmtAltura, w, h);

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
    if (texCopiaPintura) gl.deleteTexture(texCopiaPintura);
    if (texCopiaAltura) gl.deleteTexture(texCopiaAltura);
    texCopiaPintura = nuevaCopiaPintura;
    texCopiaAltura = nuevaCopiaAltura;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fboCopia);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texCopiaPintura, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, texCopiaAltura, 0);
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
  let rgb = hexARgb(color); // color con el que está cargado el pincel (viene de la paleta)
  let reserva = 1; // cuánta pintura le queda al pincel: 1 recién cargado, 0 casi seco
  const trazos = new Map(); // id -> estado del trazo
  let estampas = []; // lista plana, FLOATS números por estampa
  // Zona tocada desde la última luz (píxeles, y hacia abajo).
  let zona = null;
  let pincelActual = PINCELES[pincel] ?? PINCELES.redondo;

  function dpr() {
    return ancho / canvas.clientWidth;
  }

  // Un lápiz con más presión hace el trazo más ancho (mouse y dedo: presión 1 = tamaño completo).
  function tamanoPara(c, p) {
    return c.tamano * dpr() * (0.35 + 0.65 * p);
  }

  // La carga se gasta poco a poco al avanzar: el trazo empieza grueso y termina más seco.
  // Lo que queda del pincel pasa de un trazo al siguiente; se recarga tocando la paleta.
  function gastadaPara(c, t, recorrido) {
    const base = 1 - t.reserva0;
    return base + (1 - base) * (1 - Math.exp(-recorrido / c.vida));
  }
  function cargaPara(c, t, recorrido, p) {
    return (1 - 0.75 * gastadaPara(c, t, recorrido)) * (0.65 + 0.35 * p);
  }

  function marcarZona(x, y, radio) {
    const r = radio + MARGEN_LUZ * dpr();
    if (!zona) zona = { x0: x - r, y0: y - r, x1: x + r, y1: y + r };
    else {
      zona.x0 = Math.min(zona.x0, x - r);
      zona.y0 = Math.min(zona.y0, y - r);
      zona.x1 = Math.max(zona.x1, x + r);
      zona.y1 = Math.max(zona.y1, y + r);
    }
  }

  function estampar(x, y, p, t, recorrido) {
    const d = dpr();
    const c = t.pincel;
    const tam = tamanoPara(c, p);
    if (c.forma === 'espatula') {
      espatular(x * d, y * d, tam, p, t);
      return;
    }
    const giro = c.forma === 'plano' ? c.angulo : 0;
    estampas.push(
      x * d, y * d, tam, 1,
      t.dx, t.dy, cargaPara(c, t, recorrido, p), t.semilla,
      Math.cos(giro), Math.sin(giro), c.aspecto, c.forma === 'plano' ? 1 : 0,
      c.cerdas, c.nitidez,
      t.rgb[0], t.rgb[1], t.rgb[2],
    );
    marcarZona(x * d, y * d, tam * 0.5);
  }

  // Espátula: arrastra la pintura que ya hay. Se aplica al instante, una pasada por estampa,
  // porque cada pasada tiene que ver lo que dejó la anterior.
  function espatular(x, y, tam, p, t) {
    if (estampas.length) volcarEstampas(); // lo pendiente del pincel va antes
    const d = dpr();
    const c = t.pincel;
    const arrastre = Math.max(0.6, c.tamano * 0.12) * c.arrastre * d; // cuánto corre la pintura en cada pasada
    const largo = tam * 0.5;
    const medioAlto = largo * c.aspecto;
    // La hoja queda cruzada al avance: su filo es perpendicular a la dirección del trazo.
    const ex = -t.dy;
    const ey = t.dx;

    // Copia la zona (con un margen por el desplazamiento) para leer de ella mientras se escribe.
    const r = largo * 1.06 + arrastre + 3;
    const x0 = Math.max(0, Math.floor(x - r));
    const x1 = Math.min(ancho, Math.ceil(x + r));
    const y0 = Math.max(0, Math.floor(y - r));
    const y1 = Math.min(alto, Math.ceil(y + r));
    if (x1 <= x0 || y1 <= y0) return;
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbo);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fboCopia);
    const gy0 = alto - y1; // en WebGL la y cuenta desde abajo
    const gy1 = alto - y0;
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
    gl.blitFramebuffer(x0, gy0, x1, gy1, x0, gy0, x1, gy1, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.readBuffer(gl.COLOR_ATTACHMENT1);
    gl.drawBuffers([gl.NONE, gl.COLOR_ATTACHMENT1]);
    gl.blitFramebuffer(x0, gy0, x1, gy1, x0, gy0, x1, gy1, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.readBuffer(gl.COLOR_ATTACHMENT0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, ancho, alto);
    gl.useProgram(progEspatula);
    gl.bindVertexArray(vaoEspatula);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texCopiaPintura);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texCopiaAltura);
    gl.uniform1i(uEspatula.uColor, 0);
    gl.uniform1i(uEspatula.uAltura, 1);
    gl.uniform2f(uEspatula.uRes, ancho, alto);
    gl.uniform2f(uEspatula.uCentro, x, y);
    gl.uniform2f(uEspatula.uEje, ex, ey);
    gl.uniform2f(uEspatula.uMedida, largo, medioAlto);
    gl.uniform2f(uEspatula.uArrastre, t.dx * arrastre, -t.dy * arrastre);
    gl.uniform1f(uEspatula.uFuerza, c.fuerza * (0.6 + 0.4 * p));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    marcarZona(x, y, largo * 1.06);
  }

  function empezarTrazo(id, pt) {
    // La primera estampa espera a saber hacia dónde va el trazo (para orientar las cerdas).
    trazos.set(id, {
      x: pt.x, y: pt.y, p: pt.p, resto: 0, recorrido: 0, pincel: pincelActual, rgb, reserva0: reserva, recorridoPintado: 0,
      dx: 1, dy: 0, conDireccion: false, semilla: Math.random() * 100,
    });
  }

  function seguirTrazo(id, pt) {
    const t = trazos.get(id);
    if (!t) return;
    const c = t.pincel;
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
      const k = 1 - Math.exp(-dist / (c.tamano * c.giro));
      let nx = t.dx + (ux - t.dx) * k;
      let ny = t.dy + (uy - t.dy) * k;
      const largo = Math.hypot(nx, ny);
      if (largo < 0.1) { nx = ux; ny = uy; } else { nx /= largo; ny /= largo; }
      t.dx = nx;
      t.dy = ny;
    }
    // Una estampa cada 12% del tamaño del pincel: sin huecos, trazo continuo.
    const paso = Math.max(0.6, c.tamano * 0.12);
    let recorrido = paso - t.resto;
    while (recorrido <= dist) {
      const k = recorrido / dist;
      estampar(t.x + dx * k, t.y + dy * k, t.p + (pt.p - t.p) * k, t, t.recorrido + recorrido);
      recorrido += paso;
    }
    t.resto = dist - (recorrido - paso);
    t.recorrido += dist;
    if (c.forma !== 'espatula') gastarReserva(t);
    t.x = pt.x;
    t.y = pt.y;
    t.p = pt.p;
    pedirDibujo();
  }

  // La reserva baja mientras pintas (la espátula no gasta: no lleva pintura).
  function gastarReserva(t) {
    const nueva = 1 - gastadaPara(t.pincel, t, t.recorrido);
    if (Math.abs(nueva - reserva) > 0.004) {
      reserva = nueva;
      alCambiarReserva?.(reserva);
    }
  }

  function terminarTrazo(id) {
    const t = trazos.get(id);
    // Un toque sin movimiento deja una mancha (la espátula sola no deja nada: solo arrastra).
    if (t && !t.conDireccion && t.pincel.forma !== 'espatula') {
      estampar(t.x, t.y, t.p, t, 0);
      pedirDibujo();
    }
    trazos.delete(id);
  }

  function volcarEstampas() {
    if (!estampas.length) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, ancho, alto);
    gl.disable(gl.SCISSOR_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(progPincel);
    gl.uniform2f(uPincel.uRes, ancho, alto);
    gl.bindVertexArray(vaoPincel);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufEstampas);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(estampas), gl.DYNAMIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, estampas.length / FLOATS);
    gl.disable(gl.BLEND);
    estampas = [];
  }

  // La paleta carga el pincel: color nuevo y pincel lleno (o la cantidad que se indique).
  function cargarPincel(hex, cantidad = 1) {
    rgb = hexARgb(hex);
    reserva = Math.max(0, Math.min(1, cantidad));
    alCambiarReserva?.(reserva);
  }

  function fijarPincel(nombre) {
    if (PINCELES[nombre]) pincelActual = PINCELES[nombre]; // los trazos ya empezados siguen con el suyo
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

  return {
    empezarTrazo, seguirTrazo, terminarTrazo, fijarPincel, cargarPincel,
    reserva: () => reserva,
    pincel: () => pincelActual.forma,
    estadistica,
  };
}
