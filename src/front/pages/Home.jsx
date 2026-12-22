import React, { useState, useEffect, useRef } from "react";
import PropTypes from "prop-types";
import { useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, stagger } from "motion/react";
import { FiAlertCircle, FiArrowUp, FiRefreshCw, FiSearch, FiX } from "react-icons/fi";
import { useNewNotes } from "../hooks/useNewNotes";
import { useFeedView } from "../hooks/useFeedView";
import { readFeed, saveFeed } from "../lib/feedCache";
import { SEARCH_INPUT_ID, useShortcutsEnabled } from "../lib/shortcuts";
import { usePullToRefresh } from "../hooks/usePullToRefresh";
import NoteCard from "../components/NoteCard";
import GuestWelcome from "../components/GuestWelcome";
import TagFilter from "../components/TagFilter";
import { countTags, matchesTag } from "../lib/tagFilter";
import { noteMatches } from "../lib/search";
import FlyingNote from "../components/FlyingNote";
import { play } from "../lib/sound";
import { NOTE_CREATED_EVENT } from "../components/NewNote";
import { toast } from "../ui/toast";
import { EmptyState } from "../ui/EmptyState";
import { SegmentedControl } from "../ui/SegmentedControl";
import { GUEST_MESSAGE, isGuest } from "../lib/guest";
import { applyVote, postVote } from "../lib/vote";
import { AnimatedNumber } from "../ui/AnimatedNumber";
import { spring } from "../ui/motion";
import { deleteNote, insertCreatedNote } from "../lib/notes";
import { toggleFavorite as toggleFavoriteNote } from "../lib/favorites";
import { BACKEND_URL } from "../config";
import useGlobalReducer from "../hooks/useGlobalReducer";
import "../Home.css";

export const Home = () => {
  const { store, actions } = useGlobalReducer();

  // Si vienes de otra página, el tablero arranca con la copia que dejaste
  // (lib/feedCache.js) en vez de vacío y cargando.
  const [cached] = useState(readFeed);
  const [notes, setNotes] = useState(() => cached?.notes ?? []);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState(null);
  const [userVotes, setUserVotes] = useState(() => cached?.userVotes ?? {});
  // Orden, búsqueda y etiqueta vienen de la URL (?orden=voted&q=pan&etiqueta=deportes):
  // ver useFeedView.
  const { sort: sortOption, query: activeSearchTerm, tag: activeTag, setView } = useFeedView();
  const [searchTerm, setSearchTerm] = useState(activeSearchTerm);
  const shortcutsOn = useShortcutsEnabled();
  const searchRef = useRef(null);
  // Atajo "/" desde otra página: KeyboardShortcuts nos trae aquí con
  // state.focusSearch y ponemos el foco en el buscador.
  const { state: navState } = useLocation();
  useEffect(() => {
    if (navState?.focusSearch) searchRef.current?.focus();
  }, [navState]);
  const navigate = useNavigate();

  const backendUrl = BACKEND_URL;

  useEffect(() => {
    // Con copia, se refresca "en silencio": sin esqueleto de carga.
    fetchNotes({ quiet: Boolean(cached) });

    if (localStorage.getItem("token")) {
      actions.getFavorites();
    }
  }, []);

  const handleTokenExpired = () => {
    localStorage.removeItem("token");
    toast.error("Tu sesión ha expirado. Por favor inicia sesión nuevamente.");
    navigate("/login");
  };

  const fetchNotes = async ({ quiet = false } = {}) => {
    try {
      if (!quiet) setLoading(true);
      // Con token, la API añade a cada nota tu voto (my_vote) en la misma
      // respuesta. Antes se hacía una petición extra por cada nota.
      const token = localStorage.getItem("token");
      const response = await fetch(`${backendUrl}/api/notes`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      if (!response.ok) {
        throw new Error(`Error ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      setNotes(data);
      setUserVotes(Object.fromEntries(data.map((note) => [note.note_id || note.id, note.my_vote || 0])));
    } catch (err) {
      console.error("Error fetching notes:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Voto optimista: el contador y el color cambian al instante y la petición
  // va detrás. Si la API falla, se deshace. Así no se nota si el servidor
  // tarda (por ejemplo, cuando Vercel tiene que arrancar la función).
  const handleVote = async (noteId, voteType) => {
    const token = localStorage.getItem("token");
    if (!token) {
      if (isGuest()) {
        toast.info(GUEST_MESSAGE);
        return;
      }
      toast.info("Debes iniciar sesión para votar");
      navigate("/login");
      return;
    }

    const prevVote = userVotes[noteId] || 0;
    const update = (vote) => {
      setUserVotes((prev) => ({ ...prev, [noteId]: vote.my_vote }));
      setNotes((prevNotes) =>
        prevNotes.map((note) =>
          (note.note_id || note.id) === noteId ? { ...note, ...vote } : note
        )
      );
    };
    const current = notes.find((n) => (n.note_id || n.id) === noteId) || {};
    const before = { my_vote: prevVote, positive_votes: current.positive_votes || 0, negative_votes: current.negative_votes || 0 };
    const after = applyVote(before, voteType);
    update(after);

    const result = await postVote({ noteId, voteType });
    if (result.ok) return;
    update(before); // deshacer
    if (result.needsLogin) {
      handleTokenExpired();
      return;
    }
    toast.error(result.msg || "No se pudo registrar el voto.");
  };

  // Borrar una nota tuya: primero la API (que comprueba que eres el autor)
  // y, si responde bien, la quitamos de la lista; su tarjeta sale animada.
  const handleDelete = async (note) => {
    const id = note.note_id ?? note.id;
    const result = await deleteNote(id);
    if (!result.ok) {
      toast.error(result.msg || "No se pudo eliminar la nota.");
      return false;
    }
    setNotes((prev) => prev.filter((n) => (n.note_id ?? n.id) !== id));
    if (isNoteFavorited(id)) actions.getFavorites();
    toast.success("Nota eliminada.");
    // true: la tarjeta sabe que se borró de verdad y sale arrugándose.
    return true;
  };

  const isNoteFavorited = (noteId) => {
    return store.favorites.some((fav) => (fav.note_id || fav.id) === noteId);
  };

  const toggleFavorite = async (note) => {
    const token = localStorage.getItem("token");
    if (!token) {
      if (isGuest()) {
        toast.info(GUEST_MESSAGE);
        return;
      }
      toast.info("Debes iniciar sesión para gestionar favoritos");
      navigate("/login");
      return;
    }

    const noteId = note.note_id || note.id;

    try {
      await toggleFavoriteNote(actions, noteId, isNoteFavorited(noteId));
    } catch {
      toast.error("No se pudo actualizar favoritos.");
    }
  };

  // ---------- Notas nuevas (polling, burbujas y "cargar más") ----------

  // Cuántas notas se ven: 36 (una cuadrícula de 6x6 en el PC) y 36 más con
  // "Cargar más". De momento la API devuelve todas las notas y solo
  // recortamos en el navegador; paginar en el servidor queda para más tarde.
  const PAGE_SIZE = 36;
  const [visibleCount, setVisibleCount] = useState(() => cached?.visibleCount ?? PAGE_SIZE);

  // Guarda el tablero tal como está para cuando vuelvas de otra página.
  useEffect(() => {
    if (!loading && !error) saveFeed({ notes, userVotes, visibleCount });
  }, [notes, userVotes, visibleCount, loading, error]);
  const [freshIds, setFreshIds] = useState(() => new Set());
  // Desde qué posición empiezan las notas de "Cargar más": esas entran en
  // cascada (NoteCard con moreIndex), igual que la primera carga.
  const [moreFrom, setMoreFrom] = useState(null);
  const [upToDate, setUpToDate] = useState(false);
  const { pending, check, clearPending } = useNewNotes(notes, !loading && !error);

  // Sonido de "nota nueva": solo cuando la cuenta de la píldora sube (no al
  // vaciarse). Si llegan 5 a la vez, sube una vez y suena una vez; además
  // play() no repite este sonido antes de 30 s ni suena con la pestaña oculta.
  const pendingCount = useRef(0);
  useEffect(() => {
    if (pending.length > pendingCount.current) play("incoming");
    pendingCount.current = pending.length;
  }, [pending.length]);

  // Mete las notas nuevas al principio. Las demás se corren un puesto: como
  // cada tarjeta tiene "layout", Motion anima ese desplazamiento solo.
  //
  // Ojo con los clics repetidos: entre que se pulsa y llega la respuesta hay
  // un "await". Si en ese rato se vuelve a pulsar (o llega el aviso de "nota
  // publicada"), cada llamada veía la misma lista "pending" y metía las mismas
  // notas otra vez: por eso salían copias. Ahora:
  //   1) un candado (ref) hace que solo corra una actualización a la vez, y
  //   2) al insertar se descartan las notas que ya están en la lista.
  const pendingRef = useRef(pending);
  pendingRef.current = pending;
  const refreshing = useRef(false);

  const showNewNotes = async () => {
    if (refreshing.current) return;
    refreshing.current = true;
    try {
      const extra = await check({ queue: false });
      const incoming = [...extra, ...pendingRef.current];
      clearPending();
      if (incoming.length === 0) {
        setUpToDate(true);
        setTimeout(() => setUpToDate(false), 2500);
        return;
      }
      setNotes((prev) => {
        const seen = new Set(prev.map((n) => n.note_id ?? n.id));
        const fresh = incoming.filter((n) => {
          const id = n.note_id ?? n.id;
          if (seen.has(id)) return false;
          seen.add(id);
          return true;
        });
        return [...fresh, ...prev];
      });
      setFreshIds(new Set(incoming.map((n) => n.note_id ?? n.id)));
      setVisibleCount((c) => c + incoming.length);
      // Sin filtro de etiqueta: las notas nuevas pueden ser de cualquiera.
      setView({ sort: "recent", tag: "" });
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    } finally {
      refreshing.current = false;
    }
  };

  // ---------- Publicar: la nota vuela del modal al tablero ----------
  // NewNote avisa con NOTE_CREATED_EVENT y manda la nota creada y dónde
  // estaba el papel del modal. Aquí:
  //   1) metemos la nota la primera de la lista (sin pedir todas otra vez),
  //   2) subimos al principio, donde va a aparecer,
  //   3) mostramos FlyingNote, que lleva el papel hasta su hueco. Mientras
  //      vuela, la tarjeta real ocupa el sitio pero es invisible ("landing").
  // Con "reducir movimiento" no hay vuelo: la nota aparece en su sitio.
  const [flight, setFlight] = useState(null);
  const showNewNotesRef = useRef(showNewNotes);
  showNewNotesRef.current = showNewNotes;
  useEffect(() => {
    const onCreated = (event) => {
      const { note, from } = event.detail || {};
      const id = note?.note_id ?? note?.id;
      if (id == null) {
        // Sin la nota en la respuesta: la buscamos como hasta ahora.
        showNewNotesRef.current();
        return;
      }
      setNotes((prev) => insertCreatedNote(prev, note));
      setVisibleCount((c) => c + 1);
      // Sin filtros: la nota nueva tiene que verse aterrizar.
      setView({ sort: "recent", query: "", tag: "" });
      setSearchTerm("");
      window.scrollTo({ top: 0, behavior: "auto" });
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      // Sonido: NewNote ya hizo sonar el papel que se despega. El "ploc" lo
      // ponemos aquí, cuando la nota se pega (FlyingNote avisa con onLand);
      // preventDefault() le dice a NewNote que no lo haga sonar él.
      event.preventDefault();
      if (from && !reduce) setFlight({ id, note, from });
      else {
        setFreshIds(new Set([id]));
        play("stick", { delayMs: 200 });
      }
    };
    window.addEventListener(NOTE_CREATED_EVENT, onCreated);
    return () => window.removeEventListener(NOTE_CREATED_EVENT, onCreated);
  }, []);

  // En el móvil: arrastrar hacia abajo estando arriba del todo = actualizar.
  const pull = usePullToRefresh(showNewNotes, !loading && !error);

  // Las etiquetas del filtro salen de todas las notas cargadas (no de las ya
  // filtradas): así la fila no cambia mientras eliges.
  const tagCounts = countTags(notes);
  // Si la etiqueta de la URL ya no existe (p. ej. borraste su última nota),
  // se ignora en vez de dejar el tablero vacío sin explicación.
  const tagFilter = tagCounts.some((t) => t.key === activeTag) ? activeTag : "";
  const activeTagName = tagCounts.find((t) => t.key === tagFilter)?.name;

  // Título o texto, sin mayúsculas ni tildes (lib/search.js).
  const filteredNotes = notes.filter((note) => matchesTag(note, tagFilter) && noteMatches(note, activeSearchTerm));

  const sortedNotes = [...filteredNotes].sort((a, b) => {
    if (sortOption === "recent") {
      return new Date(b.created_at || b.date) - new Date(a.created_at || a.date);
    }
    if (sortOption === "voted") {
      const votesA = (a.positive_votes || 0) - (a.negative_votes || 0);
      const votesB = (b.positive_votes || 0) - (b.negative_votes || 0);
      return votesB - votesA;
    }
    if (sortOption === "commented") {
      return (b.comments_count || 0) - (a.comments_count || 0);
    }
    return 0;
  });

  // Búsqueda en vivo: el tablero se filtra mientras escribes. Esperamos
  // 250 ms desde la última tecla ("debounce") para no reescribir la URL ni
  // recolocar las notas con cada letra. Enter aplica la búsqueda al momento.
  useEffect(() => {
    if (searchTerm.trim() === activeSearchTerm) return undefined;
    const timer = setTimeout(() => setView({ query: searchTerm }), 250);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const handleSearch = (e) => {
    e.preventDefault();
    setView({ query: searchTerm });
  };

  const clearSearch = () => {
    setSearchTerm("");
    setView({ query: "" });
  };

  // "Ver todas las notas": quita búsqueda y etiqueta a la vez.
  const showAll = () => {
    setSearchTerm("");
    setView({ query: "", tag: "" });
  };

  const countLabel = activeSearchTerm || tagFilter
    ? `${sortedNotes.length} de ${notes.length} ${notes.length === 1 ? "nota" : "notas"}`
    : `${notes.length} ${notes.length === 1 ? "nota" : "notas"}`;

  return (
    <div className="ui-v2 board-dots tw:min-h-[70vh] tw:bg-white tw:font-sans tw:text-gray-900 tw:dark:bg-night-950 tw:dark:text-gray-100">
      <PullIndicator distance={pull.distance} ready={pull.ready} refreshing={pull.refreshing} />
      <NewNotesPill count={pending.length} onClick={showNewNotes} />
      {flight && <FlyingNote key={flight.id} note={flight.note} from={flight.from} onLand={() => play("stick")} onDone={() => setFlight(null)} />}
      <div className="tw:mx-auto tw:max-w-[1600px] tw:px-4 tw:pt-10 tw:pb-10 tw:sm:px-6">
        {/* Sin sesión: qué es Noted y cómo empezar (se puede cerrar). */}
        <GuestWelcome />

        {/* Cabecera */}
        <motion.header
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="tw:flex tw:flex-wrap tw:items-end tw:justify-between tw:gap-3"
        >
          <div>
            <h1 className="tw:m-0 tw:font-display tw:text-4xl tw:font-bold tw:text-brand-700 tw:dark:text-white">
              Notas de la comunidad
            </h1>
            <p className="tw:mt-2 tw:mb-0 tw:text-gray-600 tw:dark:text-gray-400">
              Descubre lo que la comunidad está compartiendo
            </p>
          </div>
          {!loading && !error && (
            <div className="tw:flex tw:items-center tw:gap-2">
              <span className="tw:rounded-full tw:bg-gray-100 tw:px-3 tw:py-1 tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:bg-night-800 tw:dark:text-gray-300">
                {countLabel}
              </span>
              <button
                type="button"
                onClick={showNewNotes}
                className={`tw:inline-flex tw:h-11 tw:items-center tw:gap-2 tw:rounded-full tw:border tw:border-solid tw:border-gray-300 tw:bg-white tw:px-4 tw:text-sm tw:font-semibold tw:text-gray-800 tw:cursor-pointer tw:hover:bg-gray-50 tw:dark:border-night-800 tw:dark:bg-night-900 tw:dark:text-gray-100 tw:dark:hover:bg-night-800 tw:motion-safe:transition tw:motion-safe:active:scale-95 ${focusRing}`}
              >
                <FiRefreshCw aria-hidden="true" />
                {upToDate ? "Estás al día" : "Actualizar"}
              </button>
            </div>
          )}
        </motion.header>

        {/* Buscador y orden */}
        <div className="tw:mt-8 tw:flex tw:flex-col tw:gap-4 tw:md:flex-row tw:md:items-center tw:md:justify-between">
          <form onSubmit={handleSearch} role="search" className="tw:flex tw:w-full tw:max-w-md tw:items-center">
            <label htmlFor={SEARCH_INPUT_ID} className="tw:sr-only">
              Buscar notas
            </label>
            <div className="tw:relative tw:flex-1">
              <FiSearch
                aria-hidden="true"
                className="tw:pointer-events-none tw:absolute tw:top-1/2 tw:left-4 tw:-translate-y-1/2 tw:text-gray-500 tw:dark:text-gray-400"
              />
              <input
                ref={searchRef}
                id={SEARCH_INPUT_ID}
                aria-keyshortcuts={shortcutsOn ? "/" : undefined}
                type="search"
                placeholder="Buscar en las notas…"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                // Escape vacía el buscador (y si ya está vacío, sale de él).
                onKeyDown={(e) => {
                  if (e.key === "Escape" && searchTerm) {
                    e.preventDefault();
                    clearSearch();
                  }
                }}
                className={`tw:h-11 tw:w-full tw:rounded-full tw:border tw:border-gray-300 tw:bg-white tw:pr-12 tw:pl-11 tw:text-[15px] tw:text-gray-900 tw:placeholder:text-gray-500 tw:dark:border-night-800 tw:dark:bg-night-900 tw:dark:text-gray-100 tw:dark:placeholder:text-gray-400 tw:[&::-webkit-search-cancel-button]:hidden ${focusRing}`}
              />
              {/* Botón propio para borrar: el del navegador (la "x" de
                  type=search) es diminuto y cada navegador lo pinta distinto. */}
              <AnimatePresence>
                {searchTerm && (
                  <motion.button
                    type="button"
                    onClick={() => {
                      clearSearch();
                      searchRef.current?.focus();
                    }}
                    aria-label="Borrar búsqueda"
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.6 }}
                    className={`tw:absolute tw:top-1/2 tw:right-1 tw:-translate-y-1/2 tw:inline-flex tw:size-9 tw:items-center tw:justify-center tw:rounded-full tw:border-0 tw:bg-transparent tw:text-gray-500 tw:cursor-pointer tw:hover:bg-gray-100 tw:hover:text-gray-900 tw:dark:text-gray-400 tw:dark:hover:bg-night-800 tw:dark:hover:text-white ${focusRing}`}
                  >
                    <FiX size={18} aria-hidden="true" />
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          </form>

          <SegmentedControl
            options={SORT_OPTIONS}
            value={sortOption}
            onChange={(value) => setView({ sort: value })}
            label="Ordenar notas"
            pillId="sort-pill"
          />
        </div>

        {!loading && !error && (
          <div className="tw:mt-4">
            <TagFilter tags={tagCounts} value={tagFilter} onChange={(tag) => setView({ tag })} total={notes.length} />
          </div>
        )}

        <AnimatePresence>
          {activeSearchTerm && (
            <motion.p
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="tw:mt-3 tw:mb-0 tw:flex tw:items-center tw:gap-2 tw:overflow-hidden tw:text-sm tw:text-gray-600 tw:dark:text-gray-400"
            >
              {sortedNotes.length} resultado{sortedNotes.length !== 1 ? "s" : ""} para “{activeSearchTerm}”
              <button type="button" onClick={clearSearch} className={`${textLink} ${focusRing}`}>
                Limpiar
              </button>
            </motion.p>
          )}
        </AnimatePresence>

        {/* Contenido: cargando, error, vacío o la lista */}
        <div className="tw:mt-8" aria-live="polite" aria-busy={loading}>
          {loading ? (
            <SkeletonGrid />
          ) : error ? (
            <StateMessage
              icon={<FiAlertCircle size={40} aria-hidden="true" />}
              title="No pudimos cargar las notas"
              text={error}
              action={
                <button type="button" onClick={() => fetchNotes()} className={`${btnPrimary} ${focusRing}`}>
                  Reintentar
                </button>
              }
            />
          ) : sortedNotes.length === 0 ? (
            activeSearchTerm || tagFilter ? (
              <EmptyState
                glyph="search"
                color="blue"
                title="No se encontraron notas"
                text={
                  activeSearchTerm
                    ? `No hay notas que coincidan con “${activeSearchTerm}”${activeTagName ? ` en ${activeTagName}` : ""}.`
                    : `No hay notas en ${activeTagName}.`
                }
                action={
                  <button type="button" onClick={showAll} className={`${btnPrimary} ${focusRing}`}>
                    Ver todas las notas
                  </button>
                }
              />
            ) : (
              <EmptyState
                glyph="pencil"
                color="green"
                title="No hay notas todavía"
                text="Sé el primero en compartir algo con la comunidad."
              />
            )
          ) : (
            // La lista hace aparecer sus notas una tras otra (stagger).
            <motion.ul
              initial="hidden"
              animate="shown"
              variants={{ shown: { transition: { delayChildren: stagger(0.03) } } }}
              className={gridClass}
            >
              <AnimatePresence mode="popLayout">
                {sortedNotes.slice(0, visibleCount).map((note, index) => {
                  const id = note.note_id || note.id;
                  return (
                    <NoteCard
                      key={id}
                      note={note}
                      index={index}
                      userVote={userVotes[id] || 0}
                      isFavorite={isNoteFavorited(id)}
                      isNew={freshIds.has(id)}
                      moreIndex={moreFrom != null && index >= moreFrom ? index - moreFrom : undefined}
                      landing={flight?.id === id}
                      highlight={activeSearchTerm}
                      onVote={handleVote}
                      onToggleFavorite={toggleFavorite}
                      onDelete={handleDelete}
                    />
                  );
                })}
              </AnimatePresence>
            </motion.ul>
          )}

          {!loading && !error && sortedNotes.length > visibleCount && (
            <div className="tw:mt-10 tw:flex tw:justify-center">
              <button
                type="button"
                onClick={() => {
                  setMoreFrom(visibleCount);
                  setVisibleCount((c) => c + PAGE_SIZE);
                }}
                className={`${btnPrimary} ${focusRing}`}
              >
                Cargar más notas
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ---------- Piezas pequeñas de la página ----------

// 1 columna en el móvil, hasta 6 en pantallas de PC (1280 px o más).
const gridClass =
  "tw:m-0 tw:grid tw:list-none tw:grid-cols-1 tw:gap-5 tw:p-0 tw:sm:grid-cols-2 tw:md:grid-cols-3 tw:lg:grid-cols-4 tw:xl:grid-cols-6";

// Aviso flotante de notas nuevas. Arriba de la página dice "3 notas nuevas";
// si has bajado, "¡Actualiza! Hay notas nuevas". Con 0 notas no aparece.
const NewNotesPill = ({ count, onClick }) => {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 300);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Arriba: "3 notas nuevas", con el número que rueda (AnimatedNumber, el de
  // los votos) cuando llegan más. Abajo: un texto sin número.
  const label = scrolled ? (
    "¡Actualiza! Hay notas nuevas"
  ) : (
    <>
      <AnimatedNumber value={count} /> {count === 1 ? "nota nueva" : "notas nuevas"}
    </>
  );

  return (
    <div className="tw:pointer-events-none tw:fixed tw:inset-x-0 tw:top-20 tw:z-30 tw:flex tw:justify-center" aria-live="polite">
      <AnimatePresence>
        {count > 0 && (
          <motion.button
            type="button"
            onClick={onClick}
            initial={{ opacity: 0, y: -16, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.9 }}
            // Entra con un rebote: llama la atención sin ser un aviso molesto.
            transition={spring.bouncy}
            whileTap={{ scale: 0.95 }}
            className={`tw:pointer-events-auto tw:inline-flex tw:h-11 tw:items-center tw:gap-2 tw:rounded-full tw:border-0 tw:bg-brand-700 tw:px-5 tw:text-sm tw:font-semibold tw:text-white tw:shadow-lg tw:cursor-pointer tw:dark:bg-accent-400 tw:dark:text-gray-900 ${focusRing}`}
          >
            <FiArrowUp aria-hidden="true" />
            {label}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
};

NewNotesPill.propTypes = {
  count: PropTypes.number.isRequired,
  onClick: PropTypes.func.isRequired,
};

// Indicador del "arrastra para actualizar" en el móvil.
const PullIndicator = ({ distance, ready, refreshing }) => {
  if (distance === 0 && !refreshing) return null;
  return (
    <div
      // Flota sobre la página (fixed) en vez de empujarla, para que las
      // tarjetas no se recoloquen mientras arrastras.
      className="tw:pointer-events-none tw:fixed tw:inset-x-0 tw:top-16 tw:z-30 tw:flex tw:items-end tw:justify-center tw:overflow-hidden tw:bg-white/95 tw:text-sm tw:font-semibold tw:text-gray-600 tw:dark:bg-night-950/95 tw:dark:text-gray-300"
      style={{ height: refreshing ? 48 : distance }}
      role="status"
    >
      <span className="tw:mb-3 tw:inline-flex tw:items-center tw:gap-2">
        <FiRefreshCw
          aria-hidden="true"
          className={refreshing ? "tw:motion-safe:animate-spin" : ""}
          style={{ transform: refreshing ? undefined : `rotate(${distance * 3}deg)` }}
        />
        {refreshing ? "Actualizando…" : ready ? "Suelta para actualizar" : "Arrastra para actualizar"}
      </span>
    </div>
  );
};

PullIndicator.propTypes = {
  distance: PropTypes.number.isRequired,
  ready: PropTypes.bool,
  refreshing: PropTypes.bool,
};

const SORT_OPTIONS = [
  { value: "recent", label: "Recientes" },
  { value: "voted", label: "Más votadas" },
  { value: "commented", label: "Más comentadas" },
];

const focusRing =
  "tw:outline-none tw:focus-visible:ring-2 tw:focus-visible:ring-brand-500 tw:focus-visible:ring-offset-2 tw:dark:focus-visible:ring-accent-400 tw:dark:focus-visible:ring-offset-night-950";

const btnPrimary =
  "tw:inline-flex tw:h-11 tw:shrink-0 tw:items-center tw:justify-center tw:rounded-full tw:border-0 tw:bg-brand-700 tw:px-5 tw:text-sm tw:font-semibold tw:text-white tw:cursor-pointer tw:hover:bg-brand-900 tw:dark:bg-accent-400 tw:dark:text-gray-900 tw:dark:hover:bg-accent-500 tw:motion-safe:transition tw:motion-safe:active:scale-95";

const textLink =
  "tw:rounded tw:border-0 tw:bg-transparent tw:p-0 tw:font-semibold tw:text-brand-700 tw:underline tw:cursor-pointer tw:dark:text-accent-400";

// Esqueletos: la forma de las tarjetas mientras llegan los datos, en vez de
// un spinner. motion-safe:animate-pulse respeta "reducir movimiento".
const SkeletonGrid = () => (
  <ul className="tw:m-0 tw:grid tw:list-none tw:grid-cols-1 tw:gap-7 tw:p-0 tw:sm:grid-cols-2 tw:lg:grid-cols-3">
    <li className="tw:sr-only">Cargando notas…</li>
    {Array.from({ length: 6 }).map((_, i) => (
      <li
        key={i}
        aria-hidden="true"
        className="tw:flex tw:min-h-60 tw:flex-col tw:gap-3 tw:rounded-note tw:bg-gray-100 tw:p-5 tw:motion-safe:animate-pulse tw:dark:bg-night-900"
      >
        <div className="tw:h-6 tw:w-24 tw:rounded-full tw:bg-gray-200 tw:dark:bg-night-800" />
        <div className="tw:h-6 tw:w-3/4 tw:rounded tw:bg-gray-200 tw:dark:bg-night-800" />
        <div className="tw:h-4 tw:w-full tw:rounded tw:bg-gray-200 tw:dark:bg-night-800" />
        <div className="tw:h-4 tw:w-5/6 tw:rounded tw:bg-gray-200 tw:dark:bg-night-800" />
        <div className="tw:mt-auto tw:h-4 tw:w-1/2 tw:rounded tw:bg-gray-200 tw:dark:bg-night-800" />
      </li>
    ))}
  </ul>
);

const StateMessage = ({ icon, title, text, action }) => (
  <motion.div
    initial={{ opacity: 0, y: 8 }}
    animate={{ opacity: 1, y: 0 }}
    className="tw:mx-auto tw:flex tw:max-w-md tw:flex-col tw:items-center tw:gap-3 tw:py-16 tw:text-center"
  >
    <span className="tw:text-gray-400 tw:dark:text-gray-500">{icon}</span>
    <h2 className="tw:m-0 tw:font-display tw:text-2xl tw:font-bold">{title}</h2>
    <p className="tw:m-0 tw:text-gray-600 tw:dark:text-gray-400">{text}</p>
    {action}
  </motion.div>
);

StateMessage.propTypes = {
  icon: PropTypes.node,
  title: PropTypes.string.isRequired,
  text: PropTypes.string,
  action: PropTypes.node,
};
