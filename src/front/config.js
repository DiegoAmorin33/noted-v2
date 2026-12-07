// URL base de la API.
// En Vercel el front y la API comparten dominio (Services enruta /api/* a Flask),
// y en local Vite reenvía /api/* a Flask (ver server.proxy en vite.config.js).
// Por eso el valor normal es "" y las peticiones van a rutas relativas: /api/...
// VITE_BACKEND_URL solo hace falta para apuntar a una API en otro dominio.
// Quitamos la "/" final para poder escribir siempre `${BACKEND_URL}/api/...`.
export const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL || "").replace(/\/+$/, "");
