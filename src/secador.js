// Secador: mezcla los colores que toca y suaviza el relieve. No arrastra ningún color.
//
// Cada pasada toma varios puntos alrededor de cada píxel (un disco chico), promedia sus colores con la mezcla espectral
// de spectral.js (ver src/espectro.js) y acerca el píxel a ese promedio. Un promedio no puede "llenar" el lugar con un solo
// color: azul junto a amarillo termina en una franja que pasa por verde, y los dos colores siguen en sus lados.
// La altura (el relieve) se promedia igual, un poco más fuerte, así que el empaste se alisa donde pasa el aire.

import { GLSL_ESPECTRO } from './espectro.js';

export const FS_SECADOR = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uColor;    // copia de la pintura antes de esta pasada (alfa premultiplicado)
uniform sampler2D uAltura;
uniform vec2 uRes;
uniform float uRadio;        // qué tan lejos mira cada píxel (píxeles de la textura)
uniform float uFuerza;       // cuánto se acerca al promedio en esta pasada (0..1)
uniform float uRelieve;      // cuánto más fuerte se alisa la altura que el color
uniform float uGiro;         // giro de los puntos de muestra (cambia en cada pasada para no dejar trama)
layout(location = 0) out vec4 salidaColor;
layout(location = 1) out vec4 salidaAltura;
${GLSL_ESPECTRO}
const int TOMAS = 12;

void main() {
  ivec2 q0 = ivec2(gl_FragCoord.xy);
  vec4 c0 = texelFetch(uColor, q0, 0);
  float h0 = texelFetch(uAltura, q0, 0).r;

  // El aire sopla fuerte en el centro y se apaga hacia el borde.
  float m = (1.0 - smoothstep(0.5, 1.0, length(vUv))) * uFuerza;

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
    vec4 c = texelFetch(uColor, q, 0);
    float h = texelFetch(uAltura, q, 0).r;
    float k = 1.0 - 0.65 * rr * rr;
    kSuma += k;
    aSuma += c.a * k;
    hSuma += h * k;
    if (c.a > 0.01) {
      vec3 l = sRGB_a_lineal(c.rgb / c.a);
      // Cada punto pesa por su cercanía y su cantidad de pintura. A propósito no se pondera por luminosidad
      // (spectral.js lo hace por defecto): así un color claro no gana sobre uno oscuro y el degradado queda parejo.
      float peso = c.a * k;
      sumar_ks(l, peso, ks);
      total += peso;
    }
  }

  if (total < 1e-7 || m <= 0.001) {   // sin pintura alrededor, o fuera del soplo: no cambia nada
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
  vec3 l0 = vec3(0.0);
  if (a0 > 0.01) {
    l0 = sRGB_a_lineal(c0.rgb / a0);
    float ks0[BANDAS];
    for (int k = 0; k < BANDAS; k++) ks0[k] = 0.0;
    sumar_ks(l0, 1.0, ks0);
    lineal += l0 - ks_a_lineal(ks0);
  }
  vec3 promedio = lineal_a_sRGB(lineal);

  // Color: se acerca al promedio. El alfa se acerca menos, para que el borde de la pintura se suavice sin comerse el cuadro.
  vec3 rgb0 = a0 > 0.01 ? c0.rgb / a0 : promedio;
  vec3 rgb = mix(rgb0, promedio, m);
  float a = mix(a0, aSuma / kSuma, m * 0.45);
  // Relieve: más fuerte que el color.
  float h = mix(h0, hSuma / kSuma, clamp(m * uRelieve, 0.0, 1.0));

  salidaColor = vec4(rgb * a, a);
  salidaAltura = vec4(h, 0.0, 0.0, 1.0);
}`;
