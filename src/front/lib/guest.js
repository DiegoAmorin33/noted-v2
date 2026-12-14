import { useSyncExternalStore } from "react";

// Modo invitado: para quien quiere ver Noted sin crear una cuenta.
//
// Un invitado puede leer notas y perfiles, pero no votar, comentar, guardar
// favoritos ni publicar. Es solo una marca en el navegador (sessionStorage,
// que se borra al cerrar la pestaña): el invitado no tiene token, así que la
// API ya rechaza cualquier escritura suya. Aquí solo cambiamos lo que se ve
// y los avisos, no los permisos.

const KEY = "noted-guest";
const listeners = new Set();

const emit = () => listeners.forEach((l) => l());

const readFlag = () => {
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false; // sessionStorage bloqueado: se navega igual, sin la marca
  }
};

// Con sesión iniciada nunca se es invitado, aunque quede la marca.
export const isGuest = () => readFlag() && !localStorage.getItem("token");

export const startGuest = () => {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {
    // sin sessionStorage el modo invitado dura solo esta página
  }
  emit();
};

export const endGuest = () => {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // nada que borrar
  }
  emit();
};

export const GUEST_MESSAGE = "Estás como invitado: puedes leer, pero para votar, comentar o publicar necesitas una cuenta.";

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useGuest = () => useSyncExternalStore(subscribe, isGuest, () => false);
