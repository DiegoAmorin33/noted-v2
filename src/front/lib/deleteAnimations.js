// Animaciones al borrar una nota.
//
// Hay cuatro y cada vez sale una (pickDeleteAnimation): romper en dos es la
// más frecuente; arrugar, a la papelera y avión de papel se reparten el resto.
// En todas, primero se despega la cinta.
//
// Cómo funcionan: se hace una copia "flotante" de la tarjeta (position:
// fixed, encima de todo) y se esconde la original. Así la copia se puede
// mover por toda la pantalla sin que la recorte la lista, y la tarjeta real
// sigue ocupando su hueco hasta que la API confirma el borrado. Si la API
// falla, NoteCard vuelve a enseñar la original (showCard).
//
// Las piezas (copias, bola, sombra, papelera, polvo) se crean con el DOM y se
// borran siempre al terminar, también si algo falla (try/finally).
import { animate } from "motion/react";
import { play } from "./sound";
import { paperBall, paperPlane } from "./paperShapes";

// ---------- El sorteo ----------

// Romper sale la mitad de las veces y puede repetirse; las demás se reparten
// la otra mitad y nunca salen dos veces seguidas.
export const DELETE_ANIMATION_WEIGHTS = { romper: 0.5, arrugar: 1 / 6, papelera: 1 / 6, avion: 1 / 6 };

let lastAnimation = null;

export const pickDeleteAnimation = (random = Math.random, last = lastAnimation) => {
  const options = Object.entries(DELETE_ANIMATION_WEIGHTS).filter(([name]) => name === "romper" || name !== last);
  const total = options.reduce((sum, [, w]) => sum + w, 0);
  let roll = random() * total;
  for (const [name, weight] of options) {
    roll -= weight;
    if (roll < 0) return name;
  }
  return options[options.length - 1][0];
};

// ---------- Piezas comunes ----------

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Crea un elemento fijo (encima de la página) y lo apunta para borrarlo.
const fixedPiece = (pieces, tag, style) => {
  const el = document.createElement(tag);
  el.setAttribute("aria-hidden", "true");
  Object.assign(el.style, { position: "fixed", pointerEvents: "none", ...style });
  document.body.appendChild(el);
  pieces.add(el);
  return el;
};

// Copia flotante de la tarjeta en su mismo sitio; la original se esconde.
function lift(article, pieces) {
  const r = article.getBoundingClientRect();
  const clone = article.cloneNode(true);
  clone.removeAttribute("id");
  clone.setAttribute("aria-hidden", "true");
  Object.assign(clone.style, {
    position: "fixed",
    left: `${r.left}px`,
    top: `${r.top}px`,
    width: `${r.width}px`,
    height: `${r.height}px`,
    margin: "0",
    zIndex: "60",
    pointerEvents: "none",
    visibility: "visible",
    // El post-it está un poco girado (lo gira el <li>): la copia también.
    rotate: getComputedStyle(article.closest("li") || article).rotate,
  });
  document.body.appendChild(clone);
  pieces.add(clone);
  article.style.visibility = "hidden";
  return { clone, r };
}

// Vuelve a enseñar la tarjeta original (si la API no deja borrar).
export const showCard = (article) => {
  if (article) article.style.visibility = "";
};

// La cinta se despega primero: la tira se levanta desde un extremo y sale
// volando; las esquinas saltan hacia fuera.
async function peelTape(clone) {
  const tapes = [...clone.querySelectorAll(".tape")];
  if (!tapes.length) return;
  play("peel");
  await Promise.all(
    tapes.map((tape, i) => {
      const left = tape.classList.contains("tape-corner-left");
      const strip = tape.classList.contains("tape-strip");
      tape.style.transformOrigin = strip ? "100% 50%" : left ? "100% 100%" : "0% 100%";
      return animate(
        tape,
        strip
          ? { rotate: [0, -10, -35], y: [0, -6, -60], x: [0, 4, 30], opacity: [1, 1, 0] }
          : { rotate: [0, left ? -25 : 25], y: [0, -50], x: [0, left ? -40 : 40], opacity: [1, 0] },
        { duration: 0.42, ease: [0.4, 0, 0.6, 1], delay: i * 0.06 }
      );
    })
  );
}

// Líneas de pliegue que aparecen sobre la tarjeta al estrujarla.
function addCreases(clone) {
  const c = document.createElement("span");
  Object.assign(c.style, {
    position: "absolute",
    inset: "0",
    pointerEvents: "none",
    opacity: "0",
    borderRadius: "inherit",
    background: [
      "linear-gradient(32deg, transparent 47%, rgba(0,0,0,.28) 49%, rgba(255,255,255,.25) 51%, transparent 53%)",
      "linear-gradient(-58deg, transparent 38%, rgba(0,0,0,.25) 40%, rgba(255,255,255,.2) 42%, transparent 44%)",
      "linear-gradient(105deg, transparent 60%, rgba(0,0,0,.22) 62%, rgba(255,255,255,.2) 64%, transparent 66%)",
      "linear-gradient(-15deg, transparent 25%, rgba(0,0,0,.2) 27%, rgba(255,255,255,.18) 29%, transparent 31%)",
      "radial-gradient(circle at 30% 40%, rgba(0,0,0,.18), transparent 50%)",
    ].join(","),
  });
  clone.appendChild(c);
  return c;
}

const BALL_SIZE = 74;

// La tarjeta se estruja (se encoge de forma desigual, con pliegues) y en su
// centro aparece la bola de papel que la sustituye.
async function crumpleToBall(clone, r, pieces) {
  const color = getComputedStyle(clone).backgroundColor;
  const S = BALL_SIZE;
  const ball = fixedPiece(pieces, "div", {
    zIndex: "61",
    left: `${r.left + r.width / 2 - S / 2}px`,
    top: `${r.top + r.height / 2 - S / 2}px`,
    width: `${S}px`,
    height: `${S}px`,
    opacity: "0",
  });
  ball.appendChild(paperBall(color, S));
  const creases = addCreases(clone);
  play("crumple");
  animate(creases, { opacity: [0, 1] }, { duration: 0.25 });
  animate(
    clone,
    {
      scaleX: [1, 0.86, 0.55, 0.3],
      scaleY: [1, 0.74, 0.42, 0.28],
      skewX: [0, 4, -6, 3],
      rotate: [0, -5, 8, 14],
      borderRadius: ["6px", "14px", "30px", "40px"],
      filter: ["brightness(1)", "brightness(.9)", "brightness(.8)", "brightness(.75)"],
    },
    { duration: 0.42, ease: [0.5, 0, 0.7, 1] }
  );
  await wait(260);
  animate(clone, { opacity: 0 }, { duration: 0.14 });
  await animate(ball, { opacity: [0, 1], scale: [0.55, 1.12, 1], rotate: [-40, 10, 0] }, { duration: 0.32, times: [0, 0.6, 1], ease: "easeOut" });
  return ball;
}

// Polvo: puntitos que salen hacia los lados desde (x, y) y se desvanecen.
function dust(pieces, x, y) {
  for (let i = 0; i < 9; i++) {
    const angle = Math.PI + (i / 8) * Math.PI;
    const d = fixedPiece(pieces, "span", {
      zIndex: "62",
      width: "7px",
      height: "7px",
      borderRadius: "50%",
      background: "rgba(255,255,255,.5)",
      left: `${x}px`,
      top: `${y}px`,
    });
    animate(d, { x: Math.cos(angle) * 34, y: Math.sin(angle) * 18, opacity: [0.9, 0], scale: [1, 1.8] }, { duration: 0.45, ease: "easeOut" });
  }
}

// Trayectoria de un lanzamiento: x avanza a ritmo constante y y sigue la
// gravedad (y = vy·t + ½·g·t²), subiendo hasta "apex" px por encima del
// punto más alto. Devuelve los fotogramas para animar con ease "linear".
export function throwPath(dx, dy, { duration, apex = 150, steps = 26 }) {
  const top = Math.min(0, dy) - apex;
  const g = (2 * (Math.sqrt(-top) + Math.sqrt(dy - top)) ** 2) / (duration * duration);
  const vy = -Math.sqrt(2 * g * -top);
  const xs = [];
  const ys = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * duration;
    xs.push((dx * i) / steps);
    ys.push(vy * t + 0.5 * g * t * t);
  }
  return { xs, ys };
}

// ---------- Las cuatro animaciones ----------

// Romper en dos: tiembla por la tensión, se rasga por el medio con un borde
// irregular y cada mitad cae girando a su lado.
async function romper(article, pieces) {
  const { clone } = lift(article, pieces);
  await peelTape(clone);
  const tear = [0, 12, 24, 36, 48, 60, 72, 84, 100].map((y, i) => `${50 + (i % 2 ? 4 : -3)}% ${y}%`).join(", ");
  const right = clone.cloneNode(true);
  document.body.appendChild(right);
  pieces.add(right);
  clone.style.clipPath = `polygon(0 0, ${tear}, 0 100%)`;
  right.style.clipPath = `polygon(100% 0, ${tear}, 100% 100%)`;
  await Promise.all([clone, right].map((el) => animate(el, { x: [0, -2, 2, -2, 0] }, { duration: 0.18 })));
  play("tear");
  clone.style.transformOrigin = "50% 0%";
  right.style.transformOrigin = "50% 0%";
  await Promise.all([
    animate(clone, { x: [0, -18, -70], y: [0, 10, 260], rotate: [0, -8, -28], opacity: [1, 1, 0] }, { duration: 0.85, times: [0, 0.25, 1], ease: "easeIn" }),
    animate(right, { x: [0, 18, 80], y: [0, 6, 280], rotate: [0, 10, 34], opacity: [1, 1, 0] }, { duration: 0.95, times: [0, 0.25, 1], ease: "easeIn", delay: 0.05 }),
  ]);
}

// Arrugar: bola de papel que cae al fondo del hueco, bota cada vez menos (se
// aplasta al tocar y tiene sombra), rueda frenando y desaparece con polvo.
async function arrugar(article, pieces) {
  const { clone, r } = lift(article, pieces);
  await peelTape(clone);
  const ball = await crumpleToBall(clone, r, pieces);
  const S = BALL_SIZE;
  const floor = r.height / 2 - S / 2 - 6;
  // Sombra en el suelo: más pequeña y clara cuanto más alta va la bola.
  const shadow = fixedPiece(pieces, "span", {
    zIndex: "60",
    width: `${S * 0.8}px`,
    height: "10px",
    borderRadius: "50%",
    background: "rgba(0,0,0,.55)",
    filter: "blur(3px)",
    left: `${r.left + r.width / 2 - S * 0.4}px`,
    top: `${r.top + r.height / 2 + S / 2 + floor - 8}px`,
    opacity: "0",
  });
  // Tres botes. Al caer acelera (easeIn) y al subir frena (easeOut).
  const T = [0, 0.32, 0.52, 0.68, 0.79, 0.88, 1];
  const D = 0.95;
  const ease = ["easeIn", "easeOut", "easeIn", "easeOut", "easeIn", "linear"];
  const impacts = [
    [T[1], 1, "thud"],
    [T[3], 0.6, "thudSoft"],
    [T[5], 0.3, "thudLight"],
  ];
  const svg = ball.firstChild;
  svg.style.transformOrigin = "50% 100%";
  for (const [at, k, sound] of impacts) {
    play(sound, { delayMs: at * D * 1000 });
    setTimeout(() => animate(svg, { scaleY: [1, 1 - 0.22 * k, 1], scaleX: [1, 1 + 0.18 * k, 1] }, { duration: 0.12 }), at * D * 1000);
  }
  animate(shadow, { opacity: [0.2, 0.9, 0.5, 0.9, 0.7, 0.9, 0.9], scaleX: [0.5, 1, 0.75, 1, 0.9, 1, 1] }, { duration: D, times: T, ease });
  // Mientras bota avanza un poco, y gira lo que avanza.
  animate(ball, { x: [0, 8, 22, 34, 42, 48, 54], rotate: [0, 10, 40, 60, 75, 85, 95] }, { duration: D, times: T });
  await animate(ball, { y: [0, floor, floor - 52, floor, floor - 20, floor, floor] }, { duration: D, times: T, ease });
  // Rueda frenando hasta el borde de su hueco (no pasa por encima de otras
  // notas). Al rodar, el giro en grados es distancia / radio · 180 / π.
  const dist = Math.max(0, r.width / 2 - S / 2 - 58);
  play("paperRoll");
  animate(shadow, { x: dist }, { duration: 0.6, ease: [0.2, 0.6, 0.35, 1] });
  await animate(ball, { x: 54 + dist, rotate: 95 + (dist / (S / 2)) * (180 / Math.PI) }, { duration: 0.6, ease: [0.2, 0.6, 0.35, 1] });
  await wait(120);
  const b = ball.getBoundingClientRect();
  dust(pieces, b.left + b.width / 2, b.bottom - 8);
  animate(shadow, { opacity: 0, scaleX: 0.3 }, { duration: 0.3 });
  await animate(ball, { scale: [1, 1.08, 0], opacity: [1, 1, 0] }, { duration: 0.32, times: [0, 0.3, 1], ease: "easeIn" });
}

// A la papelera: asoma una papelera abajo a la derecha y la bola entra en
// parábola. La papelera son dos capas (el fondo de la boca detrás y la pared
// delante) y la bola va entre las dos, así al caer se mete dentro de verdad.
async function papelera(article, pieces) {
  const { clone, r } = lift(article, pieces);
  await peelTape(clone);
  const W = 78;
  const H = 88;
  const left = window.innerWidth - 32 - W;
  const top = window.innerHeight - 26 - H;
  const back = fixedPiece(pieces, "span", {
    zIndex: "58",
    left: `${left + 3}px`,
    top: `${top - 4}px`,
    width: `${W - 6}px`,
    height: "16px",
    borderRadius: "50%",
    background: "radial-gradient(ellipse at 50% 60%, #0b1220 40%, #334155 100%)",
  });
  const front = fixedPiece(pieces, "div", { zIndex: "60", left: `${left}px`, top: `${top + 4}px`, width: `${W}px`, height: `${H - 4}px` });
  front.innerHTML =
    '<span style="position:absolute;left:0;right:0;top:0;height:8px;border-radius:0 0 50% 50% / 0 0 100% 100%;background:#94a3b8"></span>' +
    '<span style="position:absolute;left:5px;right:5px;top:6px;bottom:0;border-radius:0 0 12px 12px;background:repeating-linear-gradient(90deg,#64748b 0 9px,#475569 9px 12px);box-shadow:inset 0 6px 8px rgba(0,0,0,.35)"></span>';
  animate([back, front], { y: [140, 0], opacity: [0, 1] }, { type: "spring", stiffness: 300, damping: 20 });
  const ball = await crumpleToBall(clone, r, pieces);
  ball.style.zIndex = "59";
  // Lanzamiento al centro de la boca, un poco por encima.
  const dx = left + W / 2 - (r.left + r.width / 2);
  const dy = top - 10 - (r.top + r.height / 2);
  const T = 0.8;
  const { xs, ys } = throwPath(dx, dy, { duration: T });
  await animate(
    ball,
    { x: xs, y: ys, rotate: xs.map((_, i) => i * 20), scale: xs.map((_, i) => 1 - 0.5 * (i / (xs.length - 1))) },
    { duration: T, ease: "linear" }
  );
  // Sigue cayendo recto, ya por detrás de la pared delantera.
  await animate(ball, { y: dy + H * 0.7 }, { duration: 0.16, ease: "easeIn" });
  play("thud");
  ball.remove();
  await animate([back, front], { y: [0, 5, -1, 0], rotate: [0, -3, 2, 0] }, { duration: 0.35, ease: "easeOut" });
  await animate([back, front], { y: 140, opacity: 0 }, { duration: 0.3, delay: 0.3, ease: "easeIn" });
}

// Avión de papel: la nota se dobla en dos pliegues, se convierte en un avión
// de su color y sale volando en curva por arriba a la derecha.
async function avion(article, pieces) {
  const { clone, r } = lift(article, pieces);
  await peelTape(clone);
  const color = getComputedStyle(clone).backgroundColor;
  play("fold");
  // Pliegue 1: las esquinas de arriba se doblan hacia el centro.
  await animate(
    clone,
    {
      clipPath: ["polygon(0% 0%, 50% 0%, 100% 0%, 100% 100%, 0% 100%)", "polygon(0% 30%, 50% 0%, 100% 30%, 100% 100%, 0% 100%)"],
      filter: ["brightness(1)", "brightness(.92)"],
    },
    { duration: 0.18, ease: "easeIn" }
  );
  // Pliegue 2: se cierra por la mitad y gira hacia donde va a volar.
  await animate(
    clone,
    { scaleX: [1, 0.35], scaleY: [1, 0.55], clipPath: "polygon(25% 40%, 50% 0%, 75% 40%, 60% 100%, 40% 100%)", rotate: [0, 90] },
    { duration: 0.2, ease: "easeInOut" }
  );
  const P = 96;
  const plane = fixedPiece(pieces, "div", {
    zIndex: "61",
    left: `${r.left + r.width / 2 - P / 2}px`,
    top: `${r.top + r.height / 2 - P / 2}px`,
    width: `${P}px`,
    height: `${P}px`,
  });
  plane.appendChild(paperPlane(color, P));
  animate(clone, { opacity: 0 }, { duration: 0.1 });
  await animate(plane, { scale: [0.6, 1.05, 1], opacity: [0, 1] }, { duration: 0.18 });
  // Vuelo: un pequeño picado y luego sube en curva. El avión apunta siempre
  // hacia donde va: su giro es el ángulo entre un punto y el siguiente.
  play("whoosh");
  const steps = 22;
  const xs = [];
  const ys = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    xs.push(900 * t * t + 40 * t);
    ys.push(40 * Math.sin(Math.PI * t * 1.2) - 520 * t * t);
  }
  const angles = xs.map((_, i) => {
    const a = Math.max(0, i - 1);
    const b = Math.min(steps, i + 1);
    return (Math.atan2(ys[b] - ys[a], xs[b] - xs[a]) * 180) / Math.PI;
  });
  await animate(plane, { x: xs, y: ys, rotate: angles, scale: xs.map((_, i) => 1 - 0.4 * (i / steps)) }, { duration: 1.1, ease: "linear" });
}

const ANIMATIONS = { romper, arrugar, papelera, avion };

// Anima el borrado de la tarjeta. Deja la original escondida: si la API
// confirma el borrado, la lista la quita; si no, NoteCard llama a showCard.
export async function animateDelete(article, name = pickDeleteAnimation()) {
  lastAnimation = name;
  const pieces = new Set();
  try {
    await ANIMATIONS[name](article, pieces);
  } finally {
    pieces.forEach((el) => el.remove());
  }
  return name;
}
