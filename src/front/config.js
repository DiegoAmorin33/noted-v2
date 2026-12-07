// URL del backend (Flask), definida en la variable de entorno VITE_BACKEND_URL.
// Vite sustituye import.meta.env.VITE_* en tiempo de build, así que cada entorno
// (local, preview, producción) usa su propia URL sin tocar el código.
// Quitamos la "/" final para poder escribir siempre `${BACKEND_URL}/api/...`.
export const BACKEND_URL = (import.meta.env.VITE_BACKEND_URL || "").replace(/\/+$/, "");
