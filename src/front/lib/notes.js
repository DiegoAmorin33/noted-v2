import { BACKEND_URL } from "../config";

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
    if (response.ok) return { ok: true };
    const data = await response.json().catch(() => ({}));
    return { ok: false, needsLogin: response.status === 401, msg: data.msg || "No se pudo eliminar la nota." };
  } catch {
    return { ok: false, msg: "No se pudo conectar. Inténtalo de nuevo." };
  }
};
