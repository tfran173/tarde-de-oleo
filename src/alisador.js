// Espátula de alisado (la de metal): aplana la pintura para que se noten menos las líneas de los trazos.
//
// No mueve ni quita color: solo toca la ALTURA. En cada pasada, cada píxel con pintura se acerca un poco al grosor
// promedio de la pintura que tiene alrededor (un disco chico), así los surcos de las cerdas y los rebordes de los
// trazos se bajan. Dos cosas evitan que quede lisa como plástico:
//  - Un "piso": cuanto más parejo ya está un lugar, menos lo toca (la fuerza crece con lo que sobresale). Por muchas
//    pasadas que reciba, la pintura queda con un relieve suave y no se vuelve plana del todo.
//  - Solo se promedia el grosor de lo que de verdad es pintura (se divide por el alfa), así los bordes del trazo no se
//    "hinchan" ni se comen la tela de al lado.
//
// El color ni se lee ni se escribe (la pasada solo dibuja en la textura de altura; ver alisar() en pintura.js).

export const FS_ALISADOR = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uColor;    // copia de la pintura antes de esta pasada (solo se mira el alfa)
uniform sampler2D uAltura;
uniform sampler2D uMascara;  // 1 = tapado con cinta
uniform float uHayCinta;
uniform vec2 uRes;
uniform float uRadio;        // qué tan lejos mira cada píxel (píxeles de la textura)
uniform float uFuerza;       // cuánto se acerca al grosor promedio en esta pasada (0..1)
uniform float uPiso;         // relieve (altura) que se deja: por debajo de esto casi no se toca
uniform float uGiro;         // giro de los puntos de muestra (cambia en cada pasada para no dejar trama)
layout(location = 0) out vec4 salidaColor;    // no se escribe (la pasada solo dibuja en la altura)
layout(location = 1) out vec4 salidaAltura;
const int TOMAS = 14;
const float ALFA_MIN = 0.10;   // por debajo de esto el grosor (altura / alfa) sale con mucho error de 8 bits

void main() {
  ivec2 q0 = ivec2(gl_FragCoord.xy);
  vec4 c0 = texelFetch(uColor, q0, 0);
  float h0 = texelFetch(uAltura, q0, 0).r;
  salidaColor = c0;
  salidaAltura = vec4(h0, 0.0, 0.0, 1.0);

  // La hoja toca fuerte en el centro y se apaga hacia el borde (en el largo y en el grosor).
  float m = (1.0 - smoothstep(0.62, 1.0, abs(vUv.x))) * (1.0 - smoothstep(0.45, 1.0, abs(vUv.y))) * uFuerza;
  if (uHayCinta > 0.5) m *= 1.0 - texelFetch(uMascara, q0, 0).r;
  float a0 = c0.a;
  if (m <= 0.001 || a0 < ALFA_MIN) return;      // sin pintura de verdad aquí: no se toca nada

  // Grosor promedio de la pintura de alrededor (cada punto pesa por su cercanía y por cuánta pintura tiene).
  float hSuma = 0.0;
  float aSuma = 0.0;
  for (int i = 0; i < TOMAS; i++) {
    float rr = i == 0 ? 0.0 : sqrt((float(i) - 0.5) / float(TOMAS - 1));
    float ang = float(i) * 2.39996 + uGiro;
    vec2 o = vec2(cos(ang), sin(ang)) * rr * uRadio;
    ivec2 q = clamp(ivec2(floor(gl_FragCoord.xy + o)), ivec2(0), ivec2(uRes) - 1);
    if (uHayCinta > 0.5 && texelFetch(uMascara, q, 0).r > 0.5) continue;   // lo que está bajo la cinta no cuenta
    float a = texelFetch(uColor, q, 0).a;
    if (a < ALFA_MIN) continue;
    float k = 1.0 - 0.55 * rr * rr;
    hSuma += texelFetch(uAltura, q, 0).r * k;   // la altura ya viene multiplicada por el alfa
    aSuma += a * k;
  }
  if (aSuma < 1e-3) return;
  float grosor0 = h0 / a0;
  float promedio = hSuma / aSuma;
  float d = grosor0 - promedio;
  // Lo que sobresale mucho se baja del todo; lo que ya es parejo casi no se toca (así queda el "piso" de relieve).
  float k = m * smoothstep(0.0, uPiso * 2.0, abs(d));
  float grosor = grosor0 - d * k;
  salidaAltura = vec4(clamp(grosor, 0.0, 1.0) * a0, 0.0, 0.0, 1.0);
}`;
