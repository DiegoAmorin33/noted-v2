// Búsqueda del tablero: sin distinguir mayúsculas ni tildes.
// "cafe" encuentra "Café", y "SALUD" encuentra "salud".

// Quita tildes y pasa a minúsculas, letra a letra.
// normalize("NFD") separa la letra de su tilde ("é" -> "e" + "´") y la
// expresión regular borra las tildes sueltas (rango Unicode U+0300–U+036F).
const fold = (char) => char.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const normalize = (text) => Array.from(text || "", fold).join("");

// ¿La nota contiene lo buscado en el título o en el texto?
export const noteMatches = (note, query) => {
  const q = normalize(query.trim());
  if (!q) return true;
  return normalize(note.title).includes(q) || normalize(note.content).includes(q);
};

// Parte un texto en trozos para resaltar lo buscado:
//   splitMatches("Café con leche", "cafe") ->
//   [{ text: "Café", match: true }, { text: " con leche", match: false }]
// Busca en la versión sin tildes, pero devuelve los trozos del texto
// ORIGINAL (con sus tildes y mayúsculas). Para eso guardamos, para cada
// letra normalizada, de qué posición del original viene.
export const splitMatches = (text, query) => {
  const original = text || "";
  const q = normalize(query.trim());
  if (!q) return [{ text: original, match: false }];

  const chars = Array.from(original);
  let folded = "";
  const origin = []; // origin[i] = índice en chars de la letra i de folded
  chars.forEach((char, i) => {
    const f = fold(char);
    folded += f;
    // Una posición por cada unidad de texto (un emoji ocupa dos), porque
    // indexOf cuenta así.
    for (let k = 0; k < f.length; k++) origin.push(i);
  });

  const parts = [];
  let cursor = 0; // índice en chars hasta donde ya hemos copiado
  let from = folded.indexOf(q);
  while (from !== -1) {
    const start = origin[from];
    const end = origin[from + q.length - 1] + 1;
    if (start > cursor) parts.push({ text: chars.slice(cursor, start).join(""), match: false });
    parts.push({ text: chars.slice(start, end).join(""), match: true });
    cursor = end;
    from = folded.indexOf(q, from + q.length);
  }
  if (cursor < chars.length) parts.push({ text: chars.slice(cursor).join(""), match: false });
  return parts;
};
