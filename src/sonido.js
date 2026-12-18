// Tarde de Óleo — Sonido (Etapa 5), todo generado en vivo con Web Audio. No hay archivos de audio.
//
// Tres cosas suenan:
//  1. El roce del pincel: ruido suave que pasa por filtros. Con la mano rápida suena más fuerte y más claro,
//     con la mano lenta es un susurro. Pintura mojada = sonido más redondo y blando; pincel seco = más raspado
//     y con "granos". Cada herramienta (fino, redondo, plano, grande, seco, espátula, alisador, esponja, borrador y la
//     cinta mientras la tiendes) tiene su propia voz. La cinta de pintor además suena sola al pegarla y al despegarla.
//     El secador es aparte: un zumbido bajo y suave, con un soplo de aire, que suena mientras lo tienes apoyado,
//     sube con el movimiento y se apaga al soltar.
//     El spray también es aparte: un siseo suave y alto, como aire que sale, que suena todo el rato que lo mantienes
//     apretado (aunque no muevas la mano), sube un poco al moverlo y se apaga al soltar.
//  2. Un ambiente tranquilo: un colchón de acordes lentos, un soplo de aire y notas sueltas tipo caja de música.
//     Se genera sin parar y nunca se repite, así que no hay un punto donde el loop "corte".
//  3. Volumen y silencio. Todo pasa por una sola ganancia maestra.
//  4. El ronroneo de la gata (opcional, apagado al principio): un zumbido grave a ~25 pulsos por segundo, que sube y
//     baja despacio como una respiración. Pasa por la misma ganancia maestra: respeta el silencio y el volumen.
//
// Android Chrome (y todos los navegadores) no dejan sonar nada hasta que la persona toca la pantalla. El contexto
// de audio se crea y se reanuda con el primer gesto que el navegador acepta (soltar el dedo, clic o tecla) y se
// vuelve a reanudar si el sistema lo pausa (pestaña oculta, llamada, pantalla apagada).

const CURVA = (v) => 0.9 * v * v; // el control es lineal, el oído no: así el volumen medio se siente a la mitad

// Cómo suena cada pincel. centro: frecuencia del roce [lento, rápido] en Hz. q: qué tan angosta es la banda.
// techo: frecuencia máxima. ganancia: fuerza. vel: velocidad (px/s) con la que llega a ~63 % del volumen.
// grano: cuánto tiembla el sonido (cerdas). rapidez: qué tan rápido tiembla.
const SONIDO_PINCEL = {
  redondo: { centro: [520, 1500], q: 0.8, techo: 3200, ganancia: 1.3, vel: 420, grano: 0.12, rapidez: 1.0 },
  plano: { centro: [700, 2100], q: 0.5, techo: 4200, ganancia: 1.5, vel: 380, grano: 0.2, rapidez: 1.2 },
  // La espátula ya no raspa: desliza una capa de pintura. Grave, ancha y sin granos, como untar mantequilla en la tela.
  espatula: { centro: [330, 820], q: 0.45, techo: 1900, ganancia: 1.25, vel: 300, grano: 0.04, rapidez: 0.6 },
  fino: { centro: [900, 2500], q: 1.0, techo: 4600, ganancia: 1.0, vel: 300, grano: 0.15, rapidez: 1.1 },
  grande: { centro: [360, 1050], q: 0.6, techo: 2300, ganancia: 1.5, vel: 520, grano: 0.1, rapidez: 0.8 },
  borrador: { centro: [450, 1300], q: 0.7, techo: 2600, ganancia: 1.1, vel: 380, grano: 0.3, rapidez: 1.0 },
  // La esponja suena sorda y esponjosa: grave, con granitos rápidos (los poros).
  esponja: { centro: [240, 700], q: 0.4, techo: 1500, ganancia: 1.35, vel: 300, grano: 0.38, rapidez: 1.7 },
  // El pincel seco rasca la tela: más agudo y entrecortado que los demás (cerdas casi sin pintura), pero bajito y suave.
  seco: { centro: [1100, 3000], q: 1.1, techo: 5600, ganancia: 1.05, vel: 340, grano: 0.62, rapidez: 2.4 },
  // El alisador de metal se desliza sobre la pintura: un "shhh" parejo, sin granos, un poco más claro que la espátula.
  alisador: { centro: [520, 1250], q: 0.55, techo: 2500, ganancia: 1.15, vel: 280, grano: 0.05, rapidez: 0.5 },
  // La cinta al tenderla: papel que se despega, un crujido fino y rápido.
  cinta: { centro: [1700, 3300], q: 0.9, techo: 5200, ganancia: 0.8, vel: 380, grano: 0.72, rapidez: 3.4 },
};
// Su sonido no depende de la carga: la espátula y el alisador siempre deslizan igual de suave, y el borrador y la cinta no llevan pintura.
const SIN_CARGA = ['espatula', 'alisador', 'borrador', 'cinta'];

// El secador. motor: frecuencias del zumbido (Hz) y su nivel. aire: banda del soplo. base: nivel con el secador
// apoyado y quieto (0..1); con la mano en movimiento sube hasta 1. vel: velocidad (px/s) para llegar a ~63 %.
const SONIDO_SECADOR = {
  motor: [[92, 0.5], [184, 0.26], [276, 0.07]],
  aire: { centro: 520, q: 0.55, techo: 1250 },
  base: 0.25,
  vel: 320,
  ganancia: 0.58,
};

// El spray. aire: banda del siseo (alta y ancha). base: nivel con el spray apretado y quieto (0..1); moviéndose sube hasta 1.
// vel: velocidad (px/s) para llegar a ~63 %. flujo: cuánto tiembla el chorro y qué tan rápido (para que no suene a máquina).
const SONIDO_SPRAY = {
  aire: { centro: 3600, q: 0.55, techo: 7000, suelo: 1500 },
  base: 0.7,
  vel: 380,
  ganancia: 0.5,
  flujo: { prof: 0.12, rapidez: 0.8 },
};

// ---- Ruido y respuestas de eco, generados una sola vez ----

// Ruido rosa (suave, sin silbidos agudos). El final se mezcla con el principio para que no se oiga el empalme.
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
  const datos = buf.getChannelData(0);
  for (let i = 0; i < n; i++) {
    if (i < cruce) {
      const k = (i / cruce) * Math.PI * 0.5;
      datos[i] = bruto[i] * Math.sin(k) + bruto[n + i] * Math.cos(k); // mezcla de potencia constante
    } else datos[i] = bruto[i];
  }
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
  // Suaviza el empalme del final al principio.
  const f = Math.floor(n * 0.02);
  for (let i = 0; i < f; i++) {
    const k = i / f;
    d[n - f + i] = d[n - f + i] * (1 - k) + d[i] * k;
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

// ---- Ambiente: acordes lentos + aire + notas sueltas ----

// Ronroneo: el "rr-rr" de un gato son ~25 pulsos por segundo con energía entre 50 y 400 Hz. Aquí es un tren de
// pulsos de esa frecuencia (suavizado) más un soplo de aire al mismo ritmo. Va bajito: es compañía, no un efecto.
const RONRONEO = {
  pulsos: 24.5, // Hz
  armonicos: 16, // cuántos múltiplos de la frecuencia base suman el pulso
  techo: 380, // Hz: lo que pasa por encima se corta, para que quede redondo
  nivel: 0.3, // volumen propio, por debajo del roce del pincel
  respiracion: 0.23, // Hz: sube y baja como el pecho de la gata
  entrada: 1.6, // s en aparecer
  salida: 1.2, // s en apagarse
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

function crearAmbiente(ctx, destino, ruido) {
  const salida = ctx.createGain();
  salida.gain.value = 0.0;
  salida.connect(destino);
  // Se sube despacio al empezar, para que el ambiente "aparezca" en vez de golpear.
  salida.gain.setTargetAtTime(0.35, ctx.currentTime, 1.6); // el ambiente va bajito: acompaña, no tapa el roce

  const eco = ctx.createConvolver();
  eco.buffer = crearEco(ctx, 4.5);
  const envioEco = ctx.createGain();
  envioEco.gain.value = 0.9;
  eco.connect(envioEco).connect(salida);

  // Colchón de acordes: 4 voces, cada una con dos osciladores apenas desafinados y una respiración lenta.
  const colchon = ctx.createGain();
  colchon.gain.value = 0.085;
  colchon.connect(salida);
  colchon.connect(eco);
  const voces = ACORDES[0].map((f, i) => {
    const g = ctx.createGain();
    g.gain.value = 0.6;
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.value = 1100;
    const a = ctx.createOscillator();
    a.type = 'sine';
    a.frequency.value = f;
    const b = ctx.createOscillator();
    b.type = 'triangle';
    b.frequency.value = f;
    b.detune.value = 5 + i * 1.5;
    const gb = ctx.createGain();
    gb.gain.value = 0.35;
    a.connect(g);
    b.connect(gb).connect(g);
    g.connect(filtro).connect(colchon);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05 + i * 0.023;
    const prof = ctx.createGain();
    prof.gain.value = 0.35;
    lfo.connect(prof).connect(g.gain);
    a.start();
    b.start();
    lfo.start();
    return { a, b };
  });

  // Soplo de aire muy suave que sube y baja despacio.
  const aire = ctx.createBufferSource();
  aire.buffer = ruido;
  aire.loop = true;
  const aireBanda = ctx.createBiquadFilter();
  aireBanda.type = 'bandpass';
  aireBanda.frequency.value = 420;
  aireBanda.Q.value = 0.5;
  const aireGan = ctx.createGain();
  aireGan.gain.value = 0.16;
  const aireLfo = ctx.createOscillator();
  aireLfo.frequency.value = 0.037;
  const aireProf = ctx.createGain();
  aireProf.gain.value = 0.11;
  aireLfo.connect(aireProf).connect(aireGan.gain);
  const aireFrec = ctx.createOscillator();
  aireFrec.frequency.value = 0.021;
  const aireFrecProf = ctx.createGain();
  aireFrecProf.gain.value = 180;
  aireFrec.connect(aireFrecProf).connect(aireBanda.frequency);
  aire.connect(aireBanda).connect(aireGan).connect(salida);
  aireGan.connect(eco);
  aire.start();
  aireLfo.start();
  aireFrec.start();

  // Cambia de acorde cada tanto, deslizando las notas.
  let acorde = 0;
  let temporizadorAcorde = 0;
  function siguienteAcorde() {
    if (ctx.state === 'running') {
      acorde = (acorde + 1) % ACORDES.length;
      const t = ctx.currentTime;
      voces.forEach((v, i) => {
        v.a.frequency.setTargetAtTime(ACORDES[acorde][i], t, 3.5);
        v.b.frequency.setTargetAtTime(ACORDES[acorde][i], t, 3.5);
      });
    }
    temporizadorAcorde = setTimeout(siguienteAcorde, azar(19000, 28000));
  }
  temporizadorAcorde = setTimeout(siguienteAcorde, azar(15000, 22000));

  // Notas sueltas, como una caja de música lejana. Muy de vez en cuando.
  let temporizadorNota = 0;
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
      g2.gain.value = 0.18;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.05, t + 0.025);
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
    temporizadorNota = setTimeout(nota, azar(6500, 15000));
  }
  temporizadorNota = setTimeout(nota, 4000);

  return {
    salida,
    parar() {
      clearTimeout(temporizadorAcorde);
      clearTimeout(temporizadorNota);
    },
  };
}

// ---- API ----

export function crearSonido({ volumen = 0.6, silenciado = false } = {}) {
  let ctx = null;
  let master = null;
  let voz = null; // cadena del roce del pincel
  let secador = null; // cadena del secador
  let spray = null; // cadena del spray
  let ambiente = null;
  let ronroneo = null; // cadena del ronroneo (solo existe mientras está encendido)
  let quiereRonronear = false;
  let ruido = null;
  let vol = Math.max(0, Math.min(1, volumen));
  let mudo = silenciado;
  let temporizadorSuspender = 0;
  const trazos = new Map(); // id -> { x, y, v, ultimo, ... }
  let intervalo = 0;
  let ultimoTic = 0;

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
    compresor.threshold.value = -18;
    compresor.knee.value = 24;
    compresor.ratio.value = 3;
    compresor.attack.value = 0.02;
    compresor.release.value = 0.3;
    compresor.connect(ctx.destination);
    master = ctx.createGain();
    master.gain.value = mudo ? 0 : CURVA(vol);
    master.connect(compresor);

    ruido = crearRuido(ctx, 4);
    voz = crearVoz();
    secador = crearSecador();
    spray = crearSpray();
    ambiente = crearAmbiente(ctx, master, ruido);
    actualizarRonroneo(); // si estaba encendido de antes, empieza ahora que ya hay audio

    ctx.addEventListener('statechange', () => {
      // Si el sistema la pausa (llamada, pantalla apagada), el próximo toque la reanuda.
      if (ctx.state !== 'running') trazosSilenciar();
    });
    if (import.meta.env.DEV) window.__sonidoDepurar = { ctx, master, voz, secador, ambiente, ronroneo: () => ronroneo };
  }

  function crearVoz() {
    const fuente = ctx.createBufferSource();
    fuente.buffer = ruido;
    fuente.loop = true;
    const banda = ctx.createBiquadFilter();
    banda.type = 'bandpass';
    banda.frequency.value = 800;
    banda.Q.value = 0.8;
    const grano = ctx.createGain(); // se mueve con el temblor: así suenan las cerdas
    grano.gain.value = 1;
    const techo = ctx.createBiquadFilter();
    techo.type = 'lowpass';
    techo.frequency.value = 3000;
    techo.Q.value = 0.4;
    const suelo = ctx.createBiquadFilter();
    suelo.type = 'highpass';
    suelo.frequency.value = 160;
    const salida = ctx.createGain();
    salida.gain.value = 0;
    fuente.connect(banda).connect(grano).connect(techo).connect(suelo).connect(salida).connect(master);

    const temblor = ctx.createBufferSource();
    temblor.buffer = crearTemblor(ctx, 2);
    temblor.loop = true;
    const prof = ctx.createGain();
    prof.gain.value = 0.1;
    temblor.connect(prof).connect(grano.gain);

    fuente.start();
    temblor.start();
    return { banda, grano, techo, salida, temblor, prof };
  }

  // El secador: un zumbido de motor (tres tonos graves, redondos) y un soplo de aire (ruido en banda baja).
  // Siempre está encendido en silencio absoluto (ganancia 0); solo se abre mientras hay un secador apoyado.
  function crearSecador() {
    const P = SONIDO_SECADOR;
    const salida = ctx.createGain();
    salida.gain.value = 0;
    salida.connect(master);

    // Motor
    const motor = ctx.createGain();
    motor.gain.value = 0.2;
    const suave = ctx.createBiquadFilter();
    suave.type = 'lowpass';
    suave.frequency.value = 520;
    suave.Q.value = 0.3;
    motor.connect(suave).connect(salida);
    const tonos = P.motor.map(([f, g]) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const gg = ctx.createGain();
      gg.gain.value = g;
      o.connect(gg).connect(motor);
      o.start();
      return { o, f };
    });
    // El motor no es perfecto: una variación lenta y mínima de su nivel y de su tono.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.27;
    const lfoNivel = ctx.createGain();
    lfoNivel.gain.value = 0.03;
    lfo.connect(lfoNivel).connect(motor.gain);
    const lfoTono = ctx.createGain();
    lfoTono.gain.value = 1.6;
    lfo.connect(lfoTono);
    for (const { o } of tonos) lfoTono.connect(o.detune);
    lfo.start();

    // Aire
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
    fuente.connect(banda).connect(techo).connect(aire).connect(salida);
    fuente.start();
    return { salida, tonos, banda, techo, aire, motor };
  }

  // El spray: ruido filtrado en una banda alta y ancha (el siseo del aire), con un temblor mínimo en el nivel.
  // Siempre encendido en silencio absoluto (ganancia 0); solo se abre mientras hay un spray apretado.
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
    const chorro = ctx.createGain(); // el nivel tiembla apenas, como un chorro de verdad
    chorro.gain.value = 1;
    const salida = ctx.createGain();
    salida.gain.value = 0;
    fuente.connect(suelo).connect(banda).connect(techo).connect(chorro).connect(salida).connect(master);
    const temblor = ctx.createBufferSource();
    temblor.buffer = crearTemblor(ctx, 2);
    temblor.loop = true;
    temblor.playbackRate.value = P.flujo.rapidez;
    const prof = ctx.createGain();
    prof.gain.value = P.flujo.prof;
    temblor.connect(prof).connect(chorro.gain);
    fuente.start();
    temblor.start();
    return { salida, banda, techo };
  }

  // El ronroneo: pulsos graves + aire, los dos al mismo ritmo, bajo una "respiración" lenta. Se crea al encenderlo
  // y se desarma al apagarlo, así que apagado no gasta nada.
  function crearRonroneo() {
    const P = RONRONEO;
    const salida = ctx.createGain();
    salida.gain.value = 0;
    salida.connect(master);

    // La respiración: el nivel sube y baja despacio (0,8 a 1).
    const resp = ctx.createGain();
    resp.gain.value = 0.9;
    resp.connect(salida);
    const lfoResp = ctx.createOscillator();
    lfoResp.frequency.value = P.respiracion;
    const lfoRespGan = ctx.createGain();
    lfoRespGan.gain.value = 0.1;
    lfoResp.connect(lfoRespGan).connect(resp.gain);

    // Pulsos: una onda con los múltiplos de 24,5 Hz, cada vez más suaves.
    const real = new Float32Array(P.armonicos + 1);
    const imag = new Float32Array(P.armonicos + 1);
    for (let n = 2; n <= P.armonicos; n++) imag[n] = 1 / Math.pow(n, 1.15); // sin la base: no se oye y gasta aire
    const onda = ctx.createPeriodicWave(real, imag);
    const pulso = ctx.createOscillator();
    pulso.setPeriodicWave(onda);
    pulso.frequency.value = P.pulsos;
    const redondo = ctx.createBiquadFilter();
    redondo.type = 'lowpass';
    redondo.frequency.value = P.techo;
    redondo.Q.value = 0.5;
    const gPulso = ctx.createGain();
    gPulso.gain.value = 0.55;
    pulso.connect(redondo).connect(gPulso).connect(resp);

    // Aire: ruido grave, abierto y cerrado al mismo ritmo de los pulsos.
    const fuente = ctx.createBufferSource();
    fuente.buffer = ruido;
    fuente.loop = true;
    fuente.playbackRate.value = 0.8;
    const banda = ctx.createBiquadFilter();
    banda.type = 'bandpass';
    banda.frequency.value = 210;
    banda.Q.value = 0.9;
    const aire = ctx.createGain();
    aire.gain.value = 0.5;
    fuente.connect(banda).connect(aire).connect(resp);
    const lfoAire = ctx.createOscillator();
    lfoAire.frequency.value = P.pulsos;
    const lfoAireGan = ctx.createGain();
    lfoAireGan.gain.value = 0.4;
    lfoAire.connect(lfoAireGan).connect(aire.gain);

    // Un temblor mínimo en la frecuencia: ningún gato ronronea con reloj.
    const lfoTono = ctx.createOscillator();
    lfoTono.frequency.value = 0.37;
    const lfoTonoGan = ctx.createGain();
    lfoTonoGan.gain.value = 0.7;
    lfoTono.connect(lfoTonoGan).connect(pulso.frequency);

    const fuentes = [lfoResp, pulso, fuente, lfoAire, lfoTono];
    for (const f of fuentes) f.start();
    return { salida, fuentes };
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

  // ---- Gestos: el navegador solo deja sonar tras un toque ----

  function despertar() {
    if (!ctx) iniciar();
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
    else if (!mudo) ctx.resume().catch(() => {});
  });

  // ---- Volumen y silencio ----

  function aplicarMaster() {
    if (!ctx) return;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.setTargetAtTime(mudo ? 0 : CURVA(vol), t, 0.06);
    clearTimeout(temporizadorSuspender);
    if (mudo) {
      // En silencio se pausa el motor de audio: no gasta batería.
      temporizadorSuspender = setTimeout(() => {
        if (mudo && ctx.state === 'running') ctx.suspend().catch(() => {});
      }, 700);
    } else if (ctx.state !== 'running') {
      ctx.resume().catch(() => {});
    }
  }

  function fijarVolumen(v) {
    vol = Math.max(0, Math.min(1, v));
    aplicarMaster();
  }

  function fijarSilencio(valor) {
    mudo = !!valor;
    if (!mudo) despertar();
    aplicarMaster();
  }

  // ---- Roce del pincel ----

  function empezarRoce(id, pincel) {
    despertar();
    trazos.set(id, { pincel, x: null, y: null, acum: 0, tAcum: 0, v: 0, ultimo: performance.now(), total: 0, p: 1, h: 1 });
    if (pincel === 'secador' || pincel === 'spray') pedirActualizar(); // suenan apoyados, aunque no se mueva la mano
  }

  // Cada vez que el pincel avanza. humedad: cuánta pintura lleva (1 mojado, 0 seco). p: presión del lápiz.
  function moverRoce(id, pt, humedad) {
    const t = trazos.get(id);
    if (!t) return;
    const ahora = performance.now();
    t.p = pt.p;
    t.h = humedad;
    if (t.x === null) {
      t.x = pt.x;
      t.y = pt.y;
      t.tAcum = ahora;
      return;
    }
    t.acum += Math.hypot(pt.x - t.x, pt.y - t.y);
    t.total += Math.hypot(pt.x - t.x, pt.y - t.y);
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
    pedirActualizar();
  }

  function terminarRoce(id) {
    const t = trazos.get(id);
    if (!t) return;
    trazos.delete(id);
    // Un toque sin arrastrar deja un golpecito suave (el secador y el spray ya suenan todo el rato que están apoyados).
    if (t.total < 3 && t.pincel !== 'secador' && t.pincel !== 'spray') toque(t.pincel, t.h);
    pedirActualizar();
  }

  function toque(pincel, humedad) {
    if (!ctx || ctx.state !== 'running' || mudo) return;
    const t = ctx.currentTime;
    const fuente = ctx.createBufferSource();
    fuente.buffer = ruido;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = ({ plano: 900, esponja: 380, seco: 1500, alisador: 520 }[pincel] ?? 600) + (1 - humedad) * 500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.5 * (0.6 + 0.4 * humedad), t + 0.006);
    g.gain.setTargetAtTime(0, t + 0.01, 0.035);
    fuente.connect(lp).connect(g).connect(master);
    fuente.start(t, Math.random() * 3);
    fuente.stop(t + 0.4);
  }

  // La cinta de pintor, dos sonidos sueltos y suaves. 'poner': un roce corto de papel y un golpecito al pegarla.
  // 'quitar': el despegue, un crujido que sube y se apaga. Los dos usan el mismo ruido de siempre, filtrado.
  function sonidoCinta(tipo) {
    if (!ctx || ctx.state !== 'running' || mudo || !ruido) return;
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
    fuente.connect(banda).connect(techo).connect(g).connect(master);
    fuente.start(t, Math.random() * 3);
    fuente.stop(t + dur + 0.1);
    if (!quitar) { // al pegarla: un golpecito sordo
      const f2 = ctx.createBufferSource();
      f2.buffer = ruido;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 420;
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0, t + dur);
      g2.gain.linearRampToValueAtTime(0.42, t + dur + 0.006);
      g2.gain.setTargetAtTime(0, t + dur + 0.012, 0.03);
      f2.connect(lp).connect(g2).connect(master);
      f2.start(t + dur, Math.random() * 3);
      f2.stop(t + dur + 0.3);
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
    const centro = (P.centro[0] + (P.centro[1] - P.centro[0]) * vel) * (0.85 + 0.5 * seco);
    const techo = P.techo * (0.55 + 0.6 * seco);
    const gan = P.ganancia * Math.pow(vel, 0.9) * (0.55 + 0.45 * mejor.p) * (0.8 + 0.2 * h);
    voz.banda.frequency.setTargetAtTime(centro, t0, 0.05);
    voz.banda.Q.setTargetAtTime(P.q + 0.5 * seco, t0, 0.1);
    voz.techo.frequency.setTargetAtTime(techo, t0, 0.08);
    voz.prof.gain.setTargetAtTime(Math.min(0.8, P.grano + 0.3 * seco), t0, 0.1);
    voz.temblor.playbackRate.setTargetAtTime(P.rapidez * (0.7 + 0.9 * vel) * (0.8 + 0.5 * seco), t0, 0.1);
    voz.salida.gain.setTargetAtTime(gan, t0, 0.045);
  }

  // El secador: apoyado suena bajito; con movimiento sube. Al soltar, el motor baja de tono y se apaga.
  function actualizarSecador(t, t0) {
    if (!secador) return;
    const P = SONIDO_SECADOR;
    if (!t) {
      secador.salida.gain.setTargetAtTime(0, t0, 0.1);
      for (const { o, f } of secador.tonos) o.frequency.setTargetAtTime(f * 0.9, t0, 0.2);
      return;
    }
    const vel = 1 - Math.exp(-t.v / P.vel);
    const nivel = P.base + (1 - P.base) * Math.pow(vel, 0.8);
    secador.salida.gain.setTargetAtTime(P.ganancia * nivel * (0.85 + 0.15 * t.p), t0, 0.09);
    for (const { o, f } of secador.tonos) o.frequency.setTargetAtTime(f * (0.97 + 0.08 * vel), t0, 0.15);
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
    spray.banda.frequency.setTargetAtTime(P.aire.centro * (0.9 + 0.3 * vel), t0, 0.12);
    spray.techo.frequency.setTargetAtTime(P.aire.techo * (0.9 + 0.2 * vel), t0, 0.12);
  }

  return {
    despertar,
    fijarVolumen,
    fijarSilencio,
    ronronear,
    empezarRoce,
    moverRoce,
    terminarRoce,
    cinta: sonidoCinta,
    estado: () => ({ contexto: ctx?.state ?? 'sin crear', volumen: vol, silenciado: mudo, ronroneo: !!ronroneo }),
  };
}
