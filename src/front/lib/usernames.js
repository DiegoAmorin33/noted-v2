// Mismas reglas que backend/api/usernames.py. Aquí solo sirven para avisar
// antes de enviar: quien decide de verdad es el servidor.
export const USERNAME_RULES = "De 3 a 20 caracteres: letras sin tilde, números, _ o . (sin @)";

const USERNAME_RE = /^[A-Za-z0-9_.]{3,20}$/;

export const usernameError = (username) => {
  if (!USERNAME_RE.test(username)) return `Nombre de usuario no válido. ${USERNAME_RULES}.`;
  if (username.startsWith(".") || username.endsWith(".") || username.includes("..")) {
    return "El nombre de usuario no puede empezar ni terminar en '.' ni tener '..'.";
  }
  return null;
};

// Enlace al perfil público. encodeURIComponent por si llega un nombre antiguo
// con caracteres raros (la migración los arregla, pero mejor no romper la URL).
export const profilePath = (username) => `/u/${encodeURIComponent(username)}`;
