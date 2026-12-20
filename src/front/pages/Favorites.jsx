import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import useGlobalReducer from "../hooks/useGlobalReducer";
import { NoteCard } from "../components/NoteCard";
import { applyVote, postVote } from "../lib/vote";
import { deleteNote } from "../lib/notes";
import { toast } from "../ui/toast";
import { toggleFavorite as toggleFavoriteNote } from "../lib/favorites";
import { btnPrimary, headingClass, pageClass } from "../ui/styles";

// Misma cuadrícula que el inicio, para que una nota se vea igual en todas partes.
const gridClass =
  "tw:m-0 tw:grid tw:list-none tw:grid-cols-1 tw:gap-4 tw:p-0 tw:sm:grid-cols-2 tw:md:grid-cols-3 tw:lg:grid-cols-4 tw:xl:grid-cols-6";

const Favorites = () => {
  const { store, actions } = useGlobalReducer();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      toast.info("Inicia sesión para ver tus favoritos.");
      navigate("/login");
      return;
    }
    Promise.resolve(actions.getFavorites()).finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Quitar de favoritos: la tarjeta sale de la cuadrícula con su animación.
  const removeFavorite = async (note) => {
    try {
      await toggleFavoriteNote(actions, note.note_id ?? note.id, true, { refresh: true });
    } catch {
      toast.error("No se pudo quitar de favoritos.");
    }
  };

  // Optimista, igual que en el perfil: primero cambia la tarjeta, luego la API.
  const handleVote = async (noteId, voteType) => {
    const list = Array.isArray(store.favorites) ? store.favorites : [];
    actions.setFavorites(list.map((n) => ((n.note_id ?? n.id) === noteId ? applyVote(n, voteType) : n)));
    const result = await postVote({ noteId, voteType });
    if (!result.ok) {
      toast.error(result.msg || "No se pudo registrar el voto.");
      actions.getFavorites(); // vuelve a los datos reales
    }
  };

  // Borrar una nota tuya: primero la API (que comprueba que eres el autor)
  // y, si responde bien, la quitamos de la lista; su tarjeta sale animada.
  const handleDelete = async (note) => {
    const id = note.note_id ?? note.id;
    const result = await deleteNote(id);
    if (!result.ok) {
      toast.error(result.msg || "No se pudo eliminar la nota.");
      return;
    }
    actions.setFavorites((Array.isArray(store.favorites) ? store.favorites : []).filter((n) => (n.note_id ?? n.id) !== id));
    toast.success("Nota eliminada.");
  };

  const favorites = Array.isArray(store.favorites) ? store.favorites : [];

  return (
    <main className={pageClass}>
      <div className="tw:mx-auto tw:max-w-[1600px] tw:px-4 tw:py-8">
        <h1 className={`${headingClass} tw:mb-6 tw:text-3xl`}>Mis favoritos</h1>

        {loading ? (
          <ul className={gridClass} aria-busy="true">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i} className="tw:h-56 tw:rounded-note tw:bg-gray-100 tw:motion-safe:animate-pulse tw:dark:bg-night-900" />
            ))}
          </ul>
        ) : favorites.length === 0 ? (
          <div className="tw:flex tw:flex-col tw:items-center tw:gap-4 tw:py-16 tw:text-center">
            <div aria-hidden="true" className="tw:flex tw:size-24 tw:rotate-3 tw:items-center tw:justify-center tw:rounded-note tw:bg-note-orange-paper tw:text-4xl tw:shadow-md tw:dark:bg-note-orange-paper-night">
              ★
            </div>
            <h2 className={`${headingClass} tw:text-xl`}>Aún no tienes favoritos</h2>
            <p className="tw:m-0 tw:max-w-sm tw:text-gray-600 tw:dark:text-gray-300">
              Pulsa la estrella de cualquier nota para guardarla aquí.
            </p>
            <Link to="/" className={btnPrimary}>Explorar notas</Link>
          </div>
        ) : (
          <motion.ul layout className={gridClass}>
            <AnimatePresence mode="popLayout">
              {favorites.map((note, index) => {
                const id = note.note_id ?? note.id;
                return (
                  <NoteCard
                    key={id}
                    note={note}
                    index={index}
                    userVote={note.my_vote || 0}
                    isFavorite
                    onVote={handleVote}
                    onToggleFavorite={removeFavorite}
                    onDelete={handleDelete}
                  />
                );
              })}
            </AnimatePresence>
          </motion.ul>
        )}
      </div>
    </main>
  );
};

export default Favorites;
