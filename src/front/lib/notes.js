import { BACKEND_URL } from "../config";
import { play } from "./sound";

// Borra una nota tuya. El servidor comprueba que eres el autor (si no, 403):
// ocultar la papelera en el front es solo comodidad, no seguridad.
export const deleteNote = async (noteId) => {
  const token = localStorage.getItem("token");
  if (!token) return { ok: false, needsLogin: true };
  try {
    const response = await fetch(`${BACKEND_URL}/api/notes/${noteId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (response.ok) {
      // El papel se arruga solo si la API confirma el borrado.
      play("crumple");
      return { ok: true };
    }
    const data = await response.json().catch(() => ({}));
    return { ok: false, needsLogin: response.status === 401, msg: data.msg || "No se pudo eliminar la nota." };
  } catch {
    return { ok: false, msg: "No se pudo conectar. Inténtalo de nuevo." };
  }
};

const noteId = (note) => note.note_id ?? note.id;

// Mete la nota que acabas de publicar al principio de la lista, sin pedir
// otra vez todas las notas: la API ya la devuelve al crearla (201).
// - Si ya estaba (por ejemplo, la trajo el polling), no la duplica.
// - is_owner y my_vote no vienen en la respuesta de creación: la nota es tuya
//   (puedes borrarla) y aún no la has votado.
export const insertCreatedNote = (notes, created) => {
  if (!created || noteId(created) == null) return notes;
  if (notes.some((n) => noteId(n) === noteId(created))) return notes;
  return [{ ...created, is_owner: true, my_vote: 0 }, ...notes];
};
