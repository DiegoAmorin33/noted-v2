// Colores de los post-its según la etiqueta de la nota.
//
// Cada etiqueta guarda su color en la base de datos (tags.color_hex). Aquí lo
// traducimos a una de las paletas del diseño, que tienen versión clara y de
// noche con contraste suficiente. Si el color no es uno conocido, o la nota no
// tiene etiqueta, se usa la paleta gris: ninguna nota queda invisible (en la
// v1, una etiqueta nueva dejaba texto blanco sobre tarjeta blanca).
//
// Las clases se escriben completas a propósito: Tailwind solo genera las clases
// que encuentra escritas tal cual en el código, no las que se construyen
// juntando trozos de texto.

// tape: el color de la cinta (ver .tape en tailwind.css). Es el contrario
// del papel, para que la cinta destaque: coral sobre azul, turquesa sobre
// naranja, rosa sobre verde...
const PALETTES = {
  green: {
    tape: "green",
    paper: "tw:bg-note-green-paper tw:dark:bg-note-green-paper-night",
    ink: "tw:text-note-green-ink tw:dark:text-note-green-ink-night",
    chip: "tw:bg-note-green-chip tw:text-note-green-ink tw:dark:bg-note-green-chip-night tw:dark:text-note-green-ink-night",
  },
  blue: {
    tape: "blue",
    paper: "tw:bg-note-blue-paper tw:dark:bg-note-blue-paper-night",
    ink: "tw:text-note-blue-ink tw:dark:text-note-blue-ink-night",
    chip: "tw:bg-note-blue-chip tw:text-note-blue-ink tw:dark:bg-note-blue-chip-night tw:dark:text-note-blue-ink-night",
  },
  orange: {
    tape: "orange",
    paper: "tw:bg-note-orange-paper tw:dark:bg-note-orange-paper-night",
    ink: "tw:text-note-orange-ink tw:dark:text-note-orange-ink-night",
    chip: "tw:bg-note-orange-chip tw:text-note-orange-ink tw:dark:bg-note-orange-chip-night tw:dark:text-note-orange-ink-night",
  },
  rose: {
    tape: "rose",
    paper: "tw:bg-note-rose-paper tw:dark:bg-note-rose-paper-night",
    ink: "tw:text-note-rose-ink tw:dark:text-note-rose-ink-night",
    chip: "tw:bg-note-rose-chip tw:text-note-rose-ink tw:dark:bg-note-rose-chip-night tw:dark:text-note-rose-ink-night",
  },
  default: {
    tape: "default",
    paper: "tw:bg-note-default-paper tw:dark:bg-note-default-paper-night",
    ink: "tw:text-note-default-ink tw:dark:text-note-default-ink-night",
    chip: "tw:bg-note-default-chip tw:text-note-default-ink tw:dark:bg-note-default-chip-night tw:dark:text-note-default-ink-night",
  },
};

// Colores que crea el comando seed-tags (backend/api/commands.py).
const BY_HEX = {
  "#1ea546": "green",
  "#309fd8": "blue",
  "#ec6a23": "orange",
  "#df437e": "rose",
};

// Por si alguna etiqueta antigua no tiene color guardado.
const BY_NAME = {
  deportes: "green",
  culinario: "blue",
  "salud mental": "orange",
  "relaciones amorosas": "rose",
};

export const getTagName = (tag) => (typeof tag === "object" && tag !== null ? tag.name : tag) || "";

export const getNotePalette = (tags) => {
  const first = tags?.[0];
  if (!first) return PALETTES.default;
  const hex = typeof first === "object" ? first.color_hex?.toLowerCase() : null;
  const key = (hex && BY_HEX[hex]) || BY_NAME[getTagName(first).toLowerCase()] || "default";
  return PALETTES[key];
};
