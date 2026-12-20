// Motor de pintura WebGL 2: capas de pintura (cada una con su color y su altura) + tela de lino + herramientas
// (pinceles fino, redondo, plano, grande y seco, espátula, alisador, esponja, spray, borrador, secador, cuentagotas y cinta).
//
// Capas: se pinta siempre en UNA capa (la activa). Las demás se guardan como texturas aparte. Para verlas juntas se
// "componen" (de abajo hacia arriba, color y altura con la misma mezcla "encima" que usa el pincel) en una textura que
// lee el shader de luz, pero solo en la zona recién pintada y solo si hay 2 o más capas visibles. Con una sola capa
// visible la luz lee esa capa directamente: no hay ningún paso extra.

import { FS_SECADOR } from './secador.js';
import { FS_SPRAY } from './spray.js';
import { FS_ALISADOR } from './alisador.js';
import { curvaKS, linealDeKS, sRGBaLineal } from './espectro.js';

// La tela sobre la que se pinta: lino fino, tela gruesa o tabla de madera. La misma trama la usan la luz (FS_LUZ) y el pincel
// seco (FS_PINCEL), que solo deja pintura en las cimas de los hilos (o del grano de la madera): si cambias una, cambia la otra.
export const TELAS = ['lino', 'gruesa', 'tabla'];
const GLSL_TELA = `
uniform int uTela;   // 0 lino fino, 1 tela gruesa, 2 tabla de madera
float hashT(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float ruidoT(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hashT(i), hashT(i + vec2(1, 0)), f.x), mix(hashT(i + vec2(0, 1)), hashT(i + vec2(1, 1)), f.x), f.y);
}
// Franjas de la madera (0 = veta clara, 1 = veta oscura): ondulan a lo largo de la tabla.
float bandasTela(vec2 frag, float dpr) {
  vec2 p = frag / dpr;
  float curva = ruidoT(p * vec2(0.0025, 0.008)) * 70.0 + ruidoT(p * vec2(0.01, 0.03)) * 10.0;
  return smoothstep(0.05, 1.0, 0.5 + 0.5 * sin((p.y + curva) * 0.11)) * 0.85;
}
// 0 = surco entre hilos (o poro de la madera), hasta ~1 = cima de un hilo (o del grano).
float pesoTela(vec2 frag, float dpr) {
  vec2 p = frag / dpr;
  if (uTela == 2) {            // tabla: fibras largas a lo largo, con poros que cruzan las vetas
    float fibra = ruidoT(vec2(p.x * 0.035, p.y * 1.5));
    float poro = ruidoT(vec2(p.x * 0.4, p.y * 0.9));
    float veta = bandasTela(frag, dpr);
    return clamp(0.18 + 0.50 * fibra + 0.20 * poro + 0.22 * veta, 0.0, 1.0);
  }
  float torcido = uTela == 1 ? 4.0 : 2.5;
  p += torcido * vec2(ruidoT(p * 0.03), ruidoT(p * 0.03 + 7.0));
  float paso = uTela == 1 ? 6.4 : 3.4;
  vec2 celda = floor(p / paso);
  vec2 local = fract(p / paso);
  float arriba = mod(celda.x + celda.y, 2.0);
  float peso = mix(sin(local.y * 3.14159), sin(local.x * 3.14159), arriba);
  if (uTela == 1) return pow(peso, 0.8) * (0.55 + 0.45 * hashT(celda));
  return peso * (0.75 + 0.25 * hashT(celda));
}
`;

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
in float aSurco;        // cuánto relieve dejan las cerdas (1 normal, menos = más liso)
uniform vec2 uRes;      // tamaño de la textura en píxeles
out vec2 vUv;
out float vOpacidad;
out vec4 vTrazo;
out vec4 vForma;
out vec2 vCerdas;
out vec3 vColor;
out float vSurco;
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
  vSurco = aSurco;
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
in float vSurco;
uniform float uBorrar;   // 1 = esta tanda es del borrador: quita pintura en vez de ponerla
uniform float uDpr;      // píxeles de la textura por píxel CSS (la trama de la tela se mide en píxeles CSS)
uniform sampler2D uMascara;   // 1 = tapado con cinta: ahí no se pinta, ni se borra
uniform float uHayCinta;
layout(location = 0) out vec4 salidaColor;   // alfa premultiplicado
layout(location = 1) out vec4 salidaAltura;  // r = altura * alfa

float azar(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float azar2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// Ruido suave (valor interpolado): lo usa la esponja para sus poros.
float ruidoV(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(azar2(i), azar2(i + vec2(1.0, 0.0)), f.x),
             mix(azar2(i + vec2(0.0, 1.0)), azar2(i + vec2(1.0, 1.0)), f.x), f.y);
}

${GLSL_TELA}
void sello() {
  vec2 dir = vTrazo.xy;
  float carga = vTrazo.z;
  float semilla = vTrazo.w;
  // Tipo de huella (vForma.w): 0 redondo, 1 plano, 2 hoja de la espátula, 3 esponja, 4 pincel seco.
  // (El spray, el secador y el alisador no usan estampas: ver spray.js, secador.js y alisador.js.)
  float espatula = step(1.5, vForma.w) * step(vForma.w, 2.5);
  float esponja = step(2.5, vForma.w) * step(vForma.w, 3.5);
  float seco = step(3.5, vForma.w);
  float plano = min(vForma.w, 1.0) * (1.0 - esponja) * (1.0 - seco);

  // Forma: círculo (redondo) o rectángulo de esquinas suaves (plano y espátula).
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

  // Borrador: no pone nada, deja pasar solo (1 - a) de lo que había. Con la mezcla de la GPU (cero, uno menos alfa)
  // el color y la altura bajan juntos, así lo que queda de pintura mantiene su relieve, solo más fino.
  if (uBorrar > 0.5) {
    float ab = vOpacidad * (1.0 - smoothstep(vCerdas.y, 1.0, dd));
    if (ab <= 0.0) discard;
    salidaColor = vec4(0.0, 0.0, 0.0, ab);
    salidaAltura = vec4(0.0, 0.0, 0.0, ab);
    return;
  }

  // Esponja: un parche de contorno irregular con poros (agujeros) de varios tamaños. Cada toque trae su propia semilla,
  // giro, tamaño y reparto de poros, así no se repite. Con menos pintura en la esponja hay más agujeros. Donde hay
  // pintura queda grueso (con lomos entre los poros); en los poros se asoma la tela.
  if (esponja > 0.5) {
    float rad = length(vUv);
    vec2 sentido = rad > 0.0001 ? vUv / rad : vec2(1.0, 0.0);
    float limite = 0.80 + 0.30 * (ruidoV(sentido * 1.6 + semilla * 3.1) - 0.5) * 2.0 + 0.10 * (ruidoV(sentido * 4.3 + semilla * 1.7) - 0.5);
    float forma = 1.0 - smoothstep(limite - 0.10, limite, rad);
    if (forma <= 0.0) discard;
    float escala = vCerdas.x;                         // cuántos poros grandes caben a lo ancho
    vec2 q2 = vUv * escala + vec2(semilla * 5.7, semilla * 2.3);
    float campo = 0.50 * ruidoV(q2) + 0.30 * ruidoV(q2 * 2.3 + 11.0) + 0.20 * ruidoV(q2 * 5.1 + 23.0);
    float umbral = 0.43 + 0.17 * (1.0 - carga) + 0.05 * (azar(semilla) - 0.5);
    float cuerpo = smoothstep(umbral - 0.025, umbral + 0.025, campo);
    float ae = vOpacidad * forma * cuerpo;
    if (ae <= 0.02) discard;
    float lomos = smoothstep(umbral, umbral + 0.22, campo);   // más alto lejos de los poros
    float he = clamp((0.34 + 0.42 * lomos) * (0.88 + 0.12 * ruidoV(q2 * 9.0)), 0.0, 1.0);
    he *= 0.75 + 0.25 * carga;
    vec3 ce = vColor * (0.95 + 0.10 * ruidoV(q2 * 7.0 + 5.0));
    salidaColor = vec4(ce * ae, ae);
    salidaAltura = vec4(he * ae, 0.0, 0.0, ae);
    return;
  }

  // Espátula: una capa gruesa y PLANA de pintura (sin surcos de cerdas) que termina en cantos marcados. En los dos
  // extremos de la hoja (los costados del trazo) la pintura se junta en un reborde alto, como la que empuja un cuchillo.
  // La hoja va cruzada al avance, así que el reborde solo mira al largo de la hoja: no deja ondas entre estampas.
  if (espatula > 0.5) {
    float ae = vOpacidad * (1.0 - smoothstep(vCerdas.y, 1.0, d));
    if (ae <= 0.0) discard;
    float lomoPlano = 0.94 + 0.06 * r1;                       // marcas finas del filo, a lo largo del trazo
    float he = (0.58 + 0.30 * carga) * lomoPlano;              // grueso; algo menos cuando el cuchillo se queda sin pintura
    float labio = smoothstep(0.62, 0.92, q.x) * (1.0 - smoothstep(0.95, 1.0, q.x));
    he = clamp(he + labio * 0.34, 0.0, 1.0);
    vec3 ce = vColor * (0.985 + 0.03 * r1);
    salidaColor = vec4(ce * ae, ae);
    salidaAltura = vec4(he * ae, 0.0, 0.0, ae);
    return;
  }

  // Pincel seco: casi sin pintura, rasca. Solo se pega en las cimas de los hilos de la tela (la misma trama que se ve),
  // y cada cerda trae su propia cantidad: queda una huella salpicada, con rayitas a lo largo del trazo, y la tela se ve
  // entre los pelos. La pintura es delgada (poco relieve, solo el de los hilos; si fuera más alta echaría sombra y los huecos se verían grises). Con menos carga rasca más.
  if (seco > 0.5) {
    float ae = vOpacidad * (1.0 - smoothstep(vCerdas.y, 1.0, dd));
    if (ae <= 0.0) discard;
    float peso = pesoTela(gl_FragCoord.xy, uDpr);
    vec2 pc = gl_FragCoord.xy / uDpr;                                  // píxeles CSS
    float largo = dot(pc, dir);
    float ancho = dot(pc, vec2(-dir.y, dir.x));
    float hebra = ruidoV(vec2(largo * 0.045, ancho * 0.55) + semilla) * 0.6 + ruidoV(vec2(largo * 0.13, ancho * 1.3) + semilla * 1.7) * 0.4;   // rayas largas, a lo largo del trazo
    float parche = ruidoV(pc * 0.07 + semilla);                         // la pintura no llega pareja a todos lados
    float pelo = 0.30 + 0.70 * r1;                                      // cada cerda trae su cantidad de pintura
    float tela = smoothstep(0.10, 0.80, peso);                          // los hilos de la tela agarran la pintura; los surcos, no
    float v = pelo * (0.55 * hebra + 0.45 * tela) * (0.55 + 0.45 * parche) * (0.62 + 0.38 * carga);
    ae *= smoothstep(0.235, 0.285, v);
    if (ae <= 0.02) discard;
    float hs = 0.08 + 0.14 * peso * (0.6 + 0.4 * r1);   // delgada: tan baja que no echa sombra sobre la tela que se ve entre los pelos
    vec3 cs = vColor * (0.93 + 0.12 * r1);
    salidaColor = vec4(cs * ae, ae);
    salidaAltura = vec4(hs * ae, 0.0, 0.0, ae);
    return;
  }

  float a = vOpacidad * (1.0 - smoothstep(vCerdas.y, 1.0, dd));

  // Con poca pintura (pincel casi seco) algunas cerdas dejan de pintar.
  float seca = 1.0 - carga;
  a *= 1.0 - step(r1, seca * 0.5) * 0.85 * lomo;
  if (a <= 0.0) discard;

  // Altura: más carga, más grueso. Surcos entre cerdas y un reborde en los costados.
  float espesor = 0.30 + 0.70 * carga;
  float h = espesor * (0.80 + 0.20 * r1);
  h -= (1.0 - lomo) * (0.10 + 0.22 * seca) * vSurco;
  float reborde = smoothstep(0.50, 0.82, dd) * (1.0 - smoothstep(0.86, 1.0, dd));
  h += reborde * 0.22 * espesor * vSurco;
  h = clamp(h, 0.0, 1.0);

  vec3 color = vColor * (0.96 + 0.08 * r1);
  salidaColor = vec4(color * a, a);
  salidaAltura = vec4(h * a, 0.0, 0.0, a);
}

// Con cinta puesta, lo que cae en la zona tapada no se pinta (ni se borra): el color y la altura se multiplican por lo libre.
void main() {
  sello();
  if (uHayCinta > 0.5) {
    float libre = 1.0 - texelFetch(uMascara, ivec2(gl_FragCoord.xy), 0).r;
    salidaColor *= libre;
    salidaAltura *= libre;
  }
}`;

// Un rectángulo (girado) que cubre una zona de la textura: lo usa el secador (cada estampa es una pasada sobre su zona).
const VS_ZONA = `#version 300 es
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

const VS_PANTALLA = `#version 300 es
// Un triángulo gigante que cubre toda la pantalla.
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

// Shader de luz: la tela (lino fino, tela gruesa o tabla de madera) + la pintura con relieve (normal mapping).
// Solo se ejecuta sobre la zona recién pintada (salvo al cambiar las capas, la tela o el tamaño).
const FS_LUZ = `#version 300 es
precision highp float;
uniform sampler2D uPintura;
uniform sampler2D uAltura;
uniform vec2 uRes;
uniform float uDpr;
${GLSL_TELA}
out vec4 salida;

const float ALTURA = 4.0;   // grosor máximo de la pintura, en píxeles CSS

float alt(ivec2 q) {
  return texelFetch(uAltura, clamp(q, ivec2(0), ivec2(uRes) - 1), 0).r;
}

void main() {
  ivec2 q = ivec2(gl_FragCoord.xy);
  vec4 pintura = texelFetch(uPintura, q, 0);
  float a = pintura.a;

  // Luz de la ventana: llega desde arriba a la izquierda.
  vec3 L = normalize(vec3(-0.55, 0.65, 0.55));

  // --- La tela: hilos que se cruzan (o las vetas de la madera), con irregularidades ---
  float peso = pesoTela(gl_FragCoord.xy, uDpr);
  vec2 p = gl_FragCoord.xy / uDpr;            // píxeles CSS
  float manchas = ruidoT(p * 0.08) * 0.5 + ruidoT(p * 0.35) * 0.5; // vetas suaves

  vec3 base = vec3(0.937, 0.910, 0.863);       // lino fino #EFE8DC
  float ampTela = 0.10;                        // cuánto se nota el relieve de la trama sobre la tela pelada
  float ampAsoma = 0.06;                       // y cuánto se asoma bajo la pintura
  float relieve = 0.0;                         // 0 = solo se oscurece o aclara la trama; más = también recibe la luz de la ventana
  if (uTela == 1) {                            // tela gruesa: hilos grandes y muy marcados, de un crudo algo más oscuro
    base = vec3(0.915, 0.874, 0.800);
    ampTela = 0.14;
    ampAsoma = 0.10;
    relieve = 1.25;
  } else if (uTela == 2) {                     // tabla de madera: pino claro con vetas
    base = mix(vec3(0.870, 0.745, 0.560), vec3(0.745, 0.585, 0.395), bandasTela(gl_FragCoord.xy, uDpr));
    ampTela = 0.16;
    ampAsoma = 0.09;
    relieve = 1.3;
  }
  // La luz que recibe el relieve de la tela misma (cómo cambia el peso de un píxel CSS al siguiente).
  float luzRelieve = 1.0;
  if (relieve > 0.0) {
    float wx = pesoTela(gl_FragCoord.xy + vec2(uDpr, 0.0), uDpr) - peso;
    float wy = pesoTela(gl_FragCoord.xy + vec2(0.0, uDpr), uDpr) - peso;
    vec3 Nt = normalize(vec3(-wx * relieve, -wy * relieve, 1.0));
    luzRelieve = (0.50 + 0.80 * max(dot(Nt, L), 0.0)) / (0.50 + 0.80 * L.z);
  }
  float luzTela = 0.90 + ampTela * peso + 0.04 * (manchas - 0.5);
  vec3 tela = base * luzTela * (relieve > 0.0 ? mix(1.0, luzRelieve, 0.85) : 1.0);

  // --- Relieve: la normal sale de cómo cambia la altura entre vecinos ---
  float h0 = alt(q);
  float hx = (alt(q + ivec2(1, 0)) - alt(q - ivec2(1, 0))) * 0.5;
  float hy = (alt(q + ivec2(0, 1)) - alt(q - ivec2(0, 1))) * 0.5;
  float k = ALTURA * uDpr;                     // pendiente real en píxeles CSS
  vec3 N = normalize(vec3(-hx * k, -hy * k, 1.0));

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

  // La pintura cubre la tela; la trama se asoma un poquito (más donde la pintura es delgada).
  float asoma = 1.0 - ampAsoma + ampAsoma * peso;
  if (relieve > 0.0) asoma *= mix(1.0, luzRelieve, 0.6 * (1.0 - smoothstep(0.15, 0.6, h0)));
  vec3 color = pintura.rgb * asoma * suave
             + vec3(1.0, 0.97, 0.92) * brillo * a
             + tela * (1.0 - a);
  salida = vec4(clamp(color * sombra, 0.0, 1.0), 1.0);
}`;

// Junta las capas visibles (hasta 5, de abajo hacia arriba) en una sola pasada. Cada capa va encima de lo que ya hay con la
// misma cuenta "encima" que usa el pincel al mezclar (uno, uno menos alfa): el color y la altura (que se guarda ya
// multiplicada por el alfa) se componen igual que cuando se pinta sobre una misma capa.
const FS_CAPAS = `#version 300 es
precision highp float;
uniform sampler2D uC0, uC1, uC2, uC3, uC4;   // el color de cada capa
uniform sampler2D uH0, uH1, uH2, uH3, uH4;   // la altura de cada capa
uniform float uOp[5];                        // la opacidad de cada capa (1 = tapa del todo, menos = deja ver lo de abajo)
uniform int uN;                              // cuántas capas se componen
layout(location = 0) out vec4 salidaColor;
layout(location = 1) out vec4 salidaAltura;
// Una capa a media opacidad es su color y su altura multiplicados por esa opacidad (ya van premultiplicados por el alfa).
#define CAPA(k, C, H) if (uN > k) { vec4 t = texelFetch(C, q, 0) * uOp[k]; h = texelFetch(H, q, 0).r * uOp[k] + h * (1.0 - t.a); c = t + c * (1.0 - t.a); }
void main() {
  ivec2 q = ivec2(gl_FragCoord.xy);
  vec4 c = vec4(0.0);
  float h = 0.0;
  CAPA(0, uC0, uH0)
  CAPA(1, uC1, uH1)
  CAPA(2, uC2, uH2)
  CAPA(3, uC3, uH3)
  CAPA(4, uC4, uH4)
  salidaColor = c;
  salidaAltura = vec4(h, 0.0, 0.0, 1.0);
}`;

// La cinta de pintor. Cada cinta es una recta que parte el lienzo en dos: del lado de su normal queda TAPADO, del otro
// libre. La máscara (1 = tapado) se dibuja una vez cuando cambian las cintas; las herramientas la leen y no tocan lo tapado.
// Con varias cintas, está tapado todo lo que alguna tape: lo libre es lo que queda entre ellas (4 cintas hacen una ventana).
const MAX_CINTAS = 6;
const FS_MASCARA = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform int uN;
uniform vec4 uCinta[${MAX_CINTAS}];   // x, y (píxeles, y hacia abajo): un punto de la recta; z, w: hacia el lado tapado
out vec4 salida;
void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  float m = 0.0;
  for (int i = 0; i < ${MAX_CINTAS}; i++) {
    if (i >= uN) break;
    float s = dot(p - uCinta[i].xy, uCinta[i].zw);   // distancia con signo a la recta, en píxeles
    m = max(m, smoothstep(-0.5, 0.5, s));            // borde de un píxel: sin escalones en las diagonales
  }
  salida = vec4(m, 0.0, 0.0, 1.0);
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
//  forma:    'redondo' | 'plano' | 'espatula' | 'esponja' | 'spray' | 'seco' | 'alisador' | 'borrador' | 'secador'
//  aspecto:  alto / largo de la huella (1 = círculo)
//  angulo:   giro fijo de la huella en radianes (solo el plano lo usa; el redondo es simétrico)
//  vida:     cuántos píxeles de trazo gasta la mayor parte de la carga (más grande = dura más)
//  giro:     qué tan rápido sigue las curvas (más chico = gira más rápido)
//  cadaCerda: un píxel de ancho por cerda, aproximadamente
//  nitidez:  dónde empieza a suavizarse el borde (más cerca de 1 = borde más firme)
//  espátula: la hoja va cruzada al avance (su largo es `tamano`, su grosor `tamano * aspecto`) y deja una capa gruesa y plana
//  surco:    cuánto relieve dejan las cerdas (1 normal; menos = pintura más pareja)
//  paso:     cada cuántos tamaños de pincel se pone una estampa (0.12 = 12 %)
//  sinCarga: no lleva pintura propia (borrador, secador): no gasta la carga ni usa el color
//  esponja:  poros = cuántos poros grandes caben a lo ancho de la huella (cada toque lo varía un poco); `paso` es grande
//            (un toque cada 0,7 de su tamaño) y cada toque gira y cambia de tamaño al azar
//  spray:    flujo = cuánta pintura sale en el centro por cada cuadro de 1/60 s; mientras se mantiene apretado sale
//            sin parar (aunque la mano esté quieta) y no gasta la carga del pincel; relieve casi nulo
//  borrador: fuerza = cuánta pintura quita cada estampa en el centro (0..1)
//  secador:  soplo = qué tan lejos mira cada píxel (px CSS), fuerza = cuánto se acerca al promedio en cada pasada,
//            relieve = cuánto más fuerte se alisa la altura que el color
//  seco:     pincel casi sin pintura: solo se pega en las cimas de los hilos de la tela (ver FS_PINCEL)
//  alisador: espátula de metal que baja el relieve sin mover el color. alisa = { alcance (px CSS que mira cada píxel),
//            fuerza (cuánto se acerca al grosor promedio en cada pasada), piso (relieve que siempre se deja) }
//  tamanoMin / tamanoMax: solo las herramientas que NO son variantes de tamaño de otra tienen deslizador de tamaño
//            (el fino, el redondo y el grande son el mismo pincel en tres medidas: no lo llevan)
//  huella:   qué parte del `tamano` se ve de verdad pintada (para el puntero); si falta, sale de `nitidez`
export const PINCELES = {
  fino: { nombre: 'Fino', forma: 'redondo', tamano: 9, aspecto: 1, angulo: 0, vida: 2200, giro: 1.2, cadaCerda: 2, nitidez: 0.9, surco: 0.7 },
  redondo: { nombre: 'Redondo', forma: 'redondo', tamano: 30, aspecto: 1, angulo: 0, vida: 850, giro: 0.8, cadaCerda: 3, nitidez: 0.80 },
  plano: { nombre: 'Plano', forma: 'plano', tamano: 52, aspecto: 0.3, angulo: -0.62, vida: 650, giro: 0.8, cadaCerda: 2.6, nitidez: 0.88, tamanoMin: 20, tamanoMax: 120 },
  seco: { nombre: 'Seco', forma: 'seco', tamano: 46, aspecto: 1, angulo: 0, vida: 1800, giro: 0.8, cadaCerda: 3.4, nitidez: 0.82, paso: 0.07, tamanoMin: 14, tamanoMax: 120 },
  grande: { nombre: 'Grande', forma: 'redondo', tamano: 130, aspecto: 1, angulo: 0, vida: 4200, giro: 0.8, cadaCerda: 5, nitidez: 0.84, surco: 0.55, paso: 0.08 },
  espatula: { nombre: 'Espátula', forma: 'espatula', tamano: 76, aspecto: 0.2, angulo: 0, vida: 3200, giro: 0.45, cadaCerda: 3, nitidez: 0.93, paso: 0.1, tamanoMin: 30, tamanoMax: 180 },
  alisador: { nombre: 'Alisador', forma: 'alisador', tamano: 84, aspecto: 0.17, angulo: 0, vida: 1, giro: 0.45, cadaCerda: 4, nitidez: 0.9, paso: 0.07, sinCarga: true, alisa: { alcance: 4, fuerza: 0.5, piso: 0.03 }, tamanoMin: 30, tamanoMax: 180 },
  esponja: { nombre: 'Esponja', forma: 'esponja', tamano: 58, aspecto: 1, angulo: 0, vida: 1500, giro: 0.8, cadaCerda: 4, nitidez: 0.9, paso: 0.7, poros: 5.2, huella: 0.85, tamanoMin: 24, tamanoMax: 150 },
  spray: { nombre: 'Spray', forma: 'spray', tamano: 110, aspecto: 1, angulo: 0, vida: 1, giro: 0.8, cadaCerda: 4, nitidez: 0.5, paso: 0.14, flujo: 0.055, sinGasto: true, huella: 0.8, tamanoMin: 40, tamanoMax: 260 },
  borrador: { nombre: 'Borrador', forma: 'borrador', tamano: 46, aspecto: 1, angulo: 0, vida: 1, giro: 0.8, cadaCerda: 4, nitidez: 0.55, fuerza: 0.5, sinCarga: true, tamanoMin: 10, tamanoMax: 150 },
  secador: { nombre: 'Secador', forma: 'secador', tamano: 100, aspecto: 1, angulo: 0, vida: 1, giro: 0.8, cadaCerda: 4, nitidez: 0.9, paso: 0.09, soplo: 18, fuerza: 0.55, relieve: 1.6, sinCarga: true, huella: 0.85, tamanoMin: 40, tamanoMax: 260 },
};

// Las cerdas que caben a lo largo de cada pincel (más grande, más cerdas, hasta un tope).
function cerdasDe(c) {
  return Math.min(30, Math.max(5, Math.round(c.tamano / c.cadaCerda)));
}

// Datos de una herramienta para la interfaz (el puntero y el deslizador de tamaño). Los tamaños son píxeles CSS.
export function infoHerramienta(nombre) {
  const c = PINCELES[nombre];
  if (!c) return null;
  return {
    nombre, forma: c.forma, tamano: c.tamano, aspecto: c.aspecto, angulo: c.angulo, giro: c.giro,
    huella: c.huella ?? (1 + c.nitidez) / 2,
    ajustable: !!c.tamanoMin, min: c.tamanoMin ?? c.tamano, max: c.tamanoMax ?? c.tamano, inicial: c.tamanoInicial ?? c.tamano,
  };
}

export function crearPintura(canvas, { color = '#C47A5A', pincel = 'redondo', alCambiarReserva = null, alCambiarHistorial = null, alCambiarCapas = null, alCambiarCintas = null, alModificar = null, alLienzoNuevo = null, alCambiarLienzo = null, lienzo: lienzoInicial = null, tela: telaInicial = 'lino' } = {}) {
  // Cuántas cerdas caben a lo largo de cada pincel.
  for (const c of Object.values(PINCELES)) { c.tamanoInicial ??= c.tamano; c.cerdas = cerdasDe(c); }
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
  if (!gl) throw new Error('WebGL 2 no disponible');

  // La altura necesita decimales (16 bits). Si el aparato no puede, usa 8 bits (menos fino).
  const flotante = !!gl.getExtension('EXT_color_buffer_float');
  const fmtAltura = flotante
    ? { interno: gl.R16F, formato: gl.RED, tipo: gl.HALF_FLOAT }
    : { interno: gl.R8, formato: gl.RED, tipo: gl.UNSIGNED_BYTE };
  const fmtColor = { interno: gl.RGBA8, formato: gl.RGBA, tipo: gl.UNSIGNED_BYTE };

  const progPincel = programa(gl, VS_PINCEL, FS_PINCEL);
  const progCapas = programa(gl, VS_PANTALLA, FS_CAPAS);
  const progLuz = programa(gl, VS_PANTALLA, FS_LUZ);
  const progSecador = programa(gl, VS_ZONA, FS_SECADOR);
  const progSpray = programa(gl, VS_ZONA, FS_SPRAY);
  const progAlisador = programa(gl, VS_ZONA, FS_ALISADOR);
  const progMascara = programa(gl, VS_PANTALLA, FS_MASCARA);
  const uPincel = uniformes(gl, progPincel, ['uRes', 'uBorrar', 'uDpr', 'uMascara', 'uHayCinta', 'uTela']);
  const uMascara = uniformes(gl, progMascara, ['uRes', 'uN']);
  uMascara.uCinta = gl.getUniformLocation(progMascara, 'uCinta');
  const uCapas = uniformes(gl, progCapas, ['uC0', 'uC1', 'uC2', 'uC3', 'uC4', 'uH0', 'uH1', 'uH2', 'uH3', 'uH4', 'uN']);
  uCapas.uOp = gl.getUniformLocation(progCapas, 'uOp');
  gl.useProgram(progCapas);
  for (let k = 0; k < 5; k++) { // el color de la capa k va en la unidad k y su altura en la unidad 5 + k
    gl.uniform1i(uCapas['uC' + k], k);
    gl.uniform1i(uCapas['uH' + k], 5 + k);
  }
  const uLuz = uniformes(gl, progLuz, ['uPintura', 'uAltura', 'uRes', 'uDpr', 'uTela']);
  const uSpray = uniformes(gl, progSpray, ['uRes', 'uP0', 'uP1', 'uRadio', 'uAlfa', 'uN', 'uRgb', 'uCorrS', 'uSemilla', 'uColor', 'uAltura', 'uCentro', 'uEje', 'uMedida', 'uMascara', 'uHayCinta']);
  uSpray.uKsS = gl.getUniformLocation(progSpray, 'uKsS');
  const uSecador = uniformes(gl, progSecador, ['uRes', 'uCentro', 'uEje', 'uMedida', 'uColor', 'uAltura', 'uRadio', 'uFuerza', 'uRelieve', 'uGiro', 'uMascara', 'uHayCinta']);
  const uAlisador = uniformes(gl, progAlisador, ['uRes', 'uCentro', 'uEje', 'uMedida', 'uColor', 'uAltura', 'uRadio', 'uFuerza', 'uPiso', 'uGiro', 'uMascara', 'uHayCinta']);

  // Geometría del pincel: un cuadrado instanciado.
  const vaoPincel = gl.createVertexArray();
  gl.bindVertexArray(vaoPincel);
  const bufEsquinas = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bufEsquinas);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const locEsquina = gl.getAttribLocation(progPincel, 'aEsquina');
  gl.enableVertexAttribArray(locEsquina);
  gl.vertexAttribPointer(locEsquina, 2, gl.FLOAT, false, 0, 0);
  // Cada estampa: 18 números (x, y, tamaño, opacidad, dirx, diry, carga, semilla,
  // cos, sin, aspecto, plano, cerdas, nitidez, r, g, b, surco).
  const FLOATS = 18;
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
  const locSurco = gl.getAttribLocation(progPincel, 'aSurco');
  gl.enableVertexAttribArray(locSurco);
  gl.vertexAttribPointer(locSurco, 1, gl.FLOAT, false, FLOATS * 4, 68);
  gl.vertexAttribDivisor(locSurco, 1);
  gl.bindVertexArray(null);

  // El secador dibuja un solo rectángulo por pasada (comparte las esquinas).
  const vaoZona = gl.createVertexArray();
  gl.bindVertexArray(vaoZona);
  gl.bindBuffer(gl.ARRAY_BUFFER, bufEsquinas);
  const locEsquinaE = gl.getAttribLocation(progSecador, 'aEsquina');
  gl.enableVertexAttribArray(locEsquinaE);
  gl.vertexAttribPointer(locEsquinaE, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  const vaoVacio = gl.createVertexArray();

  // Texturas (se crean de nuevo al cambiar el tamaño):
  //  - cada capa: el color (con alfa) y la altura (cuánta pintura hay en cada punto)
  //  - comp*:   las capas visibles ya juntas (solo se usa cuando se ven 2 o más capas)
  //  - luz:     la imagen ya iluminada; solo se recalcula donde se pintó
  // El lienzo tiene un tamaño propio, que NO depende de la ventana: la ventana solo decide cómo se ve (ver vista.js).
  //  ancho, alto:     píxeles de las texturas
  //  cssAncho/cssAlto: lo que mide en píxeles CSS (a zoom 1). La medida de los pinceles es en píxeles CSS.
  let ancho = 0;
  let alto = 0;
  let cssAncho = 0;
  let cssAlto = 0;
  let tela = TELAS.includes(telaInicial) ? telaInicial : 'lino'; // 'lino' | 'gruesa' | 'tabla'
  let texPintura = null; // color de la capa activa
  let texAltura = null;  // altura de la capa activa
  let texLuz = null;
  let texCompColor = null;
  let texCompAltura = null;
  //  - copia*:  copia de pintura y altura de la capa activa que lee el secador mientras escribe en la original
  let texCopiaPintura = null;
  let texCopiaAltura = null;
  let texMascara = null; // la cinta de pintor: 1 donde está tapado (ver FS_MASCARA); una textura de un solo canal
  const UNIDAD_MASCARA = 10; // la unidad de textura donde las herramientas la leen (las capas usan de la 0 a la 9)
  const fboMascara = gl.createFramebuffer();
  const fbo = gl.createFramebuffer(); // escribe en el color y la altura de la capa activa a la vez
  const fboLuz = gl.createFramebuffer();
  const fboCopia = gl.createFramebuffer();
  const fboComp = gl.createFramebuffer();
  const fboLeer = gl.createFramebuffer(); // para leer o copiar cualquier capa sin tocar la activa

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

  // Pone un color y una altura (los de una capa o de un paso del historial) en un framebuffer.
  function conectar(fb, tColor, tAltura) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tColor, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, tAltura, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  }

  function conectarPintura(tColor, tAltura) {
    conectar(fbo, tColor, tAltura);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('Framebuffer de pintura incompleto');
    }
  }

  const texNada = crearTextura(fmtColor, 1, 1); // un pixel transparente para las unidades de textura sin capa
  // ---- Capas ----
  // Hasta 5 (más pesaría demasiado en un celular: cada una guarda color y altura del tamaño de la pantalla).
  // `capas` va de abajo hacia arriba. `todas` guarda además las que el historial todavía necesita (una capa borrada
  // sigue viva mientras se pueda deshacer su borrado).
  const MAX_CAPAS = 5;
  const capas = [];
  const todas = new Set();
  let capaActiva = null;
  let idCapa = 0;
  let reloj = 0; // cada cambio de pixeles de una capa le pone una versión nueva (nunca se repite): el guardado sabe qué capas cambiaron
  let nVisibles = 0; // cuántas capas se ven, y cuál es si es una sola (con una sola, la luz la lee directo)
  let unicaVisible = null;
  let leerDirecto = false; // una sola capa visible y del todo opaca: la luz la lee tal cual, sin componer

  function crearCapa(nombre, id = ++idCapa) {
    idCapa = Math.max(idCapa, id);
    const c = { id, nombre, visible: true, opacidad: 1, version: ++reloj, w: ancho, h: alto, color: crearTextura(fmtColor, ancho, alto), altura: crearTextura(fmtAltura, ancho, alto) };
    todas.add(c);
    return c;
  }

  function borrarTexturasCapa(c) {
    gl.deleteTexture(c.color);
    gl.deleteTexture(c.altura);
    todas.delete(c);
  }

  // Una capa, con la que se pinta ahora: el framebuffer de pintura pasa a escribir en ella.
  function activar(capa) {
    capaActiva = capa;
    texPintura = capa.color;
    texAltura = capa.altura;
    conectarPintura(capa.color, capa.altura);
  }

  function nombreLibre() {
    for (let n = 1; n <= MAX_CAPAS + 1; n++) if (!capas.some((c) => c.nombre === `Capa ${n}`)) return `Capa ${n}`;
    return 'Capa';
  }

  function infoCapas() {
    return capas.map((c) => ({ id: c.id, nombre: c.nombre, visible: c.visible, opacidad: c.opacidad, activa: c === capaActiva }));
  }

  function avisarCapas() {
    alCambiarCapas?.(infoCapas(), MAX_CAPAS);
  }

  // Cuáles capas se ven (y si una sola se ve del todo, la luz la lee directo).
  function contarVisibles() {
    nVisibles = 0;
    unicaVisible = null;
    for (const c of capas) if (c.visible) { nVisibles++; unicaVisible = c; }
    leerDirecto = nVisibles === 1 && unicaVisible.opacidad >= 0.999;
  }

  // Algo de la lista de capas cambió (cuáles hay, el orden, cuáles se ven): se vuelve a componer y a iluminar todo.
  function capasCambiaron() {
    contarVisibles();
    zona = null;
    luz(0, 0, ancho, alto);
    pedirDibujo();
    avisarCapas();
  }

  // Las texturas de trabajo (la luz, las copias, la composición y la máscara de la cinta) para un lienzo de w x h píxeles.
  // Las capas y el historial no se tocan: cada una trae su propio tamaño.
  function montarTamano(w, h) {
    const nuevaLuz = crearTextura(fmtColor, w, h);
    const nuevaCopiaPintura = crearTextura(fmtColor, w, h);
    const nuevaCopiaAltura = crearTextura(fmtAltura, w, h);
    const nuevaCompColor = crearTextura(fmtColor, w, h);
    const nuevaCompAltura = crearTextura(fmtAltura, w, h);
    const nuevaMascara = crearTextura({ interno: gl.R8, formato: gl.RED, tipo: gl.UNSIGNED_BYTE }, w, h);
    for (const t of [texLuz, texCopiaPintura, texCopiaAltura, texCompColor, texCompAltura, texMascara]) if (t) gl.deleteTexture(t);
    texMascara = nuevaMascara;
    texCopiaPintura = nuevaCopiaPintura;
    texCopiaAltura = nuevaCopiaAltura;
    texCompColor = nuevaCompColor;
    texCompAltura = nuevaCompAltura;
    texLuz = nuevaLuz;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fboCopia);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texCopiaPintura, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, texCopiaAltura, 0);
    conectar(fboComp, texCompColor, texCompAltura);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fboLuz);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texLuz, 0);
    ancho = w;
    alto = h;
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = `${cssAncho}px`;
    canvas.style.height = `${cssAlto}px`;
    zona = null;
    dibujarMascara(); // las cintas están en píxeles CSS: con otro tamaño de textura se dibujan de nuevo
  }

  // Cambia el tamaño del lienzo (píxeles CSS y cuántos píxeles de textura hay por cada uno). No toca las capas: quien lo llama
  // pone las que van con este tamaño (y se ocupa de que luz() las vuelva a iluminar).
  function fijarTamanoLienzo(cssW, cssH, esc) {
    cssAncho = Math.max(1, Math.round(cssW));
    cssAlto = Math.max(1, Math.round(cssH));
    const w = Math.max(1, Math.round(cssAncho * esc));
    const h = Math.max(1, Math.round(cssAlto * esc));
    montarTamano(w, h);
  }

  // Un lienzo "ficticio" para la primera vez: pantalla completa menos el marco, salvo que main.js diga otra cosa.
  function medidaInicial() {
    if (lienzoInicial?.cssAncho > 0 && lienzoInicial?.cssAlto > 0) return lienzoInicial;
    return { cssAncho: Math.max(1, canvas.clientWidth || 800), cssAlto: Math.max(1, canvas.clientHeight || 600), escala: Math.min(window.devicePixelRatio || 1, 2) };
  }

  function arrancarLienzo() {
    const m = medidaInicial();
    fijarTamanoLienzo(m.cssAncho, m.cssAlto, m.escala ?? Math.min(window.devicePixelRatio || 1, 2));
    const primera = crearCapa('Capa 1');
    capas.push(primera);
    activar(primera);
    capasCambiaron();
  }

  // ---- Luz: solo la zona recién pintada ----
  // Estadística para pruebas: cuántos píxeles se iluminaron la última vez.
  const estadistica = { ultimaZona: 0, total: 0 };

  // Junta las capas de `lista` (de abajo hacia arriba, hasta 5; cada una con su opacidad) en el framebuffer `destino`, solo
  // dentro del rectángulo y en una sola pasada.
  function juntarCapas(destino, lista, x0, y0, x1, y1) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, destino);
    gl.viewport(0, 0, ancho, alto);
    gl.disable(gl.BLEND);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x0, alto - y1, x1 - x0, y1 - y0);
    gl.useProgram(progCapas);
    gl.bindVertexArray(vaoVacio);
    let k = 0;
    const opacidades = new Float32Array(5).fill(1);
    for (const c of lista) {
      opacidades[k] = c.opacidad;
      gl.activeTexture(gl.TEXTURE0 + k);
      gl.bindTexture(gl.TEXTURE_2D, c.color);
      gl.activeTexture(gl.TEXTURE5 + k);
      gl.bindTexture(gl.TEXTURE_2D, c.altura);
      k++;
    }
    gl.uniform1i(uCapas.uN, k); // con 0 capas queda todo vacío (solo tela)
    gl.uniform1fv(uCapas.uOp, opacidades);
    // Las unidades que sobran se llenan con una textura vacía: si quedara una vieja (la compuesta, que ahora se está
    // escribiendo), el navegador vería un bucle entre lo que se lee y lo que se escribe y no dibujaría nada.
    for (let u = k; u < 5; u++) {
      gl.activeTexture(gl.TEXTURE0 + u);
      gl.bindTexture(gl.TEXTURE_2D, texNada);
      gl.activeTexture(gl.TEXTURE5 + u);
      gl.bindTexture(gl.TEXTURE_2D, texNada);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
  }

  // Las capas visibles ya juntas en texComp*.
  function componer(x0, y0, x1, y1) {
    juntarCapas(fboComp, capas.filter((c) => c.visible), x0, y0, x1, y1);
  }

  function luz(x0, y0, x1, y1) {
    // (x0, y0)-(x1, y1) en píxeles, con y hacia abajo, como las estampas.
    x0 = Math.max(0, Math.floor(x0));
    y0 = Math.max(0, Math.floor(y0));
    x1 = Math.min(ancho, Math.ceil(x1));
    y1 = Math.min(alto, Math.ceil(y1));
    if (x1 <= x0 || y1 <= y0) return;
    estadistica.ultimaZona = (x1 - x0) * (y1 - y0);
    estadistica.total = ancho * alto;

    // Con una sola capa visible (y del todo opaca) la luz la lee directo; con 2 o más, o una a media opacidad (o ninguna),
    // lee las capas ya compuestas.
    let tColor;
    let tAltura;
    if (leerDirecto) {
      tColor = unicaVisible.color;
      tAltura = unicaVisible.altura;
    } else {
      componer(x0, y0, x1, y1);
      tColor = texCompColor;
      tAltura = texCompAltura;
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, fboLuz);
    gl.viewport(0, 0, ancho, alto);
    gl.disable(gl.BLEND);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x0, alto - y1, x1 - x0, y1 - y0); // en WebGL la y cuenta desde abajo
    gl.useProgram(progLuz);
    gl.bindVertexArray(vaoVacio);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tColor);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, tAltura);
    gl.uniform1i(uLuz.uPintura, 0);
    gl.uniform1i(uLuz.uAltura, 1);
    gl.uniform2f(uLuz.uRes, ancho, alto);
    gl.uniform1f(uLuz.uDpr, dpr());
    gl.uniform1i(uLuz.uTela, TELAS.indexOf(tela));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
  }

  // ---- Pincel ----
  let rgb = hexARgb(color); // color con el que está cargado el pincel (viene de la paleta)
  let reserva = 1; // cuánta pintura le queda al pincel: 1 recién cargado, 0 casi seco
  const trazos = new Map(); // id -> estado del trazo
  let estampas = []; // lista plana, FLOATS números por estampa
  let tandaBorra = false; // la tanda de estampas pendientes es del borrador
  // Zona tocada desde la última luz (píxeles, y hacia abajo).
  let zona = null;
  let pincelActual = PINCELES[pincel] ?? PINCELES.redondo;
  let herramientaActual = PINCELES[pincel] ? pincel : 'redondo';

  function dpr() {
    return ancho / cssAncho;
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
    const q = pasoActual?.rect;
    if (q) { // lo mismo que la luz, pero para el historial: todo lo que este trazo tocó
      q.x0 = Math.min(q.x0, x - r);
      q.y0 = Math.min(q.y0, y - r);
      q.x1 = Math.max(q.x1, x + r);
      q.y1 = Math.max(q.y1, y + r);
    }
    if (!zona) zona = { x0: x - r, y0: y - r, x1: x + r, y1: y + r };
    else {
      zona.x0 = Math.min(zona.x0, x - r);
      zona.y0 = Math.min(zona.y0, y - r);
      zona.x1 = Math.max(zona.x1, x + r);
      zona.y1 = Math.max(zona.y1, y + r);
    }
  }

  // escala: 1 = estampa normal; menos = un soplo más suave (el secador quieto en un lugar).
  function estampar(x, y, p, t, recorrido, escala = 1) {
    const d = dpr();
    const c = t.pincel;
    const tam = tamanoPara(c, p);
    if (c.forma === 'secador') {
      soplar(x * d, y * d, tam, p, t, escala);
      return;
    }
    if (c.forma === 'alisador') {
      alisar(x * d, y * d, tam, t);
      return;
    }
    const borra = c.forma === 'borrador';
    // El borrador y los pinceles van en tandas distintas (mezclan distinto en la GPU).
    if (estampas.length && borra !== tandaBorra) volcarEstampas();
    tandaBorra = borra;
    // La hoja de la espátula va cruzada al avance: su largo es perpendicular a la dirección del trazo.
    const espatula = c.forma === 'espatula';
    const esponja = c.forma === 'esponja';
    const seco = c.forma === 'seco';
    let giro = c.forma === 'plano' ? c.angulo : 0;
    let tamEstampa = tam;
    let semilla = t.semilla;
    let cerdas = c.cerdas;
    if (esponja) { // cada toque es distinto: gira, cambia de tamaño y de reparto de poros
      giro = Math.random() * Math.PI * 2;
      tamEstampa = tam * (0.88 + 0.24 * Math.random());
      semilla = Math.random() * 100;
      cerdas = c.poros * (0.85 + 0.3 * Math.random());
    }
    estampas.push(
      x * d, y * d, tamEstampa, borra ? c.fuerza * (0.55 + 0.45 * p) : 1,
      t.dx, t.dy, borra ? 1 : cargaPara(c, t, recorrido, p), semilla,
      espatula ? -t.dy : Math.cos(giro), espatula ? t.dx : Math.sin(giro), c.aspecto, espatula ? 2 : esponja ? 3 : seco ? 4 : c.forma === 'plano' ? 1 : 0,
      cerdas, c.nitidez,
      t.rgb[0], t.rgb[1], t.rgb[2],
      c.surco ?? 1,
    );
    marcarZona(x * d, y * d, tamEstampa * 0.5);
  }

  // Copia la zona (un cuadrado de radio r) de la capa activa a texCopia*, para leer de ella mientras se escribe en el cuadro.
  function copiarZona(x, y, r) {
    return copiarRect(x - r, y - r, x + r, y + r);
  }

  // Lo mismo con un rectángulo cualquiera (píxeles, y hacia abajo): lo usa el spray, que trabaja sobre el camino de un cuadro.
  function copiarRect(rx0, ry0, rx1, ry1) {
    const x0 = Math.max(0, Math.floor(rx0));
    const x1 = Math.min(ancho, Math.ceil(rx1));
    const y0 = Math.max(0, Math.floor(ry0));
    const y1 = Math.min(alto, Math.ceil(ry1));
    if (x1 <= x0 || y1 <= y0) return false;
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
    return true;
  }

  // Secador (actúa solo en la capa activa): promedia los colores de alrededor (mezcla espectral) y alisa la altura. Una pasada por estampa.
  function soplar(x, y, tam, p, t, escala) {
    if (estampas.length) volcarEstampas();
    const d = dpr();
    const c = t.pincel;
    const radio = tam * 0.5;
    const alcance = c.soplo * d;
    if (!copiarZona(x, y, radio + alcance + 3)) return;
    t.ultimoSoplo = performance.now();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, ancho, alto);
    gl.useProgram(progSecador);
    gl.bindVertexArray(vaoZona);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texCopiaPintura);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texCopiaAltura);
    gl.uniform1i(uSecador.uColor, 0);
    gl.uniform1i(uSecador.uAltura, 1);
    gl.uniform2f(uSecador.uRes, ancho, alto);
    gl.uniform2f(uSecador.uCentro, x, y);
    gl.uniform2f(uSecador.uEje, 1, 0);
    gl.uniform2f(uSecador.uMedida, radio, radio);
    gl.uniform1f(uSecador.uRadio, alcance * (0.75 + 0.25 * p));
    gl.uniform1f(uSecador.uFuerza, c.fuerza * escala * (0.6 + 0.4 * p));
    gl.uniform1f(uSecador.uRelieve, c.relieve);
    gl.uniform1f(uSecador.uGiro, Math.random() * 6.2832);
    usarMascara(uSecador);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    marcarZona(x, y, radio + alcance);
  }

  // Espátula de alisado: la hoja va cruzada al avance (como la espátula de pintura) y en cada estampa baja un poco el
  // relieve de la pintura que toca. No mueve ni quita color: solo se dibuja en la textura de altura. Actúa en la capa activa.
  function alisar(x, y, tam, t) {
    if (estampas.length) volcarEstampas();
    const d = dpr();
    const c = t.pincel;
    const medioLargo = tam * 0.5;
    const medioAlto = tam * c.aspecto * 0.5;
    const alcance = c.alisa.alcance * d;
    const r = Math.hypot(medioLargo, medioAlto) + alcance + 3;
    if (!copiarZona(x, y, r)) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, ancho, alto);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.useProgram(progAlisador);
    gl.bindVertexArray(vaoZona);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texCopiaPintura);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texCopiaAltura);
    gl.uniform1i(uAlisador.uColor, 0);
    gl.uniform1i(uAlisador.uAltura, 1);
    gl.uniform2f(uAlisador.uRes, ancho, alto);
    gl.uniform2f(uAlisador.uCentro, x, y);
    gl.uniform2f(uAlisador.uEje, -t.dy, t.dx);
    gl.uniform2f(uAlisador.uMedida, medioLargo, medioAlto);
    gl.uniform1f(uAlisador.uRadio, alcance);
    gl.uniform1f(uAlisador.uFuerza, c.alisa.fuerza);
    gl.uniform1f(uAlisador.uPiso, c.alisa.piso);
    gl.uniform1f(uAlisador.uGiro, Math.random() * 6.2832);
    usarMascara(uAlisador);
    gl.drawBuffers([gl.NONE, gl.COLOR_ATTACHMENT1]); // solo la altura: el color queda exactamente como estaba
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    marcarZona(x, y, r);
  }

  // Mientras el secador está apoyado en un lugar sigue soplando, un poco más suave (como uno de verdad).
  let bucleSoplo = 0;
  function pedirSoplo() {
    if (!bucleSoplo) bucleSoplo = requestAnimationFrame(soploQuieto);
  }
  function soploQuieto(ahora) {
    bucleSoplo = 0;
    let hay = false;
    for (const t of trazos.values()) {
      if (t.pincel.forma !== 'secador') continue;
      hay = true;
      if (ahora - t.ultimoSoplo > 90) {
        estampar(t.x, t.y, t.p, t, 0, 0.5);
        pedirDibujo();
      }
    }
    if (hay) pedirSoplo();
  }

  // Spray: mientras se mantiene apretado sale pintura sin parar, aunque la mano esté quieta. Cada ~25 ms suelta la dosis
  // que le toca por el tiempo que pasó (así no cambia con los cuadros por segundo) y la reparte a lo largo del camino
  // recorrido desde la vez anterior: quieto se acumula en un punto; moviéndose deja una nube más tenue. Es una sola
  // pasada de GPU por vez (ver spray.js). No va en cada cuadro de pantalla a propósito: la nube se acumula por tiempo y
  // se ve igual, y así la GPU y la pantalla trabajan la mitad (medido en el emulador: de 60 a 80 % de cuadros lentos a 5 %).
  const INTERVALO_SPRAY = 25; // ms: la nube se renueva unas 30 a 40 veces por segundo, no en cada cuadro
  function pulverizar(t, final = false) {
    const ahora = performance.now();
    const dt = Math.min(100, ahora - t.ultimaPuff);
    if (dt < (final ? 1 : INTERVALO_SPRAY)) return false;
    t.ultimaPuff = ahora;
    t.tiempo += dt;
    const c = t.pincel;
    const d = dpr();
    const radio = tamanoPara(c, t.p) * 0.5;
    const x0 = t.px * d;
    const y0 = t.py * d;
    const x1 = t.x * d;
    const y1 = t.y * d;
    const largo = Math.hypot(x1 - x0, y1 - y0);
    const dosis = 1 - Math.pow(1 - c.flujo, dt / 16.7); // lo que sale en el centro durante este cuadro
    const n = Math.max(1, Math.min(40, Math.ceil(largo / Math.max(1, radio * 2 * c.paso))));
    const alfa = (1 - Math.pow(1 - dosis, 1 / n)) * (0.55 + 0.45 * t.p);
    t.px = t.x;
    t.py = t.y;
    if (estampas.length) volcarEstampas();
    // El rectángulo que se dibuja va girado hacia donde va la boquilla: sus esquinas llegan hasta radio * raíz de 2 del
    // camino. La copia debe cubrirlo entero, si no esas esquinas leerían una copia vieja de otro lugar y la pegarían.
    const margen = 2;
    const hueco = radio * 1.5 + margen;
    if (!copiarRect(Math.min(x0, x1) - hueco, Math.min(y0, y1) - hueco, Math.max(x0, x1) + hueco, Math.max(y0, y1) + hueco)) return false;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, ancho, alto);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.useProgram(progSpray);
    gl.bindVertexArray(vaoZona);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texCopiaPintura);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texCopiaAltura);
    gl.uniform1i(uSpray.uColor, 0);
    gl.uniform1i(uSpray.uAltura, 1);
    gl.uniform2f(uSpray.uRes, ancho, alto);
    gl.uniform2f(uSpray.uP0, x0, y0);
    gl.uniform2f(uSpray.uP1, x1, y1);
    gl.uniform1f(uSpray.uRadio, radio);
    gl.uniform1f(uSpray.uAlfa, alfa);
    gl.uniform1i(uSpray.uN, n);
    gl.uniform3f(uSpray.uRgb, t.rgb[0], t.rgb[1], t.rgb[2]);
    if (!t.espectro) { // el color del trazo no cambia: su espectro se calcula una sola vez
      const l = sRGBaLineal(t.rgb);
      const ks = curvaKS(l);
      const vuelta = linealDeKS(ks);
      t.espectro = { ks, corr: [l[0] - vuelta[0], l[1] - vuelta[1], l[2] - vuelta[2]] };
    }
    gl.uniform1fv(uSpray.uKsS, t.espectro.ks);
    gl.uniform3f(uSpray.uCorrS, ...t.espectro.corr);
    gl.uniform1f(uSpray.uSemilla, Math.random() * 100);
    usarMascara(uSpray);
    // El rectángulo que cubre el camino (girado hacia donde va la boquilla) más el radio de la nube.
    const ex = largo > 0.01 ? (x1 - x0) / largo : 1;
    const ey = largo > 0.01 ? (y1 - y0) / largo : 0;
    gl.uniform2f(uSpray.uCentro, (x0 + x1) / 2, (y0 + y1) / 2);
    gl.uniform2f(uSpray.uEje, ex, ey);
    gl.uniform2f(uSpray.uMedida, largo / 2 + radio + margen, radio + margen);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    marcarZona(x0, y0, radio);
    marcarZona(x1, y1, radio);
    return true;
  }

  let bucleSpray = 0;
  function pedirSpray() {
    if (!bucleSpray) bucleSpray = requestAnimationFrame(rociar);
  }
  function rociar() {
    bucleSpray = 0;
    let hay = false;
    let hubo = false;
    for (const t of trazos.values()) {
      if (t.pincel.forma !== 'spray') continue;
      hay = true;
      if (pulverizar(t)) hubo = true;
    }
    if (hay) {
      if (hubo) pedirDibujo();
      pedirSpray();
    }
  }

  function empezarTrazo(id, pt) {
    // La primera estampa espera a saber hacia dónde va el trazo (para orientar las cerdas).
    trazos.set(id, {
      x: pt.x, y: pt.y, p: pt.p, resto: 0, recorrido: 0, pincel: pincelActual, rgb, reserva0: reserva, recorridoPintado: 0,
      dx: 1, dy: 0, conDireccion: false, semilla: Math.random() * 100, ultimoSoplo: performance.now(),
      px: pt.x, py: pt.y, ultimaPuff: performance.now(), tiempo: 0,
    });
    if (pincelActual.forma === 'secador') pedirSoplo();
    if (pincelActual.forma === 'spray') pedirSpray();
  }

  function seguirTrazo(id, pt) {
    const t = trazos.get(id);
    if (!t) return;
    const c = t.pincel;
    const dx = pt.x - t.x;
    const dy = pt.y - t.y;
    const dist = Math.hypot(dx, dy);
    if (dist === 0) return;
    if (c.forma === 'spray') { // la pintura sale en el bucle del spray (ver pulverizar): aquí solo se anota hacia dónde va la mano
      t.x = pt.x;
      t.y = pt.y;
      t.p = pt.p;
      t.recorrido += dist;
      return;
    }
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
    const paso = Math.max(0.6, c.tamano * (c.paso ?? 0.12));
    let recorrido = paso - t.resto;
    while (recorrido <= dist) {
      const k = recorrido / dist;
      estampar(t.x + dx * k, t.y + dy * k, t.p + (pt.p - t.p) * k, t, t.recorrido + recorrido);
      recorrido += paso;
    }
    t.resto = dist - (recorrido - paso);
    t.recorrido += dist;
    if (!c.sinCarga && !c.sinGasto) gastarReserva(t);
    t.x = pt.x;
    t.y = pt.y;
    t.p = pt.p;
    pedirDibujo();
  }

  // La reserva baja mientras pintas (el borrador y el secador no gastan: no llevan pintura).
  function gastarReserva(t) {
    const nueva = 1 - gastadaPara(t.pincel, t, t.recorrido);
    if (Math.abs(nueva - reserva) > 0.004) {
      reserva = nueva;
      alCambiarReserva?.(reserva);
    }
  }

  function terminarTrazo(id) {
    const t = trazos.get(id);
    if (t && t.pincel.forma === 'spray') { // lo último que salió hasta donde soltaste; un toque rapidísimo deja al menos 60 ms de soplo
      pulverizar(t, true);
      if (t.tiempo < 60) { t.ultimaPuff = performance.now() - (60 - t.tiempo); pulverizar(t, true); }
      pedirDibujo();
    }
    // Un toque sin movimiento deja una mancha (el secador solo no deja nada: solo mezcla; el spray ya soltó lo suyo).
    else if (t && !t.conDireccion && t.pincel.forma !== 'secador') {
      estampar(t.x, t.y, t.p, t, 0);
      pedirDibujo();
    }
    trazos.delete(id);
    if (t) alModificar?.();
  }

  // Descarta un trazo que apenas empezó (por ejemplo, cuando entra un segundo dedo para hacer zoom): la capa vuelve a como estaba
  // antes de ese trazo y el trazo no queda en el historial. Devuelve true si había un trazo.
  function cancelarTrazo(id) {
    const t = trazos.get(id);
    if (!t) return false;
    trazos.delete(id);
    estampas = [];
    const paso = pasoActual;
    if (!trazos.size && paso && pilaDeshacer[pilaDeshacer.length - 1] === paso) {
      pilaDeshacer.pop();
      ponerCapa(paso.capa, paso);
      borrarPaso(paso);
      pasoActual = null;
      avisarHistorial();
    }
    return true;
  }

  function volcarEstampas() {
    if (!estampas.length) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, ancho, alto);
    gl.disable(gl.SCISSOR_TEST);
    gl.enable(gl.BLEND);
    // Pincel: pone color encima. Borrador: deja pasar solo lo que no borra (cero + destino × (1 - alfa)).
    if (tandaBorra) gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
    else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(progPincel);
    gl.uniform2f(uPincel.uRes, ancho, alto);
    gl.uniform1f(uPincel.uBorrar, tandaBorra ? 1 : 0);
    gl.uniform1f(uPincel.uDpr, dpr());
    gl.uniform1i(uPincel.uTela, TELAS.indexOf(tela));
    usarMascara(uPincel);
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
    if (PINCELES[nombre]) { // los trazos ya empezados siguen con el suyo
      pincelActual = PINCELES[nombre];
      herramientaActual = nombre;
    } else if (nombre === 'cuentagotas' || nombre === 'cinta') { // no son pinceles: no pintan (ver tomarColor y ponerCinta)
      herramientaActual = nombre;
    }
  }

  // Cambia el tamaño de una herramienta (píxeles CSS). Solo las que no son variantes de tamaño de otra lo permiten.
  // Devuelve el tamaño que quedó, o null si esa herramienta no tiene tamaño ajustable.
  function fijarTamano(nombre, px) {
    const c = PINCELES[nombre];
    if (!c?.tamanoMin || !Number.isFinite(px)) return null;
    c.tamano = Math.round(Math.max(c.tamanoMin, Math.min(c.tamanoMax, px)));
    c.cerdas = cerdasDe(c);
    return c.tamano;
  }

  // ---- Cinta de pintor ----
  // Cada cinta es una recta (en píxeles CSS del lienzo) que parte el lienzo en dos: del lado al que apunta su normal (nx, ny)
  // queda todo tapado; del otro, libre. Tapado = no se pinta, no se borra, no se mezcla, no se alisa. Los trazos que pasan
  // por encima se cortan en una línea recta limpia, justo donde se puso la cinta. Quitarla deja la pintura como quedó.
  // Entran al historial (deshacer y rehacer) y se guardan con el cuadro.
  const ANCHO_CINTA = 16; // lo que se dibuja de ancha (pegada al lado tapado) y lo que mide para tocarla
  let cintas = [];

  const copiaCintas = (lista = cintas) => lista.map((c) => ({ x: c.x, y: c.y, nx: c.nx, ny: c.ny }));

  function cintaValida(c) {
    return c && [c.x, c.y, c.nx, c.ny].every(Number.isFinite) && Math.abs(Math.hypot(c.nx, c.ny) - 1) < 0.01;
  }

  // Dibuja la máscara (una pasada de pantalla completa; son pocas rectas).
  function dibujarMascara() {
    if (!texMascara) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fboMascara);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texMascara, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
    gl.viewport(0, 0, ancho, alto);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.useProgram(progMascara);
    gl.bindVertexArray(vaoVacio);
    const d = dpr();
    const datos = new Float32Array(MAX_CINTAS * 4);
    cintas.forEach((c, i) => datos.set([c.x * d, c.y * d, c.nx, c.ny], i * 4));
    gl.uniform2f(uMascara.uRes, ancho, alto);
    gl.uniform1i(uMascara.uN, cintas.length);
    gl.uniform4fv(uMascara.uCinta, datos);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // La máscara en su unidad de textura, para la herramienta que está por dibujar con el programa `u`.
  function usarMascara(u) {
    gl.activeTexture(gl.TEXTURE0 + UNIDAD_MASCARA);
    gl.bindTexture(gl.TEXTURE_2D, texMascara);
    gl.uniform1i(u.uMascara, UNIDAD_MASCARA);
    gl.uniform1f(u.uHayCinta, cintas.length ? 1 : 0);
  }

  function aplicarCintas(lista) {
    cintas = copiaCintas(lista.filter(cintaValida)).slice(0, MAX_CINTAS);
    dibujarMascara();
    alCambiarCintas?.(copiaCintas(), MAX_CINTAS);
  }

  // Un cambio en las cintas es un paso del historial (sin pixeles: solo guarda cómo estaban y cómo quedaron).
  function pasoCinta(antes, despues) {
    return {
      id: ++idPaso, tipo: 'capas', cinta: true, refs: [], antes: copiaCintas(antes), despues: copiaCintas(despues),
      deshacer() { aplicarCintas(this.antes); },
      rehacer() { aplicarCintas(this.despues); },
    };
  }

  function cambiarCintas(nuevas) {
    volcarEstampas();
    const antes = copiaCintas();
    aplicarCintas(nuevas);
    pasoActual = null;
    empujarPaso(pasoCinta(antes, cintas));
    alModificar?.();
  }

  // Tiende una cinta por la recta que pasa por los dos puntos. Tapa el lado derecho de ir de (x0, y0) a (x1, y1) (de
  // izquierda a derecha se tapa lo de abajo). Devuelve el número de la cinta, 'corta' (muy corta para saber hacia dónde va)
  // o 'llena' (ya hay el máximo).
  function ponerCinta(x0, y0, x1, y1) {
    const largo = Math.hypot(x1 - x0, y1 - y0);
    if (largo < 12) return 'corta';
    if (cintas.length >= MAX_CINTAS) return 'llena';
    const dx = (x1 - x0) / largo;
    const dy = (y1 - y0) / largo;
    cambiarCintas([...cintas, { x: x0, y: y0, nx: -dy, ny: dx }]);
    return cintas.length - 1;
  }

  function quitarCinta(i) {
    if (!(i >= 0 && i < cintas.length)) return false;
    cambiarCintas(cintas.filter((_, j) => j !== i));
    return true;
  }

  function quitarCintas() {
    if (!cintas.length) return false;
    cambiarCintas([]);
    return true;
  }

  // Cambia el lado que tapa una cinta.
  function voltearCinta(i) {
    if (!(i >= 0 && i < cintas.length)) return false;
    cambiarCintas(cintas.map((c, j) => (j === i ? { ...c, nx: -c.nx, ny: -c.ny } : c)));
    return true;
  }

  // La cinta que se toca en (x, y) (píxeles CSS): la que tiene ahí su tira. -1 si ninguna. holgura = lo que se perdona.
  function cintaCerca(x, y, holgura = 6) {
    let mejor = -1;
    let dist = Infinity;
    cintas.forEach((c, i) => {
      const s = (x - c.x) * c.nx + (y - c.y) * c.ny; // dónde cae: 0 = el borde libre, hasta ANCHO_CINTA = el otro borde de la tira
      const lejos = Math.abs(s - ANCHO_CINTA / 2) - ANCHO_CINTA / 2;
      if (lejos <= holgura && lejos < dist) { mejor = i; dist = lejos; }
    });
    return mejor;
  }


  // ---- Deshacer y rehacer ----
  // Antes de cada trazo se guarda una copia (color + altura) de la capa en la que se pinta, en la GPU. Deshacer vuelve esa
  // capa a su copia y guarda el estado actual para poder rehacer. Se guardan pocos pasos para no gastar la memoria de un celular.
  // Agregar o borrar una capa y "Lienzo nuevo" también son pasos (no copian pixeles: solo guardan las capas). Ocultar,
  // ordenar y elegir la capa donde se pinta no entran en el historial: se deshacen con el mismo botón de la mesa.
  const fboPaso = gl.createFramebuffer();
  const fboAux = gl.createFramebuffer();
  const MEMORIA_HISTORIAL = 120e6; // bytes de GPU para el historial (color 4 B + altura 2 B por píxel)
  const pilaDeshacer = [];
  const pilaRehacer = [];
  // Un paso de pintura sabe qué rectángulo (en píxeles, y hacia abajo) cambió su trazo: con eso el historial se puede
  // guardar en el navegador sin copiar el cuadro entero por cada paso. rect = null significa "no se sabe" (p. ej. cambió
  // el tamaño de la ventana).
  //   { tipo: 'pintura', capa, rect, color, altura, w, h }   la capa tal como estaba antes del trazo
  //   { tipo: 'capas', refs, deshacer(), rehacer() }          un cambio en la lista de capas; refs = las capas que usa
  let idPaso = 0;
  let pasoActual = null; // el paso del trazo en marcha: aquí se va sumando lo que se pinta

  function pasosMaximos() {
    // Cada capa de más cuesta lo que un paso: más capas, menos pasos (nunca menos de 6).
    const base = Math.floor(MEMORIA_HISTORIAL / (ancho * alto * 6));
    return Math.max(6, Math.min(30, base - (capas.length - 1)));
  }

  function avisarHistorial() {
    alCambiarHistorial?.({ puedeDeshacer: pilaDeshacer.length > 0, puedeRehacer: pilaRehacer.length > 0 });
  }

  function nuevoPaso(capa) {
    return { id: ++idPaso, tipo: 'pintura', capa, rect: null, color: crearTextura(fmtColor, ancho, alto), altura: crearTextura(fmtAltura, ancho, alto), w: ancho, h: alto };
  }

  // ¿Alguien más necesita esta capa? (la lista de capas o algún paso del historial)
  function capaEnUso(capa) {
    if (capas.includes(capa)) return true;
    const usa = (p) => p.capa === capa || p.refs?.includes(capa);
    return pilaDeshacer.some(usa) || pilaRehacer.some(usa);
  }

  // Un paso sale del historial: se libera lo suyo y las capas que ya nadie necesita.
  function borrarPaso(paso) {
    if (paso.tipo === 'pintura') {
      gl.deleteTexture(paso.color);
      gl.deleteTexture(paso.altura);
      if (!capaEnUso(paso.capa)) borrarTexturasCapa(paso.capa);
    } else {
      paso.liberar?.(); // lo que el paso guardara aparte (por ejemplo la copia de la capa de abajo al unir dos capas)
      for (const c of paso.refs) if (!capaEnUso(c)) borrarTexturasCapa(c);
    }
  }

  // Copia color y altura entre dos framebuffers del mismo tamaño (una pasada por textura).
  function copiarEntre(origen, destino, w, h) {
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, origen);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, destino);
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.readBuffer(gl.COLOR_ATTACHMENT1);
    gl.drawBuffers([gl.NONE, gl.COLOR_ATTACHMENT1]);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    // Los framebuffers recuerdan sus salidas: se dejan como las usa el resto del programa.
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, destino);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, origen);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  }

  function conectarPaso(paso) {
    conectar(fboPaso, paso.color, paso.altura);
  }

  // Una copia de la capa tal como está ahora (rect: lo que cambió el paso al que pertenece).
  function copiaDeCapa(capa, rect = null) {
    volcarEstampas(); // lo que el pincel aún no escribió entra en la copia
    const paso = nuevoPaso(capa);
    paso.rect = rect ? { ...rect } : null;
    conectar(fboLeer, capa.color, capa.altura);
    conectarPaso(paso);
    copiarEntre(fboLeer, fboPaso, ancho, alto);
    return paso;
  }

  // Devuelve la capa a lo que guarda el paso.
  // Los pixeles de la capa vuelven a ser los de la copia (sin volver a iluminar: quien lo llama lo hace).
  function restaurarPixeles(capa, paso) {
    conectarPaso(paso);
    conectar(fboLeer, capa.color, capa.altura);
    copiarEntre(fboPaso, fboLeer, ancho, alto);
    capa.version = ++reloj;
  }

  function ponerCapa(capa, paso) {
    restaurarPixeles(capa, paso);
    zona = null;
    luz(0, 0, ancho, alto);
    pedirDibujo();
  }

  // Un paso nuevo entra al historial: lo que se podía rehacer ya no vale, y si hay demasiados se va el más viejo.
  function empujarPaso(paso) {
    pilaDeshacer.push(paso);
    while (pilaDeshacer.length > pasosMaximos()) borrarPaso(pilaDeshacer.shift());
    for (const p of pilaRehacer.splice(0)) borrarPaso(p);
    avisarHistorial();
  }

  // Se llama justo antes de cambiar la capa activa (un trazo nuevo).
  function guardarPaso() {
    const paso = copiaDeCapa(capaActiva, { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }); // aún no cambió nada
    pasoActual = paso;
    capaActiva.version = ++reloj;
    empujarPaso(paso);
  }

  function deshacer() {
    if (!pilaDeshacer.length) return false;
    const paso = pilaDeshacer.pop();
    if (paso.tipo === 'pintura') {
      const capa = paso.capa;
      if (capas.includes(capa)) {
        pilaRehacer.push(copiaDeCapa(capa, paso.rect)); // lo que cambia entre antes y después cae en el mismo rectángulo
        ponerCapa(capa, paso);
      }
      borrarPaso(paso);
    } else {
      pasoActual = null;
      paso.deshacer();
      pilaRehacer.push(paso);
    }
    avisarHistorial();
    alModificar?.();
    return true;
  }

  function rehacer() {
    if (!pilaRehacer.length) return false;
    const paso = pilaRehacer.pop();
    if (paso.tipo === 'pintura') {
      const capa = paso.capa;
      if (capas.includes(capa)) {
        pilaDeshacer.push(copiaDeCapa(capa, paso.rect));
        ponerCapa(capa, paso);
      }
      borrarPaso(paso);
    } else {
      pasoActual = null;
      paso.rehacer();
      pilaDeshacer.push(paso);
    }
    avisarHistorial();
    alModificar?.();
    return true;
  }

  // ---- Operaciones sobre la lista de capas ----

  function sacarCapa(capa) {
    const i = capas.indexOf(capa);
    if (i >= 0) capas.splice(i, 1);
    return i;
  }
  function ponerEnLista(capa, indice) {
    if (!capas.includes(capa)) capas.splice(Math.max(0, Math.min(indice, capas.length)), 0, capa);
  }
  // Cualquier cambio de la lista termina igual: se avisa, se vuelve a componer y el guardado automático lo anota.
  function terminarCambioDeCapas(paso) {
    pasoActual = null;
    if (paso) empujarPaso(paso);
    capasCambiaron();
    alModificar?.();
  }

  // El paso de "capa agregada". Es el único paso de capas que sobrevive a recargar la página (no necesita guardar pixeles:
  // la capa ya está en la lista y deshacerlo solo la saca). Por eso guarda quién es (`agregada`), dónde quedó y sobre cuál se pintaba.
  function pasoAgregar(capa, indice, antes) {
    return {
      id: ++idPaso, tipo: 'capas', refs: [capa, antes], agregada: capa, indice, antes,
      deshacer() { sacarCapa(capa); activar(capas.includes(antes) ? antes : capas[capas.length - 1]); capasCambiaron(); },
      rehacer() { ponerEnLista(capa, indice); activar(capa); capasCambiaron(); },
    };
  }

  // Una capa vacía justo encima de la activa, y pasa a ser la activa.
  function agregarCapa() {
    if (capas.length >= MAX_CAPAS) return false;
    volcarEstampas();
    const antes = capaActiva;
    const capa = crearCapa(nombreLibre());
    const indice = capas.indexOf(antes) + 1;
    ponerEnLista(capa, indice);
    activar(capa);
    terminarCambioDeCapas(pasoAgregar(capa, indice, antes));
    return true;
  }

  // Borra la capa activa con todo lo que tiene (se puede deshacer). Siempre queda al menos una.
  function borrarCapa() {
    if (capas.length <= 1) return false;
    volcarEstampas();
    const capa = capaActiva;
    const indice = sacarCapa(capa);
    const siguiente = capas[Math.max(0, indice - 1)]; // pasa a ser la activa la de abajo (o la primera)
    activar(siguiente);
    terminarCambioDeCapas({
      id: ++idPaso, tipo: 'capas', refs: [capa, siguiente],
      deshacer() { ponerEnLista(capa, indice); activar(capa); capasCambiaron(); },
      rehacer() { sacarCapa(capa); activar(capas.includes(siguiente) ? siguiente : capas[0]); capasCambiaron(); },
    });
    return true;
  }

  // Elige en qué capa se pinta.
  function activarCapa(id) {
    const capa = capas.find((c) => c.id === id);
    if (!capa || capa === capaActiva) return false;
    volcarEstampas();
    activar(capa);
    avisarCapas();
    alModificar?.();
    return true;
  }

  function fijarVisible(id, visible) {
    const capa = capas.find((c) => c.id === id);
    if (!capa || capa.visible === visible) return false;
    volcarEstampas();
    capa.visible = visible; // los pixeles no cambian: lo ya guardado de esta capa sigue valiendo
    capasCambiaron();
    alModificar?.();
    return true;
  }

  // Sube (delta = 1) o baja (delta = -1) una capa en el orden. Arriba tapa a las de abajo.
  function moverCapa(id, delta) {
    const i = capas.findIndex((c) => c.id === id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= capas.length) return false;
    volcarEstampas();
    [capas[i], capas[j]] = [capas[j], capas[i]];
    capasCambiaron();
    alModificar?.();
    return true;
  }

  // ---- Transparencia de cada capa ----
  // La opacidad (de 0 a 1) se aplica al juntar las capas: el color y la altura de la capa se multiplican por ella. Mientras
  // se mueve el control (`final: false`) solo se ve el cambio; al soltarlo (`final: true`) entra UN paso al historial con
  // cómo estaba antes de empezar y cómo quedó.
  const opacidadInicio = new Map(); // capa -> cómo estaba al empezar a mover el control

  function pasoOpacidad(capa, antes, despues) {
    return {
      id: ++idPaso, tipo: 'capas', opacidad: true, capaOp: capa, refs: [capa], antes, despues,
      deshacer() { capa.opacidad = antes; capasCambiaron(); },
      rehacer() { capa.opacidad = despues; capasCambiaron(); },
    };
  }

  function fijarOpacidad(id, valor, { final = false } = {}) {
    const capa = capas.find((c) => c.id === id);
    if (!capa || !Number.isFinite(valor)) return false;
    const v = Math.round(Math.max(0, Math.min(1, valor)) * 100) / 100;
    if (!opacidadInicio.has(capa)) opacidadInicio.set(capa, capa.opacidad);
    if (v !== capa.opacidad) {
      volcarEstampas();
      capa.opacidad = v;
      contarVisibles();
      zona = { x0: 0, y0: 0, x1: ancho, y1: alto }; // se ilumina una vez por cuadro de pantalla, aunque el control mande más
      pedirDibujo();
      avisarCapas();
    }
    if (final) {
      const antes = opacidadInicio.get(capa);
      opacidadInicio.delete(capa);
      if (antes !== capa.opacidad) {
        pasoActual = null;
        empujarPaso(pasoOpacidad(capa, antes, capa.opacidad));
        alModificar?.();
      }
    }
    return true;
  }

  // ---- Unir con la de abajo ----
  // La capa elegida y la que tiene debajo pasan a ser UNA sola (la de abajo, con su nombre), con cada una tal como se veía:
  // las dos opacidades quedan "horneadas" en los pixeles y la capa nueva es opaca. Para deshacerlo, el paso guarda una copia de la
  // capa de abajo y la de arriba (que sigue viva mientras el paso esté en el historial).
  function fusionar(abajo, arriba) {
    volcarEstampas();
    conectar(fboCopia, texCopiaPintura, texCopiaAltura); // (las copias del secador y del spray recuerdan otras salidas)
    juntarCapas(fboCopia, [abajo, arriba], 0, 0, ancho, alto);
    conectar(fboLeer, abajo.color, abajo.altura);
    copiarEntre(fboCopia, fboLeer, ancho, alto);
    abajo.opacidad = 1;
    abajo.version = ++reloj;
  }

  // 'ok', o por qué no se puede: 'sin-abajo' (es la de más abajo) u 'oculta' (una de las dos está oculta: no se sabe qué se quiere unir).
  function puedeUnirAbajo() {
    const i = capas.indexOf(capaActiva);
    if (i <= 0) return 'sin-abajo';
    return capaActiva.visible && capas[i - 1].visible ? 'ok' : 'oculta';
  }

  function unirAbajo() {
    const motivo = puedeUnirAbajo();
    if (motivo !== 'ok') return motivo;
    volcarEstampas();
    const i = capas.indexOf(capaActiva);
    const arriba = capaActiva;
    const abajo = capas[i - 1];
    const opacidadAbajo = abajo.opacidad;
    const copia = copiaDeCapa(abajo); // la capa de abajo tal como estaba
    fusionar(abajo, arriba);
    sacarCapa(arriba);
    activar(abajo);
    terminarCambioDeCapas({
      id: ++idPaso, tipo: 'capas', refs: [arriba, abajo], fusion: true,
      deshacer() {
        restaurarPixeles(abajo, copia);
        abajo.opacidad = opacidadAbajo;
        ponerEnLista(arriba, i);
        activar(arriba);
        capasCambiaron();
      },
      rehacer() {
        fusionar(abajo, arriba);
        sacarCapa(arriba);
        activar(abajo);
        capasCambiaron();
      },
      liberar() {
        gl.deleteTexture(copia.color);
        gl.deleteTexture(copia.altura);
      },
    });
    return 'ok';
  }

  // ---- Lienzo nuevo ----
  // Lienzo en blanco (una sola capa vacía), con la forma y la tela que se pidan (por defecto, las de ahora). Se puede deshacer:
  // las capas de antes quedan guardadas en el paso, con su tamaño y su tela. Cambiar de tamaño no toca esas capas: solo se
  // cambia el lienzo, y deshacer vuelve a poner el tamaño de antes junto con ellas.
  function medidaActual() {
    return { cssAncho, cssAlto, escala: ancho / cssAncho, ancho, alto, tela };
  }

  function ponerMedida(m) {
    if (Math.round(m.cssAncho * m.escala) !== ancho || Math.round(m.cssAlto * m.escala) !== alto || m.cssAncho !== cssAncho || m.cssAlto !== cssAlto) {
      fijarTamanoLienzo(m.cssAncho, m.cssAlto, m.escala);
    }
    tela = m.tela;
    alCambiarLienzo?.(medidaActual());
  }

  function lienzoNuevo(opciones = {}) {
    volcarEstampas();
    const antes = capas.slice();
    const cintasAntes = copiaCintas();
    const activaAntes = capaActiva;
    const medidaAntes = medidaActual();
    const medidaDespues = {
      cssAncho: opciones.cssAncho > 0 ? Math.round(opciones.cssAncho) : medidaAntes.cssAncho,
      cssAlto: opciones.cssAlto > 0 ? Math.round(opciones.cssAlto) : medidaAntes.cssAlto,
      escala: opciones.escala > 0 ? opciones.escala : medidaAntes.escala,
      tela: TELAS.includes(opciones.tela) ? opciones.tela : medidaAntes.tela,
    };
    ponerMedida(medidaDespues); // primero el tamaño: la capa vacía nace con él
    const vacia = crearCapa('Capa 1');
    capas.length = 0;
    capas.push(vacia);
    activar(vacia);
    aplicarCintas([]); // un lienzo nuevo no trae cinta
    opacidadInicio.clear();
    alLienzoNuevo?.('nuevo'); // (el speedpaint empieza de cero; si se deshace, vuelve el de antes)
    terminarCambioDeCapas({
      id: ++idPaso, tipo: 'capas', refs: [...antes, vacia],
      deshacer() { ponerMedida(medidaAntes); capas.length = 0; capas.push(...antes); activar(activaAntes); aplicarCintas(cintasAntes); alLienzoNuevo?.('deshecho'); capasCambiaron(); },
      rehacer() { ponerMedida(medidaDespues); capas.length = 0; capas.push(vacia); activar(vacia); aplicarCintas([]); alLienzoNuevo?.('rehecho'); capasCambiaron(); },
    });
  }

  // ---- Cuentagotas ----
  // El color que se ve en (x, y) (píxeles CSS), sin luz ni sombra: el promedio de un cuadradito alrededor, para que
  // el grano de las cerdas no cambie el color. Mira las capas visibles. null si ahí casi no hay pintura (es tela).
  function tomarColor(x, y, radio = 2) {
    ponerAlDia(); // lo que el pincel aún no dibujó también cuenta
    if (!nVisibles) return null;
    const d = dpr();
    const r = Math.max(1, Math.round(radio * d));
    const cx = Math.round(x * d);
    const cy = Math.round(y * d);
    const x0 = Math.max(0, Math.min(ancho - 1, cx - r));
    const y0 = Math.max(0, Math.min(alto - 1, cy - r));
    const x1 = Math.max(x0 + 1, Math.min(ancho, cx + r + 1));
    const y1 = Math.max(y0 + 1, Math.min(alto, cy + r + 1));
    const tColor = leerDirecto ? unicaVisible.color : texCompColor;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fboLeer);
    gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tColor, 0);
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    gl.pixelStorei(gl.PACK_ALIGNMENT, 1);
    const w = x1 - x0;
    const h = y1 - y0;
    const px = new Uint8Array(w * h * 4);
    gl.readPixels(x0, alto - y1, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let sr = 0, sg = 0, sb = 0, sa = 0;
    for (let i = 0; i < px.length; i += 4) {
      sr += px[i]; sg += px[i + 1]; sb += px[i + 2]; sa += px[i + 3];
    }
    if (sa / (w * h * 255) < 0.08) return null; // casi sin pintura
    const canal = (v) => Math.max(0, Math.min(255, Math.round((v / sa) * 255)));
    return '#' + [sr, sg, sb].map((v) => canal(v).toString(16).padStart(2, '0')).join('');
  }

  // ---- Guardar: PNG y estado para el guardado automático ----

  // Pone al día lo pendiente (trazos y luz) para que lo que se lee sea lo que se ve.
  function ponerAlDia() {
    volcarEstampas();
    if (zona) {
      luz(zona.x0, zona.y0, zona.x1, zona.y1);
      zona = null;
    }
  }

  // La imagen del cuadro tal como se ve (con relieve y luz), sin los botones. Devuelve una promesa con un Blob PNG.
  function exportarPNG() {
    ponerAlDia();
    const w = ancho;
    const h = alto;
    const crudo = new Uint8Array(w * h * 4);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fboLuz);
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    gl.pixelStorei(gl.PACK_ALIGNMENT, 1);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, crudo);
    // WebGL lee de abajo hacia arriba; una imagen va de arriba hacia abajo.
    const datos = new Uint8ClampedArray(w * h * 4);
    const fila = w * 4;
    for (let y = 0; y < h; y++) datos.set(crudo.subarray((h - 1 - y) * fila, (h - y) * fila), y * fila);
    const hoja = document.createElement('canvas');
    hoja.width = w;
    hoja.height = h;
    hoja.getContext('2d').putImageData(new ImageData(datos, w, h), 0, 0);
    return new Promise((resolver, rechazar) => {
      hoja.toBlob((b) => (b ? resolver(b) : rechazar(new Error('No se pudo crear el PNG'))), 'image/png');
    });
  }

  // Una foto chica del cuadro tal como se ve (con relieve y luz). La GPU la achica (un blit) y solo se lee lo chico: así
  // es liviana incluso en un celular. Sirve para la miniatura de la galería y para las fotos del speedpaint.
  // Devuelve { w, h, datos } (RGBA de arriba hacia abajo), con el lado mayor de a lo más `maxLado` píxeles.
  let fboFoto = null;
  let texFoto = null;
  let fotoW = 0;
  let fotoH = 0;
  function capturarFoto(maxLado = 540) {
    ponerAlDia();
    const esc = Math.min(1, maxLado / Math.max(ancho, alto));
    const w = Math.max(1, Math.round(ancho * esc));
    const h = Math.max(1, Math.round(alto * esc));
    if (!fboFoto || fotoW !== w || fotoH !== h) {
      if (texFoto) gl.deleteTexture(texFoto);
      fboFoto ??= gl.createFramebuffer();
      texFoto = crearTextura(fmtColor, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fboFoto);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texFoto, 0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
      fotoW = w;
      fotoH = h;
    }
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fboLuz);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fboFoto);
    gl.blitFramebuffer(0, 0, ancho, alto, 0, 0, w, h, gl.COLOR_BUFFER_BIT, esc < 1 ? gl.LINEAR : gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fboFoto);
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    gl.pixelStorei(gl.PACK_ALIGNMENT, 1);
    const crudo = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, crudo);
    const datos = new Uint8ClampedArray(w * h * 4);
    const fila = w * 4;
    for (let y = 0; y < h; y++) datos.set(crudo.subarray((h - 1 - y) * fila, (h - y) * fila), y * fila);
    return { w, h, datos };
  }

  // Decimales de 32 bits a 16 bits (la altura se guarda en la mitad de espacio).
  const _f = new Float32Array(1);
  const _u = new Uint32Array(_f.buffer);
  function aMedio(f) {
    const salida = new Uint16Array(f.length);
    for (let i = 0; i < f.length; i++) {
      _f[0] = f[i];
      const x = _u[0];
      const signo = (x >>> 16) & 0x8000;
      const e = ((x >>> 23) & 0xff) - 112;
      const m = x & 0x7fffff;
      let r;
      if (e >= 31) r = signo | 0x7c00;
      else if (e <= 0) r = e < -10 ? signo : signo | ((m | 0x800000) >> (14 - e));
      else r = signo | (e << 10) | (m >> 13);
      salida[i] = r;
    }
    return salida;
  }

  // Todas las capas (cada una con su color y su altura) para guardarlas en el navegador. Una capa que no cambió desde
  // la última vez que se guardó (`yaTengo(id, version)`) no se vuelve a leer: solo se manda su id y su versión.
  function leerEstado(yaTengo = () => false) {
    volcarEstampas();
    const salida = [];
    for (const c of capas) {
      const info = { id: c.id, nombre: c.nombre, visible: c.visible, opacidad: c.opacidad, version: c.version };
      if (yaTengo(c.id, c.version)) {
        salida.push(info);
        continue;
      }
      conectar(fboLeer, c.color, c.altura);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fboLeer);
      salida.push({ ...info, ...leerRegion(0, 0, ancho, alto) });
    }
    return { ancho, alto, cssAncho, cssAlto, escala: ancho / cssAncho, tela, flotante, activa: capaActiva.id, capas: salida, cintas: copiaCintas() };
  }

  // Pone un cuadro guardado (de leerEstado) sobre el lienzo. El lienzo toma el tamaño y la tela del cuadro (si la ventana es de
  // otro tamaño, el cuadro se ve entero y centrado; ver vista.js). Un cuadro de las versiones anteriores (sin capas: solo color
  // y altura) pasa a ser una capa, y uno sin medidas en píxeles CSS se mide con la densidad de pantalla de este aparato.
  function cargarEstado(est) {
    const lista = est?.capas ?? (est?.color ? [{ id: 1, nombre: 'Capa 1', visible: true, color: est.color, altura: est.altura }] : []);
    if (!lista.length || lista.length > MAX_CAPAS) return false;
    for (const c of lista) if (c.color?.length !== est.ancho * est.alto * 4) return false;

    estampas = [];
    for (const t of trazos.values()) t.resto = 0;
    // Lo de antes (capas e historial) se va.
    for (const p of [...pilaDeshacer.splice(0), ...pilaRehacer.splice(0)]) borrarPaso(p);
    for (const c of [...todas]) borrarTexturasCapa(c);
    capas.length = 0;
    opacidadInicio.clear();

    const esc = est.escala > 0 ? est.escala : Math.min(window.devicePixelRatio || 1, 2);
    cssAncho = est.cssAncho > 0 ? Math.round(est.cssAncho) : Math.max(1, Math.round(est.ancho / esc));
    cssAlto = est.cssAlto > 0 ? Math.round(est.cssAlto) : Math.max(1, Math.round(est.alto / esc));
    tela = TELAS.includes(est.tela) ? est.tela : 'lino';
    montarTamano(est.ancho, est.alto);

    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    for (const c of lista) {
      const capa = crearCapa(c.nombre ?? nombreLibre(), Number.isInteger(c.id) ? c.id : ++idCapa);
      capa.visible = c.visible !== false;
      capa.opacidad = Number.isFinite(c.opacidad) ? Math.max(0, Math.min(1, c.opacidad)) : 1;
      gl.bindTexture(gl.TEXTURE_2D, capa.color);
      gl.texImage2D(gl.TEXTURE_2D, 0, fmtColor.interno, ancho, alto, 0, fmtColor.formato, fmtColor.tipo, c.color);
      // Si el aparato cambió de 16 a 8 bits de altura (o al revés), el relieve se empieza liso.
      if (c.altura && est.flotante === flotante && c.altura.length === ancho * alto) {
        gl.bindTexture(gl.TEXTURE_2D, capa.altura);
        gl.texImage2D(gl.TEXTURE_2D, 0, fmtAltura.interno, ancho, alto, 0, fmtAltura.formato, fmtAltura.tipo, c.altura);
      }
      capas.push(capa);
    }
    activar(capas.find((c) => c.id === est.activa) ?? capas[capas.length - 1]);
    aplicarCintas(Array.isArray(est.cintas) ? est.cintas : []);
    pasoActual = null;
    avisarHistorial();
    capasCambiaron();
    alCambiarLienzo?.(medidaActual());
    return true;
  }

  // ---- Historial en el navegador ----
  // Para que deshacer siga funcionando después de recargar se guardan los últimos pasos, pero solo el rectángulo que
  // cambió cada uno (un trazo toca poco). Al recuperarlos, se parte del cuadro guardado y se va "pegando" cada rectángulo
  // hacia atrás: el paso más reciente es el cuadro con su rectángulo viejo puesto, y así uno tras otro.

  // Lee un rectángulo (píxeles, y hacia abajo) del framebuffer que esté conectado para leer. Devuelve color y altura.
  function leerRegion(x, y, w, h) {
    const gy = alto - (y + h); // en WebGL la y cuenta desde abajo
    gl.pixelStorei(gl.PACK_ALIGNMENT, 1);
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    const color = new Uint8Array(w * h * 4);
    gl.readPixels(x, gy, w, h, gl.RGBA, gl.UNSIGNED_BYTE, color);
    gl.readBuffer(gl.COLOR_ATTACHMENT1);
    let altura;
    if (flotante) {
      const fmt = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_FORMAT);
      const tipo = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE);
      if (fmt === gl.RED && tipo === gl.HALF_FLOAT) {
        altura = new Uint16Array(w * h);
        gl.readPixels(x, gy, w, h, gl.RED, gl.HALF_FLOAT, altura);
      } else if (fmt === gl.RED && tipo === gl.FLOAT) {
        const f = new Float32Array(w * h);
        gl.readPixels(x, gy, w, h, gl.RED, gl.FLOAT, f);
        altura = aMedio(f);
      } else {
        const f4 = new Float32Array(w * h * 4);
        gl.readPixels(x, gy, w, h, gl.RGBA, gl.FLOAT, f4);
        const f = new Float32Array(w * h);
        for (let i = 0; i < f.length; i++) f[i] = f4[i * 4];
        altura = aMedio(f);
      }
    } else {
      altura = new Uint8Array(w * h);
      gl.readPixels(x, gy, w, h, gl.RED, gl.UNSIGNED_BYTE, altura);
    }
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    return { color, altura };
  }

  // El rectángulo de un paso, entero, dentro del cuadro y con un margen de seguridad. null si no vale la pena guardarlo.
  function rectEntero(paso) {
    const q = paso.rect;
    if (!q || paso.w !== ancho || paso.h !== alto) return null;
    const x0 = Math.max(0, Math.floor(q.x0) - 2);
    const y0 = Math.max(0, Math.floor(q.y0) - 2);
    const x1 = Math.min(ancho, Math.ceil(q.x1) + 2);
    const y1 = Math.min(alto, Math.ceil(q.y1) + 2);
    return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : { x: 0, y: 0, w: 1, h: 1 }; // un paso sin cambios
  }

  // Los últimos pasos de deshacer (del más reciente al más viejo), cada uno con su capa y su rectángulo.
  // Se corta en el primer paso que no se puede guardar (borrar una capa, lienzo nuevo, o uno viejo de otro tamaño de
  // pantalla), para que la cadena no tenga huecos. Agregar una capa sí se guarda (sin pixeles: tipo 'agregar').
  // `yaTengo(id)` dice si ese paso ya se guardó antes: entonces solo se manda su id (se evita leerlo y comprimirlo otra vez).
  function leerPasos(maximo, yaTengo = () => false) {
    volcarEstampas();
    const salida = [];
    for (let i = pilaDeshacer.length - 1; i >= 0 && salida.length < maximo; i--) {
      const paso = pilaDeshacer[i];
      if (paso.cinta) { // un cambio de cintas: se guarda tal cual, sin pixeles
        salida.push({ tipo: 'cinta', antes: copiaCintas(paso.antes), despues: copiaCintas(paso.despues) });
        continue;
      }
      if (paso.opacidad) { // un cambio de transparencia: se guarda tal cual, sin pixeles
        if (!capas.includes(paso.capaOp)) break;
        salida.push({ tipo: 'opacidad', capa: paso.capaOp.id, antes: paso.antes, despues: paso.despues });
        continue;
      }
      if (paso.agregada) {
        if (!capas.includes(paso.agregada)) break;
        salida.push({ tipo: 'agregar', capa: paso.agregada.id, indice: paso.indice, antes: paso.antes?.id ?? null });
        continue;
      }
      if (paso.tipo !== 'pintura' || !capas.includes(paso.capa)) break;
      const r = rectEntero(paso);
      if (!r) break;
      if (yaTengo(paso.id)) { salida.push({ id: paso.id, capa: paso.capa.id, ...r }); continue; }
      conectarPaso(paso);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fboPaso);
      salida.push({ id: paso.id, capa: paso.capa.id, ...r, ...leerRegion(r.x, r.y, r.w, r.h) });
    }
    return salida;
  }

  // Reconstruye el historial de deshacer a partir de las capas que ya están en pantalla y los pasos guardados
  // (del más reciente al más viejo). Cada paso cambia una sola capa: se parte de la capa tal como está ahora y se va
  // "pegando" hacia atrás el rectángulo de cada paso. Si algo no cuadra (otro tamaño, otro formato de altura, una capa
  // que ya no está), no se usa nada.
  function cargarPasos(est, lista) {
    if (!lista?.length || est?.ancho !== ancho || est?.alto !== alto || est?.flotante !== flotante) return 0;
    for (const r of lista) {
      if (r.tipo === 'cinta') {
        if (![r.antes, r.despues].every((l) => Array.isArray(l) && l.length <= MAX_CINTAS && l.every(cintaValida))) return 0;
        continue;
      }
      if (!capas.some((c) => c.id === r.capa)) return 0;
      if (r.tipo === 'agregar') continue;
      if (r.tipo === 'opacidad') {
        if (![r.antes, r.despues].every((v) => Number.isFinite(v) && v >= 0 && v <= 1)) return 0;
        continue;
      }
      if (!(r.w > 0 && r.h > 0) || r.x < 0 || r.y < 0 || r.x + r.w > ancho || r.y + r.h > alto) return 0;
      if (r.color?.length !== r.w * r.h * 4 || r.altura?.length !== r.w * r.h) return 0;
    }
    for (const p of [...pilaDeshacer.splice(0), ...pilaRehacer.splice(0)]) borrarPaso(p);
    const bases = new Map(); // capa -> cómo estaba esa capa tras el paso que se está armando (empieza siendo la de ahora)
    const nuevos = [];
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    for (const r of lista) {
      if (r.tipo === 'cinta') { // las cintas ya están como quedaron: solo se arma el paso que las deshace
        nuevos.push(pasoCinta(r.antes, r.despues));
        continue;
      }
      const capa = capas.find((c) => c.id === r.capa);
      if (r.tipo === 'opacidad') { // la capa ya tiene su opacidad: solo se arma el paso que la cambia
        nuevos.push(pasoOpacidad(capa, r.antes, r.despues));
        continue;
      }
      if (r.tipo === 'agregar') { // la capa ya está: solo se arma el paso que la saca
        nuevos.push(pasoAgregar(capa, r.indice, capas.find((c) => c.id === r.antes) ?? capas[0]));
        continue;
      }
      let base = bases.get(capa);
      if (!base) {
        base = copiaDeCapa(capa);
        base.temporal = true; // solo sirve de punto de partida
        bases.set(capa, base);
      }
      const paso = nuevoPaso(capa);
      conectarPaso(base);
      conectar(fboAux, paso.color, paso.altura);
      copiarEntre(fboPaso, fboAux, ancho, alto);
      // Encima de esa copia se pega lo que había antes en el rectángulo de este paso.
      const gy = alto - (r.y + r.h);
      gl.bindTexture(gl.TEXTURE_2D, paso.color);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, r.x, gy, r.w, r.h, fmtColor.formato, fmtColor.tipo, r.color);
      gl.bindTexture(gl.TEXTURE_2D, paso.altura);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, r.x, gy, r.w, r.h, fmtAltura.formato, fmtAltura.tipo, r.altura);
      paso.rect = { x0: r.x, y0: r.y, x1: r.x + r.w, y1: r.y + r.h };
      nuevos.push(paso);
      if (base.temporal) borrarPaso(base);
      bases.set(capa, paso);
    }
    for (const b of bases.values()) if (b.temporal) borrarPaso(b);
    pilaDeshacer.push(...nuevos.reverse()); // el más viejo primero
    pasoActual = null;
    avisarHistorial();
    return nuevos.length;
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

  arrancarLienzo();

  return {
    empezarTrazo, seguirTrazo, terminarTrazo, cancelarTrazo, fijarPincel, cargarPincel,
    guardarPaso, deshacer, rehacer, lienzoNuevo, exportarPNG, capturarFoto, leerEstado, cargarEstado, leerPasos, cargarPasos,
    agregarCapa, borrarCapa, activarCapa, fijarVisible, moverCapa, tomarColor, fijarOpacidad, unirAbajo, puedeUnirAbajo,
    medida: medidaActual, tela: () => tela,
    fijarTamano, tamanoDe: (nombre) => PINCELES[nombre]?.tamano ?? null,
    ponerCinta, quitarCinta, quitarCintas, voltearCinta, cintaCerca, cintas: () => copiaCintas(), maxCintas: MAX_CINTAS, anchoCinta: ANCHO_CINTA,
    capas: infoCapas,
    capaActivaVisible: () => !!capaActiva?.visible,
    maxCapas: MAX_CAPAS,
    reserva: () => reserva,
    pincel: () => pincelActual.forma,
    herramienta: () => herramientaActual,
    estadistica,
  };
}
