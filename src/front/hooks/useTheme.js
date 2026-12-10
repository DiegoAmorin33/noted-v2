import { useSyncExternalStore } from "react";

// Modo claro / noche.
// - Si la persona ya eligió con el botón de luna, se respeta su elección
//   (guardada en localStorage).
// - Si no, se sigue el ajuste del sistema (prefers-color-scheme), también
//   si lo cambia con la página abierta.
// Cambiar de tema es poner o quitar la clase "dark" en <html>: así se activan
// las clases tw:dark:... de Tailwind.
//
// El tema vive en un pequeño "store" fuera de React y los componentes se
// suscriben con useSyncExternalStore. Así todos los botones de luna (el de
// escritorio y el del menú móvil) muestran siempre el mismo estado.

const STORAGE_KEY = "theme";
const listeners = new Set();

const readSavedTheme = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === "dark" || saved === "light" ? saved : null;
  } catch {
    // localStorage puede fallar (modo privado estricto, cookies bloqueadas).
    return null;
  }
};

const systemQuery = () => window.matchMedia?.("(prefers-color-scheme: dark)");

export const getInitialTheme = () => {
  const saved = readSavedTheme();
  if (saved) return saved;
  return systemQuery()?.matches ? "dark" : "light";
};

let currentTheme = "light";

export const applyTheme = (theme) => {
  currentTheme = theme;
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  // Hace que el navegador pinte en oscuro sus propios controles (scroll, inputs).
  // "only light": en modo claro le decimos al navegador que NO oscurezca la
  // página por su cuenta. Chrome en Android (y otros navegadores con "modo
  // oscuro forzado") pueden invertir los colores de una web clara; según la
  // documentación de Chrome, "only light" impide ese oscurecido automático.
  // En modo noche usamos "dark" porque ya tenemos nuestro propio tema oscuro.
  root.style.colorScheme = theme === "dark" ? "dark" : "only light";
  listeners.forEach((listener) => listener());
};

// Si la persona nunca eligió, seguimos los cambios del sistema en vivo.
export const followSystemTheme = () => {
  systemQuery()?.addEventListener?.("change", (e) => {
    if (!readSavedTheme()) applyTheme(e.matches ? "dark" : "light");
  });
};

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const getSnapshot = () => currentTheme;

export const useTheme = () => {
  const theme = useSyncExternalStore(subscribe, getSnapshot);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Sin localStorage el tema cambia igual, solo que no se recuerda.
    }
    applyTheme(next);
  };

  return { theme, isDark: theme === "dark", toggleTheme };
};
