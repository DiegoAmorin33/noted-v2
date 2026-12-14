import React, { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import PropTypes from "prop-types";
import { AnimatePresence, motion } from "motion/react";
import { FiArrowLeft, FiEdit2, FiThumbsDown, FiThumbsUp, FiTrash2 } from "react-icons/fi";
import { BACKEND_URL } from "../config";
import { getNotePalette, getTagName } from "../lib/notePalette";
import { formatExact, formatRelative } from "../lib/dates";
import { profilePath } from "../lib/usernames";
import { toast } from "../ui/toast";
import { GUEST_MESSAGE, isGuest, useGuest } from "../lib/guest";
import { applyVote, postVote } from "../lib/vote";
import ConfirmButton from "../ui/ConfirmButton";
import {
  btnGhost, btnPrimary, cardClass, focusRing, headingClass, iconBtn, labelClass, pageClass, textLink, textareaClass,
} from "../ui/styles";

const COMMENT_MAX = 1000; // igual que MAX_LEN["comment"] en backend/api/routes.py

// Botón de voto (pulgar arriba/abajo). aria-pressed dice si ya votaste.
const VoteButton = ({ active, tone, label, count, onClick, children }) => (
  <motion.button
    type="button"
    onClick={onClick}
    aria-label={label}
    aria-pressed={active}
    title={label}
    whileTap={{ scale: 0.85 }}
    className={`tw:inline-flex tw:min-h-11 tw:min-w-11 tw:items-center tw:justify-center tw:gap-1.5 tw:rounded-full tw:border-0 tw:px-3 tw:text-sm tw:font-semibold tw:cursor-pointer ${focusRing} ${
      active
        ? tone === "up"
          ? "tw:bg-green-700 tw:text-white tw:dark:bg-green-400 tw:dark:text-gray-950"
          : "tw:bg-red-700 tw:text-white tw:dark:bg-red-400 tw:dark:text-gray-950"
        : "tw:bg-black/5 tw:text-current tw:hover:bg-black/10 tw:dark:bg-white/10 tw:dark:hover:bg-white/15"
    }`}
  >
    {children}
    {count !== undefined && <span>{count}</span>}
  </motion.button>
);

VoteButton.propTypes = {
  active: PropTypes.bool,
  tone: PropTypes.oneOf(["up", "down"]).isRequired,
  label: PropTypes.string.isRequired,
  count: PropTypes.number,
  onClick: PropTypes.func.isRequired,
  children: PropTypes.node,
};

const NoteDetail = () => {
  const guest = useGuest();
  const [commentText, setCommentText] = useState("");
  const [note, setNote] = useState(null);
  const [comments, setComments] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [userVotes, setUserVotes] = useState({});

  // Estados para la edición de comentarios 
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editedContent, setEditedContent] = useState("");

  // Se cambió "noteId" a "id" para que coincida con la URL de Home
  const { id } = useParams();
  const navigate = useNavigate();

  const API_URL = BACKEND_URL;

  // Función para obtener los comentarios 
  const fetchComments = async () => {
    try {
      const response = await fetch(`${API_URL}/api/notes/${id}/comments`);
      if (response.ok) {
        const data = await response.json();
        setComments(data.reverse());
        
        // Obtener votos del usuario para los comentarios
        const token = localStorage.getItem("token");
        if (token) {
          const votePromises = data.map(comment => 
            getUserVoteForComment(comment.comment_id)
          );
          
          const votes = await Promise.all(votePromises);
          const votesMap = {};
          data.forEach((comment, index) => {
            votesMap[comment.comment_id] = votes[index];
          });
          
          setUserVotes(prev => ({...prev, ...votesMap}));
        }
      } else {
        console.error("Error al obtener los comentarios.");
      }
    } catch (error) {
      console.error("Error en la conexión:", error);
    }
  };

  // Función para obtener los detalles de la nota 
  const fetchNote = async () => {
    try {
      // Mandamos el token (si hay) para que la API diga si la nota es nuestra
      // (is_owner). La API ya no devuelve el id del autor.
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_URL}/api/notes/${id}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (response.ok) {
        const data = await response.json();
        setNote(data);
        
        // La API ya trae tu voto (my_vote) cuando mandas el token.
        if (token) {
          setUserVotes(prev => ({...prev, [id]: data.my_vote || 0}));
        }
      } else {
        console.error("Error al obtener la nota.");
        setNote(null);
      }
    } catch (error) {
      console.error("Error en la conexión:", error);
      setNote(null);
    }
  };

  // Función para obtener el voto del usuario para un comentario
  const getUserVoteForComment = async (commentId) => {
    const token = localStorage.getItem("token");
    if (!token) return 0;
    
    try {
      const response = await fetch(`${API_URL}/api/votes/my-vote?comment_id=${commentId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        return data.vote_type;
      }
      return 0;
    } catch (error) {
      console.error("Error obteniendo voto:", error);
      return 0;
    }
  };

  // Función para obtener el usuario actual 
  const fetchCurrentUser = async () => {
    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      const response = await fetch(`${API_URL}/api/profile`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (response.ok) {
        const data = await response.json();
        setCurrentUser(data);
      } else {
        console.error("Error al obtener el usuario actual.");
        setCurrentUser(null);
      }
    } catch (error) {
      console.error("Error de conexión:", error);
      setCurrentUser(null);
    }
  };

  // Voto optimista: se pinta al instante y la petición va detrás. Si la API
  // falla, recargamos los datos reales. Pulsar el mismo voto lo quita.
  const handleVote = async (elementId, voteType, isNote = true) => {
    if (!localStorage.getItem("token")) {
      toast.info(isGuest() ? GUEST_MESSAGE : "Inicia sesión para votar.");
      return;
    }
    const prevVote = userVotes[elementId] || 0;
    setUserVotes((prev) => ({ ...prev, [elementId]: prevVote === voteType ? 0 : voteType }));
    if (isNote) {
      setNote((prev) => {
        const updated = applyVote({ ...prev, my_vote: prevVote }, voteType);
        return { ...prev, positive_votes: updated.positive_votes, negative_votes: updated.negative_votes };
      });
    }

    const result = await postVote(isNote ? { noteId: Number(elementId), voteType } : { commentId: elementId, voteType });
    if (!result.ok) {
      toast.error(result.msg || "No se pudo registrar el voto.");
      setUserVotes((prev) => ({ ...prev, [elementId]: prevVote }));
      if (isNote) fetchNote();
    }
  };

  // Carga inicial de datos 
  useEffect(() => {
    if (!id) return;

    const loadData = async () => {
      setIsLoading(true);
      await Promise.all([
        fetchNote(),
        fetchComments(),
        fetchCurrentUser()
      ]);
      setIsLoading(false);
    };

    loadData();

  }, [id]);

  // Manejador para el cambio de comentario 
  const handleCommentChange = (e) => {
    setCommentText(e.target.value);
  };

  // Función para comentar la nota 
  const handlePostComment = async (e) => {
    e?.preventDefault();
    const token = localStorage.getItem("token");
    if (!token) {
      toast.info(isGuest() ? GUEST_MESSAGE : "Inicia sesión para comentar.");
      return;
    }
    if (!commentText.trim()) {
      toast.error("El comentario no puede estar vacío.");
      return;
    }
    try {
      const response = await fetch(`${API_URL}/api/notes/${id}/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ content: commentText })
      });
      if (response.ok) {
        toast.success("Comentario publicado.");
        setCommentText("");
        fetchComments();
      } else {
        const errorData = await response.json();
        toast.error(errorData.msg || "No se pudo publicar el comentario.");
      }
    } catch (error) {
      console.error("Error en la conexión:", error);
      toast.error("No se pudo conectar. Inténtalo de nuevo.");
    }
  };

  // Función para eliminar la nota 
  const deleteNote = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      toast.info("Inicia sesión para eliminar notas.");
      return;
    }
    try {
      const response = await fetch(`${API_URL}/api/notes/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        },
      });

      if (response.ok) {
        toast.success("Nota eliminada.");
        navigate("/");
      } else {
        const errorData = await response.json();
        toast.error(errorData.msg || "No se pudo eliminar la nota.");
      }
    } catch (error) {
      console.error("Error en la conexión:", error);
      toast.error("No se pudo conectar. Inténtalo de nuevo.");
    }
  };

  // Lógica para renderizar el botón de eliminar nota 
  const canDeleteNote = Boolean(currentUser && note?.is_owner);

  // Lógica y funciones para editar comentarios 
  const handleEditComment = (commentId, currentContent) => {
    setEditingCommentId(commentId);
    setEditedContent(currentContent);
  };

  const handleCancelEdit = () => {
    setEditingCommentId(null);
    setEditedContent("");
  };

  const handleSaveEdit = async (commentId) => {
    const token = localStorage.getItem("token");
    if (!token) {
      toast.info("Inicia sesión para editar comentarios.");
      return;
    }

    if (!editedContent.trim()) {
      toast.error("El comentario no puede estar vacío.");
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/comments/${commentId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
        },
        body: JSON.stringify({ comment: editedContent }),
      });

      if (response.ok) {
        fetchComments();
        setEditingCommentId(null);
        setEditedContent("");
        toast.success("Comentario actualizado.");
      } else {
        const errorData = await response.json();
        toast.error(errorData.msg || errorData.error || "No se pudo actualizar el comentario.");
      }
    } catch (error) {
      console.error("Error en la conexión:", error);
      toast.error("No se pudo conectar. Inténtalo de nuevo.");
    }
  };

  // Lógica y función para eliminar comentarios 
  const handleDeleteComment = async (commentId) => {
    const token = localStorage.getItem("token");

    if (!token) {
      toast.info("Inicia sesión para eliminar comentarios.");
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/comments/${commentId}`, {
        method: "DELETE",
        headers: { "Authorization": `Bearer ${token}` },
      });

      if (response.ok) {
        fetchComments();
        toast.success("Comentario eliminado.");
      } else if (response.status === 403) {
        toast.error("No tienes permisos para eliminar este comentario.");
      } else {
        const errorData = await response.json();
        toast.error(errorData.msg || errorData.error || "No se pudo eliminar el comentario.");
      }
    } catch (error) {
      console.error("Error en la conexión:", error);
      toast.error("No se pudo conectar. Inténtalo de nuevo.");
    }
  };

  // Función para obtener el ID del usuario del token 
  const getCurrentUserId = () => {
    const token = localStorage.getItem("token");
    if (!token) return null;
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload.sub ? payload.sub.toString() : null;
    } catch (error) {
      console.error("Error decodificando token:", error);
      return null;
    }
  };

  const currentUserId = getCurrentUserId();
  const isCommentAuthor = (commentUserId) => Boolean(currentUserId) && commentUserId != null && commentUserId.toString() === currentUserId;

  const isLoggedIn = Boolean(localStorage.getItem("token"));

  // Mientras carga: un "esqueleto" con la forma del post-it, en vez de un spinner.
  if (isLoading) {
    return (
      <main className={pageClass} aria-busy="true">
        <div className="tw:mx-auto tw:max-w-3xl tw:px-4 tw:py-8">
          <span className="tw:sr-only">Cargando nota…</span>
          <div className="tw:h-80 tw:rounded-note tw:bg-gray-100 tw:motion-safe:animate-pulse tw:dark:bg-night-900" />
          <div className="tw:mt-8 tw:h-32 tw:rounded-2xl tw:bg-gray-100 tw:motion-safe:animate-pulse tw:dark:bg-night-900" />
        </div>
      </main>
    );
  }

  if (!note) {
    return (
      <main className={pageClass}>
        <div className="tw:mx-auto tw:flex tw:max-w-md tw:flex-col tw:items-center tw:gap-4 tw:px-4 tw:py-20 tw:text-center">
          <div aria-hidden="true" className="tw:size-24 tw:-rotate-3 tw:rounded-note tw:bg-note-default-paper tw:shadow-md tw:dark:bg-note-default-paper-night" />
          <h1 className={`${headingClass} tw:text-2xl`}>Nota no encontrada</h1>
          <p className="tw:m-0 tw:text-gray-600 tw:dark:text-gray-300">
            La nota que buscas no existe o ha sido eliminada.
          </p>
          <Link to="/" className={btnPrimary}>Volver al inicio</Link>
        </div>
      </main>
    );
  }

  const palette = getNotePalette(note.tags);

  return (
    <main className={pageClass}>
      <div className="tw:mx-auto tw:max-w-3xl tw:px-4 tw:pt-6 tw:pb-16">
        <button type="button" onClick={() => navigate(-1)} className={`${btnGhost} tw:mb-5 tw:border-0 tw:px-3`}>
          <FiArrowLeft aria-hidden="true" /> Volver
        </button>

        {/* La nota, como un post-it grande con el color de su etiqueta */}
        <motion.article
          initial={{ opacity: 0, y: 12, rotate: -1 }}
          animate={{ opacity: 1, y: 0, rotate: -0.4 }}
          transition={{ type: "spring", stiffness: 260, damping: 24 }}
          className={`tw:rounded-note tw:p-6 tw:shadow-lg tw:sm:p-8 tw:dark:shadow-black/40 ${palette.paper} ${palette.ink}`}
        >
          <div className="tw:flex tw:flex-wrap tw:items-start tw:justify-between tw:gap-3">
            <div className="tw:flex tw:flex-wrap tw:gap-2">
              {note.tags?.map((tag) => (
                <span
                  key={tag.tag_id || getTagName(tag)}
                  className={`tw:rounded-full tw:px-3 tw:py-1 tw:text-xs tw:font-semibold tw:tracking-wide ${getNotePalette([tag]).chip}`}
                >
                  {getTagName(tag)}
                </span>
              ))}
            </div>
            {canDeleteNote && (
              <ConfirmButton
                question="¿Eliminar esta nota?"
                onConfirm={deleteNote}
                label="Eliminar nota"
                className={iconBtn}
              >
                <FiTrash2 size={20} aria-hidden="true" />
              </ConfirmButton>
            )}
          </div>

          <h1 className="tw:mt-4 tw:mb-2 tw:font-display tw:text-3xl tw:font-bold tw:leading-tight tw:break-words tw:sm:text-4xl">
            {note.title}
          </h1>
          <p className="tw:m-0 tw:text-sm tw:opacity-85" title={formatExact(note.created_at)}>
            {note.is_anonymous || !note.user_info ? (
              "Anónimo"
            ) : (
              <Link to={profilePath(note.user_info.username)} className={`tw:rounded tw:font-semibold tw:text-inherit tw:no-underline tw:hover:underline ${focusRing}`}>
                @{note.user_info.username}
              </Link>
            )}
            {note.created_at && ` · ${formatRelative(note.created_at)}`}
          </p>

          <p className="tw:mt-5 tw:mb-0 tw:whitespace-pre-line tw:text-lg tw:leading-relaxed tw:break-words">
            {note.content}
          </p>

          <div className="tw:mt-6 tw:flex tw:gap-2">
            <VoteButton active={userVotes[id] === 1} tone="up" label="Me gusta" count={note.positive_votes || 0} onClick={() => handleVote(id, 1, true)}>
              <FiThumbsUp aria-hidden="true" />
            </VoteButton>
            <VoteButton active={userVotes[id] === -1} tone="down" label="No me gusta" count={note.negative_votes || 0} onClick={() => handleVote(id, -1, true)}>
              <FiThumbsDown aria-hidden="true" />
            </VoteButton>
          </div>
        </motion.article>

        {/* Comentarios */}
        <section aria-labelledby="comments-title" className="tw:mt-10">
          <h2 id="comments-title" className={`${headingClass} tw:mb-4 tw:text-xl`}>
            Comentarios <span className="tw:font-normal tw:text-gray-500 tw:dark:text-gray-400">({comments.length})</span>
          </h2>

          {isLoggedIn ? (
            <form onSubmit={handlePostComment} className={`${cardClass} tw:mb-6 tw:p-4`}>
              <label htmlFor="new-comment" className={labelClass}>Agregar un comentario</label>
              <textarea
                id="new-comment"
                className={textareaClass}
                rows={3}
                maxLength={COMMENT_MAX}
                placeholder="¿Qué opinas?"
                value={commentText}
                onChange={handleCommentChange}
              />
              <div className="tw:mt-3 tw:flex tw:items-center tw:justify-between tw:gap-3">
                <span className="tw:text-xs tw:text-gray-500 tw:dark:text-gray-400" aria-live="polite">
                  {commentText.length}/{COMMENT_MAX}
                </span>
                <button type="submit" className={btnPrimary} disabled={!commentText.trim()}>
                  Publicar
                </button>
              </div>
            </form>
          ) : (
            <p className={`${cardClass} tw:mb-6 tw:p-4 tw:text-center tw:text-gray-700 tw:dark:text-gray-300`}>
              {guest ? (
                <>
                  Estás como invitado. <Link to="/RegisterForm" className={textLink}>Crea una cuenta</Link> para comentar y votar.
                </>
              ) : (
                <>
                  <Link to="/login" className={textLink}>Inicia sesión</Link> para comentar y votar.
                </>
              )}
            </p>
          )}

          {comments.length === 0 && (
            <p className="tw:py-6 tw:text-center tw:text-gray-500 tw:dark:text-gray-400">
              Todavía no hay comentarios. ¡Sé el primero!
            </p>
          )}

          <ul className="tw:m-0 tw:flex tw:list-none tw:flex-col tw:gap-3 tw:p-0">
            <AnimatePresence initial={false}>
              {comments.map((comment) => {
                const mine = isCommentAuthor(comment.user_id);
                const editing = editingCommentId === comment.comment_id;
                return (
                  <motion.li
                    key={comment.comment_id}
                    layout
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 24 }}
                    className={`${cardClass} tw:p-4`}
                  >
                    <div className="tw:flex tw:flex-wrap tw:items-baseline tw:justify-between tw:gap-2">
                      <p className="tw:m-0 tw:text-sm">
                        {/* Los comentarios nunca son anónimos: siempre enlazan al perfil */}
                        <Link to={profilePath(comment.username)} className={`tw:group tw:rounded tw:text-inherit tw:no-underline ${focusRing}`}>
                          <span className="tw:font-semibold tw:group-hover:underline">
                            {[comment.first_name, comment.last_name].filter(Boolean).join(" ") || comment.username}
                          </span>{" "}
                          <span className="tw:text-gray-500 tw:dark:text-gray-400">@{comment.username}</span>
                        </Link>
                      </p>
                      <span className="tw:text-xs tw:text-gray-500 tw:dark:text-gray-400" title={formatExact(comment.created_at)}>
                        {formatRelative(comment.created_at)}
                        {comment.updated_at && comment.updated_at !== comment.created_at && " · editado"}
                      </span>
                    </div>

                    {editing ? (
                      <div className="tw:mt-3">
                        <label htmlFor={`edit-${comment.comment_id}`} className="tw:sr-only">Editar comentario</label>
                        <textarea
                          id={`edit-${comment.comment_id}`}
                          className={textareaClass}
                          rows={3}
                          maxLength={COMMENT_MAX}
                          value={editedContent}
                          onChange={(e) => setEditedContent(e.target.value)}
                          autoFocus
                        />
                        <div className="tw:mt-2 tw:flex tw:gap-2">
                          <button type="button" className={btnPrimary} onClick={() => handleSaveEdit(comment.comment_id)}>Guardar</button>
                          <button type="button" className={btnGhost} onClick={handleCancelEdit}>Cancelar</button>
                        </div>
                      </div>
                    ) : (
                      <p className="tw:mt-2 tw:mb-0 tw:whitespace-pre-line tw:leading-relaxed tw:break-words">{comment.content}</p>
                    )}

                    <div className="tw:mt-2 tw:-ml-2 tw:flex tw:flex-wrap tw:items-center tw:gap-1">
                      <VoteButton active={userVotes[comment.comment_id] === 1} tone="up" label="Me gusta este comentario" onClick={() => handleVote(comment.comment_id, 1, false)}>
                        <FiThumbsUp size={15} aria-hidden="true" />
                      </VoteButton>
                      <VoteButton active={userVotes[comment.comment_id] === -1} tone="down" label="No me gusta este comentario" onClick={() => handleVote(comment.comment_id, -1, false)}>
                        <FiThumbsDown size={15} aria-hidden="true" />
                      </VoteButton>
                      {mine && !editing && (
                        <>
                          <button
                            type="button"
                            className={iconBtn}
                            aria-label="Editar comentario"
                            title="Editar comentario"
                            onClick={() => handleEditComment(comment.comment_id, comment.content)}
                          >
                            <FiEdit2 size={16} aria-hidden="true" />
                          </button>
                          <ConfirmButton
                            question="¿Eliminar comentario?"
                            onConfirm={() => handleDeleteComment(comment.comment_id)}
                            label="Eliminar comentario"
                            className={iconBtn}
                          >
                            <FiTrash2 size={16} aria-hidden="true" />
                          </ConfirmButton>
                        </>
                      )}
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        </section>
      </div>
    </main>
  );
};

export default NoteDetail;
