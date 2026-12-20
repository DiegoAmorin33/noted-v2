import React, { forwardRef, useCallback, useLayoutEffect, useRef } from "react";
import PropTypes from "prop-types";

// Un <textarea> que crece mientras escribes, en vez de mostrar una barra de
// scroll dentro de un cuadro pequeño. Al llegar a maxHeight deja de crecer y
// entonces sí aparece el scroll (para que una nota larga no se salga de la
// pantalla).
//
// Cómo funciona: scrollHeight es la altura que necesitaría el contenido.
// En cada cambio de texto ponemos la altura en "auto" (para que también pueda
// encoger si borras) y luego la igualamos a scrollHeight.
// useLayoutEffect (y no useEffect) mide antes de que el navegador pinte, así
// no se ve un "salto" de un fotograma.
//
// forwardRef: quien lo usa puede seguir dándole una ref (por ejemplo, para
// mover el foco aquí si hay un error), igual que a un <textarea> normal.
export const AutoGrowTextarea = forwardRef(function AutoGrowTextarea(
  { value, maxHeight = 420, style, ...props },
  forwardedRef
) {
  const innerRef = useRef(null);

  // Guardamos el nodo en nuestra ref y en la de fuera (sea función u objeto).
  const setRefs = useCallback(
    (node) => {
      innerRef.current = node;
      if (typeof forwardedRef === "function") forwardedRef(node);
      else if (forwardedRef) forwardedRef.current = node;
    },
    [forwardedRef]
  );

  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    el.style.height = "auto";
    const next = Math.min(el.scrollHeight, maxHeight);
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [value, maxHeight]);

  return <textarea ref={setRefs} value={value} rows={3} style={{ resize: "none", ...style }} {...props} />;
});

AutoGrowTextarea.propTypes = {
  value: PropTypes.string.isRequired,
  maxHeight: PropTypes.number,
  style: PropTypes.object,
};

export default AutoGrowTextarea;
