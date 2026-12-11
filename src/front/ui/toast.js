import { useSyncExternalStore } from "react";

// Avisos flotantes ("toasts") para sustituir a alert().
//
// alert() bloquea toda la página, no se puede estilar y en móvil es molesto.
// Aquí guardamos la lista de avisos fuera de React (como el tema) y cualquier
// parte de la app puede llamar a toast.success("...") sin pasar props.

let toasts = [];
let nextId = 1;
const listeners = new Set();

const emit = () => listeners.forEach((l) => l());

const push = (type, message, duration = 4000) => {
  const id = nextId++;
  toasts = [...toasts, { id, type, message }];
  emit();
  setTimeout(() => dismiss(id), duration);
  return id;
};

export const dismiss = (id) => {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
};

export const toast = {
  success: (message) => push("success", message),
  error: (message) => push("error", message, 6000),
  info: (message) => push("info", message),
};

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useToasts = () => useSyncExternalStore(subscribe, () => toasts);
