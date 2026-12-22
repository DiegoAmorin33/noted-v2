import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import PropTypes from "prop-types";
import { AnimatePresence, motion } from "motion/react";
import { FiAlertCircle, FiCheck, FiX } from "react-icons/fi";
import { BACKEND_URL } from "../config";
import { getNotePalette } from "../lib/notePalette";
import { hasText, useDraft } from "../hooks/useDraft";
import { AutoGrowTextarea } from "../ui/AutoGrowTextarea";
import { Notice } from "../ui/Field";
import { duration, spring } from "../ui/motion";
import { btnGhost, btnPrimary, focusRing, iconBtn } from "../ui/styles";
import { toast } from "../ui/toast";
import { LoadingButton } from "../ui/LoadingButton";
import { SUBMIT_SHORTCUT, SUBMIT_SHORTCUT_ARIA, isSubmitShortcut } from "../lib/keys";
import { play } from "../lib/sound";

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
export const closeNewNote = () => setOpen(false);
const useIsOpen = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => isOpen
  );

// Evento que avisa al inicio de que hay una nota nueva, sin esperar al
// siguiente "polling". En "detail" van:
//   - note: la nota que devolvió la API,
//   - from: dónde estaba el papel del modal en pantalla (para el vuelo).
// El inicio (Home.jsx) la hace volar hasta su hueco; en otras páginas no hay
// nadie escuchando y el modal simplemente se cierra.
export const NOTE_CREATED_EVENT = "noted:note-created";

// Notas cortas, como un post-it de verdad. Son los mismos límites que comprueba
// la API (MAX_LEN en backend/api/routes.py) y la base de datos.
export const MAX_TITLE = 30;
export const MAX_CONTENT = 250;


// Campos sobre el papel: sin borde ni fondo, para que se escriba "encima del
// post-it". Al pasar el ratón o enfocar se aclara un poco el papel, y el
// anillo de foco sigue ahí para quien navega con teclado.
const paperField = `tw:block tw:w-full tw:rounded-md tw:border-0 tw:bg-transparent tw:px-2 tw:py-1 tw:text-inherit tw:placeholder:text-current tw:placeholder:opacity-70 tw:transition-colors tw:hover:bg-white/40 tw:focus:bg-white/55 tw:dark:hover:bg-black/10 tw:dark:focus:bg-black/20 ${focusRing}`;

// ---------- Contador de caracteres ----------
// Un anillo que se va llenando. Aparece a partir de la mitad del límite (antes
// no aporta nada y, casi vacío, parece un "cargando") y el número de
// caracteres restantes se muestra al pasar el 80 %, que es cuando importa. Para lectores de pantalla no anunciamos cada tecla (sería
// muy pesado): solo cuando se cruza un umbral.
const RADIUS = 9;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export const counterMessage = (count, max, label = "texto") => {
  if (count >= max) return `Has llegado al límite de ${max} caracteres del ${label}.`;
  if (count >= max * 0.9) return `Llevas más del 90 % de los caracteres permitidos del ${label}.`;
  if (count >= max * 0.8) return `Llevas más del 80 % de los caracteres permitidos del ${label}.`;
  return "";
};

const CharCounter = ({ count, max, label }) => {
  const ratio = Math.min(count / max, 1);
  const remaining = max - count;
  const tone =
    ratio >= 1
      ? "tw:text-red-700 tw:dark:text-red-300"
      : ratio >= 0.9
        ? "tw:text-amber-700 tw:dark:text-amber-300"
        : "";
  const live = (
    <span className="tw:sr-only" aria-live="polite">
      {counterMessage(count, max, label)}
    </span>
  );
  if (ratio < 0.5) return live;
  return (
    <div className={`tw:flex tw:items-center tw:gap-2 tw:text-sm tw:font-semibold ${tone}`} title={`${count} de ${max} caracteres del ${label}`}>
      {ratio >= 0.8 && <span aria-hidden="true">{remaining}</span>}
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" className="tw:-rotate-90">
        <circle cx="12" cy="12" r={RADIUS} fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2.5" />
        <circle
          cx="12"
          cy="12"
          r={RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - ratio)}
          className="tw:motion-safe:transition-[stroke-dashoffset] tw:motion-safe:duration-200"
        />
      </svg>
      {live}
    </div>
  );
};

CharCounter.propTypes = {
  count: PropTypes.number.isRequired,
  max: PropTypes.number.isRequired,
  label: PropTypes.string,
};

// Error debajo de su campo. El campo lo enlaza con aria-describedby, así el
// lector de pantalla lo lee al llegar el foco.
const FieldError = ({ id, children }) => (
  <p id={id} className="tw:mt-1 tw:mb-0 tw:flex tw:items-center tw:gap-1.5 tw:px-2 tw:text-sm tw:font-semibold tw:text-red-800 tw:dark:text-red-200">
    <FiAlertCircle aria-hidden="true" className="tw:shrink-0" />
    {children}
  </p>
);

FieldError.propTypes = {
  id: PropTypes.string.isRequired,
  children: PropTypes.node,
};

// Comprueba la nota antes de enviarla. Devuelve un objeto con un mensaje por
// campo que falla (vacío si todo está bien). El servidor vuelve a validarlo
// todo: esto es solo para avisar antes y mejor, no es la seguridad.
export const validateNote = ({ title, content, tag }) => {
  const errors = {};
  if (!title.trim()) errors.title = "Ponle un título a tu nota.";
  if (!content.trim()) errors.content = "Escribe algo en tu nota.";
  if (!tag) errors.tag = "Elige una etiqueta.";
  return errors;
};

// ---------- El modal ----------
// Escribir una nota es escribir en un post-it: el formulario ES la vista
// previa. El papel toma el color de la etiqueta elegida, el título va con la
// letra de los títulos de las notas y el texto crece mientras escribes.
//
// Usa <dialog> nativo con showModal(): el navegador se encarga de atrapar el
// foco dentro, cerrar con Escape, poner el fondo detrás y devolver el foco al
// botón que lo abrió.
export const NewNote = () => {
  const open = useIsOpen();
  const dialogRef = useRef(null);
  const formRef = useRef(null);
  const paperRef = useRef(null);
  const titleRef = useRef(null);
  const contentRef = useRef(null);
  const tagsRef = useRef(null);
  const [availableTags, setAvailableTags] = useState([]);
  const { draft, update, reset, restored, dismissRestored } = useDraft();
  const { title, content, tag: selectedTag, isAnonymous } = draft;
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  // Candado síncrono contra el doble envío: el estado "sending" tarda un
  // render en desactivar el botón; una ref cambia al instante.
  const sendingRef = useRef(false);
  // Para avisar "tu borrador queda guardado" al cerrar (pero no al publicar).
  const publishedRef = useRef(false);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const wasOpen = useRef(false);

  useEffect(() => {
    fetch(`${BACKEND_URL}/api/tags`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setAvailableTags(Array.isArray(data) ? data : []))
      .catch(() => setAvailableTags([]));
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      publishedRef.current = false;
      // Empezamos a escribir en el título (o en el texto, si ya hay título).
      (draftRef.current.title ? contentRef.current : titleRef.current)?.focus();
    }
    if (!open && dialog.open) dialog.close();
    if (!open && wasOpen.current) {
      setErrors({});
      setError("");
      if (!publishedRef.current && hasText(draftRef.current)) {
        toast.info("Guardamos tu borrador para cuando vuelvas.");
      }
    }
    wasOpen.current = open;
  }, [open]);

  const close = closeNewNote;

  const startOver = () => {
    reset();
    titleRef.current?.focus();
  };

  // Al escribir en un campo con error, el error desaparece.
  const change = (field, value) => {
    // Sonido de escribir: un toque de papel al añadir letras, otro más grave
    // al borrarlas y un "toc" al llegar justo al máximo. Comparamos con lo
    // que había antes.
    const before = (field === "title" ? title : content).length;
    const max = field === "title" ? MAX_TITLE : MAX_CONTENT;
    if (value.length >= max && before < max) play("limit");
    else if (value.length > before) play("type");
    else if (value.length < before) play("erase");
    update({ [field]: value });
    if (restored) dismissRestored();
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const publishNote = async (event) => {
    event.preventDefault();
    setError("");
    const token = localStorage.getItem("token");
    if (!token) {
      setError("Debes iniciar sesión para publicar notas.");
      return;
    }
    const found = validateNote({ title, content, tag: selectedTag });
    setErrors(found);
    if (found.title) return titleRef.current?.focus();
    if (found.content) return contentRef.current?.focus();
    if (found.tag) return tagsRef.current?.querySelector("button")?.focus();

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
        const created = await response.json().catch(() => null);
        publishedRef.current = true;
        toast.success("¡Nota publicada!");
        // Medimos el papel antes de cerrar: es el punto de partida del vuelo.
        const rect = paperRef.current?.getBoundingClientRect();
        const from = rect ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height } : null;
        // Sonido: el papel se despega al salir del modal...
        play("peel");
        // ...y hace "ploc" al pegarse. Si el inicio está abierto, se encarga él
        // (lo suena al final del vuelo) y lo indica con preventDefault(). En
        // otra página no hay vuelo: suena justo después.
        const event = new CustomEvent(NOTE_CREATED_EVENT, { detail: { note: created, from }, cancelable: true });
        window.dispatchEvent(event);
        if (!event.defaultPrevented) play("stick", { delayMs: 200 });
        reset();
        close();
      } else {
        const data = await response.json().catch(() => ({}));
        setError(data.msg || "No se pudo publicar la nota.");
      }
    } catch {
      setError("No hay conexión. Inténtalo de nuevo. Tu nota sigue guardada como borrador.");
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  // Ctrl+Enter (Cmd+Enter en Mac) publica desde cualquier campo.
  // requestSubmit() envía el formulario como si se pulsara "Publicar"
  // (con su evento submit), a diferencia de submit(), que se lo salta.
  const onKeyDown = (e) => {
    if (isSubmitShortcut(e)) {
      e.preventDefault();
      formRef.current?.requestSubmit();
    }
  };

  // El color del papel sale de la etiqueta elegida (gris si aún no hay).
  const tagObject = availableTags.find((t) => t.name === selectedTag);
  const palette = getNotePalette(selectedTag ? [tagObject || { name: selectedTag }] : null);

  return (
    <dialog
      ref={dialogRef}
      onClose={close}
      aria-labelledby="new-note-heading"
      // Móvil: hoja pegada abajo a todo el ancho (el teclado no la tapa).
      // Desde sm: centrada, como un post-it sobre la mesa.
      className="ui-v2 tw:mx-0 tw:mt-auto tw:mb-0 tw:w-full tw:max-w-full tw:overflow-visible tw:border-0 tw:bg-transparent tw:p-0 tw:font-sans tw:backdrop:bg-black/50 tw:sm:m-auto tw:sm:w-[min(36rem,calc(100vw-2rem))]"
    >
      <AnimatePresence>
        {open && (
          <motion.div
            ref={paperRef}
            // Entra girado como un post-it que se coloca y se endereza para
            // escribir cómodo. Con "reducir movimiento", solo el fundido.
            initial={{ opacity: 0, y: 32, rotate: -3, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, rotate: 0, scale: 1, transition: spring.soft }}
            exit={{ opacity: 0, transition: { duration: duration.fast } }}
            className={`tw:relative tw:rounded-t-2xl tw:shadow-2xl tw:transition-colors tw:duration-300 tw:sm:rounded-note tw:dark:shadow-black/50 ${palette.paper} ${palette.ink}`}
          >
            {/* Cinta adhesiva: puro adorno, oculta para lectores de pantalla */}
            <span
              aria-hidden="true"
              className="tw:pointer-events-none tw:absolute tw:-top-3 tw:left-1/2 tw:h-6 tw:w-24 tw:-translate-x-1/2 tw:-rotate-2 tw:rounded-sm tw:bg-white/60 tw:shadow-sm tw:dark:bg-white/20"
            />

            <form
              ref={formRef}
              onSubmit={publishNote}
              onKeyDown={onKeyDown}
              noValidate
              className="tw:max-h-[92dvh] tw:overflow-y-auto tw:p-5 tw:pt-6 tw:sm:max-h-[calc(100dvh-3rem)] tw:sm:p-7"
            >
              <div className="tw:mb-3 tw:flex tw:items-center tw:justify-between tw:gap-3">
                <h2 id="new-note-heading" className="tw:m-0 tw:px-2 tw:text-sm tw:font-semibold tw:tracking-wide tw:uppercase tw:opacity-80">
                  Nueva nota
                </h2>
                <button type="button" onClick={close} aria-label="Cerrar" className={iconBtn}>
                  <FiX size={20} aria-hidden="true" />
                </button>
              </div>

              <AnimatePresence initial={false}>
                {restored && (
                  <motion.div
                    role="status"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="tw:mb-3 tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2 tw:rounded-lg tw:bg-white/55 tw:py-1.5 tw:pr-1.5 tw:pl-3 tw:text-sm tw:dark:bg-black/20"
                  >
                    <span>Recuperamos tu borrador.</span>
                    <button
                      type="button"
                      onClick={startOver}
                      className={`tw:min-h-9 tw:rounded-full tw:border-0 tw:bg-transparent tw:px-3 tw:text-sm tw:font-semibold tw:text-current tw:underline tw:cursor-pointer tw:hover:bg-black/5 tw:dark:hover:bg-white/10 ${focusRing}`}
                    >
                      Empezar de cero
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              {error && <Notice>{error}</Notice>}

              <label htmlFor="new-note-title-input" className="tw:sr-only">Título</label>
              <input
                ref={titleRef}
                id="new-note-title-input"
                className={`${paperField} tw:font-display tw:text-2xl tw:font-bold tw:leading-tight tw:sm:text-3xl`}
                maxLength={MAX_TITLE}
                value={title}
                onChange={(e) => change("title", e.target.value)}
                placeholder="Título"
                autoComplete="off"
                aria-invalid={Boolean(errors.title)}
                aria-describedby={errors.title ? "new-note-title-error" : undefined}
              />
              <div className="tw:flex tw:min-h-6 tw:items-center tw:justify-between tw:gap-2 tw:px-2">
                {errors.title ? <FieldError id="new-note-title-error">{errors.title}</FieldError> : <span />}
                <CharCounter count={title.length} max={MAX_TITLE} label="título" />
              </div>

              <label htmlFor="new-note-content" className="tw:sr-only">Tu nota</label>
              <AutoGrowTextarea
                ref={contentRef}
                id="new-note-content"
                className={`${paperField} tw:mt-1 tw:min-h-28 tw:text-lg tw:leading-relaxed`}
                maxLength={MAX_CONTENT}
                value={content}
                onChange={(e) => change("content", e.target.value)}
                placeholder="¿Qué quieres compartir?"
                aria-invalid={Boolean(errors.content)}
                aria-describedby={errors.content ? "new-note-content-error" : undefined}
              />
              {errors.content && <FieldError id="new-note-content-error">{errors.content}</FieldError>}

              <div className="tw:mt-2 tw:mb-4 tw:flex tw:min-h-6 tw:justify-end tw:px-2">
                <CharCounter count={content.length} max={MAX_CONTENT} label="texto" />
              </div>

              <fieldset
                className="tw:m-0 tw:mb-4 tw:border-0 tw:p-0"
                aria-invalid={Boolean(errors.tag)}
                aria-describedby={errors.tag ? "new-note-tag-error" : undefined}
              >
                <legend className="tw:mb-2 tw:px-2 tw:text-sm tw:font-semibold">Etiqueta</legend>
                <div ref={tagsRef} className="tw:flex tw:flex-wrap tw:gap-2 tw:px-1">
                  {availableTags.map((tag) => {
                    const tagPalette = getNotePalette([tag]);
                    const active = selectedTag === tag.name;
                    return (
                      <motion.button
                        key={tag.tag_id}
                        type="button"
                        aria-pressed={active}
                        whileTap={{ scale: 0.92 }}
                        transition={spring.snappy}
                        onClick={() => change("tag", active ? null : tag.name)}
                        className={`tw:inline-flex tw:min-h-10 tw:items-center tw:gap-1.5 tw:rounded-full tw:border-2 tw:border-solid tw:px-4 tw:text-sm tw:font-semibold tw:cursor-pointer tw:shadow-sm ${tagPalette.chip} ${
                          active ? "tw:border-current" : "tw:border-transparent"
                        } ${focusRing}`}
                      >
                        {active && <FiCheck aria-hidden="true" />}
                        {tag.name}
                      </motion.button>
                    );
                  })}
                </div>
                {errors.tag && <FieldError id="new-note-tag-error">{errors.tag}</FieldError>}
              </fieldset>

              <fieldset className="tw:m-0 tw:mb-6 tw:border-0 tw:p-0">
                <legend className="tw:mb-2 tw:px-2 tw:text-sm tw:font-semibold">¿Quién la firma?</legend>
                <div className="tw:ml-1 tw:inline-flex tw:rounded-full tw:bg-black/5 tw:p-1 tw:dark:bg-white/10">
                  {[
                    { value: true, label: "Anónimo" },
                    { value: false, label: "Con mi nombre" },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      aria-pressed={isAnonymous === opt.value}
                      onClick={() => change("isAnonymous", opt.value)}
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

              <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-end tw:gap-2">
                {/* El atajo solo se anuncia donde hay teclado físico probable */}
                <p className="tw:m-0 tw:mr-auto tw:hidden tw:px-2 tw:text-xs tw:opacity-80 tw:sm:block">
                  <kbd className="tw:rounded tw:bg-black/10 tw:text-current tw:shadow-none tw:px-1.5 tw:py-0.5 tw:font-sans tw:dark:bg-white/15">{SUBMIT_SHORTCUT}</kbd> para publicar
                </p>
                <button type="button" onClick={close} className={btnGhost}>
                  Cancelar
                </button>
                <LoadingButton type="submit" className={btnPrimary} loading={sending} loadingText="Publicando…" aria-keyshortcuts={SUBMIT_SHORTCUT_ARIA}>
                  Publicar
                </LoadingButton>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </dialog>
  );
};

export default NewNote;
