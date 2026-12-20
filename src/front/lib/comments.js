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
