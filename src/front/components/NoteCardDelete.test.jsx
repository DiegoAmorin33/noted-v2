import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider, createMemoryRouter } from "react-router-dom";

// La animación se prueba aparte: aquí solo importa el orden de las cosas.
const calls = [];
vi.mock("../lib/deleteAnimations", () => ({
  animateDelete: vi.fn(async () => {
    calls.push("animación");
    return "romper";
  }),
  showCard: vi.fn(() => calls.push("vuelve a aparecer")),
}));
import { animateDelete, showCard } from "../lib/deleteAnimations";
import NoteCard from "./NoteCard";

const note = { note_id: 7, title: "Mi nota", content: "Texto", is_owner: true, tags: [] };

const deleteWith = async (onDelete) => {
  // NoteCard usa useViewTransitionState, que pide un "data router".
  const router = createMemoryRouter([{ path: "/", element: <ul><NoteCard note={note} onDelete={onDelete} /></ul> }]);
  render(<RouterProvider router={router} />);
  await userEvent.click(screen.getByRole("button", { name: "Eliminar nota" }));
  await userEvent.click(await screen.findByRole("button", { name: "Sí" }));
};

describe("borrar desde NoteCard", () => {
  beforeEach(() => {
    calls.length = 0;
    vi.clearAllMocks();
  });

  it("primero anima y después pide el borrado", async () => {
    const onDelete = vi.fn(async () => {
      calls.push("borrar");
      return true;
    });
    await deleteWith(onDelete);
    await waitFor(() => expect(onDelete).toHaveBeenCalledWith(note));
    expect(calls).toEqual(["animación", "borrar"]);
    expect(animateDelete).toHaveBeenCalledWith(expect.any(HTMLElement));
    expect(showCard).not.toHaveBeenCalled();
  });

  it("si la API no deja borrar, la nota vuelve a aparecer", async () => {
    const onDelete = vi.fn(async () => {
      calls.push("borrar");
      return false;
    });
    await deleteWith(onDelete);
    await waitFor(() => expect(showCard).toHaveBeenCalled());
    expect(calls).toEqual(["animación", "borrar", "vuelve a aparecer"]);
  });
});
