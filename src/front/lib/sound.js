import { useSyncExternalStore } from "react";

// Sonidos de la app, generados en el navegador con la Web Audio API.
//
// Por qué sintetizarlos y no usar archivos .mp3:
// - No hay que buscar sonidos con licencia ni descargarlos: pesan 0 bytes.
// - Se afinan desde el código (tono, duración, volumen).
//
// Las piezas de la Web Audio API que usamos (todas estándar, ver MDN):
// - AudioContext: el "estudio". Uno solo para toda la app.
// - AudioBuffer + AudioBufferSourceNode: un trozo de ruido blanco (valores
//   aleatorios). Filtrado, el ruido suena a papel, a golpe o a salpicadura.
// - BiquadFilterNode: filtro que deja pasar solo unas frecuencias.
// - OscillatorNode: un tono puro (seno), para el "ploc" grave y las notas.
// - GainNode: el volumen. Con una "envolvente" (subir rápido y bajar) cada
//   sonido empieza y termina sin chasquidos.
//
// Reglas (ver el plan de animaciones y sonidos):
// - Todo se puede silenciar: botón de altavoz y tecla M, guardado en
//   localStorage.
// - El navegador no deja sonar una página hasta que la persona hace clic o
//   pulsa una tecla en ella (política de autoplay). Por eso el AudioContext se
//   crea o reanuda en el primer gesto (unlockAudio). Antes de eso, play() no
//   hace nada.
// - Si algo falla (navegador sin Web Audio, por ejemplo), play() no hace nada
//   y no rompe la página: el sonido es un extra, nunca la información.

const STORAGE_KEY = "noted-sound";
// Volumen general bajo: son confirmaciones, no alarmas.
const MASTER_VOLUME = 0.35;

let enabled = typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) !== "off" : true;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const soundEnabled = () => enabled;
export const setSoundEnabled = (value) => {
  enabled = value;
  localStorage.setItem(STORAGE_KEY, value ? "on" : "off");
  emit();
};
export const toggleSound = () => setSoundEnabled(!enabled);
export const useSoundEnabled = () => useSyncExternalStore(subscribe, () => enabled);

// ---------- El AudioContext ----------

let ctx = null;
let master = null;

const getAudioContextClass = () =>
  typeof window === "undefined" ? null : window.AudioContext || window.webkitAudioContext || null;

// Se llama en cada clic o tecla (ver installAudioUnlock). La primera vez crea
// el contexto; si el navegador lo dejó en pausa ("suspended"), lo reanuda.
export const unlockAudio = () => {
  try {
    if (!ctx) {
      const AudioContextClass = getAudioContextClass();
      if (!AudioContextClass) return;
      ctx = new AudioContextClass();
      master = ctx.createGain();
      master.gain.value = MASTER_VOLUME;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  } catch {
    ctx = null;
  }
};

// Escucha el primer gesto de la persona en toda la página. "capture: true"
// para enterarnos aunque otro código pare el evento.
export const installAudioUnlock = () => {
  const events = ["pointerdown", "keydown"];
  const onGesture = () => unlockAudio();
  events.forEach((e) => window.addEventListener(e, onGesture, { capture: true, passive: true }));
  return () => events.forEach((e) => window.removeEventListener(e, onGesture, { capture: true }));
};

// ---------- Piezas para construir sonidos ----------

// Ruido blanco: valores aleatorios entre -1 y 1. Se crea una vez y se reutiliza.
let noiseBuffer = null;
const getNoise = () => {
  if (!noiseBuffer) {
    const length = Math.floor(ctx.sampleRate * 0.5);
    noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
};

// Envolvente: el volumen sube en "attack" segundos y cae hasta casi 0 en
// "decay". exponentialRamp no acepta 0, por eso se baja a 0.0001.
const envelope = (gain, start, peak, attack, decay) => {
  gain.setValueAtTime(0.0001, start);
  gain.exponentialRampToValueAtTime(peak, start + attack);
  gain.exponentialRampToValueAtTime(0.0001, start + attack + decay);
};

// Una ráfaga de ruido filtrado. type: "bandpass", "lowpass" o "highpass".
const noiseBurst = ({ at, duration, type, from, to = from, q = 1, peak, attack = 0.005 }) => {
  const source = ctx.createBufferSource();
  source.buffer = getNoise();
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, at);
  if (to !== from) filter.frequency.exponentialRampToValueAtTime(to, at + duration);
  const gain = ctx.createGain();
  envelope(gain.gain, at, peak, attack, duration - attack);
  source.connect(filter).connect(gain).connect(master);
  source.start(at);
  source.stop(at + duration + 0.02);
  return gain;
};

// Un tono (seno) cuya frecuencia puede caer o subir mientras suena.
const tone = ({ at, duration, from, to = from, peak, attack = 0.005, type = "sine" }) => {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, at + duration);
  const gain = ctx.createGain();
  envelope(gain.gain, at, peak, attack, duration - attack);
  osc.connect(gain).connect(master);
  osc.start(at);
  osc.stop(at + duration + 0.02);
};

// ---------- Los sonidos ----------

// Tres alturas para el toque de escribir (ver "type").
const TYPE_FREQS = [900, 1050, 1200];
let typeStep = 0;

const SOUNDS = {
  // Papel que se despega: ruido que "raspa" con el filtro subiendo de grave
  // a agudo (como la tira de un post-it al levantarse), con pequeños tirones
  // de volumen para que suene a fibras que se sueltan y no a un soplido.
  peel: (t) => {
    // El filtro deja pasar solo una franja del ruido, así que suena más
    // flojo: por eso el volumen de partida es mayor que el de los demás.
    const peak = 2.2;
    const gain = noiseBurst({ at: t, duration: 0.2, type: "bandpass", from: 900, to: 5000, q: 1.2, peak, attack: 0.02 });
    // Tirones: el volumen baja y sube varias veces en 200 ms (cada vez un
    // poco menos fuerte, como una tira que se suelta del todo).
    for (let i = 1; i <= 6; i++) {
      const at = t + 0.012 + i * 0.026;
      gain.gain.setValueAtTime(peak * (1 - i / 9), at);
      gain.gain.setValueAtTime(peak * 0.4 * (1 - i / 9), at + 0.012);
    }
  },
  // "Ploc" al pegarse en el tablero: un golpe grave (tono que cae, como una
  // palmada sobre la mesa) y un chasquido corto de ruido encima (la
  // "cachetada"). Las dos capas juntas suenan a splash seco.
  stick: (t) => {
    tone({ at: t, duration: 0.14, from: 220, to: 70, peak: 0.9, attack: 0.003 });
    noiseBurst({ at: t, duration: 0.06, type: "lowpass", from: 3200, to: 600, peak: 0.7, attack: 0.002 });
    noiseBurst({ at: t + 0.01, duration: 0.09, type: "bandpass", from: 1400, to: 500, q: 0.8, peak: 0.45 });
  },
  // Cinta al pegar una nota nueva (lib/tapeAnimation.js).
  // El rollo rodando: clics suaves de madera, cada vez más seguidos, como
  // una carraca que gira cada vez más rápido.
  tapeRoll: (t) => {
    let at = t;
    for (let i = 0; i < 11; i++) {
      tone({ at, duration: 0.025, from: 1500 + i * 40, to: 900, peak: 0.16, attack: 0.002, type: "triangle" });
      at += 0.07 - i * 0.004;
    }
  },
  // El corte: un "ras" corto de ruido que baja de agudo a grave.
  tapeRip: (t) => {
    noiseBurst({ at: t, duration: 0.09, type: "bandpass", from: 5000, to: 1500, q: 1.1, peak: 1.8, attack: 0.003 });
  },
  // El dedo que presiona la cinta: un "tac" seco.
  tapeTac: (t) => {
    tone({ at: t, duration: 0.08, from: 320, to: 120, peak: 0.6, attack: 0.002 });
    noiseBurst({ at: t, duration: 0.04, type: "lowpass", from: 2600, to: 700, peak: 0.5, attack: 0.002 });
  },
  // Una esquina que entra: un "fuip" que sube y un toque al pegarse.
  tapePop: (t) => {
    noiseBurst({ at: t, duration: 0.12, type: "highpass", from: 1800, to: 4500, q: 0.7, peak: 0.9, attack: 0.01 });
    tone({ at: t + 0.1, duration: 0.07, from: 520, to: 260, peak: 0.45, attack: 0.002 });
  },
  // ---- Borrar una nota (lib/deleteAnimations.js) ----
  // Romper: "rsst-rsst", como rasgar el papel en dos tirones de mano, y el
  // roce de las mitades al caer.
  tear: (t) => {
    noiseBurst({ at: t, duration: 0.12, type: "bandpass", from: 1500, to: 3000, q: 1, peak: 0.9, attack: 0.01 });
    noiseBurst({ at: t + 0.16, duration: 0.16, type: "bandpass", from: 1300, to: 3400, q: 1, peak: 1, attack: 0.01 });
    noiseBurst({ at: t + 0.34, duration: 0.3, type: "lowpass", from: 1200, to: 400, q: 0.5, peak: 0.2, attack: 0.05 });
  },
  // La bola de papel toca el suelo: un golpe sordo, cada bote más flojo.
  thud: (t) => {
    tone({ at: t, duration: 0.09, from: 190, to: 90, peak: 0.55, attack: 0.003 });
    noiseBurst({ at: t, duration: 0.07, type: "bandpass", from: 1800, to: 900, q: 0.8, peak: 0.5, attack: 0.002 });
  },
  thudSoft: (t) => {
    tone({ at: t, duration: 0.07, from: 210, to: 110, peak: 0.3, attack: 0.003 });
    noiseBurst({ at: t, duration: 0.05, type: "bandpass", from: 1900, to: 1000, q: 0.8, peak: 0.28, attack: 0.002 });
  },
  thudLight: (t) => {
    noiseBurst({ at: t, duration: 0.04, type: "bandpass", from: 2000, to: 1100, q: 0.8, peak: 0.15, attack: 0.002 });
  },
  // La bola rodando: un roce de papel suave que se apaga.
  paperRoll: (t) => {
    noiseBurst({ at: t, duration: 0.55, type: "bandpass", from: 2400, to: 1200, q: 0.7, peak: 0.12, attack: 0.03 });
  },
  // Avión: dos pliegues secos y un "fiuuu" que sube al salir volando.
  fold: (t) => {
    noiseBurst({ at: t, duration: 0.07, type: "bandpass", from: 2600, to: 1400, q: 1, peak: 0.6, attack: 0.004 });
    noiseBurst({ at: t + 0.18, duration: 0.07, type: "bandpass", from: 2800, to: 1500, q: 1, peak: 0.6, attack: 0.004 });
  },
  whoosh: (t) => {
    noiseBurst({ at: t, duration: 0.6, type: "bandpass", from: 500, to: 2600, q: 2, peak: 0.5, attack: 0.15 });
  },
  // Nota nueva de otra persona: dos notas suaves que suben.
  incoming: (t) => {
    tone({ at: t, duration: 0.14, from: 660, peak: 0.25, attack: 0.01 });
    tone({ at: t + 0.1, duration: 0.18, from: 880, peak: 0.25, attack: 0.01 });
  },
  // Me gusta: un "pop" agudo y muy corto (un tono que sube de golpe).
  like: (t) => {
    tone({ at: t, duration: 0.07, from: 600, to: 1300, peak: 0.35, attack: 0.003 });
  },
  // Guardar en favoritos: un "clic" brillante de dos notas que suben.
  favorite: (t) => {
    tone({ at: t, duration: 0.06, from: 1320, peak: 0.18, attack: 0.002, type: "triangle" });
    tone({ at: t + 0.05, duration: 0.09, from: 1760, peak: 0.18, attack: 0.002, type: "triangle" });
  },
  // Deshacer: el de favoritos al revés (de agudo a grave).
  undo: (t) => {
    tone({ at: t, duration: 0.06, from: 1760, peak: 0.18, attack: 0.002, type: "triangle" });
    tone({ at: t + 0.05, duration: 0.09, from: 1320, peak: 0.18, attack: 0.002, type: "triangle" });
  },
  // Comentario enviado: un "blip" como el de un chat.
  comment: (t) => {
    tone({ at: t, duration: 0.09, from: 900, to: 1400, peak: 0.25, attack: 0.004 });
  },
  // Error: un tono grave y suave que baja un poco. Nunca con los avisos de éxito.
  error: (t) => {
    tone({ at: t, duration: 0.22, from: 220, to: 170, peak: 0.3, attack: 0.01, type: "triangle" });
  },
  // Borrar una nota: papel que se arruga. Muchos crujidos de ruido muy cortos,
  // cada uno en una franja de frecuencia distinta y cada vez más juntos y
  // graves (la bola se va cerrando). El orden es fijo, no aleatorio, para
  // que suene siempre igual y los tests sean repetibles.
  crumple: (t) => {
    const crinkles = [
      [0, 3800], [0.03, 2600], [0.07, 4600], [0.1, 3000], [0.14, 2200],
      [0.17, 3400], [0.2, 1800], [0.23, 2800], [0.25, 1500], [0.28, 2100],
    ];
    crinkles.forEach(([offset, freq], i) => {
      noiseBurst({ at: t + offset, duration: 0.035, type: "bandpass", from: freq, q: 2.5, peak: 1.6 - i * 0.08, attack: 0.002 });
    });
    // Un "fump" grave final: la bola cae en la papelera.
    tone({ at: t + 0.3, duration: 0.1, from: 140, to: 80, peak: 0.35, attack: 0.004 });
  },
  // Abrir una nota: la hoja que se levanta. Un soplido corto y suave (ruido
  // con el filtro subiendo), más flojo que el de publicar.
  flip: (t) => {
    noiseBurst({ at: t, duration: 0.18, type: "bandpass", from: 500, to: 2600, q: 0.9, peak: 1.5, attack: 0.03 });
  },
  // Cambiar de pestaña, orden o etiqueta: un "tic" seco y bajito, como el
  // de una rueda que encaja en su sitio.
  tick: (t) => {
    tone({ at: t, duration: 0.025, from: 2200, to: 1600, peak: 0.12, attack: 0.001, type: "triangle" });
  },
  // Escribir en el post-it: un toque sordo y cortísimo, como la yema del
  // dedo sobre el papel. Suena en cada letra, así que tiene que ser pequeño
  // y no cansar: es ruido con filtro "lowpass" (solo graves, sin el siseo
  // agudo) y dura 20 ms. Va rotando entre tres alturas (typeStep) para que
  // no suene siempre idéntico.
  type: (t) => {
    const freq = TYPE_FREQS[typeStep++ % TYPE_FREQS.length];
    noiseBurst({ at: t, duration: 0.02, type: "lowpass", from: freq, peak: 0.25, attack: 0.002 });
  },
  // Borrar letras: el mismo toque, más grave y un poco más largo.
  erase: (t) => {
    noiseBurst({ at: t, duration: 0.035, type: "lowpass", from: 450, peak: 0.3, attack: 0.003 });
  },
  // Llegar al máximo de caracteres: un "toc" suave, como chocar con el
  // borde del papel. Avisa sin regañar (no es un error).
  limit: (t) => {
    tone({ at: t, duration: 0.09, from: 300, to: 220, peak: 0.28, attack: 0.003, type: "triangle" });
  },
  // Cambiar el tema: el "clac" de un interruptor (un golpe grave y un clic).
  toggle: (t) => {
    noiseBurst({ at: t, duration: 0.025, type: "highpass", from: 3000, peak: 0.5, attack: 0.001 });
    tone({ at: t + 0.005, duration: 0.06, from: 320, to: 180, peak: 0.3, attack: 0.002 });
  },
};

// ---------- Vibración (solo móviles Android) ----------
//
// navigator.vibrate(ms) hace vibrar el móvil. Lo acompañamos a algunos
// sonidos para que las acciones también "se sientan". Es muy corto a
// propósito: una vibración larga cansa.
// - Va con el mismo interruptor que el sonido (si silencias, tampoco vibra).
// - Solo con pantalla táctil (pointer: coarse): en un portátil no tiene
//   sentido.
// - Safari en iPhone no tiene navigator.vibrate: ahí simplemente no vibra.
// Los números son milisegundos; una lista alterna vibrar, parar, vibrar...
const HAPTICS = {
  like: 10,
  favorite: [8, 40, 8],
  stick: 18,
  crumple: [12, 30, 12, 30, 20],
  error: [30, 60, 30],
};

const vibrate = (name) => {
  const pattern = HAPTICS[name];
  if (!pattern || typeof navigator === "undefined" || !navigator.vibrate) return;
  if (!window.matchMedia?.("(pointer: coarse)").matches) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Algunos navegadores lo bloquean (p. ej. dentro de un iframe): no pasa nada.
  }
};

export const SOUND_NAMES = Object.keys(SOUNDS);

// Cuánto tiempo mínimo entre dos veces del mismo sonido (ms).
// Escribir y borrar: como mucho uno cada 45 ms, aunque escribas muy rápido o
// mantengas pulsada una tecla.
const MIN_GAP_MS = { incoming: 30000, type: 45, erase: 45 };
const lastPlayed = {};

// Reproduce un sonido por su nombre. Devuelve true si sonó.
// No suena si: está silenciado, el navegador aún no dejó (sin gesto), la
// pestaña está oculta, o el mismo sonido sonó hace muy poco.
export const play = (name, { delayMs = 0 } = {}) => {
  const sound = SOUNDS[name];
  if (!sound || !enabled || !ctx || ctx.state !== "running") return false;
  if (typeof document !== "undefined" && document.visibilityState === "hidden") return false;
  const now = Date.now();
  const gap = MIN_GAP_MS[name] ?? 60;
  if (lastPlayed[name] && now - lastPlayed[name] < gap) return false;
  lastPlayed[name] = now;
  try {
    sound(ctx.currentTime + 0.01 + delayMs / 1000);
    if (delayMs) setTimeout(() => vibrate(name), delayMs);
    else vibrate(name);
    return true;
  } catch {
    return false;
  }
};

// Solo para los tests: vuelve al estado inicial.
export const __resetSoundForTests = () => {
  ctx = null;
  master = null;
  noiseBuffer = null;
  Object.keys(lastPlayed).forEach((k) => delete lastPlayed[k]);
  enabled = localStorage.getItem(STORAGE_KEY) !== "off";
  emit();
};
