import React from "react";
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
        {toasts.map((t) => {
          const Icon = ICONS[t.type];
          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40 }}
              className={`tw:pointer-events-auto tw:flex tw:items-center tw:gap-3 tw:rounded-xl tw:py-2 tw:pr-2 tw:pl-4 tw:text-sm tw:font-semibold tw:shadow-lg ${STYLES[t.type]}`}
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
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};

export default Toaster;
