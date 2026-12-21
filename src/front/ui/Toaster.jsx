import React, { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { AnimatePresence, motion } from "motion/react";
import { FiAlertCircle, FiCheckCircle, FiInfo, FiX } from "react-icons/fi";
import { dismiss, useToasts } from "./toast";
import { focusRing } from "./styles";

const STYLES = {
  success: "tw:bg-green-700 tw:text-white tw:dark:bg-green-400 tw:dark:text-gray-950",
  error: "tw:bg-red-700 tw:text-white tw:dark:bg-red-400 tw:dark:text-gray-950",
  info: "tw:bg-brand-700 tw:text-white tw:dark:bg-accent-400 tw:dark:text-gray-950",
};
const ICONS = { success: FiCheckCircle, error: FiAlertCircle, info: FiInfo };

// Un aviso. Cuenta su propio tiempo y se cierra solo al acabar.
//
// - Una barra fina abajo se vacía mientras el aviso está visible: se ve
//   cuánto queda para pulsar "Deshacer".
// - Pasar el ratón por encima o llevar el foco dentro (con el tabulador)
//   pausa la cuenta y la barra; al salir sigue donde se quedó.
// - La barra es una animación CSS (scaleX de 1 a 0) cuya duración es la del
//   aviso; "animation-play-state: paused" la congela. El tiempo real lo lleva
//   un setTimeout con lo que quede, que se recalcula en cada pausa.
// - Con "reducir movimiento" la barra no se pinta, pero el tiempo cuenta igual.
const ToastItem = ({ toast: t }) => {
  const Icon = ICONS[t.type];
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;
  const remaining = useRef(t.duration);

  useEffect(() => {
    if (paused) return undefined;
    const startedAt = Date.now();
    const timer = setTimeout(() => dismiss(t.id), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current -= Date.now() - startedAt;
    };
  }, [paused, t.id]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 40 }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
      }}
      className={`tw:pointer-events-auto tw:relative tw:flex tw:items-center tw:gap-3 tw:overflow-hidden tw:rounded-xl tw:py-2 tw:pr-2 tw:pl-4 tw:text-sm tw:font-semibold tw:shadow-lg ${STYLES[t.type]}`}
    >
      <Icon aria-hidden="true" className="tw:shrink-0" size={18} />
      <span className="tw:flex-1">{t.message}</span>
      {t.action && (
        <button
          type="button"
          onClick={() => {
            dismiss(t.id);
            t.action.onClick();
          }}
          className={`tw:min-h-9 tw:rounded-full tw:border-0 tw:bg-white/20 tw:px-3 tw:text-sm tw:font-bold tw:text-current tw:underline tw:underline-offset-2 tw:cursor-pointer tw:hover:bg-white/30 tw:dark:bg-black/15 tw:dark:hover:bg-black/25 ${focusRing}`}
        >
          {t.action.label}
        </button>
      )}
      <button
        type="button"
        onClick={() => dismiss(t.id)}
        aria-label="Cerrar aviso"
        className={`tw:inline-flex tw:size-9 tw:items-center tw:justify-center tw:rounded-full tw:border-0 tw:bg-transparent tw:text-current tw:cursor-pointer tw:hover:bg-black/10 ${focusRing}`}
      >
        <FiX aria-hidden="true" />
      </button>
      <span
        aria-hidden="true"
        data-toast-progress=""
        className="toast-progress tw:absolute tw:inset-x-0 tw:bottom-0 tw:h-1 tw:origin-left tw:bg-current tw:opacity-40 tw:motion-reduce:hidden"
        style={{ animationDuration: `${t.duration}ms`, animationPlayState: paused ? "paused" : "running" }}
      />
    </motion.div>
  );
};

ToastItem.propTypes = {
  toast: PropTypes.shape({
    id: PropTypes.number.isRequired,
    type: PropTypes.string.isRequired,
    message: PropTypes.node.isRequired,
    duration: PropTypes.number.isRequired,
    action: PropTypes.shape({ label: PropTypes.string, onClick: PropTypes.func }),
  }).isRequired,
};

// Pinta los avisos abajo a la derecha (encima del footer fijo).
// role="status" hace que los lectores de pantalla los lean en voz alta.
export const Toaster = () => {
  const toasts = useToasts();
  return (
    <div
      role="status"
      aria-live="polite"
      className="ui-v2 tw:pointer-events-none tw:fixed tw:right-4 tw:bottom-14 tw:z-50 tw:flex tw:w-[min(24rem,calc(100vw-2rem))] tw:flex-col tw:gap-2 tw:font-sans"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <ToastItem key={t.id} toast={t} />
        ))}
      </AnimatePresence>
    </div>
  );
};

export default Toaster;
