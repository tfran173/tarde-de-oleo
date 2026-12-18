// Secador: mezcla los colores que toca y suaviza el relieve. No arrastra ningún color.
//
// Cada pasada toma varios puntos alrededor de cada píxel (un disco chico), promedia sus colores con la mezcla espectral
// de spectral.js (ver src/espectro.js) y acerca el píxel a ese promedio. Un promedio no puede "llenar" el lugar con un solo
// color: azul junto a amarillo termina en una franja que pasa por verde, y los dos colores siguen en sus lados.
// La altura (el relieve) se promedia igual, un poco más fuerte, así que el empaste se alisa donde pasa el aire.
//
// Cuidado con el borde de la pintura: el cuadro guarda el color multiplicado por el alfa en 8 bits. Donde casi no hay
// pintura (alfa de 2 a 10 sobre 255) ese color sale con mucho error al dividirlo por el alfa: un rojo se vuelve un rojo
// más oscuro y más puro, y en cada pasada el error se acumula (la orilla se manchaba de oscuro). Por eso el secador
// solo "cree" en el color de un píxel cuando tiene pintura de verdad (alfa >= ~0,1). Donde casi no hay pintura el color
// sale del promedio de los vecinos que sí la tienen, y donde no hay ninguno cerca no toca nada. Lo vacío no pinta de
// negro: es tela, y la tela se ve a través del alfa.

import { GLSL_ESPECTRO } from './espectro.js';

export const FS_SECADOR = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uColor;    // copia de la pintura antes de esta pasada (alfa premultiplicado)
uniform sampler2D uAltura;
uniform sampler2D uMascara;  // 1 = tapado con cinta: ahí no se toca nada, y su color tampoco se arrastra
uniform float uHayCinta;
uniform vec2 uRes;
uniform float uRadio;        // qué tan lejos mira cada píxel (píxeles de la textura)
uniform float uFuerza;       // cuánto se acerca al promedio en esta pasada (0..1)
uniform float uRelieve;      // cuánto más fuerte se alisa la altura que el color
uniform float uGiro;         // giro de los puntos de muestra (cambia en cada pasada para no dejar trama)
layout(location = 0) out vec4 salidaColor;
layout(location = 1) out vec4 salidaAltura;
${GLSL_ESPECTRO}
const int TOMAS = 12;
// Desde qué alfa el color de un píxel es de fiar (por debajo, el error de 8 bits lo desfigura).
const float ALFA_MIN = 0.08;
const float ALFA_FIABLE = 0.30;

void main() {
  ivec2 q0 = ivec2(gl_FragCoord.xy);
  vec4 c0 = texelFetch(uColor, q0, 0);
  float h0 = texelFetch(uAltura, q0, 0).r;

  // El aire sopla fuerte en el centro y se apaga hacia el borde.
  float m = (1.0 - smoothstep(0.5, 1.0, length(vUv))) * uFuerza;
  if (uHayCinta > 0.5) m *= 1.0 - texelFetch(uMascara, q0, 0).r;

  float ks[BANDAS];
  for (int k = 0; k < BANDAS; k++) ks[k] = 0.0;
  float total = 0.0;   // peso de color (como la concentración de spectral.js)
  float kSuma = 0.0;   // peso de los puntos
  float aSuma = 0.0;
  float hSuma = 0.0;
  for (int i = 0; i < TOMAS; i++) {
    float rr = i == 0 ? 0.0 : sqrt((float(i) - 0.5) / float(TOMAS - 1));
    float ang = float(i) * 2.39996 + uGiro;
    vec2 o = vec2(cos(ang), sin(ang)) * rr * uRadio;
    ivec2 q = clamp(ivec2(floor(gl_FragCoord.xy + o)), ivec2(0), ivec2(uRes) - 1);
    if (uHayCinta > 0.5 && texelFetch(uMascara, q, 0).r > 0.5) continue;   // lo que está bajo la cinta no se mezcla
    vec4 c = texelFetch(uColor, q, 0);
    float h = texelFetch(uAltura, q, 0).r;
    float k = 1.0 - 0.65 * rr * rr;
    kSuma += k;
    aSuma += c.a * k;
    hSuma += h * k;
    if (c.a > ALFA_MIN) {
      vec3 l = sRGB_a_lineal(min(c.rgb / c.a, vec3(1.0)));
      // Cada punto pesa por su cercanía y su cantidad de pintura (y casi nada si apenas hay pintura: su color no es de fiar).
      // A propósito no se pondera por luminosidad (spectral.js lo hace por defecto): así un color claro no gana sobre
      // uno oscuro y el degradado queda parejo.
      float peso = c.a * k * smoothstep(ALFA_MIN, ALFA_FIABLE, c.a);
      sumar_ks(l, peso, ks);
      total += peso;
    }
  }

  if (total < 1e-3 || m <= 0.001) {   // sin pintura de verdad alrededor, o fuera del soplo: no cambia nada
    salidaColor = c0;
    salidaAltura = vec4(h0, 0.0, 0.0, 1.0);
    return;
  }
  for (int k = 0; k < BANDAS; k++) ks[k] /= total;
  vec3 lineal = ks_a_lineal(ks);

  // Con 13 bandas en vez de 38, pasar un color a espectro y volver lo corre un poquito (un amarillo puro se aclara).
  // Si el píxel ya tiene pintura, se mide ese corrimiento en su propio color y se descuenta: así una zona de un solo
  // color queda exactamente igual, por muchas pasadas que reciba, y los degradados solo cambian por la mezcla.
  float a0 = c0.a;
  float fiable0 = smoothstep(ALFA_MIN, ALFA_FIABLE, a0);   // 0 = el color de este píxel no es de fiar, 1 = sí
  if (fiable0 > 0.0) {
    vec3 l0 = sRGB_a_lineal(min(c0.rgb / a0, vec3(1.0)));
    float ks0[BANDAS];
    for (int k = 0; k < BANDAS; k++) ks0[k] = 0.0;
    sumar_ks(l0, 1.0, ks0);
    lineal += fiable0 * (l0 - ks_a_lineal(ks0));
  }
  vec3 promedio = lineal_a_sRGB(lineal);

  // Color: se acerca al promedio. El alfa se acerca menos, para que el borde de la pintura se suavice sin comerse el cuadro.
  // Un píxel sin pintura de verdad no aporta su color (no tiene uno confiable): toma el del promedio.
  vec3 rgb0 = mix(promedio, min(c0.rgb / max(a0, ALFA_MIN), vec3(1.0)), fiable0);
  vec3 rgb = mix(rgb0, promedio, m);
  float a = mix(a0, aSuma / kSuma, m * 0.45);
  // Relieve: más fuerte que el color. Nunca más alto que la pintura que hay (el relieve no se corre a la tela vacía).
  float h = mix(h0, hSuma / kSuma, clamp(m * uRelieve, 0.0, 1.0));
  h = min(h, max(a, h0));

  salidaColor = vec4(rgb * a, a);
  salidaAltura = vec4(h, 0.0, 0.0, 1.0);
}`;
