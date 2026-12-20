import React from "react";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { formatExact, formatRelative } from "../lib/dates";
import { profilePath } from "../lib/usernames";
import { spring } from "../ui/motion";
import { focusRing } from "../ui/styles";

// Un comentario con forma de bocadillo, como en un chat.
//
// - Los tuyos van a la derecha, con el color de la marca. Los de los demás,
//   a la izquierda y en gris claro. Así se distingue de un vistazo quién dijo qué.
// - La "cola" del bocadillo es un triángulo dibujado con clip-path. Usa
//   bg-inherit para tomar el mismo color que la burbuja sin repetirlo.
// - El avatar es la inicial del nombre. Es decorativo (aria-hidden), porque el
//   nombre ya está escrito al lado.
// - Leer, votar y editar funcionan igual que antes: este componente solo
//   cambia cómo se ve. La página le pasa el editor y los botones ya hechos.
//
// Animación: un comentario nuevo "brota" desde arriba (donde está el campo
// de escribir) con el mismo muelle que las notas nuevas. AnimatePresence, en
// la página, se encarga de la salida al borrarlo.

const displayName = (c) => [c.first_name, c.last_name].filter(Boolean).join(" ") || c.username;

const BUBBLE = {
  mine: "tw:bg-brand-700 tw:text-white tw:rounded-tr-sm tw:dark:bg-accent-400 tw:dark:text-gray-950",
  theirs: "tw:bg-gray-100 tw:text-gray-900 tw:rounded-tl-sm tw:dark:bg-night-800 tw:dark:text-gray-100",
  editing: "tw:bg-white tw:text-gray-900 tw:shadow-sm tw:dark:bg-night-900 tw:dark:text-gray-100",
};

// Triángulo pegado a la esquina superior de la burbuja, apuntando al avatar.
const TAIL = {
  mine: "tw:-right-2 tw:[clip-path:polygon(0_0,100%_0,0_100%)]",
  theirs: "tw:-left-2 tw:[clip-path:polygon(0_0,100%_0,100%_100%)]",
};

export const CommentBubble = ({ comment, mine = false, editing = false, editor = null, actions = null }) => {
  const side = mine ? "mine" : "theirs";
  const name = displayName(comment);

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: -16, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.92 }}
      transition={spring.bouncy}
      style={{ transformOrigin: mine ? "top right" : "top left" }}
      className={`tw:flex tw:items-start tw:gap-2 ${mine ? "tw:flex-row-reverse" : ""}`}
    >
      <span
        aria-hidden="true"
        className={`tw:mt-6 tw:flex tw:size-9 tw:shrink-0 tw:items-center tw:justify-center tw:rounded-full tw:text-sm tw:font-bold tw:uppercase ${
          mine
            ? "tw:bg-brand-100 tw:text-brand-900 tw:dark:bg-accent-400/20 tw:dark:text-accent-400"
            : "tw:bg-gray-200 tw:text-gray-700 tw:dark:bg-night-800 tw:dark:text-gray-200"
        }`}
      >
        {name.charAt(0)}
      </span>

      <div className={`tw:flex tw:min-w-0 tw:flex-col ${editing ? "tw:flex-1" : "tw:max-w-[85%]"} ${mine ? "tw:items-end" : "tw:items-start"}`}>
        <p className="tw:mx-1 tw:mt-0 tw:mb-1 tw:text-xs tw:text-gray-600 tw:dark:text-gray-400">
          {mine ? (
            <span className="tw:font-semibold tw:text-gray-800 tw:dark:text-gray-200">Tú</span>
          ) : (
            // Los comentarios nunca son anónimos: siempre enlazan al perfil.
            <Link to={profilePath(comment.username)} className={`tw:rounded tw:font-semibold tw:text-gray-800 tw:no-underline tw:hover:underline tw:dark:text-gray-200 ${focusRing}`}>
              {name}
            </Link>
          )}
          {" · "}
          <span title={formatExact(comment.created_at)}>{formatRelative(comment.created_at)}</span>
        </p>

        <div className={`tw:relative tw:rounded-2xl tw:px-4 tw:py-2.5 ${editing ? `tw:w-full ${BUBBLE.editing}` : BUBBLE[side]}`}>
          {!editing && <span aria-hidden="true" className={`tw:absolute tw:top-0 tw:h-3 tw:w-2.5 tw:bg-inherit ${TAIL[side]}`} />}
          {editing ? editor : (
            <p className="tw:m-0 tw:whitespace-pre-line tw:leading-relaxed tw:break-words">{comment.content}</p>
          )}
        </div>

        {actions && <div className={`tw:mt-1 tw:flex tw:flex-wrap tw:items-center tw:gap-1 ${mine ? "tw:justify-end" : ""}`}>{actions}</div>}
      </div>
    </motion.li>
  );
};

CommentBubble.propTypes = {
  comment: PropTypes.shape({
    comment_id: PropTypes.number.isRequired,
    content: PropTypes.string.isRequired,
    username: PropTypes.string,
    first_name: PropTypes.string,
    last_name: PropTypes.string,
    created_at: PropTypes.string,
  }).isRequired,
  mine: PropTypes.bool,
  editing: PropTypes.bool,
  editor: PropTypes.node,
  actions: PropTypes.node,
};

export default CommentBubble;
