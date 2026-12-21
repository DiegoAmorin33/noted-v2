import { useSyncExternalStore } from "react";
import { play } from "../lib/sound";

// Avisos flotantes ("toasts") para sustituir a alert().
//
// alert() bloquea toda la página, no se puede estilar y en móvil es molesto.
// Aquí guardamos la lista de avisos fuera de React (como el tema) y cualquier
// parte de la app puede llamar a toast.success("...") sin pasar props.

let toasts = [];
let nextId = 1;
const listeners = new Set();

const emit = () => listeners.forEach((l) => l());

// action (opcional): { label, onClick } pinta un botón en el aviso, por
// ejemplo "Deshacer". Los avisos con acción duran más, para dar tiempo a
// leerlos y pulsarla.
//
// El tiempo lo cuenta el propio aviso en pantalla (Toaster): así se puede
// pausar mientras pasas el ratón por encima o tienes el foco dentro (por
// ejemplo, a punto de pulsar "Deshacer"). WCAG 2.2.1 pide que lo que
// desaparece solo se pueda pausar o alargar.
const push = (type, message, duration = 4000, action = null) => {
  const id = nextId++;
  toasts = [...toasts, { id, type, message, action, duration }];
  emit();
  return id;
};

export const dismiss = (id) => {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
};

const durationFor = (base, options) => (options?.action ? Math.max(base, 7000) : base);

export const toast = {
  success: (message, options) => push("success", message, durationFor(4000, options), options?.action),
  // Los errores suenan (un tono grave y suave). Los demás avisos no: ya
  // suena la acción que los causa (publicar, guardar...).
  error: (message, options) => {
    play("error");
    return push("error", message, durationFor(6000, options), options?.action);
  },
  info: (message, options) => push("info", message, durationFor(4000, options), options?.action),
};

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useToasts = () => useSyncExternalStore(subscribe, () => toasts);
