import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { profileStats } from "../lib/profileStats";
import { FiCamera, FiEdit2 } from "react-icons/fi";
import { BACKEND_URL } from "../config";
import useGlobalReducer from "../hooks/useGlobalReducer";
import { NoteCard } from "../components/NoteCard";
import { openNewNote, NOTE_CREATED_EVENT } from "../components/NewNote";
import { applyVote, postVote } from "../lib/vote";
import { deleteNote } from "../lib/notes";
import { toast } from "../ui/toast";
import { EmptyState } from "../ui/EmptyState";
import { LoadingButton } from "../ui/LoadingButton";
import { toggleFavorite as toggleFavoriteNote } from "../lib/favorites";
import ConfirmButton from "../ui/ConfirmButton";
import { USERNAME_RULES, usernameError } from "../lib/usernames";
import {
  btnGhost, btnPrimary, cardClass, focusRing, headingClass, inputClass, labelClass, pageClass, textareaClass,
} from "../ui/styles";

// Mismos límites que el backend (routes.py): así avisamos antes de subir nada.
const BIO_MAX = 250;
const PHOTO_MAX_BYTES = 2 * 1024 * 1024;
const PHOTO_TYPES = ["image/png", "image/jpeg"];

const gridClass =
  "tw:m-0 tw:grid tw:list-none tw:grid-cols-1 tw:gap-4 tw:p-0 tw:sm:grid-cols-2 tw:lg:grid-cols-3 tw:2xl:grid-cols-4";

const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });

// Lee el mensaje de error de la API, sea {msg} o {error}.
const apiError = async (response, fallback) => {
  const data = await response.json().catch(() => ({}));
  return data.msg || data.error || fallback;
};

const Profile = () => {
  const navigate = useNavigate();
  const { store, actions } = useGlobalReducer();
  const [profile, setProfile] = useState(null);
  const [notes, setNotes] = useState([]);
  const stats = profileStats(notes);
  const [loading, setLoading] = useState(true);
  const [bio, setBio] = useState("");
  const [editingBio, setEditingBio] = useState(false);
  const [savingBio, setSavingBio] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [username, setUsername] = useState("");
  const [editingName, setEditingName] = useState(false);
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState("");
  const fileRef = useRef(null);

  // Si el token caducó (401/422), lo borramos y mandamos al login.
  const handleExpired = (response) => {
    if (response.status === 401 || response.status === 422) {
      localStorage.removeItem("token");
      toast.info("Tu sesión ha caducado. Inicia sesión de nuevo.");
      navigate("/login");
      return true;
    }
    return false;
  };

  const fetchProfile = async () => {
    const response = await fetch(`${BACKEND_URL}/api/profile`, { headers: authHeaders() });
    if (handleExpired(response)) return;
    if (!response.ok) throw new Error("profile");
    const data = await response.json();
    setProfile(data);
    setBio(data.bio || "");
    setUsername(data.username || "");
  };

  const fetchNotes = async () => {
    const response = await fetch(`${BACKEND_URL}/api/profile/notes`, { headers: authHeaders() });
    if (handleExpired(response)) return;
    if (!response.ok) throw new Error("notes");
    setNotes(await response.json());
  };

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      navigate("/login");
      return;
    }
    Promise.all([fetchProfile(), fetchNotes(), actions.getFavorites()])
      .catch(() => toast.error("No se pudo cargar tu perfil. Inténtalo de nuevo."))
      .finally(() => setLoading(false));

    // Si publicas una nota desde aquí, aparece en "Mis notas" sin recargar.
    const onCreated = () => fetchNotes().catch(() => {});
    window.addEventListener(NOTE_CREATED_EVENT, onCreated);
    return () => window.removeEventListener(NOTE_CREATED_EVENT, onCreated);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- Foto de perfil ----------
  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = ""; // permite volver a elegir el mismo archivo
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) {
      toast.error("Solo se admiten imágenes PNG o JPEG.");
      return;
    }
    if (file.size > PHOTO_MAX_BYTES) {
      toast.error("La imagen no puede superar los 2 MB.");
      return;
    }
    const formData = new FormData();
    formData.append("file", file);
    setUploading(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/profile/upload-picture`, {
        method: "POST",
        headers: authHeaders(),
        body: formData,
      });
      if (handleExpired(response)) return;
      if (!response.ok) {
        toast.error(await apiError(response, "No se pudo subir la foto."));
        return;
      }
      await fetchProfile();
      toast.success("Foto actualizada.");
    } catch {
      toast.error("No se pudo conectar. Inténtalo de nuevo.");
    } finally {
      setUploading(false);
    }
  };

  const removePhoto = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/profile/remove-picture`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      if (handleExpired(response)) return;
      if (!response.ok) {
        toast.error(await apiError(response, "No se pudo quitar la foto."));
        return;
      }
      await fetchProfile();
      toast.success("Foto eliminada.");
    } catch {
      toast.error("No se pudo conectar. Inténtalo de nuevo.");
    }
  };

  // ---------- Biografía ----------
  const saveBio = async (e) => {
    e.preventDefault();
    setSavingBio(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/profile/bio`, {
        method: "PUT",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ bio }),
      });
      if (handleExpired(response)) return;
      if (!response.ok) {
        toast.error(await apiError(response, "No se pudo guardar la biografía."));
        return;
      }
      const data = await response.json();
      setProfile((prev) => ({ ...prev, bio: data.bio ?? bio }));
      setEditingBio(false);
      toast.success("Biografía guardada.");
    } catch {
      toast.error("No se pudo conectar. Inténtalo de nuevo.");
    } finally {
      setSavingBio(false);
    }
  };

  const cancelBio = () => {
    setBio(profile?.bio || "");
    setEditingBio(false);
  };

  // ---------- Nombre de usuario ----------
  const saveUsername = async (e) => {
    e.preventDefault();
    const wanted = username.trim();
    const error = usernameError(wanted);
    if (error) {
      setNameError(error);
      return;
    }
    setSavingName(true);
    setNameError("");
    try {
      const response = await fetch(`${BACKEND_URL}/api/profile/username`, {
        method: "PUT",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ username: wanted }),
      });
      if (handleExpired(response)) return;
      if (!response.ok) {
        // 400 = no cumple las reglas, 409 = ya lo usa otra persona
        setNameError(await apiError(response, "No se pudo cambiar el nombre de usuario."));
        return;
      }
      const data = await response.json();
      setProfile((prev) => ({ ...prev, username: data.username }));
      setUsername(data.username);
      setEditingName(false);
      // La barra de navegación lee el nombre del store: lo recargamos.
      actions.getUser(localStorage.getItem("token"));
      // Tus notas muestran el autor: las pedimos otra vez con el nombre nuevo.
      fetchNotes().catch(() => {});
      toast.success("Nombre de usuario actualizado.");
    } catch {
      setNameError("No se pudo conectar. Inténtalo de nuevo.");
    } finally {
      setSavingName(false);
    }
  };

  const cancelUsername = () => {
    setUsername(profile?.username || "");
    setNameError("");
    setEditingName(false);
  };

  // ---------- Votos y favoritos en "Mis notas" ----------
  // Optimista: el contador cambia en cuanto pulsas y la petición va detrás.
  // Si la API falla, recargamos las notas para volver a los datos reales.
  const handleVote = async (noteId, voteType) => {
    setNotes((prev) => prev.map((n) => (n.note_id === noteId ? applyVote(n, voteType) : n)));
    const result = await postVote({ noteId, voteType });
    if (!result.ok) {
      toast.error(result.msg || "No se pudo registrar el voto.");
      fetchNotes().catch(() => {});
    }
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
    setNotes((prev) => prev.filter((n) => n.note_id !== id));
    actions.getFavorites(); // por si estaba en tus favoritos
    toast.success("Nota eliminada.");
    // true: la tarjeta sabe que se borró de verdad y sale arrugándose.
    return true;
  };

  const favorites = Array.isArray(store.favorites) ? store.favorites : [];
  const isFavorite = (id) => favorites.some((f) => (f.note_id ?? f.id) === id);

  const toggleFavorite = async (note) => {
    const id = note.note_id ?? note.id;
    try {
      await toggleFavoriteNote(actions, id, isFavorite(id));
    } catch {
      toast.error("No se pudo actualizar favoritos.");
    }
  };

  // ---------- Render ----------
  if (loading) {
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

  if (!profile) {
    return (
      <main className={pageClass}>
        <div className="tw:mx-auto tw:max-w-md tw:px-4 tw:py-20 tw:text-center">
          <h1 className={`${headingClass} tw:text-2xl`}>No se pudo cargar el perfil</h1>
          <button type="button" className={`${btnPrimary} tw:mt-6`} onClick={() => window.location.reload()}>
            Reintentar
          </button>
        </div>
      </main>
    );
  }

  const initials = `${profile.first_name?.[0] || ""}${profile.last_name?.[0] || ""}`.toUpperCase() || "?";
  const photo = profile.profile_picture_url;

  return (
    <main className={pageClass}>
      <div className="tw:mx-auto tw:max-w-6xl tw:px-4 tw:py-8">
        {/* Cabecera: foto, nombre y biografía */}
        <section className={`${cardClass} tw:flex tw:flex-col tw:gap-6 tw:p-6 tw:md:flex-row tw:md:items-start`}>
          <div className="tw:flex tw:flex-col tw:items-center tw:gap-3">
            {/* La foto es un botón: abre el selector de archivos del sistema */}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              aria-label={photo ? "Cambiar foto de perfil" : "Subir foto de perfil"}
              className={`tw:group tw:relative tw:size-32 tw:overflow-hidden tw:rounded-full tw:border-0 tw:bg-note-blue-paper tw:p-0 tw:text-note-blue-ink tw:cursor-pointer tw:dark:bg-note-blue-paper-night tw:dark:text-note-blue-ink-night ${focusRing}`}
            >
              {photo ? (
                <img src={photo} alt="" className="tw:size-full tw:object-cover" />
              ) : (
                <span className="tw:font-display tw:text-4xl tw:font-bold">{initials}</span>
              )}
              <span className="tw:absolute tw:inset-0 tw:flex tw:flex-col tw:items-center tw:justify-center tw:gap-1 tw:bg-black/55 tw:text-xs tw:font-semibold tw:text-white tw:opacity-0 tw:transition-opacity tw:group-hover:opacity-100 tw:group-focus-visible:opacity-100">
                <FiCamera size={20} aria-hidden="true" />
                Cambiar
              </span>
              {uploading && (
                <span className="tw:absolute tw:inset-0 tw:flex tw:items-center tw:justify-center tw:bg-black/55 tw:text-xs tw:font-semibold tw:text-white">
                  Subiendo…
                </span>
              )}
            </button>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg" onChange={handleFile} className="tw:hidden" />
            {photo && (
              <ConfirmButton
                question="¿Quitar la foto?"
                confirmLabel="Sí, quitar"
                onConfirm={removePhoto}
                className={`${btnGhost} tw:min-h-9 tw:border-0 tw:px-3 tw:text-sm`}
              >
                Quitar foto
              </ConfirmButton>
            )}
          </div>

          <div className="tw:min-w-0 tw:flex-1">
            <h1 className={`${headingClass} tw:text-3xl tw:break-words`}>
              {profile.first_name} {profile.last_name}
            </h1>
            {editingName ? (
              <form onSubmit={saveUsername} className="tw:mt-2 tw:mb-4" noValidate>
                <label htmlFor="username" className={labelClass}>Nombre de usuario</label>
                <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
                  <div className="tw:relative tw:min-w-0 tw:flex-1 tw:basis-56">
                    <span aria-hidden="true" className="tw:pointer-events-none tw:absolute tw:top-1/2 tw:left-4 tw:-translate-y-1/2 tw:text-gray-500 tw:dark:text-gray-400">@</span>
                    <input
                      id="username"
                      className={`${inputClass} tw:pl-8`}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      maxLength={20}
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      aria-describedby="username-hint"
                      aria-invalid={nameError ? "true" : undefined}
                      autoFocus
                    />
                  </div>
                  <LoadingButton type="submit" className={btnPrimary} loading={savingName} loadingText="Guardando…">
                    Guardar
                  </LoadingButton>
                  <button type="button" className={btnGhost} onClick={cancelUsername}>Cancelar</button>
                </div>
                <p id="username-hint" role={nameError ? "alert" : undefined} className={`tw:mt-1 tw:mb-0 tw:text-xs ${nameError ? "tw:text-red-700 tw:dark:text-red-300" : "tw:text-gray-600 tw:dark:text-gray-400"}`}>
                  {nameError || USERNAME_RULES}
                </p>
              </form>
            ) : (
              <div className="tw:mt-1 tw:mb-4 tw:flex tw:flex-wrap tw:items-center tw:gap-x-2 tw:gap-y-1">
                <span className="tw:text-gray-600 tw:dark:text-gray-300">@{profile.username}</span>
                <button type="button" className={`${btnGhost} tw:min-h-9 tw:px-3 tw:text-sm`} onClick={() => setEditingName(true)} aria-label="Cambiar nombre de usuario">
                  <FiEdit2 aria-hidden="true" /> Cambiar
                </button>
              </div>
            )}

            {editingBio ? (
              <form onSubmit={saveBio}>
                <label htmlFor="bio" className={labelClass}>Biografía</label>
                <textarea
                  id="bio"
                  className={textareaClass}
                  rows={4}
                  maxLength={BIO_MAX}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Cuéntale a la comunidad algo sobre ti"
                  autoFocus
                />
                <div className="tw:mt-3 tw:flex tw:flex-wrap tw:items-center tw:gap-2">
                  <LoadingButton type="submit" className={btnPrimary} loading={savingBio} loadingText="Guardando…">
                    Guardar
                  </LoadingButton>
                  <button type="button" className={btnGhost} onClick={cancelBio}>Cancelar</button>
                  <span className="tw:ml-auto tw:text-xs tw:text-gray-500 tw:dark:text-gray-400">{bio.length}/{BIO_MAX}</span>
                </div>
              </form>
            ) : (
              <div className="tw:flex tw:items-start tw:gap-2">
                <p className={`tw:m-0 tw:flex-1 tw:whitespace-pre-line tw:leading-relaxed ${profile.bio ? "" : "tw:italic tw:text-gray-500 tw:dark:text-gray-400"}`}>
                  {profile.bio || "Aún no has escrito tu biografía."}
                </p>
                <button type="button" className={`${btnGhost} tw:min-h-9 tw:px-3 tw:text-sm`} onClick={() => setEditingBio(true)}>
                  <FiEdit2 aria-hidden="true" /> Editar
                </button>
              </div>
            )}

            <dl className="tw:mt-6 tw:mb-0 tw:flex tw:flex-wrap tw:gap-x-8 tw:gap-y-4 tw:text-sm">
              <div>
                <dt className="tw:text-gray-500 tw:dark:text-gray-400">Notas</dt>
                <dd className={statNumber}>{notes.length}</dd>
              </div>
              <div>
                <dt className="tw:text-gray-500 tw:dark:text-gray-400">Favoritos</dt>
                <dd className={statNumber}>
                  <Link to="/favorites" className="tw:text-inherit tw:no-underline tw:hover:underline">{favorites.length}</Link>
                </dd>
              </div>
              <div>
                <dt className="tw:text-gray-500 tw:dark:text-gray-400">Me gusta recibidos</dt>
                <dd className={statNumber}>{stats.likes}</dd>
              </div>
              <div>
                <dt className="tw:text-gray-500 tw:dark:text-gray-400">Comentarios recibidos</dt>
                <dd className={statNumber}>{stats.comments}</dd>
              </div>
            </dl>

            {/* De qué escribes: una barra con un trozo por etiqueta, del color
                de sus post-its, que crece al entrar. La lista de debajo da los
                mismos datos en texto (la barra sola no la lee un lector de
                pantalla, por eso es aria-hidden). */}
            {stats.tags.length > 0 && (
              <div className="tw:mt-6">
                <h2 className="tw:m-0 tw:mb-2 tw:text-sm tw:font-semibold tw:text-gray-500 tw:dark:text-gray-400">De qué escribes</h2>
                <div aria-hidden="true" className="tw:flex tw:h-3 tw:w-full tw:max-w-md tw:gap-0.5 tw:overflow-hidden tw:rounded-full">
                  {stats.tags.map((tag, i) => (
                    <motion.span
                      key={tag.name}
                      initial={{ flexGrow: 0 }}
                      animate={{ flexGrow: tag.count }}
                      transition={{ duration: 0.6, delay: 0.1 + i * 0.08, ease: [0.2, 0.8, 0.2, 1] }}
                      className={`tw:basis-0 tw:border tw:border-solid tw:border-black/10 tw:dark:border-white/10 ${tag.palette.chip}`}
                    />
                  ))}
                </div>
                <ul className="tw:m-0 tw:mt-3 tw:flex tw:list-none tw:flex-wrap tw:gap-2 tw:p-0">
                  {stats.tags.map((tag) => (
                    <li key={tag.name} className={`tw:rounded-full tw:px-3 tw:py-1 tw:text-xs tw:font-semibold ${tag.palette.chip}`}>
                      {tag.name} · {tag.percent} %
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        {/* Mis notas */}
        <section aria-labelledby="my-notes" className="tw:mt-10">
          <div className="tw:mb-4 tw:flex tw:items-center tw:justify-between tw:gap-3">
            <h2 id="my-notes" className={`${headingClass} tw:text-2xl`}>Mis notas</h2>
            <button type="button" className={btnPrimary} onClick={openNewNote}>Nueva nota</button>
          </div>

          {notes.length === 0 ? (
            <EmptyState
              glyph="pencil"
              color="green"
              titleAs="h3"
              title="Aún no has publicado notas"
              text="¡Escribe la primera y compártela con la comunidad!"
              action={<button type="button" className={btnPrimary} onClick={openNewNote}>Escribir mi primera nota</button>}
            />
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
                    onDelete={handleDelete}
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

export default Profile;

// Zilla Slab dibuja por defecto cifras "de estilo antiguo": el 0 es tan bajo
// como una "o" y parecía una letra. lining-nums pide las cifras de altura
// completa, y tabular-nums que todas midan lo mismo.
const statNumber = "tw:m-0 tw:font-display tw:text-xl tw:font-bold tw:lining-nums tw:tabular-nums";
