import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Link, useViewTransitionState } from "react-router-dom";
import { motion, useAnimate } from "motion/react";
import { FiMessageSquare, FiStar, FiThumbsDown, FiThumbsUp, FiTrash2 } from "react-icons/fi";
import ConfirmButton from "../ui/ConfirmButton";
import { VoteButton } from "../ui/VoteButton";
import { getNotePalette, getTagName } from "../lib/notePalette";
import { formatExact, formatRelative } from "../lib/dates";
import { profilePath } from "../lib/usernames";
import { Highlight } from "../ui/Highlight";
import { play } from "../lib/sound";
import { noteTransitionName } from "../lib/viewTransition";
import { getTapeStyle } from "../lib/tape";
import { popCorners, rollTape } from "../lib/tapeAnimation";

// Un post-it. Colores por etiqueta (claro y noche) en lib/notePalette.js.
//
// Animaciones (Motion):
// - variants "hidden"/"shown": la entrada la coordina la lista del inicio,
//   que hace aparecer las notas una tras otra.
// - layout: al reordenar o filtrar, la nota se desliza a su nuevo sitio.
// - whileHover / whileTap: se levanta al pasar el ratón y se hunde al pulsar.
// Con "reducir movimiento" activado, MotionConfig (main.jsx) quita los
// desplazamientos y deja solo los fundidos.

export const noteCardVariants = {
  hidden: { opacity: 0, y: 16 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.2, 0.8, 0.2, 1] } },
  exit: { opacity: 0, scale: 0.95, transition: { duration: 0.15 } },
  // Nota recién llegada: aparece como una burbuja que "brota" (escala desde
  // pequeña con un muelle) y las demás se apartan gracias a "layout".
  bubble: { opacity: 0, scale: 0.2 },
  popped: { opacity: 1, scale: 1, transition: { type: "spring", stiffness: 260, damping: 18 } },
  // Notas de "Cargar más": la lista ya hizo su cascada al principio, así que
  // cada una lleva su propio retraso según su puesto en la tanda nueva (como
  // mucho 12 pasos, para que la última no tarde demasiado).
  more: (i) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.35, ease: [0.2, 0.8, 0.2, 1], delay: Math.min(i, 12) * 0.03 },
  }),
};

// Al borrarla: el papel se arruga hasta hacerse una bola y cae.
// - clipPath recorta la tarjeta con un polígono de 12 puntos. Empieza
//   siendo el rectángulo entero; luego los puntos se meten hacia dentro de
//   forma irregular (bordes arrugados) y al final forman una bola pequeña.
//   Motion puede animar entre polígonos porque todos tienen los mismos 12
//   puntos: interpola número a número.
// - filter oscurece un poco el papel, como las sombras de los pliegues.
// - Al final la bola gira y cae.
// Los arrays son fotogramas clave: se pasa por cada valor en orden.
const FLAT = "polygon(0% 0%, 25% 0%, 50% 0%, 75% 0%, 100% 0%, 100% 33%, 100% 66%, 100% 100%, 66% 100%, 33% 100%, 0% 100%, 0% 50%)";
const BALL = "polygon(34% 33%, 44% 28%, 52% 33%, 61% 28%, 68% 37%, 63% 46%, 69% 57%, 61% 66%, 52% 62%, 44% 68%, 35% 61%, 39% 49%)";
const CRUMPLE = {
  clipPath: [
    FLAT,
    "polygon(6% 5%, 27% 11%, 51% 2%, 72% 12%, 95% 6%, 88% 33%, 97% 63%, 90% 93%, 63% 85%, 35% 97%, 8% 90%, 14% 52%)",
    "polygon(22% 20%, 38% 14%, 53% 22%, 67% 12%, 80% 26%, 72% 42%, 84% 60%, 70% 78%, 55% 70%, 40% 82%, 24% 70%, 30% 48%)",
    BALL,
    BALL,
  ],
  filter: ["brightness(1)", "brightness(0.93)", "brightness(0.86)", "brightness(0.82)", "brightness(0.82)"],
  rotate: [0, -3, 6, 14, 70],
  y: [0, 0, 0, 0, 90],
  opacity: [1, 1, 1, 1, 0],
};
const CRUMPLE_TIMING = { duration: 0.8, times: [0, 0.22, 0.45, 0.62, 1], ease: "easeInOut" };
// Si la API no deja borrar, el papel se "desarruga" y vuelve a su sitio.
const UNCRUMPLE = { clipPath: FLAT, filter: "brightness(1)", rotate: 0, y: 0, opacity: 1 };

// Leve giro de cada post-it, siempre el mismo para la misma nota.
const TILTS = [-0.9, 0.6, -0.5, 0.8, -0.7, 0.5];

const focusRing =
  "tw:outline-none tw:focus-visible:ring-2 tw:focus-visible:ring-brand-500 tw:dark:focus-visible:ring-accent-400";

// Botón de acción pequeño (favorito). "active" lo resalta.
// Los votos usan ui/VoteButton, el mismo botón que el detalle y los comentarios.
const ActionButton = ({ active, label, onClick, children }) => (
  <motion.button
    type="button"
    onClick={onClick}
    aria-label={label}
    aria-pressed={active}
    title={label}
    whileTap={{ scale: 0.85 }}
    className={`tw:inline-flex tw:min-h-11 tw:min-w-11 tw:items-center tw:justify-center tw:gap-1.5 tw:rounded-full tw:border-0 tw:px-2 tw:text-sm tw:font-semibold tw:cursor-pointer ${focusRing} ${
      active
        ? "tw:bg-white/80 tw:text-brand-700 tw:dark:bg-white/15 tw:dark:text-white"
        : "tw:bg-transparent tw:text-current tw:opacity-80 tw:hover:opacity-100 tw:hover:bg-white/50 tw:dark:hover:bg-white/10"
    }`}
  >
    {children}
  </motion.button>
);

ActionButton.propTypes = {
  active: PropTypes.bool,
  label: PropTypes.string.isRequired,
  onClick: PropTypes.func,
  children: PropTypes.node,
};

// forwardRef: AnimatePresence (modo "popLayout") necesita medir cada nota con
// una ref para sacarla del flujo mientras se anima su salida. En React 18 un
// componente función solo recibe refs si se envuelve en forwardRef.
export const NoteCard = React.forwardRef(function NoteCard(
  { note, index = 0, highlight = "", userVote = 0, isFavorite = false, isNew = false, landing = false, moreIndex, onVote, onToggleFavorite, onDelete },
  ref
) {
  const id = note.note_id ?? note.id;
  const palette = getNotePalette(note.tags);
  const tagName = getTagName(note.tags?.[0]);
  const date = note.created_at || note.date;
  // La API devuelve el autor en "user_info" (null si la nota es anónima).
  const authorData = note.user_info || note.user;
  const author =
    authorData && !note.is_anonymous
      ? authorData.username ||
        (authorData.first_name && authorData.last_name ? `${authorData.first_name} ${authorData.last_name}` : "Usuario")
      : "Anónimo";
  const authorUsername = !note.is_anonymous && authorData?.username ? authorData.username : null;
  const tilt = TILTS[Number(id) % TILTS.length] || TILTS[index % TILTS.length];
  const detailPath = `/noteDetail/${id}`;
  // true mientras dura la transición entre esta tarjeta y su detalle (en los
  // dos sentidos). Solo entonces le damos nombre de transición: el nombre
  // tiene que ser único en la página, y en el tablero hay muchas tarjetas.
  const morphing = useViewTransitionState(detailPath);
  // paper: la tarjeta (<article>). animate() la arruga al borrarla y pega la cinta.
  const [paper, animate] = useAnimate();

  // ---------- La cinta ----------
  // Cada nota lleva una tira arriba o dos en las esquinas (lib/tape.js).
  // En una nota recién publicada, primero aparece la nota y después se pega
  // la cinta: la tira la pone un rollo que rueda; las esquinas entran con
  // un "pop". "landing" es true mientras la nota vuela desde el modal;
  // isNew son las notas que entran con el "pop" de burbuja (sin vuelo).
  const tape = getTapeStyle(id);
  const stripRef = useRef(null);
  const cornerRefs = [useRef(null), useRef(null)];
  const rollRef = useRef(null);
  const flew = useRef(landing);
  const taped = useRef(false);
  // El rollo solo existe en la página mientras anima.
  const [taping, setTaping] = useState(false);

  // useLayoutEffect (y no useEffect) para esconder la cinta antes de que el
  // navegador pinte: si no, se vería un instante en su sitio y luego saltaría.
  useLayoutEffect(() => {
    if (landing) {
      flew.current = true;
      return;
    }
    if (taped.current || !(flew.current || isNew)) return;
    taped.current = true;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    [stripRef, ...cornerRefs].forEach((r) => r.current && (r.current.style.opacity = "0"));
    setTaping(true);
    // cornerRefs es un array nuevo en cada render, pero sus refs no cambian.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [landing, isNew]);

  // Ya con el rollo en la página, lanzamos la animación. Si la nota entró
  // con el pop de burbuja, esperamos a que termine.
  useEffect(() => {
    if (!taping) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const note = paper.current;
      if (!note) return;
      try {
        if (tape.kind === "strip") await rollTape(animate, { note, strip: stripRef.current, roll: rollRef.current });
        else await popCorners(animate, { note, corners: cornerRefs.map((r) => r.current) });
      } finally {
        if (!cancelled) setTaping(false);
      }
    }, flew.current ? 80 : 450);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taping]);

  return (
    <motion.li
      ref={ref}
      layout
      variants={noteCardVariants}
      // Las notas nuevas no esperan a la lista: se animan solas como burbuja.
      initial={isNew ? "bubble" : moreIndex != null ? "hidden" : undefined}
      animate={isNew ? "popped" : moreIndex != null ? "more" : undefined}
      custom={moreIndex}
      exit="exit"
      // data-note-id: el post-it que vuela desde el modal busca aquí su destino.
      data-note-id={id}
      className="tw:list-none"
      style={{ rotate: tilt }}
      whileHover={{ y: -4, rotate: 0, transition: { duration: 0.2 } }}
    >
      {/* landing: la nota recién publicada está "en el aire" (FlyingNote).
          Ocupa su hueco pero no se ve hasta que aterriza la copia. */}
      <article
        ref={paper}
        style={morphing ? { viewTransitionName: noteTransitionName(id) } : undefined}
        className={`ui-v2 ${landing ? "tw:invisible" : ""} tw:relative tw:flex tw:h-full tw:min-h-56 tw:flex-col tw:gap-2.5 tw:rounded-note tw:p-4 tw:font-sans tw:shadow-sm tw:transition-shadow tw:hover:shadow-xl tw:dark:shadow-black/40 ${palette.paper} ${palette.ink}`}
      >
        {/* Cinta washi: solo decora (aria-hidden, sin eventos de ratón). El
            color sale de la paleta de la nota y el estampado del id. */}
        {tape.kind === "strip" ? (
          <span ref={stripRef} aria-hidden="true" data-color={palette.tape} className={`tape tape-strip tape-${tape.pattern}`} />
        ) : (
          <>
            <span ref={cornerRefs[0]} aria-hidden="true" data-color={palette.tape} className={`tape tape-corner tape-corner-left tape-${tape.pattern}`} />
            <span ref={cornerRefs[1]} aria-hidden="true" data-color={palette.tape} className={`tape tape-corner tape-corner-right tape-${tape.secondPattern}`} />
          </>
        )}
        {taping && tape.kind === "strip" && (
          <span ref={rollRef} aria-hidden="true" data-color={palette.tape} style={{ opacity: 0 }} className={`tape-roll tape-${tape.pattern}`} />
        )}
        <div className="tw:flex tw:items-center tw:justify-between tw:gap-2">
          {/* truncate: una etiqueta larga ("Relaciones amorosas") se corta con
              "…" en vez de partirse en dos líneas; title enseña el nombre entero. */}
          <span title={tagName || undefined} className={`tw:min-w-0 tw:truncate tw:rounded-full tw:px-2.5 tw:py-1 tw:text-xs tw:font-semibold tw:tracking-wide ${palette.chip}`}>
            {tagName || "Sin etiqueta"}
          </span>
          <ActionButton
            active={isFavorite}
            label={isFavorite ? "Quitar de favoritos" : "Guardar en favoritos"}
            onClick={() => onToggleFavorite?.(note)}
          >
            {/* El icono hace un pequeño "pop" cuando se marca */}
            <motion.span
              key={isFavorite ? "on" : "off"}
              initial={isFavorite ? { scale: 0.6 } : false}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 500, damping: 15 }}
              className="tw:flex"
              aria-hidden="true"
            >
              <FiStar size={18} className={isFavorite ? "tw:fill-amber-400 tw:text-amber-500" : ""} />
            </motion.span>
          </ActionButton>
        </div>

        <h2 className="tw:m-0 tw:line-clamp-2 tw:font-display tw:text-lg tw:font-bold tw:leading-tight">
          {/* state={{ note }}: el detalle recibe la nota que ya tenemos y
              la pinta al instante (luego la refresca con la API). Sin esto
              mostraría primero el esqueleto de carga y la transición no
              tendría a dónde ir.
              viewTransition: React Router hace la navegación dentro de
              document.startViewTransition(), y el navegador anima el post-it
              desde la tarjeta hasta el detalle. Donde no hay soporte, la
              página cambia sin animación, como antes. */}
          <Link
            to={detailPath}
            state={{ note }}
            viewTransition
            onClick={() => play("flip")}
            className={`tw:rounded tw:text-inherit tw:no-underline tw:hover:underline ${focusRing}`}
          >
            {note.title ? <Highlight text={note.title} query={highlight} /> : "Sin título"}
          </Link>
        </h2>

        <p className="tw:m-0 tw:line-clamp-4 tw:text-sm tw:leading-relaxed tw:opacity-90">
          <Highlight text={note.content} query={highlight} />
        </p>

        <div className="tw:mt-auto tw:flex tw:flex-col tw:gap-1 tw:pt-1">
          <span className="tw:truncate tw:text-[13px] tw:opacity-85" title={formatExact(date)}>
            {/* Solo las notas con autor visible enlazan a un perfil: una nota
                anónima no lleva a ningún sitio (el servidor ya manda user_info
                en null, así que tampoco se puede averiguar el autor). */}
            {authorUsername ? (
              <Link
                to={profilePath(authorUsername)}
                className={`tw:rounded tw:font-semibold tw:text-inherit tw:no-underline tw:hover:underline ${focusRing}`}
              >
                @{authorUsername}
              </Link>
            ) : (
              author
            )}{" "}
            · <time dateTime={date}>{formatRelative(date)}</time>
          </span>
          <div className="tw:-ml-2 tw:flex tw:flex-wrap tw:items-center">
            <VoteButton active={userVote === 1} tone="up" label="Me gusta" count={note.positive_votes || 0} onClick={() => onVote?.(id, 1)}>
              <FiThumbsUp size={17} />
            </VoteButton>
            <VoteButton active={userVote === -1} tone="down" label="No me gusta" count={note.negative_votes || 0} onClick={() => onVote?.(id, -1)}>
              <FiThumbsDown size={17} />
            </VoteButton>
            <Link
              to={detailPath}
              state={{ note }}
              viewTransition
              onClick={() => play("flip")}
              aria-label={`Comentarios (${note.comments_count || 0})`}
              className={`tw:inline-flex tw:min-h-11 tw:items-center tw:gap-1.5 tw:rounded-full tw:px-2 tw:text-sm tw:font-semibold tw:text-current tw:no-underline tw:opacity-80 tw:hover:opacity-100 ${focusRing}`}
            >
              <FiMessageSquare size={17} aria-hidden="true" />
              <span>{note.comments_count || 0}</span>
            </Link>
            {/* Papelera: solo en tus notas (is_owner lo calcula la API con tu
                token). Pide confirmación en la misma tarjeta antes de borrar. */}
            {note.is_owner && onDelete && (
              <div className="tw:ml-auto">
                <ConfirmButton
                  question="¿Borrar?"
                  confirmLabel="Sí"
                  cancelLabel="No"
                  onConfirm={async () => {
                    // Primero el papel se arruga (con su sonido) y DESPUÉS se
                    // pide el borrado: si la lista quitara la tarjeta antes,
                    // la animación se cortaría a medias.
                    // Con "reducir movimiento" no hay animación, solo el sonido.
                    play("crumple");
                    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
                    if (!reduce && paper.current) await animate(paper.current, CRUMPLE, CRUMPLE_TIMING);
                    const deleted = await onDelete(note);
                    if (deleted === false && !reduce && paper.current) {
                      animate(paper.current, UNCRUMPLE, { duration: 0.3 });
                    }
                  }}
                  label="Eliminar nota"
                  className={`tw:inline-flex tw:size-11 tw:items-center tw:justify-center tw:rounded-full tw:border-0 tw:bg-transparent tw:text-current tw:opacity-80 tw:cursor-pointer tw:hover:opacity-100 tw:hover:bg-white/50 tw:dark:hover:bg-white/10 ${focusRing}`}
                >
                  <FiTrash2 size={17} aria-hidden="true" />
                </ConfirmButton>
              </div>
            )}
          </div>
        </div>
      </article>
    </motion.li>
  );
});

NoteCard.propTypes = {
  note: PropTypes.object.isRequired,
  index: PropTypes.number,
  // Puesto dentro de la tanda de "Cargar más" (si es de esa tanda).
  moreIndex: PropTypes.number,
  userVote: PropTypes.number,
  isFavorite: PropTypes.bool,
  isNew: PropTypes.bool,
  landing: PropTypes.bool,
  // Texto buscado en el tablero: se resalta en el título y el contenido.
  highlight: PropTypes.string,
  onVote: PropTypes.func,
  onToggleFavorite: PropTypes.func,
  onDelete: PropTypes.func,
};

export default NoteCard;
