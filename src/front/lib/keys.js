// Atajo "publicar" compartido por el post-it de nueva nota y los comentarios.
//
// En Mac se usa Cmd (metaKey) y en el resto Ctrl (ctrlKey). Aceptamos los dos
// en todas partes: así no falla si la detección del sistema se equivoca.
// La detección solo decide qué texto mostrar ("⌘ + Enter" o "Ctrl + Enter").
export const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent);

export const SUBMIT_SHORTCUT = isMac ? "⌘ + Enter" : "Ctrl + Enter";

// Valor para aria-keyshortcuts: el lector de pantalla anuncia el atajo.
export const SUBMIT_SHORTCUT_ARIA = isMac ? "Meta+Enter" : "Control+Enter";

export const isSubmitShortcut = (e) => e.key === "Enter" && (e.ctrlKey || e.metaKey);
