import { useEffect, useRef, useState } from "react";

// Distancia (px) que hay que arrastrar para que al soltar se actualice.
const THRESHOLD = 70;
// Máximo que se estira el indicador, para que no baje sin fin.
const MAX_PULL = 110;

// "Arrastra hacia abajo para actualizar", como en las apps de redes sociales.
//
// Solo funciona con el dedo (eventos touch) y solo si la página está arriba
// del todo (window.scrollY === 0); si no, el gesto es un scroll normal.
// Devuelve cuánto se ha arrastrado, para dibujar el indicador.
//
// Nota: algunos navegadores móviles (Chrome en Android) tienen su propio
// "tirar para recargar" que recarga la página entera. Para que no se pisen,
// mientras el hook está activo ponemos overscroll-behavior-y: none en <html>
// y <body>. MDN dice que esta propiedad sirve para quitar el "pull to
// refresh" del navegador; usamos "none" porque es el valor más estricto.
export const usePullToRefresh = (onRefresh, enabled = true) => {
  const [distance, setDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef(null);
  const distanceRef = useRef(0);
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  useEffect(() => {
    if (!enabled) return undefined;

    const targets = [document.documentElement, document.body];
    const previous = targets.map((el) => el.style.overscrollBehaviorY);
    targets.forEach((el) => {
      el.style.overscrollBehaviorY = "none";
    });

    const onStart = (e) => {
      startY.current = window.scrollY === 0 ? e.touches[0].clientY : null;
    };
    const onMove = (e) => {
      if (startY.current === null) return;
      const delta = e.touches[0].clientY - startY.current;
      // Resistencia: el indicador baja a la mitad de lo que baja el dedo.
      const next = delta > 0 ? Math.min(delta / 2, MAX_PULL) : 0;
      distanceRef.current = next;
      setDistance(next);
    };
    const onEnd = async () => {
      if (startY.current === null) return;
      startY.current = null;
      const pulled = distanceRef.current;
      distanceRef.current = 0;
      setDistance(0);
      if (pulled >= THRESHOLD) {
        setRefreshing(true);
        try {
          await onRefreshRef.current();
        } finally {
          setRefreshing(false);
        }
      }
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      targets.forEach((el, i) => {
        el.style.overscrollBehaviorY = previous[i];
      });
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, [enabled]);

  return { distance, ready: distance >= THRESHOLD, refreshing };
};

export default usePullToRefresh;
