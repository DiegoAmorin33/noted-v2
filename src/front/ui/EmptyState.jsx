import React from "react";
import PropTypes from "prop-types";
import { motion } from "motion/react";

// Pantalla vacía con un post-it dibujado en SVG: "aún no tienes favoritas",
// "no hay resultados", etc. Antes cada página tenía su propio cuadrado de
// color con un emoji; ahora todas usan el mismo dibujo y la misma estructura.
//
// - El dibujo es decorativo (aria-hidden): lo importante va en el título y
//   el texto, que sí lee el lector de pantalla.
// - Los colores salen del tema (fill-note-…), así que cambian solos en modo
//   noche. stroke="currentColor" hace que las líneas tomen el color del texto.
// - titleAs: el nivel de encabezado depende de la página (h2 si es lo
//   principal, h3 si va dentro de una sección que ya tiene su h2).

const PAPER = {
  orange: "tw:fill-note-orange-paper tw:dark:fill-note-orange-paper-night",
  green: "tw:fill-note-green-paper tw:dark:fill-note-green-paper-night",
  blue: "tw:fill-note-blue-paper tw:dark:fill-note-blue-paper-night",
  rose: "tw:fill-note-rose-paper tw:dark:fill-note-rose-paper-night",
};

// Dibujo pequeño en la esquina del post-it, según el caso.
const GLYPHS = {
  star: <path d="M84 70l4.1 8.3 9.1 1.3-6.6 6.4 1.6 9.1-8.2-4.3-8.2 4.3 1.6-9.1-6.6-6.4 9.1-1.3z" className="tw:fill-amber-400 tw:stroke-amber-500" strokeWidth="1.5" strokeLinejoin="round" />,
  search: (
    <g fill="none" strokeWidth="4" strokeLinecap="round">
      <circle cx="82" cy="80" r="9" />
      <path d="M89 87l7 7" />
    </g>
  ),
  pencil: (
    <g fill="none" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M74 94l3-11 16-16 8 8-16 16z" />
      <path d="M89 71l8 8" />
    </g>
  ),
};

export const PostItArt = ({ glyph = "pencil", color = "orange", className = "" }) => (
  <svg viewBox="0 0 120 120" width="120" height="120" aria-hidden="true" focusable="false" className={`tw:text-gray-500 tw:dark:text-gray-400 ${className}`} stroke="currentColor">
    <g transform="rotate(-4 60 60)">
      {/* sombra */}
      <rect x="21" y="24" width="84" height="84" rx="4" className="tw:fill-black/10 tw:dark:fill-black/40" stroke="none" />
      {/* papel */}
      <rect x="18" y="20" width="84" height="84" rx="4" className={PAPER[color]} stroke="none" />
      {/* cinta adhesiva */}
      <rect x="44" y="12" width="32" height="14" rx="2" transform="rotate(4 60 19)" className="tw:fill-white/70 tw:dark:fill-white/25" stroke="none" />
      {/* líneas de texto */}
      <g strokeWidth="4" strokeLinecap="round" opacity="0.45">
        <path d="M32 46h48" />
        <path d="M32 58h56" />
        <path d="M32 70h30" />
      </g>
      {GLYPHS[glyph]}
    </g>
  </svg>
);

PostItArt.propTypes = {
  glyph: PropTypes.oneOf(["star", "search", "pencil"]),
  color: PropTypes.oneOf(["orange", "green", "blue", "rose"]),
  className: PropTypes.string,
};

export const EmptyState = ({ glyph, color, title, text, action, titleAs: Title = "h2" }) => (
  <motion.div
    initial={{ opacity: 0, y: 8 }}
    animate={{ opacity: 1, y: 0 }}
    className="tw:mx-auto tw:flex tw:max-w-md tw:flex-col tw:items-center tw:gap-3 tw:py-14 tw:text-center"
  >
    {/* El post-it "flota" un poco: solo si no se pidió reducir movimiento */}
    <PostItArt glyph={glyph} color={color} className="tw:motion-safe:animate-[float_4s_ease-in-out_infinite]" />
    <Title className="tw:m-0 tw:font-display tw:text-2xl tw:font-bold">{title}</Title>
    {text && <p className="tw:m-0 tw:text-gray-600 tw:dark:text-gray-300">{text}</p>}
    {action}
  </motion.div>
);

EmptyState.propTypes = {
  glyph: PostItArt.propTypes.glyph,
  color: PostItArt.propTypes.color,
  title: PropTypes.string.isRequired,
  text: PropTypes.string,
  action: PropTypes.node,
  titleAs: PropTypes.oneOf(["h2", "h3"]),
};

export default EmptyState;
