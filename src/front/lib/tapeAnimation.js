// Animaciones de la cinta de una nota recién publicada.
//
// Las dos reciben el "animate" de useAnimate (Motion) y los elementos ya
// pintados por NoteCard. Son funciones async: cada "await" espera a que
// termine una fase antes de empezar la siguiente, así se leen en orden.
//
// Las partículas (polvo, fibras, chispas) se crean aquí con el DOM y se
// borran al acabar: son decoración de medio segundo, y meterlas en el estado
// de React obligaría a volver a pintar la tarjeta en cada una.
import { play } from "./sound";

// Pequeño "golpe" del post-it cuando la cinta lo presiona.
const jolt = (animate, note, k = 1) =>
  animate(note, { y: [0, 4 * k, -1, 0], scale: [1, 0.985, 1.005, 1] }, { duration: 0.35, ease: "easeOut" });

// Lanza n partículas desde (x, y), en coordenadas de la nota.
const burst = (animate, note, x, y, { n = 6, color, size = 4, spread = 26, fiber = false }) => {
  for (let i = 0; i < n; i++) {
    const angle = (i / n) * Math.PI * 2 + Math.random() * 0.6;
    const distance = spread * (0.6 + Math.random() * 0.6);
    const w = fiber ? 2 : size;
    const h = fiber ? 7 : size;
    const p = document.createElement("span");
    p.setAttribute("aria-hidden", "true");
    Object.assign(p.style, {
      position: "absolute",
      pointerEvents: "none",
      zIndex: "4",
      left: `${x - w / 2}px`,
      top: `${y - h / 2}px`,
      width: `${w}px`,
      height: `${h}px`,
      borderRadius: fiber ? "1px" : "50%",
      background: color,
    });
    note.appendChild(p);
    animate(
      p,
      {
        x: Math.cos(angle) * distance,
        // Las fibras caen un poco: pesan más que el polvo.
        y: Math.sin(angle) * distance + (fiber ? 14 : 0),
        rotate: fiber ? 200 * (Math.random() - 0.5) : 0,
        opacity: [1, 1, 0],
        scale: [1, 1, 0.4],
      },
      { duration: 0.5, ease: "easeOut" }
    ).then(() => p.remove());
  }
};

// Posición de un elemento relativa a la nota.
const offset = (el, note) => {
  const a = el.getBoundingClientRect();
  const b = note.getBoundingClientRect();
  return { left: a.left - b.left, top: a.top - b.top, width: a.width, height: a.height };
};

// Tira: un rollo baja, rueda y va soltando la cinta justo detrás. Al final
// se levanta, la cinta se corta (vuelve el borde rasgado) y se presiona.
export async function rollTape(animate, { note, strip, roll }) {
  const s = offset(strip, note);
  const tapeColor = getComputedStyle(strip).getPropertyValue("--tape");

  // La tira empieza tapada entera por la derecha.
  strip.style.clipPath = "inset(0 100% 0 0)";
  strip.style.opacity = "";

  // 1. El rollo baja desde arriba y aterriza con un pequeño aplastón.
  await animate(
    roll,
    {
      y: [-46, 0],
      scale: [1.5, 1],
      opacity: [0, 1],
      boxShadow: ["0 30px 30px -6px rgba(0,0,0,.4)", "0 8px 14px -4px rgba(0,0,0,.55)"],
    },
    { duration: 0.28, ease: [0.3, 0.7, 0.4, 1] }
  );
  await animate(roll, { scaleX: [1, 1.15, 1], scaleY: [1, 0.9, 1] }, { duration: 0.12 });
  jolt(animate, note, 0.5);
  burst(animate, note, s.left, s.top + s.height / 2, { n: 7, color: "rgba(255,255,255,.55)", size: 6, spread: 22 });

  // 2. Rueda. La tira se destapa al mismo ritmo que avanza el rollo, y el
  //    estampado del rollo se desplaza para que parezca que gira.
  const D = 0.55;
  play("tapeRoll");
  animate(strip, { clipPath: ["inset(0 100% 0 0)", "inset(0 0% 0 0)"] }, { duration: D, ease: "easeInOut" });
  animate(roll, { backgroundPositionY: ["0px", "-60px"] }, { duration: D, ease: "easeInOut" });
  await animate(roll, { x: s.width }, { duration: D, ease: "easeInOut" });

  // 3. Corte: quitamos el clip-path inline y vuelve el zigzag del CSS.
  strip.style.clipPath = "";
  play("tapeRip");
  burst(animate, note, s.left + s.width, s.top + s.height / 2, { n: 6, color: tapeColor, fiber: true, spread: 24 });
  animate(roll, { y: -40, x: s.width + 20, scale: 1.4, opacity: 0, rotate: 20 }, { duration: 0.3, ease: "easeIn" });

  // 4. Presión: la cinta se aplasta un instante y su sombra se pega al papel.
  play("tapeTac", { delayMs: 60 });
  await animate(
    strip,
    {
      scaleY: [1, 0.8, 1.06, 1],
      filter: ["drop-shadow(0 4px 4px rgba(0,0,0,.35))", "drop-shadow(0 1px 1px rgba(0,0,0,.25))"],
    },
    { duration: 0.25 }
  );
  strip.style.filter = "";
  await jolt(animate, note, 0.6);
}

// Esquinas: cada tira entra desde arriba con un "pop", una onda y chispas.
export async function popCorners(animate, { note, corners }) {
  corners.forEach((c) => (c.style.opacity = "0"));
  for (const corner of corners) {
    play("tapePop");
    await animate(
      corner,
      { opacity: [0, 0.92], scale: [2.2, 0.9, 1.05, 1], y: [-20, 2, 0, 0] },
      { duration: 0.32, times: [0, 0.6, 0.85, 1], ease: "easeOut" }
    );
    const c = offset(corner, note);
    burst(animate, note, c.left + c.width / 2, c.top + c.height / 2, { n: 8, color: "#fde68a", size: 4, spread: 30 });
    jolt(animate, note, 0.6);
  }
}
