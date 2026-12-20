// Tokens de movimiento: las duraciones y los "muelles" de toda la app.
//
// Igual que styles.js unifica los botones y tailwind.css unifica los colores,
// este archivo unifica cómo se mueven las cosas. Si mañana queremos que todo
// vaya un poco más rápido, se cambia aquí y no en cada componente.
//
// Reglas (ver el plan de interacción):
// - Solo se animan transform (x, y, scale, rotate) y opacity: el navegador
//   las anima sin recalcular el diseño de la página, así que van fluidas.
// - Nada dura más de ~350 ms y todo se puede interrumpir.
// - <MotionConfig reducedMotion="user"> (main.jsx) quita los desplazamientos
//   a quien pidió "reducir movimiento"; los fundidos se mantienen.

// Curva "sale rápido y frena suave". Es la misma que --ease-out-soft en tailwind.css.
export const easeOutSoft = [0.2, 0.8, 0.2, 1];

export const duration = {
  fast: 0.15, // salir de la pantalla, pequeños cambios de estado
  base: 0.25, // la mayoría de transiciones
  slow: 0.35, // entradas de elementos grandes
};

// Un muelle (spring) no tiene duración fija: se mueve como algo físico.
// stiffness = cuánto tira el muelle; damping = cuánto frena.
export const spring = {
  // Respuesta inmediata a un clic (botones, iconos).
  snappy: { type: "spring", stiffness: 500, damping: 30 },
  // Elementos grandes que entran o se recolocan (modales, tarjetas).
  soft: { type: "spring", stiffness: 260, damping: 24 },
  // Con un pequeño rebote: algo que "brota" o se pega (notas nuevas).
  bouncy: { type: "spring", stiffness: 260, damping: 18 },
};
