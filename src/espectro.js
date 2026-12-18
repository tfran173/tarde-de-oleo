// Mezcla espectral en la GPU, con el mismo método de spectral.js 3.0 (MIT, Ronald van Wijnen):
//   1. el color (RGB lineal) se convierte en una curva de reflectancia con 7 curvas base (blanco, cian, magenta,
//      amarillo, rojo, verde y azul),
//   2. cada banda se pasa a Kubelka-Munk (KS = (1 - R)² / 2R) y las bandas se promedian,
//   3. el promedio vuelve a reflectancia (KM) y de ahí a XYZ y a RGB.
// spectral.js usa 38 bandas y corre en el procesador, y el secador necesita mezclar miles de píxeles por trazo.
// Por eso aquí las 38 bandas se juntan de a tres (13 bandas: 380-410 nm, 410-440 nm, ...): cada curva base es el
// promedio de sus 3 bandas y la tabla de color (CMF) es la suma, así el blanco sigue siendo exactamente blanco.
// Los números salen de ejecutar spectral.js (ver "Mezcla espectral" en PLAN.md); verificado: azul + amarillo da verde.

const BASE = {
  W: [1.00116, 1.00115, 1.00098, 1.0005, 0.999965, 0.999727, 0.999907, 1.00025, 1.00047, 1.00053, 1.00054, 1.00054, 1.00054],
  C: [0.970601, 0.971773, 0.981536, 0.992196, 0.995618, 0.99414, 0.948488, 0.249256, 0.0240002, 0.0155253, 0.014613, 0.0145139, 0.0145041],
  M: [0.990669, 0.990314, 0.982171, 0.73056, 0.0738021, 0.0218603, 0.106217, 0.756643, 0.957509, 0.970595, 0.9721, 0.972265, 0.972281],
  Y: [0.0210611, 0.0217805, 0.0370728, 0.291561, 0.887685, 0.977975, 0.986212, 0.986252, 0.985208, 0.984787, 0.984712, 0.984704, 0.984703],
  R: [0.0315425, 0.0302176, 0.0193826, 0.00793715, 0.00437104, 0.00579618, 0.0510519, 0.751351, 0.976312, 0.984688, 0.985589, 0.985687, 0.985696],
  G: [0.00956052, 0.00992508, 0.0182689, 0.272058, 0.925937, 0.977845, 0.892948, 0.244341, 0.0430711, 0.0298334, 0.0283098, 0.028143, 0.0281266],
  B: [0.979396, 0.978691, 0.963667, 0.709974, 0.111578, 0.0218427, 0.0138248, 0.0139839, 0.0151901, 0.0156697, 0.015754, 0.0157639, 0.0157648],
};
const CMF = [
  [0.00140468, 0.0389336, 0.104202, 0.03502, 0.00772943, 0.0882291, 0.208778, 0.261596, 0.15701, 0.0407892, 0.00573188, 0.000671603, 0.0000690271],
  [0.0000390592, 0.00140986, 0.0131784, 0.0465562, 0.155135, 0.280044, 0.25979, 0.159914, 0.0663627, 0.0152241, 0.0020789, 0.000242528, 0.000024927],
  [0.00665496, 0.188684, 0.555648, 0.277021, 0.0520424, 0.00716313, 0.000710023, 0.000189272, 0.0000212918, 0, 0, 0, 0],
];

export const BANDAS = 13;
const f = (n) => (Number.isInteger(n) ? n.toFixed(1) : String(n));

// Código GLSL: funciones para pasar de RGB (sRGB) a "KS" por banda y de vuelta.
export const GLSL_ESPECTRO = `
const int BANDAS = ${BANDAS};
const vec4 BASE_A[BANDAS] = vec4[BANDAS](
${BASE.W.map((_, k) => `  vec4(${f(BASE.W[k])}, ${f(BASE.C[k])}, ${f(BASE.M[k])}, ${f(BASE.Y[k])})`).join(',\n')}
);
const vec3 BASE_B[BANDAS] = vec3[BANDAS](
${BASE.R.map((_, k) => `  vec3(${f(BASE.R[k])}, ${f(BASE.G[k])}, ${f(BASE.B[k])})`).join(',\n')}
);
const vec3 CMF[BANDAS] = vec3[BANDAS](
${CMF[0].map((_, k) => `  vec3(${f(CMF[0][k])}, ${f(CMF[1][k])}, ${f(CMF[2][k])})`).join(',\n')}
);

vec3 sRGB_a_lineal(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
}
vec3 lineal_a_sRGB(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

// Suma a "ks" la curva KS del color (RGB lineal) multiplicada por su peso (concentración).
void sumar_ks(vec3 l, float peso, inout float ks[BANDAS]) {
  float w = min(l.r, min(l.g, l.b));
  l -= w;
  float c = min(l.g, l.b);
  float m = min(l.r, l.b);
  float y = min(l.r, l.g);
  float r = max(0.0, min(l.r - l.b, l.r - l.g));
  float g = max(0.0, min(l.g - l.b, l.g - l.r));
  float b = max(0.0, min(l.b - l.g, l.b - l.r));
  vec4 pa = vec4(w, c, m, y);
  vec3 pb = vec3(r, g, b);
  for (int k = 0; k < BANDAS; k++) {
    float R = max(1.1920929e-7, dot(pa, BASE_A[k]) + dot(pb, BASE_B[k]));
    ks[k] += (1.0 - R) * (1.0 - R) / (2.0 * R) * peso;
  }
}

// De los KS promediados (ya divididos por el peso total) al color RGB lineal.
vec3 ks_a_lineal(float ks[BANDAS]) {
  vec3 xyz = vec3(0.0);
  for (int k = 0; k < BANDAS; k++) {
    float s = ks[k];
    float R = 1.0 + s - sqrt(s * s + 2.0 * s);
    xyz += CMF[k] * R;
  }
  return vec3(
    dot(vec3(3.2409699419, -1.5373831776, -0.4986107603), xyz),
    dot(vec3(-0.9692436363, 1.8759675015, 0.0415550574), xyz),
    dot(vec3(0.0556300797, -0.2039769589, 1.0569715143), xyz));
}
`;

// ---- La misma cuenta en JavaScript ----
// Para lo que es igual en todos los píxeles (por ejemplo, el color del spray): se calcula una vez en el procesador y la GPU
// solo recibe el resultado. Es exactamente lo que hacen `sumar_ks` y `ks_a_lineal` de arriba.

export function sRGBaLineal(c) {
  return c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
}

// Las 13 curvas KS de un color (RGB lineal), con peso 1.
export function curvaKS(l) {
  const w = Math.min(l[0], l[1], l[2]);
  const r0 = l[0] - w, g0 = l[1] - w, b0 = l[2] - w;
  const c = Math.min(g0, b0), m = Math.min(r0, b0), y = Math.min(r0, g0);
  const r = Math.max(0, Math.min(r0 - b0, r0 - g0));
  const g = Math.max(0, Math.min(g0 - b0, g0 - r0));
  const b = Math.max(0, Math.min(b0 - g0, b0 - r0));
  const ks = new Float32Array(BANDAS);
  for (let k = 0; k < BANDAS; k++) {
    const R = Math.max(1.1920929e-7, w * BASE.W[k] + c * BASE.C[k] + m * BASE.M[k] + y * BASE.Y[k] + r * BASE.R[k] + g * BASE.G[k] + b * BASE.B[k]);
    ks[k] = ((1 - R) * (1 - R)) / (2 * R);
  }
  return ks;
}

// De las 13 curvas KS (ya promediadas) al color RGB lineal.
export function linealDeKS(ks) {
  let x = 0, y = 0, z = 0;
  for (let k = 0; k < BANDAS; k++) {
    const s = ks[k];
    const R = 1 + s - Math.sqrt(s * s + 2 * s);
    x += CMF[0][k] * R;
    y += CMF[1][k] * R;
    z += CMF[2][k] * R;
  }
  return [
    3.2409699419 * x - 1.5373831776 * y - 0.4986107603 * z,
    -0.9692436363 * x + 1.8759675015 * y + 0.0415550574 * z,
    0.0556300797 * x - 0.2039769589 * y + 1.0569715143 * z,
  ];
}
