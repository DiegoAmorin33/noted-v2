import React, { useRef } from "react";
import PropTypes from "prop-types";
import { AnimatePresence, motion } from "motion/react";
import { spring } from "./motion";

// Un número que "rueda" al cambiar, como un contador mecánico: si sube, el
// viejo sale por arriba y el nuevo entra por abajo; si baja, al revés.
// Así se nota que el voto ha contado, sin tener que mirar el número dos veces.
//
// - tabular-nums: todas las cifras miden lo mismo y el botón no "baila".
// - El lector de pantalla lee el número de la copia oculta (sr-only); las
//   copias animadas llevan aria-hidden para que no lo lea dos veces mientras
//   la vieja sale y la nueva entra.
// - Con "reducir movimiento", MotionConfig deja solo el fundido.
const variants = {
  enter: (dir) => ({ y: dir > 0 ? "100%" : "-100%", opacity: 0 }),
  center: { y: "0%", opacity: 1 },
  exit: (dir) => ({ y: dir > 0 ? "-100%" : "100%", opacity: 0 }),
};

export const AnimatedNumber = ({ value }) => {
  const prev = useRef(value);
  const dir = value >= prev.current ? 1 : -1;
  prev.current = value;

  return (
    <span className="tw:relative tw:inline-flex tw:overflow-hidden tw:tabular-nums">
      <span className="tw:sr-only">{value}</span>
      <AnimatePresence initial={false} mode="popLayout" custom={dir}>
        <motion.span
          key={value}
          custom={dir}
          variants={variants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={spring.snappy}
          aria-hidden="true"
          className="tw:inline-block"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
};

AnimatedNumber.propTypes = {
  value: PropTypes.number.isRequired,
};

export default AnimatedNumber;
