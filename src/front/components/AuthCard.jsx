import React from "react";
import PropTypes from "prop-types";
import { motion } from "motion/react";
import { GoogleLogin } from "@react-oauth/google";
import { useTheme } from "../hooks/useTheme";
import { cardClass, headingClass, pageClass } from "../ui/styles";

// Marco común de login y registro: tarjeta centrada sobre el fondo, con un
// post-it decorativo detrás para mantener la identidad visual del inicio.
export const AuthCard = ({ title, subtitle, children, footer }) => (
  <div className={`${pageClass} tw:flex tw:items-start tw:justify-center tw:px-4 tw:py-12`}>
    <div className="tw:relative tw:w-full tw:max-w-md">
      <div
        aria-hidden="true"
        className="tw:absolute tw:-top-3 tw:-right-3 tw:h-full tw:w-full tw:rotate-2 tw:rounded-2xl tw:bg-note-orange-paper tw:dark:bg-note-orange-paper-night"
      />
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className={`${cardClass} tw:relative tw:p-6 tw:sm:p-8`}
      >
        <h1 className={`${headingClass} tw:text-3xl`}>{title}</h1>
        {subtitle && <p className="tw:mt-1 tw:mb-6 tw:text-gray-600 tw:dark:text-gray-400">{subtitle}</p>}
        {children}
        {footer && <p className="tw:mt-6 tw:mb-0 tw:text-center tw:text-sm tw:text-gray-700 tw:dark:text-gray-300">{footer}</p>}
      </motion.div>
    </div>
  </div>
);

AuthCard.propTypes = {
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.string,
  children: PropTypes.node,
  footer: PropTypes.node,
};

// Separador "o continúa con" + botón de Google (en su tema claro u oscuro).
export const GoogleSection = ({ onSuccess, onError, text = "continue_with" }) => {
  const { theme } = useTheme();
  // Sin Client ID configurado el botón de Google no puede funcionar: mejor no
  // enseñarlo que mostrar un error de Google al pulsarlo.
  if (!import.meta.env.VITE_GOOGLE_CLIENT_ID) return null;
  return (
    <>
      <div className="tw:my-6 tw:flex tw:items-center tw:gap-3 tw:text-xs tw:font-semibold tw:tracking-wide tw:text-gray-500 tw:uppercase tw:dark:text-gray-400">
        <span className="tw:h-px tw:flex-1 tw:bg-gray-200 tw:dark:bg-night-800" />o continúa con
        <span className="tw:h-px tw:flex-1 tw:bg-gray-200 tw:dark:bg-night-800" />
      </div>
      {/* El botón de Google es un iframe con página en tema claro. Si el iframe
          hereda color-scheme "dark" de la app, el navegador le pinta un fondo
          blanco opaco (los esquemas no coinciden). Forzarlo a "light" deja el
          fondo transparente; los colores del botón los decide theme="filled_black". */}
      <div className="tw:flex tw:justify-center" style={{ colorScheme: "light" }}>
        <GoogleLogin
          onSuccess={onSuccess}
          onError={onError}
          text={text}
          shape="pill"
          theme={theme === "dark" ? "filled_black" : "outline"}
        />
      </div>
    </>
  );
};

GoogleSection.propTypes = {
  onSuccess: PropTypes.func.isRequired,
  onError: PropTypes.func.isRequired,
  text: PropTypes.string,
};
