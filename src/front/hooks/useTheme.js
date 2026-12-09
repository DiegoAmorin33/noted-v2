import { useEffect, useState } from "react";

// Modo claro / noche.
// - Si la persona ya eligió con el botón de luna, se respeta su elección
//   (guardada en localStorage).
// - Si no, se sigue el ajuste del sistema (prefers-color-scheme).
// Cambiar de tema es poner o quitar la clase "dark" en <html>: así se activan
// las clases tw:dark:... de Tailwind.
// No activamos el modo oscuro propio de Bootstrap (data-bs-theme): lo probamos
// y en pantallas con CSS propio, como el login, dejaba texto claro sobre
// tarjetas blancas. Cada pantalla tendrá su modo noche al migrarla a Tailwind.

const STORAGE_KEY = "theme";

const readSavedTheme = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === "dark" || saved === "light" ? saved : null;
  } catch {
    // localStorage puede fallar (modo privado estricto, cookies bloqueadas).
    return null;
  }
};

export const getInitialTheme = () => {
  const saved = readSavedTheme();
  if (saved) return saved;
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  return prefersDark ? "dark" : "light";
};

export const applyTheme = (theme) => {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  // Hace que el navegador pinte en oscuro sus propios controles (scroll, inputs).
  root.style.colorScheme = theme;
};

export const useTheme = () => {
  const [theme, setTheme] = useState(() =>
    document.documentElement.classList.contains("dark") ? "dark" : "light"
  );

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Sin localStorage el tema cambia igual, solo que no se recuerda.
    }
    setTheme(next);
  };

  return { theme, isDark: theme === "dark", toggleTheme };
};
