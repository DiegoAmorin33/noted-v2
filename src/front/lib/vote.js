import { BACKEND_URL } from "../config";

// Envía un voto a la API. Devuelve { ok, msg } para que cada página decida
// cómo avisar. Si votas lo mismo otra vez, la API quita el voto.
export const postVote = async ({ noteId, commentId, voteType }) => {
  const token = localStorage.getItem("token");
  if (!token) return { ok: false, needsLogin: true };
  try {
    const response = await fetch(`${BACKEND_URL}/api/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(noteId != null ? { note_id: noteId, vote_type: voteType } : { comment_id: commentId, vote_type: voteType }),
    });
    if (response.ok) return { ok: true };
    const data = await response.json().catch(() => ({}));
    return { ok: false, needsLogin: response.status === 401, msg: data.msg || "No se pudo registrar el voto." };
  } catch {
    return { ok: false, msg: "No se pudo conectar. Inténtalo de nuevo." };
  }
};
