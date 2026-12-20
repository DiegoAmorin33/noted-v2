// Recuerda las notas del tablero mientras navegas por la app.
//
// Sin esto, al volver de una nota el inicio enseñaba el esqueleto de carga,
// pedía todas las notas otra vez y, como la página era corta mientras
// cargaba, el navegador no podía devolverte a la posición donde estabas.
// Con la copia, el tablero se pinta al instante tal como lo dejaste
// (ScrollRestoration te pone en tu sitio) y las notas se refrescan detrás.
//
// Es una variable del módulo: vive en memoria y desaparece al recargar la
// página. Guarda también el token con el que se pidió: las notas incluyen TU
// voto (my_vote), así que si cambia la sesión la copia ya no sirve.
let cache = null;

const currentToken = () => localStorage.getItem("token") || "";

export const readFeed = () => (cache && cache.token === currentToken() ? cache : null);

export const saveFeed = (data) => {
  cache = { ...data, token: currentToken() };
};

export const clearFeed = () => {
  cache = null;
};
