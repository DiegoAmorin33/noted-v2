import { useSearchParams } from "react-router-dom";

// El orden, la búsqueda y la etiqueta del tablero viven en la URL:
//   /?orden=voted&q=pan&etiqueta=deportes
//
// Por qué en la URL y no en un useState:
// - Al abrir una nota y pulsar "Volver", la página de inicio se vuelve a
//   montar. Un useState empezaría de cero ("Recientes", sin búsqueda); la URL,
//   en cambio, sigue ahí, así que recuperas exactamente lo que estabas viendo.
// - Se puede compartir o guardar el enlace con el filtro puesto.
//
// replace: cambiar el orden no crea una entrada nueva en el historial (si no,
// "atrás" iría pasando por cada orden que probaste).
// preventScrollReset: sin esto, ScrollRestoration subiría la página al
// principio en cada cambio, porque cuenta como una navegación.
export const FEED_SORTS = ["recent", "voted", "commented"];
const DEFAULT_SORT = "recent";

export const useFeedView = () => {
  const [params, setParams] = useSearchParams();
  const raw = params.get("orden");
  const sort = FEED_SORTS.includes(raw) ? raw : DEFAULT_SORT;
  const query = params.get("q") ?? "";
  // La etiqueta se guarda en minúsculas: así "Deportes" y "deportes" son la
  // misma y el enlace no depende de cómo se escribió.
  const tag = (params.get("etiqueta") ?? "").toLowerCase();

  // Cambia el orden, la búsqueda, la etiqueta o varias cosas en UNA llamada.
  // Dos llamadas seguidas a setParams no se suman: la segunda pisaría a la
  // primera.
  const setView = (changes) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if ("sort" in changes) {
          if (changes.sort === DEFAULT_SORT) next.delete("orden");
          else next.set("orden", changes.sort);
        }
        if ("query" in changes) {
          const q = changes.query.trim();
          if (q) next.set("q", q);
          else next.delete("q");
        }
        if ("tag" in changes) {
          const t = (changes.tag || "").trim().toLowerCase();
          if (t) next.set("etiqueta", t);
          else next.delete("etiqueta");
        }
        return next;
      },
      { replace: true, preventScrollReset: true }
    );

  return { sort, query, tag, setView };
};
