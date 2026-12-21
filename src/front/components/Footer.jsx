import React from "react";
import { Link } from "react-router-dom";
import { openShortcutsHelp } from "../lib/shortcuts";

const linkClass =
  "tw:inline-flex tw:items-center tw:h-9 tw:rounded-md tw:px-1 tw:no-underline tw:text-gray-600 tw:hover:text-brand-700 tw:dark:text-gray-300 tw:dark:hover:text-white tw:outline-none tw:focus-visible:ring-2 tw:focus-visible:ring-brand-500 tw:dark:focus-visible:ring-accent-400";

// Pie fino y fijo abajo (position: fixed). Como flota sobre la página, el
// "espaciador" de abajo reserva su altura para que no tape el final del
// contenido.
export const Footer = () => (
  <>
    <div aria-hidden="true" className="tw:h-10" />
    <footer className="ui-v2 tw:fixed tw:inset-x-0 tw:bottom-0 tw:z-20 tw:border-0 tw:border-t tw:border-solid tw:border-slate-200 tw:bg-white/95 tw:font-sans tw:backdrop-blur tw:dark:border-night-800 tw:dark:bg-night-950/95">
      <div className="tw:mx-auto tw:flex tw:h-10 tw:max-w-[1600px] tw:items-center tw:justify-between tw:gap-2 tw:px-4 tw:text-xs tw:sm:px-6 tw:sm:text-sm">
        <p className="tw:m-0 tw:text-gray-600 tw:dark:text-gray-300">© {new Date().getFullYear()} Noted</p>
        <nav aria-label="Pie de página" className="tw:flex tw:gap-3">
          <Link to="/" className={linkClass}>Inicio</Link>
          <Link to="/contact" className={linkClass}>Contacto</Link>
          <Link to="/about" className={linkClass}>Sobre nosotros</Link>
          {/* La lista de atajos también se abre desde aquí: así sigue al
              alcance aunque se desactiven los atajos de una tecla. Solo en
              pantallas grandes, donde suele haber teclado físico. */}
          <button type="button" onClick={openShortcutsHelp} className={`${linkClass.replace("tw:inline-flex", "tw:hidden tw:md:inline-flex")} tw:cursor-pointer tw:border-0 tw:bg-transparent`}>
            Atajos
          </button>
        </nav>
      </div>
    </footer>
  </>
);
