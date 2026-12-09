import React from "react";
import { Link } from "react-router-dom";

const linkClass =
  "tw:inline-flex tw:items-center tw:min-h-11 tw:rounded-md tw:px-1 tw:no-underline tw:text-gray-600 tw:hover:text-brand-700 tw:dark:text-gray-300 tw:dark:hover:text-white tw:outline-none tw:focus-visible:ring-2 tw:focus-visible:ring-brand-500 tw:dark:focus-visible:ring-accent-400";

export const Footer = () => (
  <footer className="ui-v2 tw:border-0 tw:border-t tw:border-solid tw:border-slate-200 tw:bg-white tw:font-sans tw:dark:border-night-800 tw:dark:bg-night-950">
    <div className="tw:mx-auto tw:flex tw:max-w-6xl tw:flex-col tw:items-center tw:justify-between tw:gap-2 tw:px-4 tw:py-4 tw:text-sm tw:sm:flex-row tw:sm:px-6">
      <p className="tw:m-0 tw:text-gray-600 tw:dark:text-gray-300">
        © {new Date().getFullYear()} Noted
      </p>
      <nav aria-label="Pie de página" className="tw:flex tw:gap-4">
        <Link to="/" className={linkClass}>Inicio</Link>
        <Link to="/contact" className={linkClass}>Contacto</Link>
        <Link to="/about" className={linkClass}>Sobre nosotros</Link>
      </nav>
    </div>
  </footer>
);
