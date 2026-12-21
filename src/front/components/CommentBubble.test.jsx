import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { CommentBubble } from "./CommentBubble";

const comment = { comment_id: 3, content: "Qué buena idea", username: "ana", first_name: "Ana", last_name: "", created_at: new Date().toISOString() };

const renderBubble = (props) =>
  render(
    <MemoryRouter>
      <ul>
        <CommentBubble comment={comment} {...props} />
      </ul>
    </MemoryRouter>
  );

describe("CommentBubble", () => {
  it("el de otra persona enlaza a su perfil", () => {
    renderBubble({ mine: false });
    expect(screen.getByRole("link", { name: "Ana" })).toHaveAttribute("href", expect.stringContaining("ana"));
    expect(screen.getByText("Qué buena idea")).toBeInTheDocument();
  });

  it("el tuyo dice «Tú» en vez de tu nombre", () => {
    renderBubble({ mine: true });
    expect(screen.getByText("Tú")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Ana" })).not.toBeInTheDocument();
  });

  it("al editar muestra el editor en lugar del texto", () => {
    renderBubble({ mine: true, editing: true, editor: <textarea aria-label="Editar comentario" defaultValue="x" /> });
    expect(screen.getByLabelText("Editar comentario")).toBeInTheDocument();
    expect(screen.queryByText("Qué buena idea")).not.toBeInTheDocument();
  });
});
