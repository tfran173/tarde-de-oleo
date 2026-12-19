// Tarde de Óleo — Sonido, todo generado en vivo con Web Audio. No hay archivos de audio.
//
// Tres canales, cada uno con su propio volumen (se guardan aparte):
//  · pintura: el roce de cada herramienta, el secador, el spray, la cinta y el cuentagotas, y el roce espeso de mezclar
//    en la paleta de madera (suena más grave y húmedo cuanta más pintura hay debajo, y más fuerte cuanto más rápido).
//  · ambiente: música suave, tarde con pájaros, lluvia o chimenea (o nada).
//  · gata: el ronroneo.
//
// Cada herramienta tiene su propia voz, hecha con capas que se mezclan distinto:
//   cuerpo (roce parejo) + tics (cerdas o grano que rasca) + grave (empuje de la espátula) + metal (hoja deslizando)
//   y golpecitos sueltos (burbujas de la esponja, chirrido del borrador, clic al girar).
// Cada trazo además nace con su propia "personalidad" (tono, brillo, firmeza) y va derivando mientras dura, y todo
// depende de la velocidad, la presión del lápiz y la pintura que lleva el pincel: dos trazos nunca suenan igual.
//
// Android Chrome (y todos los navegadores) no dejan sonar nada hasta que la persona toca la pantalla. El contexto de audio
// se crea con el primer gesto que el navegador acepta, y un vigilante lo reanuda si el sistema lo pausa (pestaña oculta,
// llamada, pantalla apagada, otra app con audio): por eso el ambiente ya no se queda mudo.

const CURVA = (v) => 0.9 * v * v; // el control es lineal, el oído no: así el volumen medio se siente a la mitad

export const CANALES = ['pintura', 'ambiente', 'gata'];
export const AMBIENTES = ['musica', 'tarde', 'lluvia', 'chimenea', 'ninguno'];

// Cómo suena cada herramienta. centro: frecuencia del roce [lento, rápido] (Hz). q: qué tan angosta es la banda.
// techo: frecuencia máxima. ganancia: fuerza general. vel: velocidad (px/s) con la que llega a ~63 % del volumen.
// grano: cuánto tiembla el sonido (cerdas). rapidez: qué tan rápido tiembla. Las capas:
//   cuerpo: nivel del roce parejo.
//   tics: { g nivel, f frecuencia, q, d [densidad lenta, rápida] } granitos sueltos (cerdas, papel, tela).
//   grave: { g nivel, f frecuencia, amp cuánto "empuja y suelta", r qué tan rápido } la pintura que se arrastra.
//   metal: { g nivel, f [lento, rápido] } hoja de metal deslizando (dos resonancias).
const SONIDO_PINCEL = {
  fino: { centro: [1000, 2800], q: 1.0, techo: 5200, ganancia: 3.0, vel: 300, grano: 0.15, rapidez: 1.1,
    cuerpo: 0.45, tics: { g: 0.6, f: 4600, q: 1.0, d: [0.6, 1.8] } },
  redondo: { centro: [440, 1250], q: 0.8, techo: 2800, ganancia: 1.8, vel: 420, grano: 0.12, rapidez: 1.0,
    cuerpo: 0.9, tics: { g: 0.28, f: 3000, q: 0.8, d: [0.5, 1.4] } },
  plano: { centro: [800, 2600], q: 0.5, techo: 4800, ganancia: 1.6, vel: 380, grano: 0.2, rapidez: 1.2,
    cuerpo: 0.8, tics: { g: 0.6, f: 2400, q: 0.6, d: [0.4, 1.2] }, grave: { g: 0.15, f: 420, amp: 0.2, r: 0.8 } },
  grande: { centro: [300, 900], q: 0.6, techo: 2000, ganancia: 1.5, vel: 520, grano: 0.1, rapidez: 0.8,
    cuerpo: 0.85, tics: { g: 0.15, f: 1700, q: 0.6, d: [0.3, 0.9] }, grave: { g: 0.55, f: 260, amp: 0.25, r: 0.7 } },
  // El pincel seco rasca la tela: casi todo son tics agudos y entrecortados.
  seco: { centro: [1300, 3400], q: 1.2, techo: 6000, ganancia: 4.5, vel: 340, grano: 0.62, rapidez: 2.4,
    cuerpo: 0.25, tics: { g: 1.0, f: 3800, q: 0.9, d: [1.0, 2.6] } },
  // La espátula arrastra una capa gruesa: grave, con empujones lentos (agarra y suelta), sin cerdas.
  espatula: { centro: [330, 820], q: 0.45, techo: 1900, ganancia: 1.1, vel: 300, grano: 0.04, rapidez: 0.6,
    cuerpo: 0.4, tics: { g: 0.08, f: 1500, q: 0.6, d: [0.3, 0.8] }, grave: { g: 1.0, f: 380, amp: 0.7, r: 1.0 }, metal: { g: 0.12, f: [1400, 2200] } },
  // El alisador de metal se desliza: un "shhh" fino con dos resonancias de metal.
  alisador: { centro: [600, 1400], q: 0.55, techo: 2800, ganancia: 3.4, vel: 280, grano: 0.05, rapidez: 0.5,
    cuerpo: 0.35, metal: { g: 0.9, f: [1700, 3300] } },
  // La esponja suena sorda y húmeda, con burbujitas (los poros) que revientan.
  esponja: { centro: [240, 700], q: 0.4, techo: 1500, ganancia: 1.2, vel: 300, grano: 0.38, rapidez: 1.7,
    cuerpo: 0.8, tics: { g: 0.2, f: 1500, q: 0.6, d: [0.4, 1.0] } },
  // El borrador es goma: un roce sordo y medio opaco, con algún chirrido.
  borrador: { centro: [450, 1300], q: 0.7, techo: 2600, ganancia: 2.8, vel: 380, grano: 0.3, rapidez: 1.0,
    cuerpo: 0.7, tics: { g: 0.35, f: 2800, q: 0.8, d: [0.5, 1.3] } },
  // Mezclar en la paleta: pintura espesa que se arrastra sobre madera. Grave y húmeda, con empujones lentos (agarra y suelta).
  // madera: lo que queda cuando no hay pintura debajo (un roce de madera seca, muy bajito). Cuanta más pintura, más espeso suena.
  mezcla: { centro: [190, 560], q: 0.5, techo: 1400, ganancia: 1.9, vel: 240, grano: 0.28, rapidez: 1.2, madera: 0.28,
    cuerpo: 0.6, tics: { g: 0.14, f: 1300, q: 0.7, d: [0.4, 1.0] }, grave: { g: 1.0, f: 300, amp: 0.55, r: 0.9 } },
  // La cinta al tenderla: papel que se despega, un crujido fino y rápido.
  cinta: { centro: [1700, 3300], q: 0.9, techo: 5200, ganancia: 4.0, vel: 380, grano: 0.72, rapidez: 3.4,
    cuerpo: 0.3, tics: { g: 1.0, f: 3300, q: 0.7, d: [1.2, 2.6] } },
};
// La espátula y el alisador siempre deslizan igual de suave, y el borrador y la cinta no llevan pintura.
const SIN_CARGA = ['espatula', 'alisador', 'borrador', 'cinta'];
const SIN_DESPEGUE = ['borrador', 'cinta', 'alisador', 'seco'];

// El secador: un motor grave (diente de sierra suave + armónicos) y mucho aire en banda media, con ráfagas. Se oye "hueco",
// muy distinto del siseo agudo del spray.
const SONIDO_SECADOR = {
  motor: [[104, 0.5], [208, 0.3], [312, 0.12]],
  aire: { centro: 1100, q: 0.5, techo: 4200 },
  base: 0.3,
  vel: 320,
  ganancia: 0.6,
};

// El spray: siseo alto y ancho, con granitos finos (gotas) encima.
const SONIDO_SPRAY = {
  aire: { centro: 3600, q: 0.55, techo: 7500, suelo: 1500 },
  base: 0.7,
  vel: 380,
  ganancia: 0.62,
  flujo: { prof: 0.14, rapidez: 0.8 },
};

// Ronroneo: ~25 pulsos por segundo. Lo que hace que se oiga en el parlante del celular (que no baja de ~300 Hz) son
// los tonos medios que van dentro de cada pulso; los graves quedan para audífonos y notebook.
const RONRONEO = {
  pulsos: 25, // Hz
  nivel: 1.0,
  caricia: 1.6, // cuánto sube al tocar a la gata
  caricia_ms: 4500,
  respiracion: 0.23, // Hz: sube y baja como el pecho de la gata
  entrada: 1.0, // s en aparecer
  salida: 1.0, // s en apagarse
};

const ACORDES = [
  [146.83, 220.0, 329.63, 369.99], // Re mayor con novena
  [123.47, 185.0, 220.0, 293.66], // Si menor 7
  [98.0, 146.83, 246.94, 369.99], // Sol mayor 7
  [110.0, 164.81, 246.94, 277.18], // La con segunda
];
const NOTAS = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66]; // escala pentatónica de Re: no choca con ningún acorde

function azar(a, b) {
  return a + Math.random() * (b - a);
}
const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
const cede = () => new Promise((r) => setTimeout(r, 0));

// ---- Ruido y respuestas de eco, generados una sola vez ----

// Cierra un bucle: el final se mezcla con el principio para que no se oiga el empalme (potencia constante).
function cerrarBucle(bruto, n, cruce, destino) {
  for (let i = 0; i < n; i++) {
    if (i < cruce) {
      const k = (i / cruce) * Math.PI * 0.5;
      destino[i] = bruto[i] * Math.sin(k) + bruto[n + i] * Math.cos(k);
    } else destino[i] = bruto[i];
  }
}

// Ruido rosa (suave, sin silbidos agudos).
function crearRuido(ctx, segundos) {
  const n = Math.floor(ctx.sampleRate * segundos);
  const cruce = Math.floor(ctx.sampleRate * 0.3);
  const bruto = new Float32Array(n + cruce);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < bruto.length; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.016898;
    bruto[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    b6 = w * 0.115926;
  }
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  cerrarBucle(bruto, n, cruce, buf.getChannelData(0));
  return buf;
}

// Temblor lento (para el "grano" de las cerdas): ruido aplastado hacia lo grave, entre -1 y 1.
function crearTemblor(ctx, segundos) {
  const n = Math.floor(ctx.sampleRate * segundos);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let y = 0;
  // Se recorre dos veces para que el final enlace con el principio sin salto.
  for (let pasada = 0; pasada < 2; pasada++) {
    for (let i = 0; i < n; i++) {
      y += ((Math.random() * 2 - 1) - y) * 0.004;
      if (pasada === 1) d[i] = y;
    }
  }
  let max = 0;
  for (let i = 0; i < n; i++) max = Math.max(max, Math.abs(d[i]));
  for (let i = 0; i < n; i++) d[i] /= max || 1;
  const f = Math.floor(n * 0.02);
  for (let i = 0; i < f; i++) {
    const k = i / f;
    d[n - f + i] = d[n - f + i] * (1 - k) + d[i] * k;
  }
  return buf;
}

// Granitos sueltos: impulsos al azar (unos fuertes, la mayoría suaves). Pasados por un filtro suenan a cerdas, papel o tela.
// Con playbackRate se cambia cuántos hay por segundo.
function crearGranos(ctx, segundos, porSegundo) {
  const n = Math.floor(ctx.sampleRate * segundos);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  const p = porSegundo / ctx.sampleRate;
  for (let i = 0; i < n; i++) {
    if (Math.random() < p) {
      const a = Math.pow(Math.random(), 2.2);
      d[i] = (Math.random() < 0.5 ? -1 : 1) * a;
      if (i + 1 < n) d[i + 1] = -d[i] * 0.5; // un rebote corto: suena a "tic" y no a golpe seco
    }
  }
  return buf;
}

// Eco largo y oscuro, como una sala grande y blanda.
function crearEco(ctx, segundos) {
  const n = Math.floor(ctx.sampleRate * segundos);
  const buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let y = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      y += ((Math.random() * 2 - 1) - y) * 0.3; // quita agudos
      d[i] = y * Math.pow(1 - t, 3.2);
    }
  }
  return buf;
}

// Lluvia: un colchón de gotitas finas + gotas sueltas más claras + algunas graves sobre el techo. Estéreo, en bucle.
async function crearLluvia(ctx, segundos) {
  const sr = ctx.sampleRate;
  const n = Math.floor(sr * segundos);
  const cruce = Math.floor(sr * 0.5);
  const L = n + cruce;
  const buf = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const lecho = new Float32Array(L);
    let a = 0, b = 0;
    const kA = 1 - Math.exp((-2 * Math.PI * 6500) / sr);
    const kB = 1 - Math.exp((-2 * Math.PI * 500) / sr);
    let ss = 0;
    for (let i = 0; i < L; i++) {
      const w = Math.random() * 2 - 1;
      a += (w - a) * kA;
      b += (a - b) * kB;
      lecho[i] = a - b;
      ss += lecho[i] * lecho[i];
    }
    const esc = 0.07 / Math.sqrt(ss / L);
    const fase = Math.random() * 6.28;
    for (let i = 0; i < L; i++) lecho[i] *= esc * (1 + 0.22 * Math.sin((i / n) * 6.2832 * 3 + fase) + 0.12 * Math.sin((i / n) * 6.2832 * 7 + fase * 2));
    const gota = (pos, amp, f, tau) => {
      const len = Math.min(L - pos, Math.floor(tau * sr * 6));
      const w = (2 * Math.PI * f) / sr;
      for (let j = 0; j < len; j++) lecho[pos + j] += amp * Math.sin(w * j) * Math.exp(-j / (tau * sr));
    };
    for (let k = 0, m = Math.floor((L / sr) * 120); k < m; k++) {
      gota(Math.floor(Math.random() * (L - 1)), Math.pow(Math.random(), 2.2) * 0.5 + 0.03, azar(1600, 6800), azar(0.0012, 0.0055));
    }
    for (let k = 0, m = Math.floor((L / sr) * 14); k < m; k++) {
      gota(Math.floor(Math.random() * (L - 1)), azar(0.1, 0.3), azar(250, 750), azar(0.01, 0.022));
    }
    cerrarBucle(lecho, n, cruce, buf.getChannelData(c));
    await cede();
  }
  return buf;
}

// Chimenea: un rugido grave y cálido que parpadea + chasquidos de leña (pequeños, en racimos y algún golpe grave). Estéreo, en bucle.
async function crearChimenea(ctx, segundos) {
  const sr = ctx.sampleRate;
  const n = Math.floor(sr * segundos);
  const cruce = Math.floor(sr * 0.5);
  const L = n + cruce;
  const buf = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const lecho = new Float32Array(L);
    let y = 0, z = 0, m = 0;
    const k1 = 1 - Math.exp((-2 * Math.PI * 170) / sr);
    const k2 = 1 - Math.exp((-2 * Math.PI * 700) / sr);
    let nivel = 1, objetivo = 1, ss = 0;
    const paso = Math.floor(sr / 25);
    for (let i = 0; i < L; i++) {
      if (i % paso === 0) objetivo = azar(0.55, 1.25);
      nivel += (objetivo - nivel) * 0.0006;
      const w = Math.random() * 2 - 1;
      y += (w - y) * k1; // rugido grave
      z += (w - z) * k2;
      m += (z - m) * k1; // soplo medio (z menos lo grave)
      lecho[i] = (y * 2.2 + (z - m) * 0.9) * nivel;
      ss += lecho[i] * lecho[i];
    }
    const esc = 0.07 / Math.sqrt(ss / L);
    for (let i = 0; i < L; i++) lecho[i] *= esc;
    const chasquido = (pos, amp, tau, grave = 0) => {
      const len = Math.min(L - pos, Math.floor(tau * sr * 7));
      let previo = 0;
      for (let j = 0; j < len; j++) {
        const x = (Math.random() * 2 - 1) * Math.exp(-j / (tau * sr));
        lecho[pos + j] += amp * (x - previo * 0.9); // se resta lo anterior: queda un "tic" agudo
        previo = x;
        if (grave) lecho[pos + j] += amp * 0.8 * Math.sin((2 * Math.PI * grave * j) / sr) * Math.exp(-j / (0.03 * sr));
      }
    };
    for (let k = 0, q = Math.floor((L / sr) * 10); k < q; k++) chasquido(Math.floor(Math.random() * (L - 1)), Math.pow(Math.random(), 3) * 0.55 + 0.04, azar(0.0006, 0.002));
    for (let k = 0, q = Math.floor((L / sr) * 1.3); k < q; k++) {
      let pos = Math.floor(Math.random() * (L - sr * 0.3));
      for (let p = 0, cuantos = 3 + Math.floor(Math.random() * 5); p < cuantos; p++) {
        chasquido(pos, azar(0.1, 0.35), azar(0.0005, 0.0014));
        pos += Math.floor(sr * azar(0.008, 0.035));
      }
    }
    for (let k = 0, q = Math.floor((L / sr) * 0.45); k < q; k++) chasquido(Math.floor(Math.random() * (L - sr * 0.2)), azar(0.4, 0.8), azar(0.002, 0.004), azar(140, 260));
    cerrarBucle(lecho, n, cruce, buf.getChannelData(c));
    await cede();
  }
  return buf;
}

// La onda de un pulso de ronroneo: una "joroba" corta que se repite 25 veces por segundo. Se pasa a series de Fourier
// para que el oscilador la dibuje; la parte constante se la pone aparte el volumen base.
function ondaPulso(ctx) {
  const N = 128;
  const p = new Float32Array(N);
  let media = 0;
  for (let k = 0; k < N; k++) {
    p[k] = Math.pow(0.5 + 0.5 * Math.cos((2 * Math.PI * k) / N), 2.2);
    media += p[k] / N;
  }
  const H = 18;
  const real = new Float32Array(H + 1);
  const imag = new Float32Array(H + 1);
  for (let h = 1; h <= H; h++) {
    let a = 0;
    for (let k = 0; k < N; k++) a += p[k] * Math.cos((2 * Math.PI * h * k) / N);
    real[h] = (2 / N) * a;
  }
  return { onda: ctx.createPeriodicWave(real, imag, { disableNormalization: true }), media };
}

// ---- Ambientes ----
// Cada uno devuelve { salida, parar }: salida es una ganancia que se conecta al canal del ambiente y parar() deja de programar cosas.

function ambienteMusica(ctx, ruido, eco) {
  const salida = ctx.createGain();
  salida.gain.value = 0.6;

  // Colchón de acordes: 4 voces, cada una con dos osciladores apenas desafinados, su octava (para que se oiga en
  // parlantes chicos) y una respiración lenta.
  const colchon = ctx.createGain();
  colchon.gain.value = 0.2;
  colchon.connect(salida);
  colchon.connect(eco);
  const voces = ACORDES[0].map((f, i) => {
    const g = ctx.createGain();
    g.gain.value = 0.6;
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.value = 1400;
    const a = ctx.createOscillator();
    a.type = 'sine';
    a.frequency.value = f;
    const b = ctx.createOscillator();
    b.type = 'triangle';
    b.frequency.value = f;
    b.detune.value = 5 + i * 1.5;
    const gb = ctx.createGain();
    gb.gain.value = 0.35;
    const c = ctx.createOscillator();
    c.type = 'sine';
    c.frequency.value = f * 2;
    const gc = ctx.createGain();
    gc.gain.value = 0.42;
    a.connect(g);
    b.connect(gb).connect(g);
    c.connect(gc).connect(g);
    g.connect(filtro).connect(colchon);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05 + i * 0.023;
    const prof = ctx.createGain();
    prof.gain.value = 0.35;
    lfo.connect(prof).connect(g.gain);
    a.start();
    b.start();
    c.start();
    lfo.start();
    return { a, b, c };
  });

  // Soplo de aire muy suave que sube y baja despacio.
  const aire = ctx.createBufferSource();
  aire.buffer = ruido;
  aire.loop = true;
  const aireBanda = ctx.createBiquadFilter();
  aireBanda.type = 'bandpass';
  aireBanda.frequency.value = 520;
  aireBanda.Q.value = 0.5;
  const aireGan = ctx.createGain();
  aireGan.gain.value = 0.26;
  const aireLfo = ctx.createOscillator();
  aireLfo.frequency.value = 0.037;
  const aireProf = ctx.createGain();
  aireProf.gain.value = 0.15;
  aireLfo.connect(aireProf).connect(aireGan.gain);
  const aireFrec = ctx.createOscillator();
  aireFrec.frequency.value = 0.021;
  const aireFrecProf = ctx.createGain();
  aireFrecProf.gain.value = 200;
  aireFrec.connect(aireFrecProf).connect(aireBanda.frequency);
  aire.connect(aireBanda).connect(aireGan).connect(salida);
  aireGan.connect(eco);
  aire.start();
  aireLfo.start();
  aireFrec.start();

  // Cambia de acorde cada tanto, deslizando las notas.
  let acorde = 0;
  let tAcorde = 0;
  function siguienteAcorde() {
    if (ctx.state === 'running') {
      acorde = (acorde + 1) % ACORDES.length;
      const t = ctx.currentTime;
      voces.forEach((v, i) => {
        v.a.frequency.setTargetAtTime(ACORDES[acorde][i], t, 3.5);
        v.b.frequency.setTargetAtTime(ACORDES[acorde][i], t, 3.5);
        v.c.frequency.setTargetAtTime(ACORDES[acorde][i] * 2, t, 3.5);
      });
    }
    tAcorde = setTimeout(siguienteAcorde, azar(19000, 28000));
  }
  tAcorde = setTimeout(siguienteAcorde, azar(15000, 22000));

  // Notas sueltas, como una caja de música lejana.
  let tNota = 0;
  function nota() {
    if (ctx.state === 'running') {
      const t = ctx.currentTime + 0.05;
      const f = NOTAS[Math.floor(Math.random() * NOTAS.length)];
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const o2 = ctx.createOscillator(); // un armónico flojo da el timbre de campanita
      o2.type = 'sine';
      o2.frequency.value = f * 2.005;
      const g2 = ctx.createGain();
      g2.gain.value = 0.22;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.025);
      g.gain.setTargetAtTime(0, t + 0.03, 0.9);
      const pan = ctx.createStereoPanner();
      pan.pan.value = azar(-0.6, 0.6);
      o.connect(g);
      o2.connect(g2).connect(g);
      g.connect(pan);
      pan.connect(salida);
      pan.connect(eco);
      o.start(t);
      o2.start(t);
      o.stop(t + 6);
      o2.stop(t + 6);
    }
    tNota = setTimeout(nota, azar(5500, 13000));
  }
  tNota = setTimeout(nota, 2500);

  return {
    salida,
    parar() {
      clearTimeout(tAcorde);
      clearTimeout(tNota);
      for (const v of voces) for (const o of [v.a, v.b, v.c]) { try { o.stop(); } catch { /* ya parada */ } }
      try { aire.stop(); aireLfo.stop(); aireFrec.stop(); } catch { /* ya parada */ }
    },
  };
}

// Tarde con pájaros: una brisa suave y, cada tanto, un pájaro (trino, silbido, piíos o una paloma lejana).
function ambienteTarde(ctx, ruido, eco) {
  const salida = ctx.createGain();
  salida.gain.value = 2.6;

  const brisa = ctx.createBufferSource();
  brisa.buffer = ruido;
  brisa.loop = true;
  brisa.playbackRate.value = 0.9;
  const banda = ctx.createBiquadFilter();
  banda.type = 'bandpass';
  banda.frequency.value = 600;
  banda.Q.value = 0.45;
  const gBrisa = ctx.createGain();
  gBrisa.gain.value = 0.2;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.06;
  const prof = ctx.createGain();
  prof.gain.value = 0.12;
  lfo.connect(prof).connect(gBrisa.gain);
  const lfoF = ctx.createOscillator();
  lfoF.frequency.value = 0.031;
  const profF = ctx.createGain();
  profF.gain.value = 260;
  lfoF.connect(profF).connect(banda.frequency);
  brisa.connect(banda).connect(gBrisa).connect(salida);
  brisa.start();
  lfo.start();
  lfoF.start();

  const envioEco = ctx.createGain();
  envioEco.gain.value = 1;
  envioEco.connect(eco);

  function ave() {
    if (ctx.state !== 'running') return;
    const t0 = ctx.currentTime + 0.05;
    const lejos = Math.random();
    const nivel = azar(0.1, 0.22) * (1 - 0.55 * lejos);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const g = ctx.createGain();
    g.gain.value = 0;
    const pan = ctx.createStereoPanner();
    pan.pan.value = azar(-0.8, 0.8);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 9000 - 5500 * lejos; // lejos se apaga lo agudo
    const send = ctx.createGain();
    send.gain.value = 0.3 + 0.5 * lejos;
    osc.connect(g).connect(lp).connect(pan);
    pan.connect(salida);
    pan.connect(send).connect(envioEco);
    let t = t0;
    const nota = (f0, f1, dur, amp = 1, ataque = 0.2) => {
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(60, f1), t + dur);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(nivel * amp, t + dur * ataque);
      g.gain.linearRampToValueAtTime(0, t + dur);
      t += dur;
    };
    const sorteo = Math.random();
    let vibrato = null;
    if (sorteo < 0.36) { // trino: una tira de notitas rápidas que suben y bajan
      const base = azar(2800, 4800);
      for (let i = 0, n = 5 + Math.floor(Math.random() * 6); i < n; i++) {
        const f0 = base * azar(0.9, 1.18);
        nota(f0, f0 * azar(0.78, 1.28), azar(0.045, 0.09), azar(0.5, 1));
        t += azar(0.018, 0.05);
      }
      vibrato = true;
    } else if (sorteo < 0.64) { // silbido: pocas notas largas que se deslizan
      const f0 = azar(1800, 2700);
      for (let i = 0, n = 2 + Math.floor(Math.random() * 3); i < n; i++) {
        const sube = Math.random() < 0.6;
        nota(f0 * azar(0.95, 1.1), f0 * (sube ? azar(1.25, 1.6) : azar(0.6, 0.85)), azar(0.18, 0.36), 1, 0.3);
        t += azar(0.1, 0.26);
      }
    } else if (sorteo < 0.9) { // piíos: chillidos cortos que suben
      const f0 = azar(3400, 4500);
      for (let i = 0, n = 3 + Math.floor(Math.random() * 3); i < n; i++) {
        nota(f0, f0 * azar(1.2, 1.45), 0.055, 1, 0.3);
        t += azar(0.06, 0.1);
      }
    } else { // paloma: "cu-cu-cuuu" grave, redondo y lento
      const base = azar(420, 520);
      for (const [dur, esp] of [[0.3, 0.12], [0.2, 0.12], [0.2, 0.12], [0.45, 0]]) {
        nota(base * 1.05, base * 0.94, dur, 0.9, 0.45);
        t += esp;
      }
    }
    if (vibrato) {
      const v = ctx.createOscillator();
      v.frequency.value = azar(22, 34);
      const vg = ctx.createGain();
      vg.gain.value = azar(40, 110);
      v.connect(vg).connect(osc.frequency);
      v.start(t0);
      v.stop(t + 0.1);
    }
    osc.start(t0);
    osc.stop(t + 0.1);
    osc.onended = () => { for (const nodo of [g, lp, pan, send]) nodo.disconnect(); };
  }
  let tAve = 0;
  function siguiente() {
    ave();
    if (Math.random() < 0.3) setTimeout(ave, azar(350, 1100)); // a veces otro le contesta
    tAve = setTimeout(siguiente, azar(2200, 7500));
  }
  tAve = setTimeout(siguiente, 900);

  return {
    salida,
    parar() {
      clearTimeout(tAve);
      try { brisa.stop(); lfo.stop(); lfoF.stop(); } catch { /* ya parada */ }
    },
  };
}

// Lluvia y chimenea: un bucle estéreo ya armado (se prepara una vez, en trozos, para no trabar la pantalla).
function ambienteBucle(ctx, crear, segundos, nivel, filtro) {
  const salida = ctx.createGain();
  salida.gain.value = nivel;
  let fuente = null;
  let parada = false;
  crear(ctx, segundos).then((buf) => {
    if (parada) return;
    fuente = ctx.createBufferSource();
    fuente.buffer = buf;
    fuente.loop = true;
    if (filtro) {
      const f = ctx.createBiquadFilter();
      f.type = filtro.tipo;
      f.frequency.value = filtro.f;
      fuente.connect(f).connect(salida);
    } else fuente.connect(salida);
    fuente.start();
  });
  return {
    salida,
    parar() {
      parada = true;
      try { fuente?.stop(); } catch { /* ya parada */ }
    },
  };
}

// ---- API ----

export function crearSonido({ volumenes = {}, silenciado = false, ambiente = 'musica' } = {}) {
  let ctx = null;
  let master = null;
  const buses = {};
  let voz = null; // cadena del roce del pincel
  let secador = null; // cadena del secador
  let spray = null; // cadena del spray
  let ruido = null;
  let granos = null;
  let eco = null;
  let ronroneo = null; // cadena del ronroneo (solo existe mientras está encendido)
  let quiereRonronear = false;
  let tCaricia = 0;
  let ambienteQuiere = AMBIENTES.includes(ambiente) ? ambiente : 'musica';
  let ambienteSuena = null; // { nombre, ...ambiente, enlace }
  const vol = { pintura: 0.65, ambiente: 0.5, gata: 0.7 };
  for (const c of CANALES) if (typeof volumenes[c] === 'number') vol[c] = limitar(volumenes[c], 0, 1);
  let mudo = silenciado;
  let tSuspender = 0;
  const trazos = new Map(); // id -> { x, y, v, ultimo, ... }
  let intervalo = 0;
  let ultimoTic = 0;
  let vigilante = 0;

  function iniciar() {
    if (ctx) return;
    const Contexto = window.AudioContext || window.webkitAudioContext;
    if (!Contexto) return;
    try {
      ctx = new Contexto({ latencyHint: 'interactive' });
    } catch {
      return; // sin audio: la app sigue funcionando en silencio
    }
    // Un compresor suave cuida los oídos si todo coincide fuerte a la vez.
    const compresor = ctx.createDynamicsCompressor();
    compresor.threshold.value = -16;
    compresor.knee.value = 24;
    compresor.ratio.value = 3;
    compresor.attack.value = 0.02;
    compresor.release.value = 0.3;
    compresor.connect(ctx.destination);
    master = ctx.createGain();
    master.gain.value = mudo ? 0 : 1;
    master.connect(compresor);
    for (const c of CANALES) {
      buses[c] = ctx.createGain();
      buses[c].gain.value = CURVA(vol[c]);
      buses[c].connect(master);
    }

    ruido = crearRuido(ctx, 4);
    granos = crearGranos(ctx, 3, 260);
    eco = ctx.createConvolver();
    eco.buffer = crearEco(ctx, 4.5);
    const envioEco = ctx.createGain();
    envioEco.gain.value = 0.9;
    eco.connect(envioEco).connect(buses.ambiente);

    voz = crearVoz();
    secador = crearSecador();
    spray = crearSpray();
    aplicarAmbiente();
    actualizarRonroneo(); // si estaba encendido de antes, empieza ahora que ya hay audio

    // Si el sistema pausa el audio (llamada, otra app, pantalla apagada) y la pestaña sigue a la vista, se vuelve a pedir.
    ctx.addEventListener('statechange', () => {
      if (ctx.state !== 'running') {
        trazosSilenciar();
        if (!mudo && !document.hidden) setTimeout(reanudar, 250);
      }
    });
    // Vigilante: cada par de segundos mira que el audio siga vivo (algunos Android lo dejan en "suspended" sin avisar).
    vigilante = setInterval(reanudar, 2000);
    if (import.meta.env.DEV) window.__sonidoDepurar = { ctx, master, buses, voz, secador, spray, ambiente: () => ambienteSuena, ronroneo: () => ronroneo };
  }

  // Granitos que se cuelan en las capas de "tics" (cerdas, papel, gotas).
  function fuenteGranos(rate = 1) {
    const f = ctx.createBufferSource();
    f.buffer = granos;
    f.loop = true;
    f.playbackRate.value = rate;
    return f;
  }

  function crearVoz() {
    const salida = ctx.createGain();
    salida.gain.value = 0;
    const pan = ctx.createStereoPanner();
    salida.connect(pan).connect(buses.pintura);

    // Cuerpo: roce parejo con "grano" (el temblor mueve el nivel, así suenan las cerdas)
    const fuente = ctx.createBufferSource();
    fuente.buffer = ruido;
    fuente.loop = true;
    const banda = ctx.createBiquadFilter();
    banda.type = 'bandpass';
    banda.frequency.value = 800;
    banda.Q.value = 0.8;
    const grano = ctx.createGain();
    grano.gain.value = 1;
    const techo = ctx.createBiquadFilter();
    techo.type = 'lowpass';
    techo.frequency.value = 3000;
    techo.Q.value = 0.4;
    const suelo = ctx.createBiquadFilter();
    suelo.type = 'highpass';
    suelo.frequency.value = 160;
    const gCuerpo = ctx.createGain();
    gCuerpo.gain.value = 1;
    fuente.connect(banda).connect(grano).connect(techo).connect(suelo).connect(gCuerpo).connect(salida);

    const temblor = ctx.createBufferSource();
    temblor.buffer = crearTemblor(ctx, 2);
    temblor.loop = true;
    const prof = ctx.createGain();
    prof.gain.value = 0.1;
    temblor.connect(prof).connect(grano.gain);

    // Tics: granitos sueltos filtrados
    const tics = fuenteGranos(1);
    const bandaT = ctx.createBiquadFilter();
    bandaT.type = 'bandpass';
    bandaT.frequency.value = 3500;
    bandaT.Q.value = 0.9;
    const gTics = ctx.createGain();
    gTics.gain.value = 0;
    tics.connect(bandaT).connect(gTics).connect(salida);

    // Grave: pintura espesa que se arrastra. Su nivel sube y baja solo (agarra y suelta), con el mismo temblor lento.
    const graveSrc = ctx.createBufferSource();
    graveSrc.buffer = ruido;
    graveSrc.loop = true;
    graveSrc.playbackRate.value = 0.7;
    const lpG = ctx.createBiquadFilter();
    lpG.type = 'lowpass';
    lpG.frequency.value = 380;
    const amG = ctx.createGain();
    amG.gain.value = 1;
    const gGrave = ctx.createGain();
    gGrave.gain.value = 0;
    graveSrc.connect(lpG).connect(amG).connect(gGrave).connect(salida);
    const empuje = ctx.createBufferSource();
    empuje.buffer = temblor.buffer;
    empuje.loop = true;
    const profG = ctx.createGain();
    profG.gain.value = 0.3;
    empuje.connect(profG).connect(amG.gain);

    // Metal: dos resonancias angostas sobre ruido (una hoja que se desliza)
    const metalSrc = ctx.createBufferSource();
    metalSrc.buffer = ruido;
    metalSrc.loop = true;
    metalSrc.playbackRate.value = 1.1;
    const m1 = ctx.createBiquadFilter();
    m1.type = 'bandpass';
    m1.frequency.value = 1900;
    m1.Q.value = 7;
    const m2 = ctx.createBiquadFilter();
    m2.type = 'bandpass';
    m2.frequency.value = 3100;
    m2.Q.value = 9;
    const gMetal = ctx.createGain();
    gMetal.gain.value = 0;
    metalSrc.connect(m1).connect(gMetal);
    metalSrc.connect(m2).connect(gMetal);
    gMetal.connect(salida);

    for (const f of [fuente, temblor, tics, graveSrc, empuje, metalSrc]) f.start();
    return { salida, pan, banda, grano, techo, prof, temblor, fuente, gCuerpo, tics, bandaT, gTics, graveSrc, lpG, gGrave, profG, empuje, m1, m2, gMetal, metalSrc };
  }

  // El secador: un motor (tonos graves redondos) y una corriente de aire media con ráfagas. Siempre encendido en silencio
  // absoluto (ganancia 0); solo se abre mientras hay un secador apoyado.
  function crearSecador() {
    const P = SONIDO_SECADOR;
    const salida = ctx.createGain();
    salida.gain.value = 0;
    salida.connect(buses.pintura);

    const motor = ctx.createGain();
    motor.gain.value = 0.35;
    const suave = ctx.createBiquadFilter();
    suave.type = 'lowpass';
    suave.frequency.value = 780;
    suave.Q.value = 0.4;
    motor.connect(suave).connect(salida);
    const tonos = P.motor.map(([f, g], i) => {
      const o = ctx.createOscillator();
      o.type = i === 0 ? 'sawtooth' : 'sine';
      o.frequency.value = f * 0.55; // arranca "frenado" y sube: el motor se acelera al encenderse
      const gg = ctx.createGain();
      gg.gain.value = g * (i === 0 ? 0.5 : 1);
      o.connect(gg).connect(motor);
      o.start();
      return { o, f };
    });
    // El motor no es perfecto: variación lenta y mínima de su nivel y de su tono.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.27;
    const lfoNivel = ctx.createGain();
    lfoNivel.gain.value = 0.04;
    lfo.connect(lfoNivel).connect(motor.gain);
    const lfoTono = ctx.createGain();
    lfoTono.gain.value = 2;
    lfo.connect(lfoTono);
    for (const { o } of tonos) lfoTono.connect(o.detune);
    lfo.start();

    // Aire con ráfagas
    const fuente = ctx.createBufferSource();
    fuente.buffer = ruido;
    fuente.loop = true;
    fuente.playbackRate.value = 0.9;
    const banda = ctx.createBiquadFilter();
    banda.type = 'bandpass';
    banda.frequency.value = P.aire.centro;
    banda.Q.value = P.aire.q;
    const techo = ctx.createBiquadFilter();
    techo.type = 'lowpass';
    techo.frequency.value = P.aire.techo;
    techo.Q.value = 0.3;
    const aire = ctx.createGain();
    aire.gain.value = 1.1;
    const rafaga = ctx.createGain();
    rafaga.gain.value = 1;
    fuente.connect(banda).connect(techo).connect(rafaga).connect(aire).connect(salida);
    const temblor = ctx.createBufferSource();
    temblor.buffer = crearTemblor(ctx, 2);
    temblor.loop = true;
    temblor.playbackRate.value = 0.9;
    const prof = ctx.createGain();
    prof.gain.value = 0.22;
    temblor.connect(prof).connect(rafaga.gain);
    fuente.start();
    temblor.start();
    return { salida, tonos, banda, techo, aire, motor };
  }

  // El spray: siseo en una banda alta y ancha, con granitos finos (gotas) y un temblor mínimo. Siempre encendido en silencio
  // absoluto (ganancia 0); solo se abre mientras hay un spray apretado.
  function crearSpray() {
    const P = SONIDO_SPRAY;
    const fuente = ctx.createBufferSource();
    fuente.buffer = ruido;
    fuente.loop = true;
    fuente.playbackRate.value = 1.15;
    const suelo = ctx.createBiquadFilter();
    suelo.type = 'highpass';
    suelo.frequency.value = P.aire.suelo;
    const banda = ctx.createBiquadFilter();
    banda.type = 'bandpass';
    banda.frequency.value = P.aire.centro;
    banda.Q.value = P.aire.q;
    const techo = ctx.createBiquadFilter();
    techo.type = 'lowpass';
    techo.frequency.value = P.aire.techo;
    techo.Q.value = 0.3;
    const chorro = ctx.createGain();
    chorro.gain.value = 1;
    const salida = ctx.createGain();
    salida.gain.value = 0;
    fuente.connect(suelo).connect(banda).connect(techo).connect(chorro).connect(salida).connect(buses.pintura);
    const temblor = ctx.createBufferSource();
    temblor.buffer = crearTemblor(ctx, 2);
    temblor.loop = true;
    temblor.playbackRate.value = P.flujo.rapidez;
    const prof = ctx.createGain();
    prof.gain.value = P.flujo.prof;
    temblor.connect(prof).connect(chorro.gain);
    // Gotas: granitos agudos encima del siseo
    const gotas = fuenteGranos(1.6);
    const bandaG = ctx.createBiquadFilter();
    bandaG.type = 'highpass';
    bandaG.frequency.value = 5200;
    const gG = ctx.createGain();
    gG.gain.value = 0.55;
    gotas.connect(bandaG).connect(gG).connect(salida);
    fuente.start();
    temblor.start();
    gotas.start();
    return { salida, banda, techo };
  }

  // ---- Ronroneo ----

  // Pulsos de ~25 Hz que abren y cierran tres capas: un zumbido con armónicos medios (diente de sierra grave filtrado),
  // dos soplos de ruido en 330 y 760 Hz (lo que se oye en un parlante de celular) y un grave suave para audífonos y notebook.
  function crearRonroneo() {
    const P = RONRONEO;
    const salida = ctx.createGain();
    salida.gain.value = 0;
    salida.connect(buses.gata);

    const resp = ctx.createGain();
    resp.gain.value = 0.9;
    resp.connect(salida);
    const lfoResp = ctx.createOscillator();
    lfoResp.frequency.value = P.respiracion;
    const lfoRespGan = ctx.createGain();
    lfoRespGan.gain.value = 0.12;
    lfoResp.connect(lfoRespGan).connect(resp.gain);

    // am: su ganancia sigue la forma del pulso (nunca llega a cero del todo: queda un hilo de sonido continuo)
    const { onda, media } = ondaPulso(ctx);
    const am = ctx.createGain();
    am.gain.value = 0.14 + 0.86 * media;
    am.connect(resp);
    const pulso = ctx.createOscillator();
    pulso.setPeriodicWave(onda);
    pulso.frequency.value = P.pulsos;
    const profPulso = ctx.createGain();
    profPulso.gain.value = 0.86;
    pulso.connect(profPulso).connect(am.gain);

    // Zumbido con armónicos
    const sierra = ctx.createOscillator();
    sierra.type = 'sawtooth';
    sierra.frequency.value = 84;
    const sierra2 = ctx.createOscillator();
    sierra2.type = 'sawtooth';
    sierra2.frequency.value = 84 * 1.012;
    const lpS = ctx.createBiquadFilter();
    lpS.type = 'lowpass';
    lpS.frequency.value = 1100;
    lpS.Q.value = 0.8;
    const hpS = ctx.createBiquadFilter(); // sin el fondo grave: el celular no lo reproduce y solo gastaría volumen
    hpS.type = 'highpass';
    hpS.frequency.value = 170;
    const gS = ctx.createGain();
    gS.gain.value = 0.2;
    sierra.connect(hpS);
    sierra2.connect(hpS);
    hpS.connect(lpS).connect(gS).connect(am);

    // Soplos medios
    const fuente = ctx.createBufferSource();
    fuente.buffer = ruido;
    fuente.loop = true;
    fuente.playbackRate.value = 0.85;
    const b1 = ctx.createBiquadFilter();
    b1.type = 'bandpass';
    b1.frequency.value = 330;
    b1.Q.value = 0.9;
    const g1 = ctx.createGain();
    g1.gain.value = 1.7;
    const b2 = ctx.createBiquadFilter();
    b2.type = 'bandpass';
    b2.frequency.value = 760;
    b2.Q.value = 1.1;
    const g2 = ctx.createGain();
    g2.gain.value = 1.5;
    fuente.connect(b1).connect(g1).connect(am);
    fuente.connect(b2).connect(g2).connect(am);

    // Grave
    const baja = ctx.createOscillator();
    baja.type = 'sine';
    baja.frequency.value = 55;
    const gBaja = ctx.createGain();
    gBaja.gain.value = 0.12;
    baja.connect(gBaja).connect(am);

    // Ningún gato ronronea con reloj: el ritmo tiembla un poco.
    const lfoTono = ctx.createOscillator();
    lfoTono.frequency.value = 0.37;
    const lfoTonoGan = ctx.createGain();
    lfoTonoGan.gain.value = 0.8;
    lfoTono.connect(lfoTonoGan).connect(pulso.frequency);

    const fuentes = [lfoResp, pulso, sierra, sierra2, fuente, baja, lfoTono];
    for (const f of fuentes) f.start();
    return { salida, fuentes, pulso };
  }

  // Lo que se pidió (quiereRonronear) y lo que suena (ronroneo) se ponen de acuerdo aquí.
  function actualizarRonroneo() {
    if (!ctx) return;
    const t = ctx.currentTime;
    if (quiereRonronear) {
      if (!ronroneo) ronroneo = crearRonroneo();
      const r = ronroneo;
      r.salida.gain.cancelScheduledValues(t);
      r.salida.gain.setTargetAtTime(RONRONEO.nivel, t, RONRONEO.entrada / 3);
    } else if (ronroneo) {
      const r = ronroneo;
      ronroneo = null;
      clearTimeout(tCaricia);
      r.salida.gain.cancelScheduledValues(t);
      r.salida.gain.setTargetAtTime(0, t, RONRONEO.salida / 3);
      // Cuando ya no se oye, se desarma todo (si el audio está en pausa, no se oye nada: se desarma ya).
      const parar = () => {
        if (ctx.state === 'running' && ctx.currentTime < t + RONRONEO.salida * 1.5) return setTimeout(parar, 300);
        for (const f of r.fuentes) { try { f.stop(); } catch { /* ya parada */ } }
        r.salida.disconnect();
      };
      setTimeout(parar, RONRONEO.salida * 1500);
    }
  }

  function ronronear(valor) {
    quiereRonronear = !!valor;
    actualizarRonroneo(); // sin audio todavía no hace nada: arranca cuando el primer toque lo crea
  }

  // Al tocar a la gata ronronea más fuerte y un poco más rápido, unos segundos.
  function acariciar() {
    if (!ctx || !ronroneo || !quiereRonronear) return;
    const r = ronroneo;
    const t = ctx.currentTime;
    r.salida.gain.cancelScheduledValues(t);
    r.salida.gain.setTargetAtTime(RONRONEO.nivel * RONRONEO.caricia, t, 0.25);
    r.pulso.frequency.setTargetAtTime(RONRONEO.pulsos + 2.5, t, 0.4);
    clearTimeout(tCaricia);
    tCaricia = setTimeout(() => {
      if (ronroneo !== r || !ctx) return;
      const t2 = ctx.currentTime;
      r.salida.gain.cancelScheduledValues(t2);
      r.salida.gain.setTargetAtTime(RONRONEO.nivel, t2, 1.4);
      r.pulso.frequency.setTargetAtTime(RONRONEO.pulsos, t2, 1.4);
    }, RONRONEO.caricia_ms);
  }

  // ---- Ambiente: se arma el que toca y se despide el anterior con un fundido ----

  function aplicarAmbiente() {
    if (!ctx) return;
    const nombre = ambienteQuiere;
    if (ambienteSuena && ambienteSuena.nombre === nombre) return;
    const t = ctx.currentTime;
    if (ambienteSuena) {
      const viejo = ambienteSuena;
      ambienteSuena = null;
      viejo.enlace.gain.cancelScheduledValues(t);
      viejo.enlace.gain.setTargetAtTime(0, t, 0.5);
      setTimeout(() => { viejo.parar(); viejo.enlace.disconnect(); }, 3000);
    }
    if (nombre === 'ninguno') return;
    const enlace = ctx.createGain();
    enlace.gain.value = 0;
    enlace.connect(buses.ambiente);
    let a;
    if (nombre === 'tarde') a = ambienteTarde(ctx, ruido, eco);
    else if (nombre === 'lluvia') a = ambienteBucle(ctx, crearLluvia, 9, 1.6);
    else if (nombre === 'chimenea') a = ambienteBucle(ctx, crearChimenea, 10, 1.7);
    else a = ambienteMusica(ctx, ruido, eco);
    a.salida.connect(enlace);
    enlace.gain.setTargetAtTime(1, t, 1.2); // aparece despacio, no golpea
    ambienteSuena = { nombre, enlace, parar: a.parar };
  }

  function elegirAmbiente(nombre) {
    if (!AMBIENTES.includes(nombre)) return;
    ambienteQuiere = nombre;
    aplicarAmbiente(); // sin audio todavía: se arma con el primer toque
  }

  // ---- Gestos: el navegador solo deja sonar tras un toque ----

  function despertar() {
    if (!ctx) iniciar();
    reanudar();
  }

  function reanudar() {
    if (ctx && ctx.state !== 'running' && !mudo && !document.hidden) ctx.resume().catch(() => {});
  }

  // Estos gestos cuentan para el navegador. Con el dedo, pointerdown no cuenta (puede ser un desplazamiento):
  // el primer sonido sale al soltar. Con el mouse sí cuenta desde que aprietas.
  function gesto(e) {
    if (e.type === 'pointerdown' && e.pointerType !== 'mouse') return;
    despertar();
  }
  for (const tipo of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
    document.addEventListener(tipo, gesto, { capture: true, passive: true });
  }
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {});
    else reanudar();
  });
  // Al volver a la pestaña o a la app (también desde la memoria de "atrás" del navegador) se reanuda sin esperar.
  window.addEventListener('pageshow', reanudar);
  window.addEventListener('focus', reanudar);

  // ---- Volumen y silencio ----

  function aplicarMaster() {
    if (!ctx) return;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.setTargetAtTime(mudo ? 0 : 1, t, 0.06);
    clearTimeout(tSuspender);
    if (mudo) {
      // En silencio se pausa el motor de audio: no gasta batería.
      tSuspender = setTimeout(() => {
        if (mudo && ctx.state === 'running') ctx.suspend().catch(() => {});
      }, 700);
    } else if (ctx.state !== 'running') {
      reanudar();
    }
  }

  function fijarVolumen(canal, v) {
    if (!CANALES.includes(canal)) return;
    vol[canal] = limitar(v, 0, 1);
    if (!ctx) return;
    const t = ctx.currentTime;
    buses[canal].gain.cancelScheduledValues(t);
    buses[canal].gain.setValueAtTime(buses[canal].gain.value, t);
    buses[canal].gain.setTargetAtTime(CURVA(vol[canal]), t, 0.06);
  }

  function fijarSilencio(valor) {
    mudo = !!valor;
    if (!mudo) despertar();
    aplicarMaster();
  }

  // ---- Roce de las herramientas ----

  function empezarRoce(id, pincel) {
    despertar();
    // Cada trazo nace con su personalidad: un poco más agudo o grave, más o menos firme, y deriva mientras dura.
    trazos.set(id, {
      pincel, x: null, y: null, acum: 0, tAcum: 0, v: 0, ultimo: performance.now(), total: 0, p: 1, h: 1,
      tono: azar(0.9, 1.12), brillo: azar(0.88, 1.12), firmeza: azar(0.85, 1.15), deriva: 0, giros: 0,
      dx: 0, dy: 0, dl: 0, contacto: false, pan: 0,
    });
    if (pincel === 'secador' || pincel === 'spray') {
      if (pincel === 'spray') psst();
      pedirActualizar(); // suenan apoyados, aunque no se mueva la mano
    }
  }

  // Cada vez que la herramienta avanza. humedad: cuánta pintura lleva (1 mojado, 0 seco). p: presión del lápiz.
  function moverRoce(id, pt, humedad) {
    const t = trazos.get(id);
    if (!t) return;
    const ahora = performance.now();
    t.p = pt.p;
    t.h = humedad;
    t.pan = limitar((pt.x / (window.innerWidth || 1)) * 2 - 1, -1, 1) * 0.45;
    if (t.x === null) {
      t.x = pt.x;
      t.y = pt.y;
      t.tAcum = ahora;
      return;
    }
    const dx = pt.x - t.x;
    const dy = pt.y - t.y;
    const d = Math.hypot(dx, dy);
    t.acum += d;
    t.total += d;
    // Un giro cerrado de la mano (de ida a vuelta) suena distinto: el pincel cambia de dirección.
    if (d >= 2) {
      if (t.dl > 0 && (dx * t.dx + dy * t.dy) / (d * t.dl) < 0.1 && t.v > 120) t.giros++;
      t.dx = dx;
      t.dy = dy;
      t.dl = d;
    }
    t.x = pt.x;
    t.y = pt.y;
    const dt = ahora - t.tAcum;
    if (dt >= 8) {
      // Velocidad en px/s, suavizada para que un cuadro raro no dé un chasquido.
      const inst = (t.acum / dt) * 1000;
      t.v += (inst - t.v) * (1 - Math.exp(-dt / 70));
      t.acum = 0;
      t.tAcum = ahora;
      t.ultimo = ahora;
    }
    if (!t.contacto && t.total > 5 && t.pincel !== 'secador' && t.pincel !== 'spray') {
      t.contacto = true;
      aterrizar(t);
    }
    pedirActualizar();
  }

  function terminarRoce(id) {
    const t = trazos.get(id);
    if (!t) return;
    trazos.delete(id);
    // Un toque sin arrastrar deja un golpecito suave (el secador y el spray ya suenan todo el rato que están apoyados).
    if (t.total < 3 && t.pincel !== 'secador' && t.pincel !== 'spray') toque(t.pincel, t.h, t.p);
    else if (t.pincel === 'spray') ssst();
    else if (t.total > 40 && t.h > 0.4 && !SIN_DESPEGUE.includes(t.pincel) && t.pincel !== 'secador') despegar(t);
    pedirActualizar();
  }

  // ---- Sonidos sueltos ----

  function listo() {
    return ctx && ctx.state === 'running' && !mudo && ruido;
  }

  // Una ráfaga corta de ruido filtrado con su envolvente. El principal ladrillo de los golpecitos.
  function rafaga({ t = ctx.currentTime, dur = 0.05, tipo = 'bandpass', f = 1000, q = 1, nivel = 0.2, ataque = 0.004, pan = 0, f2 = null }) {
    const fuente = ctx.createBufferSource();
    fuente.buffer = ruido;
    const fl = ctx.createBiquadFilter();
    fl.type = tipo;
    fl.Q.value = q;
    fl.frequency.setValueAtTime(f, t);
    if (f2) fl.frequency.linearRampToValueAtTime(f2, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(nivel, t + ataque);
    g.gain.setTargetAtTime(0, t + ataque, dur / 3.5);
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    fuente.connect(fl).connect(g).connect(p).connect(buses.pintura);
    fuente.start(t, Math.random() * 3);
    fuente.stop(t + dur * 2 + 0.05);
    fuente.onended = () => p.disconnect();
  }

  // Un tono corto que se desliza (burbuja, chirrido, gota).
  function silbo({ t = ctx.currentTime, f0, f1, dur = 0.06, nivel = 0.1, pan = 0, tipo = 'sine' }) {
    const o = ctx.createOscillator();
    o.type = tipo;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(nivel, t + dur * 0.15);
    g.gain.setTargetAtTime(0, t + dur * 0.3, dur / 3);
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    o.connect(g).connect(p).connect(buses.pintura);
    o.start(t);
    o.stop(t + dur * 2.5);
    o.onended = () => p.disconnect();
  }

  function toque(pincel, humedad, presion = 1) {
    if (!listo()) return;
    const f = ({ plano: 900, esponja: 380, seco: 1500, alisador: 520, espatula: 420, grande: 480, fino: 1500, mezcla: 340 }[pincel] ?? 600) + (1 - humedad) * 500;
    const nivel = 0.5 * (0.6 + 0.4 * humedad) * (0.6 + 0.4 * presion) * azar(0.85, 1.15);
    rafaga({ dur: 0.07, tipo: 'lowpass', f: f * azar(0.9, 1.15), q: 0.6, nivel, ataque: 0.006 });
    if (pincel === 'esponja') silbo({ f0: azar(260, 340), f1: azar(520, 700), dur: 0.05, nivel: 0.12 });
    if (pincel === 'alisador' || pincel === 'espatula') rafaga({ dur: 0.04, f: azar(1800, 2600), q: 4, nivel: 0.08 });
  }

  // El pincel toca el lienzo: un roce corto de cerdas, más fuerte si lo apoyas con fuerza.
  function aterrizar(t) {
    if (!listo()) return;
    const P = SONIDO_PINCEL[t.pincel] ?? SONIDO_PINCEL.redondo;
    const humedad = SIN_CARGA.includes(t.pincel) ? 0.5 : t.h;
    rafaga({ dur: 0.06, f: P.centro[0] * 1.2 * t.tono, q: 0.7, nivel: 0.16 * (0.5 + 0.5 * t.p) * (0.7 + 0.3 * humedad) * t.firmeza, pan: t.pan });
  }

  // Al levantar un pincel mojado: un "chasquido" suave de la pintura que se despega.
  function despegar(t) {
    if (!listo()) return;
    rafaga({ dur: 0.05, tipo: 'lowpass', f: 700 * t.tono, q: 0.7, nivel: 0.14 * t.h, pan: t.pan });
    silbo({ f0: azar(380, 520), f1: azar(180, 260), dur: 0.05, nivel: 0.05 * t.h, pan: t.pan });
  }

  function psst() {
    if (!listo()) return;
    rafaga({ dur: 0.1, f: 4200, f2: 5200, q: 0.6, nivel: 0.2, ataque: 0.012 });
  }
  function ssst() {
    if (!listo()) return;
    rafaga({ dur: 0.12, f: 5200, f2: 3200, q: 0.6, nivel: 0.1, ataque: 0.004 });
  }

  // El cuentagotas: sorbe una gota (burbuja que sube) y, si encuentra color, un "tic" claro.
  function gota(tipo) {
    if (!listo()) return;
    if (tipo === 'listo') {
      silbo({ f0: 1320, f1: 1330, dur: 0.12, nivel: 0.1 });
      silbo({ t: ctx.currentTime + 0.07, f0: 1760, f1: 1770, dur: 0.16, nivel: 0.08 });
    } else {
      silbo({ f0: azar(420, 520), f1: azar(1050, 1300), dur: 0.09, nivel: 0.2 });
      rafaga({ dur: 0.05, f: 2400, q: 1.5, nivel: 0.05, ataque: 0.003 });
    }
  }

  // La cinta de pintor, dos sonidos sueltos y suaves. 'poner': un roce corto de papel y un golpecito al pegarla.
  // 'quitar': el despegue, un crujido que sube y se apaga.
  function sonidoCinta(tipo) {
    if (!listo()) return;
    const t = ctx.currentTime;
    const quitar = tipo === 'quitar';
    const dur = quitar ? 0.34 : 0.13;
    const fuente = ctx.createBufferSource();
    fuente.buffer = ruido;
    const banda = ctx.createBiquadFilter();
    banda.type = 'bandpass';
    banda.Q.value = 1.1;
    banda.frequency.setValueAtTime(quitar ? 1500 : 2400, t);
    banda.frequency.linearRampToValueAtTime(quitar ? 3300 : 1800, t + dur);
    const techo = ctx.createBiquadFilter();
    techo.type = 'lowpass';
    techo.frequency.value = 5200;
    const g = ctx.createGain();
    // El crujido: el nivel salta al azar cada ~15 ms, bajo una envolvente suave.
    const pico = quitar ? 0.5 : 0.3;
    g.gain.setValueAtTime(0, t);
    for (let k = 0; k * 0.015 < dur; k++) {
      const x = (k * 0.015) / dur;
      const env = quitar ? Math.sin(Math.PI * Math.pow(x, 0.7)) : 1 - x;
      g.gain.linearRampToValueAtTime(pico * Math.max(0, env) * (0.3 + 0.7 * Math.random()), t + k * 0.015 + 0.008);
    }
    g.gain.linearRampToValueAtTime(0, t + dur + 0.03);
    fuente.connect(banda).connect(techo).connect(g).connect(buses.pintura);
    fuente.start(t, Math.random() * 3);
    fuente.stop(t + dur + 0.1);
    if (!quitar) { // al pegarla: un golpecito sordo
      rafaga({ t: t + dur, dur: 0.06, tipo: 'lowpass', f: 420, q: 0.6, nivel: 0.42, ataque: 0.006 });
    }
  }

  function trazosSilenciar() {
    for (const t of trazos.values()) t.v = 0;
  }

  function pedirActualizar() {
    if (!intervalo) {
      ultimoTic = performance.now();
      intervalo = setInterval(actualizar, 40);
    }
  }

  // Cada 40 ms: toma al trazo más rápido y pone el sonido que le toca.
  function actualizar() {
    const ahora = performance.now();
    const dt = ahora - ultimoTic;
    ultimoTic = ahora;
    let mejor = null;
    let soplando = null;
    let rociando = null;
    for (const t of trazos.values()) {
      // Si la mano se detiene, la velocidad cae suave a cero.
      if (ahora - t.ultimo > 90) t.v *= Math.exp(-dt / 90);
      if (t.v < 1) t.v = 0;
      if (t.pincel === 'secador') {
        if (!soplando || t.v > soplando.v) soplando = t;
      } else if (t.pincel === 'spray') {
        if (!rociando || t.v > rociando.v) rociando = t;
      } else if (!mejor || t.v > mejor.v) mejor = t;
    }
    if (!voz || !ctx) return;
    const t0 = ctx.currentTime;
    actualizarSecador(soplando, t0);
    actualizarSpray(rociando, t0);
    if (!mejor || mejor.v === 0) {
      voz.salida.gain.setTargetAtTime(0, t0, 0.07);
      if (mejor) mejor.giros = 0;
      if (!trazos.size) {
        // Nadie pinta: el reloj se apaga (la voz termina de callar sola).
        clearInterval(intervalo);
        intervalo = 0;
      }
      return;
    }
    const P = SONIDO_PINCEL[mejor.pincel] ?? SONIDO_PINCEL.redondo;
    const h = SIN_CARGA.includes(mejor.pincel) ? 0.5 : mejor.h; // la espátula y el borrador no llevan pintura propia
    const seco = 1 - h;
    const vel = 1 - Math.exp(-mejor.v / P.vel); // 0..1
    // La deriva es un paseo al azar suave: el timbre del trazo se mueve solo, sin repetir.
    mejor.deriva = limitar(mejor.deriva + (Math.random() * 2 - 1) * 0.18 - mejor.deriva * 0.05, -1, 1);
    const color = mejor.tono * mejor.brillo * (1 + 0.1 * mejor.deriva) * (0.88 + 0.24 * mejor.p); // más presión, más claro
    const centro = (P.centro[0] + (P.centro[1] - P.centro[0]) * vel) * (0.85 + 0.5 * seco) * color;
    const techo = P.techo * (0.55 + 0.6 * seco) * color;
    const sobreMadera = P.madera === undefined ? 1 : P.madera + (1 - P.madera) * Math.min(1, h * 1.25); // sin pintura debajo, solo madera
    const gan = P.ganancia * Math.pow(vel, 0.9) * (0.5 + 0.5 * mejor.p) * (0.8 + 0.2 * h) * mejor.firmeza * (1 + 0.1 * mejor.deriva) * sobreMadera;
    voz.banda.frequency.setTargetAtTime(centro, t0, 0.05);
    voz.banda.Q.setTargetAtTime(P.q + 0.5 * seco, t0, 0.1);
    voz.techo.frequency.setTargetAtTime(techo, t0, 0.08);
    voz.prof.gain.setTargetAtTime(Math.min(0.8, (P.grano + 0.3 * seco) * (1 + 0.25 * mejor.deriva)), t0, 0.1);
    const rapidez = P.rapidez * (0.7 + 0.9 * vel) * (0.8 + 0.5 * seco) * mejor.tono;
    voz.temblor.playbackRate.setTargetAtTime(rapidez, t0, 0.1);
    voz.fuente.playbackRate.setTargetAtTime(mejor.tono, t0, 0.2);
    voz.salida.gain.setTargetAtTime(gan, t0, 0.045);
    voz.pan.pan.setTargetAtTime(mejor.pan, t0, 0.1);
    // Capas
    voz.gCuerpo.gain.setTargetAtTime(P.cuerpo * (0.7 + 0.5 * h), t0, 0.08);
    const T = P.tics;
    voz.gTics.gain.setTargetAtTime(T ? T.g * (0.55 + 0.9 * seco) * (0.6 + 0.8 * vel) : 0, t0, 0.08);
    if (T) {
      voz.bandaT.frequency.setTargetAtTime(T.f * color, t0, 0.08);
      voz.bandaT.Q.setTargetAtTime(T.q, t0, 0.1);
      voz.tics.playbackRate.setTargetAtTime((T.d[0] + (T.d[1] - T.d[0]) * vel) * (0.85 + 0.3 * mejor.firmeza), t0, 0.1);
    }
    const G = P.grave;
    voz.gGrave.gain.setTargetAtTime(G ? G.g * (0.5 + 0.7 * h) * (0.5 + 0.5 * vel) : 0, t0, 0.1);
    if (G) {
      voz.lpG.frequency.setTargetAtTime(G.f * mejor.tono * (0.8 + 0.5 * vel), t0, 0.1);
      voz.profG.gain.setTargetAtTime(G.amp, t0, 0.1);
      voz.empuje.playbackRate.setTargetAtTime(G.r * (0.6 + 1.2 * vel), t0, 0.1);
    }
    const M = P.metal;
    voz.gMetal.gain.setTargetAtTime(M ? M.g * (0.35 + 0.65 * vel) * (0.7 + 0.3 * mejor.p) : 0, t0, 0.08);
    if (M) {
      const fm = (M.f[0] + (M.f[1] - M.f[0]) * vel) * mejor.tono * (1 + 0.06 * mejor.deriva);
      voz.m1.frequency.setTargetAtTime(fm, t0, 0.06);
      voz.m2.frequency.setTargetAtTime(fm * 1.68, t0, 0.06);
    }
    golpecitos(mejor, vel, dt / 1000, h);
  }

  // Los golpecitos que dan vida: aparecen más cuanto más rápido va la mano y nunca en el mismo momento.
  function golpecitos(t, vel, dtS, h) {
    if (!listo()) { t.giros = 0; return; }
    const nivel = (0.6 + 0.4 * t.p) * t.firmeza;
    if (t.giros > 0) { // el pincel cambió de dirección
      t.giros = 0;
      if (t.pincel === 'alisador') rafaga({ dur: 0.03, f: azar(2200, 3200), q: 5, nivel: 0.1 * nivel, pan: t.pan });
      else if (t.pincel === 'espatula') rafaga({ dur: 0.07, tipo: 'lowpass', f: 330, q: 0.7, nivel: 0.22 * nivel, pan: t.pan });
      else if (t.pincel === 'esponja') silbo({ f0: azar(250, 350), f1: azar(500, 800), dur: 0.05, nivel: 0.1 * nivel, pan: t.pan });
      else if (t.pincel === 'mezcla') rafaga({ dur: 0.07, tipo: 'lowpass', f: azar(300, 520), q: 0.7, nivel: 0.16 * nivel * (0.3 + 0.7 * h), pan: t.pan });
      else if (t.pincel !== 'cinta') rafaga({ dur: 0.04, f: azar(1500, 3200), q: 1, nivel: 0.1 * nivel * (1.3 - h * 0.5), pan: t.pan });
    }
    const tasa = (cual) => Math.random() < cual * vel * dtS;
    if (t.pincel === 'esponja' && tasa(11)) { // burbujitas que revientan
      silbo({ t: ctx.currentTime + azar(0, 0.03), f0: azar(220, 420), f1: azar(600, 1300), dur: azar(0.025, 0.06), nivel: azar(0.04, 0.12) * h + 0.02, pan: t.pan + azar(-0.2, 0.2) });
    } else if (t.pincel === 'borrador' && vel > 0.35 && tasa(1.1)) { // chirrido de goma
      silbo({ f0: azar(1700, 2400), f1: azar(900, 1300), dur: azar(0.05, 0.1), nivel: 0.035, pan: t.pan, tipo: 'triangle' });
    } else if (t.pincel === 'plano' && tasa(5)) { // el canto del pincel plano
      rafaga({ t: ctx.currentTime + azar(0, 0.03), dur: 0.035, f: azar(2400, 3800), q: 1.3, nivel: 0.06 * nivel, pan: t.pan });
    } else if (t.pincel === 'seco' && tasa(14)) { // el pincel seco salta sobre la tela
      rafaga({ t: ctx.currentTime + azar(0, 0.03), dur: 0.02, f: azar(2600, 5200), q: 1.2, nivel: azar(0.04, 0.12) * nivel, pan: t.pan });
    } else if (t.pincel === 'espatula' && tasa(2.5)) { // la pintura gruesa se despega un poco
      rafaga({ t: ctx.currentTime + azar(0, 0.03), dur: 0.06, tipo: 'lowpass', f: azar(250, 480), q: 0.7, nivel: 0.1 * nivel, pan: t.pan });
    } else if (t.pincel === 'mezcla' && h > 0.3 && tasa(3.5)) { // la pintura espesa se despega un poco de la madera
      rafaga({ t: ctx.currentTime + azar(0, 0.03), dur: 0.07, tipo: 'lowpass', f: azar(180, 420), q: 0.7, nivel: 0.14 * nivel * h, pan: t.pan });
      if (h > 0.6 && Math.random() < 0.35) silbo({ t: ctx.currentTime + azar(0, 0.04), f0: azar(170, 260), f1: azar(320, 560), dur: azar(0.04, 0.08), nivel: 0.05 * h, pan: t.pan });
    } else if (t.pincel === 'grande' && tasa(3)) { // cerdas gruesas que se abren
      rafaga({ t: ctx.currentTime + azar(0, 0.03), dur: 0.05, f: azar(700, 1400), q: 0.8, nivel: 0.07 * nivel, pan: t.pan });
    }
  }

  // El secador: apoyado suena bajito; con movimiento sube. Al soltar, el motor baja de tono y se apaga.
  function actualizarSecador(t, t0) {
    if (!secador) return;
    const P = SONIDO_SECADOR;
    if (!t) {
      secador.salida.gain.setTargetAtTime(0, t0, 0.18);
      for (const { o, f } of secador.tonos) o.frequency.setTargetAtTime(f * 0.55, t0, 0.35);
      return;
    }
    const vel = 1 - Math.exp(-t.v / P.vel);
    const nivel = P.base + (1 - P.base) * Math.pow(vel, 0.8);
    secador.salida.gain.setTargetAtTime(P.ganancia * nivel * (0.85 + 0.15 * t.p), t0, 0.09);
    for (const { o, f } of secador.tonos) o.frequency.setTargetAtTime(f * (0.97 + 0.08 * vel) * t.tono, t0, 0.22);
    secador.banda.frequency.setTargetAtTime(P.aire.centro * (0.9 + 0.5 * vel), t0, 0.15);
    secador.techo.frequency.setTargetAtTime(P.aire.techo * (0.85 + 0.5 * vel), t0, 0.15);
    secador.aire.gain.setTargetAtTime(0.7 + 0.8 * vel, t0, 0.15);
  }

  // El spray: apretado y quieto suena parejo; con movimiento sube un poco. Al soltar, se apaga rápido.
  function actualizarSpray(t, t0) {
    if (!spray) return;
    const P = SONIDO_SPRAY;
    if (!t) {
      spray.salida.gain.setTargetAtTime(0, t0, 0.07);
      return;
    }
    const vel = 1 - Math.exp(-t.v / P.vel);
    const nivel = P.base + (1 - P.base) * vel;
    spray.salida.gain.setTargetAtTime(P.ganancia * nivel * (0.85 + 0.15 * t.p), t0, 0.05);
    spray.banda.frequency.setTargetAtTime(P.aire.centro * (0.9 + 0.3 * vel) * t.tono, t0, 0.12);
    spray.techo.frequency.setTargetAtTime(P.aire.techo * (0.9 + 0.2 * vel), t0, 0.12);
  }

  return {
    despertar,
    fijarVolumen,
    fijarSilencio,
    elegirAmbiente,
    ronronear,
    acariciar,
    empezarRoce,
    moverRoce,
    terminarRoce,
    cinta: sonidoCinta,
    gota,
    estado: () => ({
      contexto: ctx?.state ?? 'sin crear',
      volumenes: { ...vol },
      silenciado: mudo,
      ambiente: ambienteSuena?.nombre ?? (ctx ? 'ninguno' : ambienteQuiere),
      ronroneo: !!ronroneo,
    }),
  };
}
