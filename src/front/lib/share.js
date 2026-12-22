// Compartir una nota.
//
// - En el móvil (y en los navegadores que la tienen) usamos la Web Share API,
//   navigator.share(): abre el menú del sistema para mandarla por WhatsApp,
//   correo, etc.
// - Si no existe, copiamos el enlace al portapapeles con
//   navigator.clipboard.writeText().
// Las dos solo funcionan en HTTPS (o localhost) y tras un clic del usuario.
//
// Devuelve qué pasó, para que el botón diga lo correcto:
//   "shared" | "copied" | "cancelled" | "failed"
export const shareLink = async ({ title, url }, nav = globalThis.navigator) => {
  if (nav?.share) {
    try {
      await nav.share({ title, url });
      return "shared";
    } catch (error) {
      // AbortError = el usuario cerró el menú sin elegir: no es un fallo.
      if (error?.name === "AbortError") return "cancelled";
      // Otro error (p. ej. el navegador no deja compartir): probamos a copiar.
    }
  }
  try {
    await nav.clipboard.writeText(url);
    return "copied";
  } catch {
    return "failed";
  }
};
