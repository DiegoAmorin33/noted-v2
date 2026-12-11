import React, { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { AnimatePresence, motion } from "motion/react";

// Sustituye a window.confirm(): el primer clic no borra nada, solo muestra
// "¿Seguro? Sí / Cancelar" en el mismo sitio. Así la pregunta aparece junto a
// lo que se va a borrar, con el estilo de la app, y no bloquea la página.
const ConfirmButton = ({ question, confirmLabel = "Sí, eliminar", cancelLabel = "Cancelar", onConfirm, className, children, label }) => {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const cancelRef = useRef(null);

  // Al abrir la pregunta movemos el foco a "Cancelar" (la opción segura),
  // para que quien usa teclado no borre algo pulsando Enter dos veces.
  useEffect(() => {
    if (asking) cancelRef.current?.focus();
  }, [asking]);

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
      setAsking(false);
    }
  };

  return (
    <AnimatePresence mode="wait" initial={false}>
      {asking ? (
        <motion.div
          key="ask"
          role="alertdialog"
          aria-label={question}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="tw:inline-flex tw:items-center tw:gap-2 tw:whitespace-nowrap tw:rounded-full tw:bg-red-50 tw:py-1 tw:pl-3 tw:pr-1 tw:text-sm tw:text-red-900 tw:dark:bg-red-950/60 tw:dark:text-red-100"
        >
          <span className="tw:font-semibold">{question}</span>
          <button
            type="button"
            onClick={confirm}
            disabled={busy}
            className="tw:min-h-9 tw:rounded-full tw:border-0 tw:bg-red-700 tw:px-3 tw:text-sm tw:font-semibold tw:text-white tw:cursor-pointer tw:hover:bg-red-800 tw:disabled:opacity-60 tw:dark:bg-red-500 tw:dark:text-gray-950"
          >
            {busy ? "…" : confirmLabel}
          </button>
          <button
            ref={cancelRef}
            type="button"
            onClick={() => setAsking(false)}
            className="tw:min-h-9 tw:rounded-full tw:border-0 tw:bg-transparent tw:px-3 tw:text-sm tw:font-semibold tw:text-current tw:cursor-pointer tw:hover:bg-black/5 tw:dark:hover:bg-white/10"
          >
            {cancelLabel}
          </button>
        </motion.div>
      ) : (
        <motion.button
          key="btn"
          type="button"
          aria-label={label}
          title={label}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setAsking(true)}
          className={className}
        >
          {children}
        </motion.button>
      )}
    </AnimatePresence>
  );
};

ConfirmButton.propTypes = {
  question: PropTypes.string.isRequired,
  confirmLabel: PropTypes.string,
  cancelLabel: PropTypes.string,
  onConfirm: PropTypes.func.isRequired,
  className: PropTypes.string,
  children: PropTypes.node,
  label: PropTypes.string,
};

export default ConfirmButton;
