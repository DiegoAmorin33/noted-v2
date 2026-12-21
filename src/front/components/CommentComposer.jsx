import React, { useRef } from "react";
import PropTypes from "prop-types";
import { AutoGrowTextarea } from "../ui/AutoGrowTextarea";
import { LoadingButton } from "../ui/LoadingButton";
import { SUBMIT_SHORTCUT, SUBMIT_SHORTCUT_ARIA, isSubmitShortcut } from "../lib/keys";
import { btnPrimary, cardClass, labelClass, textareaClass } from "../ui/styles";

// El campo para escribir un comentario.
//
// - Crece mientras escribes (AutoGrowTextarea, el mismo del post-it).
// - Ctrl+Enter (Cmd+Enter en Mac) envía, igual que al publicar una nota.
// - El contador solo aparece al acercarse al límite (80 %): mientras escribes
//   algo corto, un "12/1000" es ruido.
// - "sending" bloquea el botón mientras la petición está en marcha, para que
//   un doble clic no publique el comentario dos veces.
//
// El componente no hace la petición: la hace la página (NoteDetail) en
// onSubmit. Así este archivo solo se ocupa de cómo se escribe.
export const CommentComposer = ({ value, onChange, onSubmit, sending = false, max }) => {
  const formRef = useRef(null);
  const nearLimit = value.length >= max * 0.8;

  const onKeyDown = (e) => {
    if (isSubmitShortcut(e)) {
      e.preventDefault();
      formRef.current?.requestSubmit();
    }
  };

  return (
    <form ref={formRef} onSubmit={onSubmit} className={`${cardClass} tw:mb-6 tw:p-4`}>
      <label htmlFor="new-comment" className={labelClass}>Agregar un comentario</label>
      <AutoGrowTextarea
        id="new-comment"
        className={textareaClass}
        rows={2}
        maxHeight={260}
        maxLength={max}
        placeholder="¿Qué opinas?"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        aria-describedby={nearLimit ? "new-comment-count" : undefined}
      />
      <div className="tw:mt-3 tw:flex tw:flex-wrap tw:items-center tw:justify-end tw:gap-3">
        <p className="tw:m-0 tw:mr-auto tw:hidden tw:text-xs tw:text-gray-500 tw:sm:block tw:dark:text-gray-400">
          <kbd className="tw:rounded tw:bg-black/5 tw:px-1.5 tw:py-0.5 tw:font-sans tw:text-current tw:shadow-none tw:dark:bg-white/10">{SUBMIT_SHORTCUT}</kbd> para enviar
        </p>
        {nearLimit && (
          <span
            id="new-comment-count"
            className={`tw:text-xs tw:font-semibold ${value.length >= max ? "tw:text-red-700 tw:dark:text-red-300" : "tw:text-gray-600 tw:dark:text-gray-300"}`}
          >
            {value.length}/{max}
          </span>
        )}
        <LoadingButton
          type="submit"
          className={btnPrimary}
          loading={sending}
          loadingText="Enviando…"
          disabled={!value.trim()}
          aria-keyshortcuts={SUBMIT_SHORTCUT_ARIA}
        >
          Enviar
        </LoadingButton>
      </div>
    </form>
  );
};

CommentComposer.propTypes = {
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
  sending: PropTypes.bool,
  max: PropTypes.number.isRequired,
};

export default CommentComposer;
