import { useSyncExternalStore } from "react";
import { isMac } from "./keys";

// Atajos de teclado de una sola tecla (n, /, m, ?).
//
// Accesibilidad (WCAG 2.1.4, "Atajos de teclado con un solo carácter"):
// un atajo de una tecla sin Ctrl/Alt puede saltar por accidente a quien usa
// control por voz (dice una palabra y cada letra cuenta como tecla) o a quien
// pulsa teclas sin querer. La norma pide poder desactivarlos. Por eso hay un
// interruptor en la ventana de atajos, que se guarda en localStorage.

export const SHORTCUTS = [
  { keys: ["N"], description: "Escribir una nota nueva" },
  { keys: ["/"], description: "Buscar notas" },
  { keys: ["M"], description: "Silenciar o activar los sonidos" },
  { keys: ["?"], description: "Ver esta lista de atajos" },
  { keys: [isMac ? "⌘" : "Ctrl", "Enter"], description: "Publicar la nota o el comentario que escribes" },
  { keys: ["Esc"], description: "Cerrar una ventana" },
];

// id del buscador del inicio: "/" pone el foco ahí.
export const SEARCH_INPUT_ID = "note-search";

const STORAGE_KEY = "noted-shortcuts";
let enabled = typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) !== "off" : true;
let helpOpen = false;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const shortcutsEnabled = () => enabled;
export const setShortcutsEnabled = (value) => {
  enabled = value;
  localStorage.setItem(STORAGE_KEY, value ? "on" : "off");
  emit();
};
export const useShortcutsEnabled = () => useSyncExternalStore(subscribe, () => enabled);

export const openShortcutsHelp = () => {
  helpOpen = true;
  emit();
};
export const closeShortcutsHelp = () => {
  helpOpen = false;
  emit();
};
export const useShortcutsHelpOpen = () => useSyncExternalStore(subscribe, () => helpOpen);

// ¿Hay que ignorar esta pulsación? Sí cuando:
// - otro código ya la gestionó (defaultPrevented),
// - lleva Ctrl, Cmd o Alt (son atajos del navegador o del sistema),
// - estás escribiendo en un campo ("n" tiene que escribir una n),
// - hay una ventana abierta (un <dialog>): allí mandan sus propios controles.
export const shouldIgnoreKey = (e) => {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return true;
  const el = e.target;
  if (el instanceof HTMLElement) {
    if (el.isContentEditable) return true;
    if (["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)) return true;
  }
  return Boolean(document.querySelector("dialog[open]"));
};
