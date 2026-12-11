import React, { useId, useState } from "react";
import PropTypes from "prop-types";
import { FiEye, FiEyeOff } from "react-icons/fi";
import { focusRing, inputClass, labelClass } from "./styles";

// Campo de formulario con etiqueta visible (mejor que solo placeholder: la
// etiqueta no desaparece al escribir y los lectores de pantalla la leen).
// Con type="password" añade el botón de mostrar/ocultar.
export const Field = ({ label, type = "text", hint, ...inputProps }) => {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";
  return (
    <div className="tw:mb-4">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <div className="tw:relative">
        <input
          id={id}
          type={isPassword && visible ? "text" : type}
          className={`${inputClass} ${isPassword ? "tw:pr-12" : ""}`}
          aria-describedby={hint ? `${id}-hint` : undefined}
          {...inputProps}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
            className={`tw:absolute tw:top-1/2 tw:right-1 tw:inline-flex tw:size-10 tw:-translate-y-1/2 tw:items-center tw:justify-center tw:rounded-full tw:border-0 tw:bg-transparent tw:text-gray-500 tw:cursor-pointer tw:hover:text-gray-800 tw:dark:text-gray-400 tw:dark:hover:text-white ${focusRing}`}
          >
            {visible ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}
          </button>
        )}
      </div>
      {hint && (
        <p id={`${id}-hint`} className="tw:mt-1 tw:mb-0 tw:text-xs tw:text-gray-600 tw:dark:text-gray-400">
          {hint}
        </p>
      )}
    </div>
  );
};

Field.propTypes = {
  label: PropTypes.string.isRequired,
  type: PropTypes.string,
  hint: PropTypes.string,
};

// Mensaje dentro de un formulario (error o aviso).
export const Notice = ({ kind = "error", children }) => {
  const styles = {
    error: "tw:border-red-200 tw:bg-red-50 tw:text-red-800 tw:dark:border-red-900 tw:dark:bg-red-950 tw:dark:text-red-200",
    warning: "tw:border-amber-200 tw:bg-amber-50 tw:text-amber-900 tw:dark:border-amber-900 tw:dark:bg-amber-950 tw:dark:text-amber-200",
  };
  return (
    <div role={kind === "error" ? "alert" : "status"} className={`tw:mb-4 tw:rounded-xl tw:border tw:border-solid tw:px-4 tw:py-3 tw:text-sm ${styles[kind]}`}>
      {children}
    </div>
  );
};

Notice.propTypes = {
  kind: PropTypes.oneOf(["error", "warning"]),
  children: PropTypes.node,
};
