// Nombre de "view transition" del post-it de una nota.
//
// El navegador une la tarjeta del tablero y el post-it grande del detalle
// porque los dos llevan el mismo view-transition-name: hace una foto de cada
// uno y anima la posición y el tamaño de una a otra.
// Regla del navegador: en un mismo momento, un nombre solo puede estar en UN
// elemento de la página (si se repite, la transición se cancela). Por eso la
// tarjeta solo lo lleva mientras viaja (ver useViewTransitionState en
// NoteCard.jsx): así basta un nombre fijo, y el CSS (styles/tailwind.css)
// puede darle reglas propias con ::view-transition-new(note-morph).
export const NOTE_TRANSITION_NAME = "note-morph";
