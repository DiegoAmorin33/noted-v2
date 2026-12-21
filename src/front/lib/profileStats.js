import { getNotePalette, getTagName } from "./notePalette";

// Números del perfil a partir de tus notas (las que ya trae /api/profile/notes):
// - likes: "me gusta" que han recibido tus notas, sumados.
// - comments: comentarios que han recibido, sumados.
// - tags: de qué escribes. Cuántas notas tienes de cada etiqueta y qué
//   porcentaje son del total, de la más usada a la menos.
export const profileStats = (notes) => {
  let likes = 0;
  let comments = 0;
  const byTag = new Map();
  for (const note of notes) {
    likes += note.positive_votes || 0;
    comments += note.comments_count || 0;
    const name = getTagName(note.tags?.[0]) || "Sin etiqueta";
    const entry = byTag.get(name) || { name, count: 0, palette: getNotePalette(note.tags) };
    entry.count += 1;
    byTag.set(name, entry);
  }
  const tags = [...byTag.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "es"))
    .map((t) => ({ ...t, percent: Math.round((t.count / notes.length) * 100) }));
  return { likes, comments, tags };
};
