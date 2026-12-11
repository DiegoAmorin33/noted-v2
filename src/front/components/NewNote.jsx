import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import { FiX } from "react-icons/fi";
import { BACKEND_URL } from "../config";
import { getNotePalette } from "../lib/notePalette";
import { Notice } from "../ui/Field";
import { btnGhost, btnPrimary, focusRing, iconBtn, inputClass, labelClass, textareaClass } from "../ui/styles";
import { toast } from "../ui/toast";

// ---------- Abrir y cerrar desde cualquier parte ----------
// Un pequeño "store" (como el del tema): el botón de la barra llama a
// openNewNote() y el modal, que está montado una sola vez, se entera.
let isOpen = false;
const listeners = new Set();
const setOpen = (value) => {
  isOpen = value;
  listeners.forEach((l) => l());
};
export const openNewNote = () => setOpen(true);
const useIsOpen = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => isOpen
  );

// Evento que avisa al inicio de que hay una nota nueva (para mostrarla ya
// como burbuja, sin esperar al siguiente "polling").
export const NOTE_CREATED_EVENT = "noted:note-created";

const MAX_TITLE = 100;
const MAX_CONTENT = 5000;

// Modal para publicar una nota.
//
// Usa <dialog> nativo con showModal(): el navegador ya se encarga de lo
// difícil (atrapar el foco dentro, cerrar con Escape, poner el fondo detrás
// y devolver el foco al botón que lo abrió). Antes era un modal de Bootstrap.
export const NewNote = () => {
  const open = useIsOpen();
  const dialogRef = useRef(null);
  const [availableTags, setAvailableTags] = useState([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selectedTag, setSelectedTag] = useState(null);
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  // Candado síncrono contra el doble envío: el estado "sending" tarda un
  // render en desactivar el botón; una ref cambia al instante.
  const sendingRef = useRef(false);

  useEffect(() => {
    fetch(`${BACKEND_URL}/api/tags`)
      .then((r) => (r.ok ? r.json() : []))
      .then(setAvailableTags)
      .catch(() => setAvailableTags([]));
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const reset = () => {
    setTitle("");
    setContent("");
    setSelectedTag(null);
    setError("");
  };

  const close = () => setOpen(false);

  const publishNote = async (event) => {
    event.preventDefault();
    setError("");
    const token = localStorage.getItem("token");
    if (!token) {
      setError("Debes iniciar sesión para publicar notas.");
      return;
    }
    if (!title.trim() || !content.trim()) {
      setError("Escribe un título y un texto para tu nota.");
      return;
    }
    if (!selectedTag) {
      setError("Elige una etiqueta para tu nota.");
      return;
    }

    if (sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ title, content, tags: [selectedTag], is_anonymous: isAnonymous }),
      });
      if (response.ok) {
        toast.success("¡Nota publicada!");
        window.dispatchEvent(new CustomEvent(NOTE_CREATED_EVENT));
        reset();
        close();
      } else {
        const data = await response.json().catch(() => ({}));
        setError(data.msg || "No se pudo publicar la nota.");
      }
    } catch {
      setError("No hay conexión. Inténtalo de nuevo.");
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={close}
      aria-labelledby="new-note-title"
      className="ui-v2 tw:m-auto tw:w-[min(36rem,calc(100vw-2rem))] tw:rounded-2xl tw:border-0 tw:bg-transparent tw:p-0 tw:font-sans tw:backdrop:bg-black/50"
    >
      <AnimatePresence>
        {open && (
          <motion.form
            onSubmit={publishNote}
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className={`tw:rounded-2xl tw:p-6 tw:text-gray-900 tw:shadow-xl tw:transition-colors tw:dark:text-gray-100 ${
              selectedTag ? getNotePalette([{ name: selectedTag }]).paper : "tw:bg-white tw:dark:bg-night-900"
            }`}
          >
            <div className="tw:mb-4 tw:flex tw:items-start tw:justify-between tw:gap-3">
              <h2 id="new-note-title" className="tw:m-0 tw:font-display tw:text-2xl tw:font-bold">
                ¿Qué quieres compartir?
              </h2>
              <button type="button" onClick={close} aria-label="Cerrar" className={iconBtn}>
                <FiX size={20} aria-hidden="true" />
              </button>
            </div>

            {error && <Notice>{error}</Notice>}

            <label htmlFor="new-note-title-input" className={labelClass}>Título</label>
            <input
              id="new-note-title-input"
              className={`${inputClass} tw:mb-4`}
              maxLength={MAX_TITLE}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Un título corto y claro"
            />

            <label htmlFor="new-note-content" className={labelClass}>Tu nota</label>
            <textarea
              id="new-note-content"
              className={`${textareaClass} tw:min-h-32 tw:resize-y`}
              maxLength={MAX_CONTENT}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Escribe aquí…"
            />
            <p className="tw:mt-1 tw:mb-4 tw:text-right tw:text-xs tw:text-gray-600 tw:dark:text-gray-400">
              {content.length}/{MAX_CONTENT}
            </p>

            <fieldset className="tw:m-0 tw:mb-4 tw:border-0 tw:p-0">
              <legend className={labelClass}>Etiqueta</legend>
              <div className="tw:flex tw:flex-wrap tw:gap-2">
                {availableTags.map((tag) => {
                  const palette = getNotePalette([tag]);
                  const active = selectedTag === tag.name;
                  return (
                    <button
                      key={tag.tag_id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedTag(active ? null : tag.name)}
                      className={`tw:min-h-10 tw:rounded-full tw:border-2 tw:border-solid tw:px-4 tw:text-sm tw:font-semibold tw:cursor-pointer ${palette.chip} ${
                        active ? "tw:border-current" : "tw:border-transparent"
                      } ${focusRing}`}
                    >
                      {tag.name}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="tw:m-0 tw:mb-6 tw:border-0 tw:p-0">
              <legend className={labelClass}>¿Quién la firma?</legend>
              <div className="tw:inline-flex tw:rounded-full tw:bg-black/5 tw:p-1 tw:dark:bg-white/10">
                {[
                  { value: true, label: "Anónimo" },
                  { value: false, label: "Con mi nombre" },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    aria-pressed={isAnonymous === opt.value}
                    onClick={() => setIsAnonymous(opt.value)}
                    className={`tw:min-h-10 tw:rounded-full tw:border-0 tw:px-4 tw:text-sm tw:font-semibold tw:cursor-pointer ${focusRing} ${
                      isAnonymous === opt.value
                        ? "tw:bg-brand-700 tw:text-white tw:dark:bg-accent-400 tw:dark:text-gray-900"
                        : "tw:bg-transparent tw:text-current"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="tw:flex tw:justify-end tw:gap-2">
              <button type="button" onClick={close} className={btnGhost}>Cancelar</button>
              <button type="submit" className={btnPrimary} disabled={sending}>
                {sending ? "Publicando…" : "Publicar"}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </dialog>
  );
};

export default NewNote;
