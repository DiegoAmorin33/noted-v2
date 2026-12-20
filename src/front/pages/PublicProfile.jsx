import React, { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { BACKEND_URL } from "../config";
import useGlobalReducer from "../hooks/useGlobalReducer";
import { NoteCard } from "../components/NoteCard";
import { applyVote, postVote } from "../lib/vote";
import { toast } from "../ui/toast";
import { toggleFavorite as toggleFavoriteNote } from "../lib/favorites";
import { GUEST_MESSAGE, isGuest } from "../lib/guest";
import { btnPrimary, cardClass, headingClass, pageClass } from "../ui/styles";

const gridClass =
  "tw:m-0 tw:grid tw:list-none tw:grid-cols-1 tw:gap-4 tw:p-0 tw:sm:grid-cols-2 tw:lg:grid-cols-3 tw:2xl:grid-cols-4";

// Perfil público de otra persona: /u/<nombre de usuario>.
// La API (GET /api/users/<nombre>) ya devuelve solo sus notas NO anónimas y
// nunca el email; este componente solo las pinta.
const PublicProfile = () => {
  const { username } = useParams();
  const { store, actions } = useGlobalReducer();
  const [profile, setProfile] = useState(null);
  const [notes, setNotes] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | ok | notfound | error

  const fetchProfile = async () => {
    const token = localStorage.getItem("token");
    // El token es opcional: si lo mandas, la API marca tus votos (my_vote)
    // y nos dice si este perfil es el tuyo (is_me).
    const response = await fetch(`${BACKEND_URL}/api/users/${encodeURIComponent(username)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (response.status === 404) {
      setStatus("notfound");
      return;
    }
    if (!response.ok) throw new Error("public profile");
    const data = await response.json();
    setProfile(data);
    setNotes(data.notes || []);
    setStatus("ok");
  };

  useEffect(() => {
    setStatus("loading");
    fetchProfile().catch(() => setStatus("error"));
    if (localStorage.getItem("token")) actions.getFavorites();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username]);

  // Votos optimistas, igual que en el inicio y en tu perfil.
  const handleVote = async (noteId, voteType) => {
    if (!localStorage.getItem("token")) {
      toast.info(isGuest() ? GUEST_MESSAGE : "Inicia sesión para votar.");
      return;
    }
    setNotes((prev) => prev.map((n) => (n.note_id === noteId ? applyVote(n, voteType) : n)));
    const result = await postVote({ noteId, voteType });
    if (!result.ok) {
      toast.error(result.msg || "No se pudo registrar el voto.");
      fetchProfile().catch(() => {});
    }
  };

  const favorites = Array.isArray(store.favorites) ? store.favorites : [];
  const isFavorite = (id) => favorites.some((f) => (f.note_id ?? f.id) === id);

  const toggleFavorite = async (note) => {
    if (!localStorage.getItem("token")) {
      toast.info(isGuest() ? GUEST_MESSAGE : "Inicia sesión para guardar favoritos.");
      return;
    }
    const id = note.note_id ?? note.id;
    try {
      await toggleFavoriteNote(actions, id, isFavorite(id));
    } catch {
      toast.error("No se pudo actualizar favoritos.");
    }
  };

  if (status === "loading") {
    return (
      <main className={pageClass} aria-busy="true">
        <span className="tw:sr-only">Cargando perfil…</span>
        <div className="tw:mx-auto tw:max-w-6xl tw:px-4 tw:py-8">
          <div className="tw:flex tw:items-center tw:gap-6">
            <div className="tw:size-28 tw:rounded-full tw:bg-gray-100 tw:motion-safe:animate-pulse tw:dark:bg-night-900" />
            <div className="tw:flex-1 tw:space-y-3">
              <div className="tw:h-7 tw:w-48 tw:rounded tw:bg-gray-100 tw:motion-safe:animate-pulse tw:dark:bg-night-900" />
              <div className="tw:h-4 tw:w-32 tw:rounded tw:bg-gray-100 tw:motion-safe:animate-pulse tw:dark:bg-night-900" />
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (status === "notfound" || status === "error") {
    const notFound = status === "notfound";
    return (
      <main className={pageClass}>
        <div className="tw:mx-auto tw:flex tw:max-w-md tw:flex-col tw:items-center tw:gap-4 tw:px-4 tw:py-20 tw:text-center">
          <div aria-hidden="true" className="tw:flex tw:size-28 tw:-rotate-3 tw:items-center tw:justify-center tw:rounded-note tw:bg-note-orange-paper tw:font-display tw:text-3xl tw:font-bold tw:text-note-orange-ink tw:shadow-lg tw:dark:bg-note-orange-paper-night tw:dark:text-note-orange-ink-night">
            {notFound ? "@?" : "!"}
          </div>
          <h1 className={`${headingClass} tw:text-2xl`}>
            {notFound ? "Este usuario no existe" : "No se pudo cargar el perfil"}
          </h1>
          <p className="tw:m-0 tw:text-gray-600 tw:dark:text-gray-300">
            {notFound ? `No hay nadie con el nombre @${username}.` : "Revisa tu conexión e inténtalo de nuevo."}
          </p>
          <Link to="/" className={btnPrimary}>Volver al inicio</Link>
        </div>
      </main>
    );
  }

  // Tu propio perfil público: te llevamos a tu perfil, donde puedes editarlo.
  if (profile.is_me) return <Navigate to="/Profile" replace />;

  const fullName = [profile.first_name, profile.last_name].filter(Boolean).join(" ");
  const initials = `${profile.first_name?.[0] || ""}${profile.last_name?.[0] || ""}`.toUpperCase() || profile.username[0].toUpperCase();
  const photo = profile.profile_picture_url;

  return (
    <main className={pageClass}>
      <div className="tw:mx-auto tw:max-w-6xl tw:px-4 tw:py-8">
        <section className={`${cardClass} tw:flex tw:flex-col tw:items-center tw:gap-6 tw:p-6 tw:text-center tw:md:flex-row tw:md:items-start tw:md:text-left`}>
          <div className="tw:flex tw:size-32 tw:shrink-0 tw:items-center tw:justify-center tw:overflow-hidden tw:rounded-full tw:bg-note-blue-paper tw:text-note-blue-ink tw:dark:bg-note-blue-paper-night tw:dark:text-note-blue-ink-night">
            {photo ? (
              <img src={photo} alt={`Foto de ${fullName || profile.username}`} className="tw:size-full tw:object-cover" />
            ) : (
              <span aria-hidden="true" className="tw:font-display tw:text-4xl tw:font-bold">{initials}</span>
            )}
          </div>
          <div className="tw:min-w-0 tw:flex-1">
            <h1 className={`${headingClass} tw:text-3xl tw:break-words`}>{fullName || `@${profile.username}`}</h1>
            <p className="tw:mt-1 tw:mb-4 tw:text-gray-600 tw:dark:text-gray-300">@{profile.username}</p>
            <p className={`tw:m-0 tw:whitespace-pre-line tw:leading-relaxed ${profile.bio ? "" : "tw:italic tw:text-gray-500 tw:dark:text-gray-400"}`}>
              {profile.bio || "Todavía no ha escrito su biografía."}
            </p>
            <dl className="tw:mt-6 tw:mb-0 tw:flex tw:justify-center tw:gap-6 tw:text-sm tw:md:justify-start">
              <div>
                <dt className="tw:text-gray-500 tw:dark:text-gray-400">Notas</dt>
                <dd className="tw:m-0 tw:font-display tw:text-xl tw:font-bold">{notes.length}</dd>
              </div>
            </dl>
          </div>
        </section>

        <section aria-labelledby="user-notes" className="tw:mt-10">
          <h2 id="user-notes" className={`${headingClass} tw:mb-4 tw:text-2xl`}>Notas de @{profile.username}</h2>
          {notes.length === 0 ? (
            <div className="tw:flex tw:flex-col tw:items-center tw:gap-3 tw:py-14 tw:text-center">
              <div aria-hidden="true" className="tw:size-20 tw:rotate-3 tw:rounded-note tw:bg-note-green-paper tw:shadow-md tw:dark:bg-note-green-paper-night" />
              <p className="tw:m-0 tw:font-semibold">Aún no ha publicado notas</p>
            </div>
          ) : (
            <motion.ul layout className={gridClass}>
              <AnimatePresence mode="popLayout">
                {notes.map((note, index) => (
                  <NoteCard
                    key={note.note_id}
                    note={note}
                    index={index}
                    userVote={note.my_vote || 0}
                    isFavorite={isFavorite(note.note_id)}
                    onVote={handleVote}
                    onToggleFavorite={toggleFavorite}
                  />
                ))}
              </AnimatePresence>
            </motion.ul>
          )}
        </section>
      </div>
    </main>
  );
};

export default PublicProfile;
