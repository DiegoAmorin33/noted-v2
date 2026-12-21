import React, { useMemo } from "react";
import { createPortal } from "react-dom";
import PropTypes from "prop-types";
import { motion } from "motion/react";

// Huevo de Pascua: una docena de post-its de colores caen por la pantalla
// durante algo más de un segundo (cinco clics seguidos en el logo).
//
// - Es decoración pura: aria-hidden y pointer-events-none, no tapa nada.
// - Quien pidió "reducir movimiento" no lo ve: el logo ni siquiera lo pide
//   (ver Navbar). Aquí no se comprueba otra vez.
// - Las posiciones y giros se sortean una vez por lluvia (useMemo).
const COLORS = [
  "tw:bg-note-green-paper",
  "tw:bg-note-blue-paper",
  "tw:bg-note-orange-paper",
  "tw:bg-note-rose-paper",
  "tw:bg-note-default-paper",
];
const COUNT = 12;

export const PostItRain = ({ onDone }) => {
  const notes = useMemo(
    () =>
      Array.from({ length: COUNT }, (_, i) => ({
        left: `${4 + Math.random() * 88}vw`,
        size: 36 + Math.round(Math.random() * 28),
        color: COLORS[i % COLORS.length],
        delay: Math.random() * 0.35,
        duration: 0.9 + Math.random() * 0.5,
        rotate: (Math.random() - 0.5) * 540,
        drift: (Math.random() - 0.5) * 120,
      })),
    []
  );

  return createPortal(
    <div aria-hidden="true" className="ui-v2 tw:pointer-events-none tw:fixed tw:inset-0 tw:z-[60] tw:overflow-hidden">
      {notes.map((n, i) => (
        <motion.div
          key={i}
          className={`tw:absolute tw:top-0 tw:rounded-sm tw:shadow-md ${n.color}`}
          style={{ left: n.left, width: n.size, height: n.size }}
          initial={{ y: "-15vh", x: 0, rotate: 0 }}
          animate={{ y: "110vh", x: n.drift, rotate: n.rotate }}
          // easeIn: empiezan despacio y aceleran, como algo que cae.
          transition={{ duration: n.duration, delay: n.delay, ease: "easeIn" }}
          // Cuando cae el último, avisamos para desmontar la lluvia.
          onAnimationComplete={i === COUNT - 1 ? onDone : undefined}
        />
      ))}
    </div>,
    document.body
  );
};

PostItRain.propTypes = {
  onDone: PropTypes.func.isRequired,
};

export default PostItRain;
