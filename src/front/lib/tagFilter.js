import { getNotePalette, getTagName } from "./notePalette";

// Etiqueta principal de una nota (la primera), en minúsculas. "" si no tiene.
export const noteTagKey = (note) => getTagName(note.tags?.[0]).trim().toLowerCase();

// Las etiquetas que aparecen en el tablero, con cuántas notas tiene cada una.
// Se calculan a partir de las notas ya cargadas, sin pedir nada a la API:
// así nunca sale un filtro que daría cero resultados.
// Orden: primero las que más notas tienen; si empatan, por nombre.
export const countTags = (notes) => {
  const byKey = new Map();
  for (const note of notes) {
    const key = noteTagKey(note);
    if (!key) continue;
    const entry = byKey.get(key);
    if (entry) entry.count += 1;
    else byKey.set(key, { key, name: getTagName(note.tags[0]), count: 1, palette: getNotePalette(note.tags) });
  }
  return [...byKey.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "es"));
};

// ¿La nota pasa el filtro? Sin etiqueta elegida, pasan todas.
export const matchesTag = (note, tagKey) => !tagKey || noteTagKey(note) === tagKey;
