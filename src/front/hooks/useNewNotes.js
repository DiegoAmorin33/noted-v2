import { useCallback, useEffect, useRef, useState } from "react";
import { BACKEND_URL } from "../config";

// Cada cuánto preguntamos al servidor si hay notas nuevas.
export const POLL_INTERVAL_MS = 20000;

const getId = (note) => note.note_id ?? note.id;

// Vigila si se han publicado notas nuevas desde la última carga ("polling").
//
// - Cada 20 s pide GET /api/notes y compara los ids con los que ya mostramos.
// - Las nuevas NO se meten solas en la página: se guardan en "pending" y la
//   página muestra el aviso "N notas nuevas". Así nada se mueve mientras
//   alguien está leyendo; las nuevas entran cuando la persona lo pide.
// - Si la pestaña está en segundo plano no pregunta (document.hidden), y al
//   volver a ella comprueba enseguida. Así no gastamos peticiones de más.
//
// Por qué polling y no WebSockets: la API es Flask en funciones de Vercel,
// que no mantienen conexiones abiertas. Para una red social pequeña, preguntar
// cada 20 s es simple y suficiente (el Plan Noted v2 ya lo preveía así).
export const useNewNotes = (notes, enabled) => {
  const [pending, setPending] = useState([]);
  const knownIds = useRef(new Set());

  // Los ids que ya se ven (o que ya están en espera) cuentan como conocidos.
  useEffect(() => {
    notes.forEach((n) => knownIds.current.add(getId(n)));
  }, [notes]);

  // queue=true: las nuevas quedan en espera (lo normal en el polling).
  // queue=false: solo las devuelve, para meterlas ya (al pulsar "Actualizar").
  const check = useCallback(async ({ queue = true } = {}) => {
    try {
      // Con token, la API marca tus notas (is_owner) y tu voto (my_vote).
      const token = localStorage.getItem("token");
      const response = await fetch(`${BACKEND_URL}/api/notes`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!response.ok) return [];
      const data = await response.json();
      const fresh = data.filter((n) => !knownIds.current.has(getId(n)));
      if (fresh.length > 0) {
        fresh.forEach((n) => knownIds.current.add(getId(n)));
        if (queue) setPending((prev) => [...fresh, ...prev]);
      }
      return fresh;
    } catch {
      // Sin conexión: lo intentamos en la siguiente vuelta, sin molestar.
      return [];
    }
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    const tick = () => {
      if (!document.hidden) check();
    };
    const timer = setInterval(tick, POLL_INTERVAL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [enabled, check]);

  const clearPending = useCallback(() => setPending([]), []);

  return { pending, check, clearPending };
};

export default useNewNotes;
