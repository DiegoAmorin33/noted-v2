import React, { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AnimatedNumber } from "./AnimatedNumber";
import { spring } from "./motion";
import { focusRing } from "./styles";
import { play } from "../lib/sound";

// Botón de voto único para toda la app: tarjetas del tablero, detalle de la
// nota y comentarios. Antes había tres versiones con detalles distintos;
// ahora se comportan igual en todas partes.
//
// variant:
//   "paper": sobre el papel del post-it (tarjetas). Discreto.
//   "solid": botón relleno verde/rojo al estar activo (detalle de la nota).
//   "ghost": sin fondo, verde/rojo suave al estar activo (comentarios).
//
// aria-pressed dice si ya votaste: el lector de pantalla anuncia "Me gusta,
// botón, presionado".

const PARTICLES = 8;

// Pequeño destello de puntitos al dar "me gusta". Puro adorno: aria-hidden,
// no recibe clics y no se pinta con "reducir movimiento".
const Burst = () => (
  <span aria-hidden="true" className="tw:pointer-events-none tw:absolute tw:inset-0 tw:flex tw:items-center tw:justify-center">
    {Array.from({ length: PARTICLES }, (_, i) => {
      const angle = (i / PARTICLES) * Math.PI * 2;
      return (
        <motion.span
          key={i}
          className="tw:absolute tw:size-1.5 tw:rounded-full tw:bg-current"
          initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
          animate={{ x: Math.cos(angle) * 22, y: Math.sin(angle) * 22, scale: 0.3, opacity: 0 }}
          transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
        />
      );
    })}
  </span>
);

const STYLES = {
  paper: {
    base: "tw:px-2",
    on: "tw:bg-white/80 tw:text-brand-700 tw:dark:bg-white/15 tw:dark:text-white",
    off: "tw:bg-transparent tw:text-current tw:opacity-80 tw:hover:opacity-100 tw:hover:bg-white/50 tw:dark:hover:bg-white/10",
  },
  // Comentarios: sin fondo hasta que pasas el ratón, para que los botones no
  // pesen más que la propia burbuja. Activo = color verde/rojo suave.
  ghost: {
    base: "tw:px-2",
    on: {
      up: "tw:bg-green-50 tw:text-green-800 tw:dark:bg-green-400/15 tw:dark:text-green-300",
      down: "tw:bg-red-50 tw:text-red-800 tw:dark:bg-red-400/15 tw:dark:text-red-300",
    },
    off: "tw:bg-transparent tw:text-gray-600 tw:hover:bg-black/5 tw:hover:text-gray-900 tw:dark:text-gray-400 tw:dark:hover:bg-white/10 tw:dark:hover:text-gray-100",
  },
  solid: {
    base: "tw:px-3",
    on: {
      up: "tw:bg-green-700 tw:text-white tw:dark:bg-green-400 tw:dark:text-gray-950",
      down: "tw:bg-red-700 tw:text-white tw:dark:bg-red-400 tw:dark:text-gray-950",
    },
    off: "tw:bg-black/5 tw:text-current tw:hover:bg-black/10 tw:dark:bg-white/10 tw:dark:hover:bg-white/15",
  },
};

export const VoteButton = ({ active = false, tone = "up", label, count, onClick, variant = "paper", children }) => {
  const reduce = useReducedMotion();
  const [burst, setBurst] = useState(0);
  const clicked = useRef(false);
  const wasActive = useRef(active);

  // El destello sale solo cuando TÚ activas el "me gusta" (no al cargar la
  // página con un voto ya hecho, ni si la API falla y el voto vuelve atrás).
  useEffect(() => {
    if (clicked.current && active && !wasActive.current && tone === "up") {
      // El "pop" suena aunque se pida reducir movimiento: es sonido, no
      // movimiento (y se silencia con su propio botón). Quitar el voto no suena.
      play("like");
      if (!reduce) setBurst((n) => n + 1);
    }
    clicked.current = false;
    wasActive.current = active;
  }, [active, tone, reduce]);

  const style = STYLES[variant];
  const stateClass = active ? (typeof style.on === "string" ? style.on : style.on[tone]) : style.off;

  return (
    <motion.button
      type="button"
      onClick={(e) => {
        clicked.current = true;
        onClick?.(e);
      }}
      aria-label={count !== undefined ? `${label} (${count})` : label}
      aria-pressed={active}
      title={label}
      whileTap={{ scale: 0.85 }}
      transition={spring.snappy}
      className={`tw:relative tw:inline-flex tw:min-h-11 tw:min-w-11 tw:items-center tw:justify-center tw:gap-1.5 tw:rounded-full tw:border-0 tw:text-sm tw:font-semibold tw:cursor-pointer tw:transition-colors ${focusRing} ${style.base} ${stateClass}`}
    >
      <span className="tw:relative tw:flex">
        {/* El icono da un pequeño salto al activarse */}
        <motion.span
          key={active ? "on" : "off"}
          initial={active ? { scale: 0.6, rotate: tone === "up" ? -15 : 15 } : false}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 500, damping: 15 }}
          className="tw:flex"
          aria-hidden="true"
        >
          {children}
        </motion.span>
        <AnimatePresence>{burst > 0 && <Burst key={burst} />}</AnimatePresence>
      </span>
      {count !== undefined && <AnimatedNumber value={count} />}
    </motion.button>
  );
};

VoteButton.propTypes = {
  active: PropTypes.bool,
  tone: PropTypes.oneOf(["up", "down"]),
  label: PropTypes.string.isRequired,
  count: PropTypes.number,
  onClick: PropTypes.func,
  variant: PropTypes.oneOf(["paper", "ghost", "solid"]),
  children: PropTypes.node,
};

export default VoteButton;
