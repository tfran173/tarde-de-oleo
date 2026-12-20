// Mezcla de colores como pintura real, con spectral.js (MIT, Kubelka-Munk).
//
// Idea corta: la zona de mezcla de la paleta es una cuadrícula chica (cada celda guarda un color y
// cuánta pintura hay). Cuando el pincel pasa por encima:
//   1. se lleva un poco de lo que hay (el pincel cambia de color),
//   2. deja un poco de lo que traía (la celda cambia de color).
// Los colores se mezclan con spectral.js, no sumando rojo, verde y azul: azul + amarillo da verde.

import * as espectral from 'spectral.js';

// spectral.js es un módulo UMD: según cómo lo empaquete Vite, viene en `default` o suelto.
const spectral = espectral.default ?? espectral;
const { Color, mix } = spectral;

export const COLORES = [
  { id: 'blanco', nombre: 'Blanco titanio', hex: '#F4F1EA' },
  { id: 'amarillo', nombre: 'Amarillo cadmio', hex: '#FEC200' },
  { id: 'ocre', nombre: 'Ocre', hex: '#C99A3C' },
  { id: 'rojo', nombre: 'Rojo cadmio', hex: '#E03A1E' },
  { id: 'carmin', nombre: 'Carmín', hex: '#9A1236' },
  { id: 'ultramar', nombre: 'Azul ultramar', hex: '#1F2E8C' },
  { id: 'verde', nombre: 'Verde vejiga', hex: '#4B6A28' },
  { id: 'tierra', nombre: 'Tierra sombra tostada', hex: '#4A2E1C' },
  // Los dos difíciles (pedido de Tomas). Ni el negro ni el gris son puros: así spectral.js los mezcla
  // como tubos de verdad (negro + amarillo = verde oliva, gris de Payne + blanco = azul grisáceo claro).
  { id: 'negro', nombre: 'Negro marfil', hex: '#1B1A19' },
  { id: 'gris', nombre: 'Gris de Payne', hex: '#5D6670' },
];

export function hexDe(color) {
  return color.toString({ format: 'hex' });
}

// Mezcla dos colores de spectral con pesos (los pesos se normalizan solos).
export function mezclar(a, pesoA, b, pesoB) {
  if (pesoB <= 0) return a;
  if (pesoA <= 0) return b;
  return mix([a, pesoA], [b, pesoB]);
}

// Color de varias celdas a la vez (promedio por cantidad de pintura).
function promedio(lista) {
  if (lista.length === 1) return lista[0][0];
  return mix(...lista);
}

export function crearMezcla(columnas, filas) {
  const n = columnas * filas;
  const colores = new Array(n).fill(null); // Color de spectral por celda
  const cantidad = new Float32Array(n); // 0 = vacía, 1 = mucha pintura

  function vaciar() {
    colores.fill(null);
    cantidad.fill(0);
  }

  // Recorre las celdas dentro de un círculo (en celdas) y avisa con su cercanía al centro (1 = centro).
  function alrededor(cx, cy, radio, valida, cada) {
    const x0 = Math.max(0, Math.floor(cx - radio));
    const x1 = Math.min(columnas - 1, Math.ceil(cx + radio));
    const y0 = Math.max(0, Math.floor(cy - radio));
    const y1 = Math.min(filas - 1, Math.ceil(cy + radio));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / radio;
        if (d >= 1) continue;
        if (valida && !valida(x, y)) continue;
        cada(y * columnas + x, 1 - d * d);
      }
    }
  }

  // Lo que hay bajo el pincel: color promedio y cuánta pintura (para que el pincel se la lleve).
  function muestrear(cx, cy, radio, valida) {
    const lista = [];
    let total = 0;
    alrededor(cx, cy, radio, valida, (i, f) => {
      if (cantidad[i] < 0.03) return;
      lista.push([colores[i], f * cantidad[i]]);
      total += f * cantidad[i];
    });
    if (!lista.length) return null;
    return { color: promedio(lista), peso: total / Math.max(6, lista.length), celdas: lista.length };
  }

  // Cuánta pintura hay bajo la herramienta, de 0 (madera pelada) a 1 (huella llena de pintura gruesa). Sirve para el sonido.
  function espesor(cx, cy, radio, valida) {
    let suma = 0;
    let peso = 0;
    alrededor(cx, cy, radio, valida, (i, f) => {
      peso += f;
      suma += f * cantidad[i];
    });
    return peso > 0 ? Math.min(1, suma / peso) : 0;
  }

  // El pincel (con su color y su carga) pasa por la mezcla: deja pintura y se lleva un poco.
  // Devuelve el color nuevo del pincel y su carga nueva.
  function pasarPincel(cx, cy, radio, pincel, valida) {
    const dep = 0.25 + 0.75 * pincel.carga; // un pincel casi seco deja poco
    const bajo = muestrear(cx, cy, radio, valida);
    alrededor(cx, cy, radio, valida, (i, f) => {
      const hay = cantidad[i];
      const dejado = f * dep * 0.9;
      if (hay < 0.03) {
        colores[i] = pincel.color;
        cantidad[i] = Math.min(1, dejado * 1.2);
      } else {
        colores[i] = mezclar(colores[i], hay, pincel.color, dejado);
        cantidad[i] = Math.min(1, hay + dejado * 0.5);
      }
    });
    if (!bajo) return { color: pincel.color, carga: Math.max(0, pincel.carga - 0.012) };
    // Se lleva un poco de lo que había (mientras más pintura, más se lleva).
    const k = Math.min(0.5, 0.18 + bajo.peso * 0.35);
    return {
      color: mezclar(pincel.color, 1 - k, bajo.color, k),
      carga: Math.min(1, pincel.carga + 0.04 * bajo.peso),
    };
  }

  // La espátula no deja ni se lleva color: junta y reparte lo que hay, mezclándolo en el sitio.
  function espatular(cx, cy, radio, dx, dy, valida) {
    const bajo = muestrear(cx, cy, radio, valida);
    if (!bajo) return;
    // Junta el color y lo corre un poco en la dirección del trazo.
    alrededor(cx, cy, radio, valida, (i, f) => {
      const m = f * 0.45;
      if (cantidad[i] < 0.03) {
        colores[i] = bajo.color;
        cantidad[i] = Math.min(1, bajo.peso * m * 1.2);
      } else {
        colores[i] = mezclar(colores[i], 1 - m, bajo.color, m);
        cantidad[i] += (Math.min(1, bajo.peso * 1.4) - cantidad[i]) * f * 0.25;
      }
    });
    // Un poco de pintura se arrastra hacia donde va la espátula.
    const ax = cx + dx * radio * 0.9;
    const ay = cy + dy * radio * 0.9;
    alrededor(ax, ay, radio * 0.7, valida, (i, f) => {
      const hay = cantidad[i];
      const dejado = f * Math.min(0.5, bajo.peso) * 0.5;
      if (dejado < 0.01) return;
      colores[i] = hay < 0.03 ? bajo.color : mezclar(colores[i], hay, bajo.color, dejado);
      cantidad[i] = Math.min(1, hay + dejado * 0.6);
    });
  }

  // El secador sobre la mezcla: cada celda con pintura se acerca al promedio de las de alrededor (mezcla espectral).
  // No lleva pintura a celdas vacías ni arrastra nada: solo suaviza los límites entre colores.
  function soplar(cx, cy, radio, valida) {
    const bajo = muestrear(cx, cy, radio, valida);
    if (!bajo) return;
    alrededor(cx, cy, radio, valida, (i, f) => {
      if (cantidad[i] < 0.03) return;
      const m = f * 0.3;
      colores[i] = mezclar(colores[i], 1 - m, bajo.color, m);
    });
  }

  // El borrador sobre la mezcla: quita pintura (la deja limpia, sin color).
  function borrar(cx, cy, radio, valida) {
    alrededor(cx, cy, radio, valida, (i, f) => {
      if (cantidad[i] === 0) return;
      cantidad[i] *= 1 - Math.min(1, f * 1.6);
      if (cantidad[i] < 0.03) { cantidad[i] = 0; colores[i] = null; }
    });
  }

  return { columnas, filas, colores, cantidad, vaciar, pasarPincel, espatular, soplar, borrar, muestrear, espesor };
}

export { Color };
