import React from "react";
import PropTypes from "prop-types";
import { motion } from "motion/react";
import { FiCheck } from "react-icons/fi";
import { focusRing } from "../ui/styles";

// Fila de etiquetas para filtrar el tablero: "Todas", "Deportes 3", ...
// Cada chip lleva el color de su post-it, así se ve de un vistazo qué
// notas vas a quedarte.
//
// Accesibilidad: igual que SegmentedControl, son <button aria-pressed>
// dentro de un role="group" con nombre. En el móvil la fila se desliza de
// lado (overflow-x) en vez de ocupar varias líneas.
const chipBase = `tw:inline-flex tw:shrink-0 tw:items-center tw:gap-1.5 tw:min-h-10 tw:rounded-full tw:border-2 tw:border-solid tw:px-3.5 tw:text-sm tw:font-semibold tw:whitespace-nowrap tw:cursor-pointer tw:motion-safe:transition tw:motion-safe:active:scale-95 ${focusRing}`;

const Chip = ({ active, onClick, className, children }) => (
  <button
    type="button"
    aria-pressed={active}
    onClick={onClick}
    className={`${chipBase} ${className} ${active ? "tw:border-current" : "tw:border-transparent tw:opacity-80 tw:hover:opacity-100"}`}
  >
    {active && (
      <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 20 }} className="tw:flex" aria-hidden="true">
        <FiCheck size={15} />
      </motion.span>
    )}
    {children}
  </button>
);

Chip.propTypes = {
  active: PropTypes.bool,
  onClick: PropTypes.func.isRequired,
  className: PropTypes.string,
  children: PropTypes.node,
};

export const TagFilter = ({ tags, value, onChange, total }) => {
  if (tags.length < 2) return null; // con una sola etiqueta no hay nada que filtrar
  return (
    <div role="group" aria-label="Filtrar por etiqueta" className="tw:-mx-4 tw:flex tw:gap-2 tw:overflow-x-auto tw:px-4 tw:py-1 tw:sm:mx-0 tw:sm:flex-wrap tw:sm:px-0">
      <Chip
        active={!value}
        onClick={() => onChange("")}
        className="tw:bg-gray-100 tw:text-gray-800 tw:dark:bg-night-800 tw:dark:text-gray-100"
      >
        Todas <span className="tw:opacity-70">{total}</span>
      </Chip>
      {tags.map((tag) => (
        <Chip
          key={tag.key}
          active={value === tag.key}
          // Pulsar la etiqueta que ya está elegida la quita (vuelve a "Todas").
          onClick={() => onChange(value === tag.key ? "" : tag.key)}
          className={tag.palette.chip}
        >
          {tag.name} <span className="tw:opacity-70">{tag.count}</span>
        </Chip>
      ))}
    </div>
  );
};

TagFilter.propTypes = {
  tags: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      count: PropTypes.number.isRequired,
      palette: PropTypes.shape({ chip: PropTypes.string }).isRequired,
    })
  ).isRequired,
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  total: PropTypes.number.isRequired,
};

export default TagFilter;
