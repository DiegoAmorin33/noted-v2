// Qué cinta lleva cada nota.
//
// Depende solo del id, así cada nota tiene siempre la misma cinta (no cambia
// al recargar) y el tablero se ve variado: las notas pares llevan una tira
// arriba y las impares dos tiras en las esquinas; el estampado va rotando.

export const TAPE_PATTERNS = ["rayas", "puntos", "cuadros"];

export const getTapeStyle = (id) => {
  const n = Math.abs(Math.trunc(Number(id))) || 0;
  return {
    kind: n % 2 === 0 ? "strip" : "corners",
    pattern: TAPE_PATTERNS[n % TAPE_PATTERNS.length],
    // La segunda esquina lleva el estampado siguiente, para que no sean iguales.
    secondPattern: TAPE_PATTERNS[(n + 1) % TAPE_PATTERNS.length],
  };
};
