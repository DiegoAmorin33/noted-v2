import React from "react";
import PropTypes from "prop-types";
import { motion } from "motion/react";
import { focusRing } from "./styles";
import { play } from "../lib/sound";

// Botones de "elige una opción" con una pastilla que se desliza a la elegida.
// Lo usan el orden de las notas (Inicio) y el de los comentarios (detalle).
//
// Cada opción es un <button aria-pressed>: el lector de pantalla dice
// "Más votados, botón, presionado". role="group" + aria-label los agrupa
// ("Ordenar comentarios").
//
// pillId: el layoutId de la pastilla. Tiene que ser distinto en cada sitio
// donde se use, porque Motion anima entre elementos con el mismo layoutId.
export const SegmentedControl = ({ options, value, onChange, label, pillId, size = "md" }) => (
  <div role="group" aria-label={label} className="tw:inline-flex tw:w-fit tw:rounded-full tw:bg-gray-100 tw:p-1 tw:dark:bg-night-900">
    {options.map((opt) => {
      const active = value === opt.value;
      return (
        <button
          key={opt.value}
          type="button"
          aria-pressed={active}
          onClick={() => {
            // "tic" solo si de verdad cambia (pulsar la opción ya elegida no suena).
            if (!active) play("tick");
            onChange(opt.value);
          }}
          className={`tw:relative tw:whitespace-nowrap tw:rounded-full tw:border-0 tw:bg-transparent tw:font-semibold tw:cursor-pointer ${focusRing} ${
            size === "sm" ? "tw:min-h-9 tw:px-3 tw:text-[13px]" : "tw:min-h-10 tw:px-3 tw:text-[13px] tw:sm:px-4 tw:sm:text-sm"
          } ${
            active
              ? "tw:text-white tw:dark:text-gray-900"
              : "tw:text-gray-700 tw:hover:text-gray-900 tw:dark:text-gray-300 tw:dark:hover:text-white"
          }`}
        >
          {active && (
            <motion.span
              layoutId={pillId}
              className="tw:absolute tw:inset-0 tw:rounded-full tw:bg-brand-700 tw:dark:bg-accent-400"
              transition={{ type: "spring", stiffness: 500, damping: 35 }}
            />
          )}
          <span className="tw:relative">{opt.label}</span>
        </button>
      );
    })}
  </div>
);

SegmentedControl.propTypes = {
  options: PropTypes.arrayOf(PropTypes.shape({ value: PropTypes.string.isRequired, label: PropTypes.string.isRequired })).isRequired,
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  label: PropTypes.string.isRequired,
  pillId: PropTypes.string.isRequired,
  size: PropTypes.oneOf(["sm", "md"]),
};

export default SegmentedControl;
