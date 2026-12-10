import React from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { btnPrimary, headingClass, pageClass } from "../ui/styles";

// Página para cualquier ruta que no exista (antes salía un "Not found!" sin estilo).
const NotFound = () => (
  <main className={pageClass}>
    <div className="tw:mx-auto tw:flex tw:max-w-md tw:flex-col tw:items-center tw:gap-4 tw:px-4 tw:py-20 tw:text-center">
      <motion.div
        aria-hidden="true"
        initial={{ rotate: -12, y: -20, opacity: 0 }}
        animate={{ rotate: -4, y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 12 }}
        className="tw:flex tw:size-32 tw:items-center tw:justify-center tw:rounded-note tw:bg-note-orange-paper tw:font-display tw:text-4xl tw:font-bold tw:text-note-orange-ink tw:shadow-lg tw:dark:bg-note-orange-paper-night tw:dark:text-note-orange-ink-night"
      >
        404
      </motion.div>
      <h1 className={`${headingClass} tw:text-2xl`}>Esta página no existe</h1>
      <p className="tw:m-0 tw:text-gray-600 tw:dark:text-gray-300">Puede que el enlace esté mal escrito o que la página se haya movido.</p>
      <Link to="/" className={btnPrimary}>Volver al inicio</Link>
    </div>
  </main>
);

export default NotFound;
