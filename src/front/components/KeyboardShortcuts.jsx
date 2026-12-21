import React, { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FiX } from "react-icons/fi";
import { openNewNote } from "./NewNote";
import { GUEST_MESSAGE, isGuest } from "../lib/guest";
import {
  SEARCH_INPUT_ID, SHORTCUTS, closeShortcutsHelp, openShortcutsHelp, setShortcutsEnabled, shortcutsEnabled, shouldIgnoreKey,
  useShortcutsEnabled, useShortcutsHelpOpen,
} from "../lib/shortcuts";
import { play, setSoundEnabled, soundEnabled, unlockAudio } from "../lib/sound";
import { toast } from "../ui/toast";
import { headingClass, iconBtn } from "../ui/styles";

// Escucha los atajos de una tecla en toda la app y pinta la ventana "?".
// Va montado una sola vez, en Layout.
//
// "/" en otra página: vamos al inicio y le pedimos (con el state de la
// navegación) que ponga el foco en el buscador al montarse.
export const KeyboardShortcuts = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const open = useShortcutsHelpOpen();
  const enabled = useShortcutsEnabled();
  const dialogRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!shortcutsEnabled() || shouldIgnoreKey(e)) return;
      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        if (localStorage.getItem("token")) openNewNote();
        else toast.info(isGuest() ? GUEST_MESSAGE : "Inicia sesión para escribir notas.");
      } else if (e.key === "/") {
        // preventDefault: en Firefox "/" abre la búsqueda rápida del navegador.
        e.preventDefault();
        const input = document.getElementById(SEARCH_INPUT_ID);
        if (input) input.focus();
        else navigate("/", { state: { focusSearch: true } });
      } else if (e.key === "m" || e.key === "M") {
        e.preventDefault();
        const on = !soundEnabled();
        setSoundEnabled(on);
        // Con un aviso, porque con el teclado no se ve el botón del altavoz.
        toast.info(on ? "Sonidos activados." : "Sonidos silenciados.");
        if (on) {
          unlockAudio();
          play("stick");
        }
      } else if (e.key === "?") {
        e.preventDefault();
        openShortcutsHelp();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate, pathname]);

  // Mismo patrón que NewNote: el estado manda y el <dialog> nativo lo sigue.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      onClose={closeShortcutsHelp}
      aria-labelledby="shortcuts-title"
      className="ui-v2 tw:m-auto tw:w-[min(28rem,calc(100vw-2rem))] tw:rounded-2xl tw:border-0 tw:bg-white tw:p-0 tw:font-sans tw:text-gray-900 tw:shadow-2xl tw:backdrop:bg-black/50 tw:dark:bg-night-900 tw:dark:text-gray-100"
    >
      <div className="tw:p-6">
        <div className="tw:mb-4 tw:flex tw:items-center tw:justify-between tw:gap-3">
          <h2 id="shortcuts-title" className={`${headingClass} tw:m-0 tw:text-xl`}>Atajos de teclado</h2>
          <button type="button" className={iconBtn} aria-label="Cerrar" onClick={closeShortcutsHelp}>
            <FiX size={20} aria-hidden="true" />
          </button>
        </div>

        <dl className="tw:m-0 tw:flex tw:flex-col tw:gap-2.5">
          {SHORTCUTS.map(({ keys, description }) => (
            <div key={description} className="tw:flex tw:items-center tw:justify-between tw:gap-4">
              <dt className="tw:order-2 tw:flex tw:shrink-0 tw:gap-1">
                {keys.map((k) => (
                  <kbd key={k} className="tw:min-w-7 tw:rounded-md tw:border tw:border-solid tw:border-gray-300 tw:bg-gray-50 tw:px-2 tw:py-0.5 tw:text-center tw:font-sans tw:text-sm tw:text-gray-800 tw:shadow-none tw:dark:border-night-800 tw:dark:bg-night-950 tw:dark:text-gray-100">
                    {k}
                  </kbd>
                ))}
              </dt>
              <dd className="tw:order-1 tw:m-0 tw:text-sm tw:text-gray-700 tw:dark:text-gray-300">{description}</dd>
            </div>
          ))}
        </dl>

        <label className="tw:mt-5 tw:flex tw:cursor-pointer tw:items-start tw:gap-3 tw:rounded-xl tw:bg-gray-50 tw:p-3 tw:text-sm tw:dark:bg-night-950">
          <input
            type="checkbox"
            className="tw:mt-0.5 tw:size-4 tw:accent-brand-700 tw:dark:accent-accent-400"
            checked={enabled}
            onChange={(e) => setShortcutsEnabled(e.target.checked)}
          />
          <span>
            <span className="tw:block tw:font-semibold">Atajos de una tecla (N, /, M y ?)</span>
            <span className="tw:text-gray-600 tw:dark:text-gray-400">Desactívalos si usas control por voz o se te activan sin querer. Esta lista sigue disponible en el pie de página.</span>
          </span>
        </label>
      </div>
    </dialog>
  );
};

export default KeyboardShortcuts;
