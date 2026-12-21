import React from "react";
import PropTypes from "prop-types";

// Botón que espera a la API sin cambiar de tamaño.
//
// Antes el texto cambiaba ("Publicar" -> "Publicando…") y el botón saltaba de
// ancho, moviendo lo que tenía al lado. Ahora el texto se queda (invisible)
// ocupando su sitio y encima aparece un spinner. El lector de pantalla oye
// loadingText, y aria-busy indica que está trabajando.
// Mientras carga, el botón está desactivado: es la regla de "un botón no se
// pulsa dos veces mientras su propia petición está en marcha".
export const Spinner = () => (
  <span
    aria-hidden="true"
    className="tw:inline-block tw:size-4 tw:rounded-full tw:border-2 tw:border-solid tw:border-current tw:border-r-transparent tw:motion-safe:animate-spin"
  />
);

export const LoadingButton = ({ loading = false, loadingText, className = "", children, type = "button", disabled, ...rest }) => (
  <button
    // eslint-disable-next-line react/button-has-type
    type={type}
    className={`tw:relative ${className}`}
    disabled={loading || disabled}
    aria-busy={loading}
    {...rest}
  >
    <span className={`tw:inline-flex tw:items-center tw:gap-2 ${loading ? "tw:invisible" : ""}`}>{children}</span>
    {loading && (
      <span className="tw:absolute tw:inset-0 tw:flex tw:items-center tw:justify-center">
        <Spinner />
        <span className="tw:sr-only">{loadingText}</span>
      </span>
    )}
  </button>
);

LoadingButton.propTypes = {
  loading: PropTypes.bool,
  loadingText: PropTypes.string.isRequired,
  className: PropTypes.string,
  children: PropTypes.node,
  type: PropTypes.oneOf(["button", "submit", "reset"]),
  disabled: PropTypes.bool,
};

export default LoadingButton;
