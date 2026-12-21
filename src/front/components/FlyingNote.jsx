import React, { useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import PropTypes from "prop-types";
import { useAnimate } from "motion/react";
import { getNotePalette } from "../lib/notePalette";

// El post-it que "vuela" del modal al tablero al publicar.
//
// Por qué una copia y no el modal de verdad: el modal es un <dialog>, que el
// navegador pinta en una capa aparte por encima de todo (la "top layer"). Al
// cerrarlo desaparece de golpe, así que no se puede animar hasta la lista.
// En su lugar pintamos una copia del papel justo donde estaba el modal
// (posición "fixed", medida con getBoundingClientRect) y la llevamos hasta el
// hueco de la nota nueva en la cuadrícula.
//
// La técnica se llama FLIP (First, Last, Invert, Play): medimos dónde está
// (First) y dónde tiene que acabar (Last), y animamos solo transform
// (translate y scale) entre las dos posiciones. Es lo más fluido para el
// navegador porque no recalcula el diseño de la página en cada fotograma.
//
// El texto se desvanece al despegar: al escalar el papel con escalas
// distintas en ancho y alto, las letras se deformarían. Lo que vuela es el
// papel de color; al aterrizar aparece la tarjeta real con su texto.
export const FlyingNote = ({ note, from, onDone }) => {
  const [scope, animate] = useAnimate();
  const id = note.note_id ?? note.id;
  const palette = getNotePalette(note.tags);

  useLayoutEffect(() => {
    let cancelled = false;
    const fly = async () => {
      // La tarjeta de destino ya está en la lista (invisible), con data-note-id.
      const target = document.querySelector(`[data-note-id="${id}"]`);
      const ghost = scope.current;
      if (!ghost) return;
      if (!target) {
        // No está a la vista (por ejemplo, otra página): solo se desvanece.
        await animate(ghost, { opacity: 0, scale: 0.9 }, { duration: 0.2 });
      } else {
        const to = target.getBoundingClientRect();
        animate("[data-ghost-text]", { opacity: 0 }, { duration: 0.12 });
        await animate(
          ghost,
          {
            x: to.left - from.left,
            y: to.top - from.top,
            scaleX: to.width / from.width,
            scaleY: to.height / from.height,
          },
          // Muelle con un pequeño rebote: el post-it "se pega" al llegar.
          { type: "spring", stiffness: 230, damping: 24 }
        );
      }
      if (!cancelled) onDone();
    };
    fly();
    return () => {
      cancelled = true;
    };
    // Solo al montar: cada vuelo es un componente nuevo (key por nota).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return createPortal(
    <div
      ref={scope}
      aria-hidden="true"
      className={`ui-v2 tw:pointer-events-none tw:fixed tw:z-50 tw:overflow-hidden tw:rounded-note tw:p-6 tw:font-sans tw:shadow-2xl tw:dark:shadow-black/50 ${palette.paper} ${palette.ink}`}
      style={{ left: from.left, top: from.top, width: from.width, height: from.height, transformOrigin: "0 0" }}
    >
      <div data-ghost-text="">
        <p className="tw:m-0 tw:font-display tw:text-2xl tw:font-bold">{note.title}</p>
        <p className="tw:mt-3 tw:mb-0 tw:text-lg">{note.content}</p>
      </div>
    </div>,
    document.body
  );
};

FlyingNote.propTypes = {
  note: PropTypes.object.isRequired,
  from: PropTypes.shape({
    left: PropTypes.number,
    top: PropTypes.number,
    width: PropTypes.number,
    height: PropTypes.number,
  }).isRequired,
  onDone: PropTypes.func.isRequired,
};

export default FlyingNote;
