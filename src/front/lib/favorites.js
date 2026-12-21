import { toast } from "../ui/toast";
import { play } from "./sound";

// Guardar o quitar una nota de favoritos, igual en todas las páginas.
//
// Quitar un favorito se puede deshacer: basta con volver a añadirlo en la
// API. Por eso no preguntamos "¿Seguro?" antes (sería un clic de más cada
// vez) y en su lugar ofrecemos "Deshacer" en el aviso. Borrar una nota, en
// cambio, no se puede deshacer, y ahí sí se mantiene la confirmación.
//
// refresh: la página de Favoritos pinta las notas guardadas desde el store;
// al deshacer hay que volver a pedirlas para tener la nota completa.
export const toggleFavorite = async (actions, noteId, isFavorite, { refresh = false } = {}) => {
  // Los sonidos van después del await: si la API falla, no suena el de éxito
  // (sonará el de error con el aviso que pone quien llama).
  if (!isFavorite) {
    await actions.addFavorite(noteId);
    play("favorite");
    return;
  }
  await actions.removeFavorite(noteId);
  toast.info("Quitada de favoritos.", {
    action: {
      label: "Deshacer",
      onClick: async () => {
        try {
          await actions.addFavorite(noteId);
          play("undo");
          if (refresh) await actions.getFavorites();
        } catch {
          toast.error("No se pudo volver a guardar en favoritos.");
        }
      },
    },
  });
};
