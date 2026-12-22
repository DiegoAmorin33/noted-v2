import React from "react";
import axe from "axe-core";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { EmptyState } from "../ui/EmptyState";
import { CommentBubble } from "../components/CommentBubble";
import { CommentComposer } from "../components/CommentComposer";
import { KeyboardShortcuts } from "../components/KeyboardShortcuts";
import { VoteButton } from "../ui/VoteButton";
import { LoadingButton } from "../ui/LoadingButton";
import { SegmentedControl } from "../ui/SegmentedControl";
import { GuestWelcome } from "../components/GuestWelcome";
import { ShareButton } from "../ui/ShareButton";
import { TagFilter } from "../components/TagFilter";
import { countTags } from "../lib/tagFilter";
import { closeShortcutsHelp, openShortcutsHelp } from "../lib/shortcuts";

// Prueba de accesibilidad automática con axe-core (la misma librería que usan
// Lighthouse y las extensiones de accesibilidad de los navegadores).
//
// Qué detecta: botones sin nombre, imágenes sin texto alternativo, campos sin
// etiqueta, roles ARIA mal usados, ids repetidos, listas mal formadas...
// Qué NO detecta aquí: el contraste de colores. jsdom no pinta la página, así
// que axe no puede medir colores reales; esa regla se desactiva y el contraste
// se revisa en el navegador (capturas de cada PR).
// Tampoco sustituye probar con teclado y lector de pantalla de verdad: axe
// encuentra más o menos la mitad de los problemas, no todos.
const check = async (container) => {
  const results = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
  const problems = results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`);
  expect(problems).toEqual([]);
};

const comment = { comment_id: 1, content: "Qué buena idea", username: "ana", first_name: "Ana", created_at: new Date().toISOString(), positive_votes: 2, negative_votes: 0 };

describe("accesibilidad (axe-core)", () => {
  afterEach(() => closeShortcutsHelp());

  it("portada para invitados", async () => {
    const { container } = render(<MemoryRouter><main><GuestWelcome /></main></MemoryRouter>);
    await check(container);
  });

  it("botón de compartir", async () => {
    const { container } = render(<main><ShareButton title="Nota" url="https://example.com/noteDetail/1" /></main>);
    await check(container);
  });

  it("filtro de etiquetas", async () => {
    const tags = countTags([{ tags: [{ name: "Deportes" }] }, { tags: [{ name: "Culinario" }] }]);
    const { container } = render(<main><TagFilter tags={tags} value="deportes" onChange={() => {}} total={2} /></main>);
    await check(container);
  });

  it("pantalla vacía", async () => {
    const { container } = render(<main><EmptyState glyph="star" title="Aún no tienes favoritos" text="Pulsa la estrella." action={<a href="/">Explorar</a>} /></main>);
    await check(container);
  });

  it("comentarios: campo y burbujas con sus botones", async () => {
    const { container } = render(
      <MemoryRouter>
        <main>
          <CommentComposer value="hola" onChange={() => {}} onSubmit={(e) => e.preventDefault()} max={1000} />
          <ul>
            <CommentBubble
              comment={comment}
              actions={<VoteButton label="Me gusta este comentario" count={2} variant="ghost" onClick={() => {}}><span>👍</span></VoteButton>}
            />
            <CommentBubble comment={{ ...comment, comment_id: 2 }} mine />
          </ul>
        </main>
      </MemoryRouter>
    );
    await check(container);
  });

  it("botones con carga y selector de orden", async () => {
    const { container } = render(
      <main>
        <LoadingButton loading loadingText="Guardando…">Guardar</LoadingButton>
        <SegmentedControl
          options={[{ value: "top", label: "Más votados" }, { value: "recent", label: "Más recientes" }]}
          value="top"
          onChange={() => {}}
          label="Ordenar comentarios"
          pillId="pill-test"
        />
      </main>
    );
    await check(container);
  });

  it("ventana de atajos abierta", async () => {
    openShortcutsHelp();
    const { container } = render(<MemoryRouter><main><KeyboardShortcuts /></main></MemoryRouter>);
    await check(container);
  });
});
