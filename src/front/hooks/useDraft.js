import { useCallback, useEffect, useState } from "react";

// Borrador de la nota que estás escribiendo.
//
// Si cierras el modal (o se recarga la página) antes de publicar, lo escrito
// no se pierde: se guarda en localStorage y se recupera la próxima vez.
//
// - Se guarda con una pequeña espera (debounce): no escribimos en el
//   almacenamiento en cada tecla, solo cuando paras de escribir 400 ms.
// - Solo guardamos texto que tú escribiste, nunca el token ni datos de otros.
// - clearDraft() se llama al publicar y al cerrar sesión (actions.logout),
//   para no dejar tu borrador en un ordenador compartido.
// - Si localStorage está bloqueado (modo privado estricto), la app sigue
//   funcionando, solo que sin borrador.

export const DRAFT_KEY = "noted-draft";
export const DRAFT_DELAY_MS = 400;

const EMPTY = { title: "", content: "", tag: null, isAnonymous: true };

export const readDraft = () => {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    // Validamos la forma: localStorage lo puede editar cualquiera desde la
    // consola, así que no nos fiamos de lo que haya.
    if (typeof data !== "object" || data === null) return null;
    return {
      title: typeof data.title === "string" ? data.title : "",
      content: typeof data.content === "string" ? data.content : "",
      tag: typeof data.tag === "string" ? data.tag : null,
      isAnonymous: typeof data.isAnonymous === "boolean" ? data.isAnonymous : true,
    };
  } catch {
    return null;
  }
};

export const clearDraft = () => {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Sin acceso a localStorage no hay nada que borrar.
  }
};

const writeDraft = (draft) => {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Almacenamiento lleno o bloqueado: seguimos sin borrador.
  }
};

export const hasText = (draft) => Boolean(draft && (draft.title.trim() || draft.content.trim()));

// Devuelve el borrador como estado de React y lo guarda solo.
// "restored" dice si al empezar había un borrador con texto (para avisar).
export const useDraft = () => {
  const [initial] = useState(() => readDraft());
  const [draft, setDraft] = useState(initial || EMPTY);
  const [restored, setRestored] = useState(hasText(initial));
  useEffect(() => {
    // Cada cambio reinicia la espera: el return cancela el temporizador
    // anterior, así que solo se guarda cuando dejas de escribir.
    const timer = setTimeout(() => {
      if (hasText(draft) || draft.tag) writeDraft(draft);
      else clearDraft();
    }, DRAFT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [draft]);

  const update = useCallback((changes) => setDraft((d) => ({ ...d, ...changes })), []);

  const reset = useCallback(() => {
    clearDraft();
    setDraft({ ...EMPTY });
    setRestored(false);
  }, []);

  const dismissRestored = useCallback(() => setRestored(false), []);

  return { draft, update, reset, restored, dismissRestored };
};

export default useDraft;
