import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import NoteCard from "./NoteCard";

const renderCard = (id) => {
  const note = { id, title: "Nota", content: "Texto", tags: [{ name: "Culinario", color_hex: "#309fd8" }], created_at: new Date().toISOString() };
  const router = createMemoryRouter([{ path: "/", element: <NoteCard note={note} /> }]);
  return render(<RouterProvider router={router} />);
};

describe("cinta de NoteCard", () => {
  it("una nota par lleva una tira arriba, decorativa", () => {
    const { container } = renderCard(10);
    const tapes = container.querySelectorAll(".tape");
    expect(tapes).toHaveLength(1);
    expect(tapes[0].classList.contains("tape-strip")).toBe(true);
    expect(tapes[0].getAttribute("aria-hidden")).toBe("true");
    expect(tapes[0].dataset.color).toBe("blue");
  });

  it("una nota impar lleva dos esquinas con estampados distintos", () => {
    const { container } = renderCard(11);
    const corners = container.querySelectorAll(".tape-corner");
    expect(corners).toHaveLength(2);
    expect(corners[0].className).not.toBe(corners[1].className);
  });

  it("una nota que ya estaba no muestra el rollo", () => {
    const { container } = renderCard(10);
    expect(container.querySelector(".tape-roll")).toBeNull();
  });
});
