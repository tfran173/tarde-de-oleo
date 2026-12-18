// Spray (aerógrafo): una nubecita de color suave, sin bordes, que se va sumando mientras se mantiene apretado.
//
// A diferencia de los pinceles (que ponen color encima), el spray mezcla lo que sale con la pintura que ya hay, con la
// misma mezcla espectral del secador y de la paleta (ver src/espectro.js): una nube amarilla sobre azul se vuelve verdosa,
// y una nube blanca sobre azul oscuro da un azul claro, como pintura de verdad y no como un velo gris.
//
// Cada cuadro de pantalla es UNA pasada sobre el camino que recorrió la boquilla desde el cuadro anterior: el shader suma
// los puffs de ese camino (cada uno es una campana que llega a cero en el contorno: no hay borde), saca cuánta pintura
// cae en cada píxel y mezcla el color. Quieto, el mismo puff se repite cuadro tras cuadro y se acumula; moviéndose, la
// misma dosis se reparte a lo largo del camino y deja una nube más tenue.
//
// Cuidado con los 8 bits: el color se guarda en 8 bits y un puff aporta menos de un nivel en la orilla de la nube. Si el
// resultado se redondeara siempre al más cercano, la orilla no subiría nunca (y quedaría un anillo con un borde marcado).
// Por eso el resultado se redondea al azar (con una semilla distinta en cada cuadro): en promedio suma lo justo, y el
// "granito" que queda no se ve. Un píxel sin cambios se escribe tal cual.
//
// Relieve casi nulo: sobre tela vacía sube como mucho a 0,07 (la pintura espesa llega a 1) y sobre pintura gruesa no
// toca la altura que ya había, así el spray conserva el relieve de lo que cubre.

import { GLSL_ESPECTRO } from './espectro.js';

export const FS_SPRAY = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uColor;    // copia de la pintura antes de esta pasada (alfa premultiplicado)
uniform sampler2D uAltura;
uniform sampler2D uMascara;  // 1 = tapado con cinta: ahí no cae pintura
uniform float uHayCinta;
uniform vec2 uRes;
uniform vec2 uP0;            // dónde estaba la boquilla en el cuadro anterior (píxeles de la textura, y hacia abajo)
uniform vec2 uP1;            // dónde está ahora
uniform float uRadio;        // radio de la nube (píxeles de la textura)
uniform float uAlfa;         // pintura de cada puff en su centro (0..1)
uniform int uN;              // cuántos puffs caben entre uP0 y uP1 (1 si está quieta)
uniform vec3 uRgb;           // color del spray (sRGB, 0..1)
uniform float uKsS[13];      // sus 13 curvas KS (iguales para todos los píxeles: se calculan una vez en JS)
uniform vec3 uCorrS;         // cuánto lo corre el viaje a espectro y vuelta (también calculado en JS)
uniform float uSemilla;      // cambia en cada cuadro: reparte el redondeo al azar
layout(location = 0) out vec4 salidaColor;
layout(location = 1) out vec4 salidaAltura;
${GLSL_ESPECTRO}
// Desde qué alfa el color de un píxel es de fiar (por debajo, el error de 8 bits lo desfigura): como en el secador.
const float ALFA_MIN = 0.08;
const float ALFA_FIABLE = 0.30;

float azar2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  ivec2 q0 = ivec2(gl_FragCoord.xy);
  vec4 c0 = texelFetch(uColor, q0, 0);
  float h0 = texelFetch(uAltura, q0, 0).r;

  // Cuánta pintura cae aquí: se suman los puffs del camino (cada uno, una campana sin borde).
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  float libre = 1.0;
  for (int i = 0; i < 40; i++) {
    if (i >= uN) break;
    vec2 c = mix(uP0, uP1, float(i + 1) / float(uN));
    vec2 d = p - c;
    float r2 = dot(d, d) / (uRadio * uRadio);
    if (r2 < 1.0) libre *= 1.0 - uAlfa * (exp(-3.4 * r2) - 0.0334) / 0.9666;
  }
  float as = 1.0 - libre;
  if (uHayCinta > 0.5) as *= 1.0 - texelFetch(uMascara, q0, 0).r;
  if (as < 1e-4) discard;   // fuera de la nube no se toca nada (así no se reescribe con una copia)

  // Lo que ya había y lo que cae se mezclan por su cantidad. Cae "as"; de lo que había queda (1 - as) de su pintura.
  float a0 = c0.a;
  float A = a0 + as * (1.0 - a0);
  float fiable0 = smoothstep(ALFA_MIN, ALFA_FIABLE, a0);
  float ws = as;
  float w0 = (1.0 - as) * a0 * fiable0;
  vec3 rgb = uRgb;
  if (w0 > 1e-4) {
    vec3 l0 = sRGB_a_lineal(min(c0.rgb / a0, vec3(1.0)));
    float wsum = ws + w0;
    float kq[BANDAS];
    for (int k = 0; k < BANDAS; k++) kq[k] = 0.0;
    sumar_ks(l0, 1.0, kq);   // las curvas KS de lo que ya había
    float ks[BANDAS];
    for (int k = 0; k < BANDAS; k++) ks[k] = (ws * uKsS[k] + w0 * kq[k]) / wsum;
    // Con 13 bandas, pasar un color a espectro y volver lo corre un poquito: se mide en cada color por separado y se
    // descuenta, así mezclar un color con él mismo lo deja exactamente igual (como en el secador).
    vec3 lineal = ks_a_lineal(ks) + (ws / wsum) * uCorrS + (w0 / wsum) * (l0 - ks_a_lineal(kq));
    rgb = lineal_a_sRGB(lineal);
  }

  // Redondeo al azar a 8 bits (ver arriba). Primero el alfa; el color va ya multiplicado por ese alfa ENTERO y nunca
  // pasa de él. Si cada canal se redondeara por su cuenta, un alfa que cae a 0 podía dejar color suelto: luz blanca.
  float a8 = floor(A * 255.0 + azar2(gl_FragCoord.xy + uSemilla));
  if (a8 < 0.5) discard;     // no cayó ni un nivel de pintura: no cambia nada (ni color ni relieve)
  vec3 azar = vec3(azar2(gl_FragCoord.xy * 1.31 + uSemilla + 7.0), azar2(gl_FragCoord.xy * 0.77 + uSemilla + 13.0),
                   azar2(gl_FragCoord.xy * 1.91 + uSemilla + 29.0));
  vec3 prem = min(floor(clamp(rgb, 0.0, 1.0) * a8 + azar), vec3(a8));
  salidaColor = vec4(prem, a8) / 255.0;

  // Relieve: casi nada, nunca baja el que ya había, y solo donde de verdad quedó pintura.
  float Ar = a8 / 255.0;
  salidaAltura = vec4(max(h0, min(h0 + 0.05 * as, 0.07 * Ar)), 0.0, 0.0, 1.0);
}`;
