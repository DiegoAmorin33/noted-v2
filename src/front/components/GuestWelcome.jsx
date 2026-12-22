import React, { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { FiEdit3, FiMessageCircle, FiThumbsUp, FiX } from "react-icons/fi";
import { btnGhost, btnPrimary, focusRing } from "../ui/styles";

// Portada para quien llega sin sesión: en dos líneas dice qué es Noted y
// cómo empezar, antes del tablero. Se puede cerrar (se recuerda en este
// navegador) y no sale nunca con la sesión iniciada.
export const WELCOME_CLOSED_KEY = "noted-welcome-closed";

const readClosed = () => {
  try {
    return localStorage.getItem(WELCOME_CLOSED_KEY) === "1";
  } catch {
    return false;
  }
};

// Los tres post-its de la derecha: lo que se puede hacer, con el color de
// tres etiquetas. Clases completas para que Tailwind las genere.
const STEPS = [
  { icon: FiEdit3, text: "Escribe", paper: "tw:bg-note-green-paper tw:text-note-green-ink tw:dark:bg-note-green-paper-night tw:dark:text-note-green-ink-night", tilt: -6, x: 0, y: 0 },
  { icon: FiThumbsUp, text: "Vota", paper: "tw:bg-note-blue-paper tw:text-note-blue-ink tw:dark:bg-note-blue-paper-night tw:dark:text-note-blue-ink-night", tilt: 4, x: 96, y: 22 },
  { icon: FiMessageCircle, text: "Comenta", paper: "tw:bg-note-rose-paper tw:text-note-rose-ink tw:dark:bg-note-rose-paper-night tw:dark:text-note-rose-ink-night", tilt: -2, x: 190, y: 4 },
];

export const GuestWelcome = () => {
  const [closed, setClosed] = useState(() => readClosed() || Boolean(localStorage.getItem("token")));

  const close = () => {
    setClosed(true);
    try {
      localStorage.setItem(WELCOME_CLOSED_KEY, "1");
    } catch {
      // Sin localStorage se cierra igual; solo volverá a salir al recargar.
    }
  };

  return (
    <AnimatePresence initial={false}>
      {!closed && (
        <motion.section
          aria-labelledby="welcome-title"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, height: 0, marginBottom: 0 }}
          transition={{ duration: 0.3 }}
          className="tw:relative tw:mb-10 tw:overflow-hidden tw:rounded-3xl tw:border tw:border-solid tw:border-brand-100 tw:bg-brand-50/80 tw:p-6 tw:sm:p-10 tw:dark:border-night-800 tw:dark:bg-night-900/80"
        >
          <button
            type="button"
            onClick={close}
            aria-label="Cerrar presentación"
            className={`tw:absolute tw:top-3 tw:right-3 tw:inline-flex tw:size-10 tw:items-center tw:justify-center tw:rounded-full tw:border-0 tw:bg-transparent tw:text-gray-500 tw:cursor-pointer tw:hover:bg-black/5 tw:hover:text-gray-900 tw:dark:text-gray-400 tw:dark:hover:bg-white/10 tw:dark:hover:text-white ${focusRing}`}
          >
            <FiX size={20} aria-hidden="true" />
          </button>

          <div className="tw:flex tw:flex-col tw:items-start tw:gap-8 tw:md:flex-row tw:md:items-center tw:md:justify-between">
            <div className="tw:max-w-xl">
              <p className="tw:m-0 tw:text-sm tw:font-semibold tw:uppercase tw:tracking-wider tw:text-brand-700 tw:dark:text-accent-400">
                Bienvenido a Noted
              </p>
              <h2 id="welcome-title" className="tw:mt-2 tw:mb-3 tw:font-display tw:text-3xl tw:font-bold tw:leading-tight tw:text-brand-900 tw:sm:text-4xl tw:dark:text-white">
                Un tablero de post-its para toda la comunidad
              </h2>
              <p className="tw:m-0 tw:text-[17px] tw:leading-relaxed tw:text-gray-700 tw:dark:text-gray-300">
                Notas cortas, como en un post-it de verdad: un título y unas pocas líneas. Vota las que te gustan, comenta y guarda tus favoritas.
              </p>
              <div className="tw:mt-6 tw:flex tw:flex-wrap tw:gap-3">
                <Link to="/RegisterForm" className={btnPrimary}>Crear cuenta gratis</Link>
                <Link to="/login" className={btnGhost}>Ya tengo cuenta</Link>
              </div>
            </div>

            {/* Decoración: aria-hidden, el texto de al lado ya lo explica. */}
            <div aria-hidden="true" className="tw:relative tw:hidden tw:h-40 tw:w-72 tw:shrink-0 tw:sm:block">
              {STEPS.map(({ icon: Icon, text, paper, tilt, x, y }, i) => (
                <motion.div
                  key={text}
                  initial={{ opacity: 0, y: y + 30, rotate: 0 }}
                  animate={{ opacity: 1, y, rotate: tilt }}
                  transition={{ type: "spring", stiffness: 220, damping: 18, delay: 0.15 + i * 0.12 }}
                  style={{ left: x }}
                  className={`tw:absolute tw:top-4 tw:flex tw:size-24 tw:flex-col tw:items-center tw:justify-center tw:gap-2 tw:rounded-note tw:font-display tw:text-lg tw:font-bold tw:shadow-md ${paper}`}
                >
                  <span className="tw:absolute tw:-top-2 tw:left-1/2 tw:h-4 tw:w-12 tw:-translate-x-1/2 tw:rounded-[2px] tw:bg-amber-50/80 tw:shadow-sm tw:dark:bg-white/20" />
                  <Icon size={24} />
                  {text}
                </motion.div>
              ))}
            </div>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
};

export default GuestWelcome;
