// Añade el comentario que acaba de crear la API al principio de la lista
// (la página muestra los más nuevos arriba, justo debajo del campo).
//
// Si ya estaba (por ejemplo, porque otra petición recargó la lista mientras
// tanto), no lo duplica: devuelve la lista tal cual.
export const insertCreatedComment = (comments, created) => {
  if (!created || created.comment_id == null) return comments;
  if (comments.some((c) => c.comment_id === created.comment_id)) return comments;
  return [created, ...comments];
};

// Órdenes posibles de los comentarios.
export const COMMENT_SORTS = [
  { value: "top", label: "Más votados" },
  { value: "recent", label: "Más recientes" },
];

const score = (c) => (c.positive_votes || 0) - (c.negative_votes || 0);
const time = (c) => new Date(c.created_at || 0).getTime();

// Devuelve una copia ordenada (no cambia la lista original).
// - "top": más votos netos (me gusta menos no me gusta) primero; si empatan,
//   el más nuevo primero.
// - "recent": el más nuevo primero.
export const sortComments = (comments, order) =>
  [...comments].sort((a, b) => (order === "top" ? score(b) - score(a) : 0) || time(b) - time(a) || b.comment_id - a.comment_id);
