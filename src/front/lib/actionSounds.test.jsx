import React, { useState } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Sustituimos play() para saber qué sonido pide cada acción.
vi.mock("./sound", () => ({ play: vi.fn() }));

import { play } from "./sound";
import { toggleFavorite } from "./favorites";
import { toast } from "../ui/toast";
import { VoteButton } from "../ui/VoteButton";
import { SegmentedControl } from "../ui/SegmentedControl";
import NewNote, { closeNewNote, openNewNote } from "../components/NewNote";
import { act } from "@testing-library/react";
import NoteCard from "../components/NoteCard";
import { RouterProvider, createMemoryRouter } from "react-router-dom";

const names = () => play.mock.calls.map(([name]) => name);

const Harness = () => {
  const [active, setActive] = useState(false);
  return (
    <VoteButton active={active} tone="up" label="Me gusta" count={active ? 1 : 0} onClick={() => setActive((a) => !a)}>
      <span>👍</span>
    </VoteButton>
  );
};

describe("sonidos de cada acción", () => {
  beforeEach(() => play.mockClear());

  it("dar me gusta hace pop; quitarlo no suena", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Me gusta (0)" }));
    expect(names()).toEqual(["like"]);
    await userEvent.click(screen.getByRole("button", { name: "Me gusta (1)" }));
    expect(names()).toEqual(["like"]);
  });

  it("guardar en favoritos suena; si la API falla, no", async () => {
    await toggleFavorite({ addFavorite: () => Promise.resolve() }, 1, false);
    expect(names()).toEqual(["favorite"]);
    play.mockClear();
    await expect(toggleFavorite({ addFavorite: () => Promise.reject(new Error("500")) }, 1, false)).rejects.toThrow();
    expect(names()).not.toContain("favorite");
  });

  it("los avisos de error suenan y los de éxito no", () => {
    toast.success("Guardado");
    expect(names()).toEqual([]);
    toast.error("No se pudo guardar");
    expect(names()).toEqual(["error"]);
  });

  it("borrar una nota arruga el papel y luego pide el borrado", async () => {
    const onDelete = vi.fn().mockResolvedValue(true);
    const note = { note_id: 7, title: "Mi nota", content: "Texto", is_owner: true, tags: [] };
    // NoteCard usa useViewTransitionState, que pide un "data router".
    const router = createMemoryRouter([{ path: "/", element: <ul><NoteCard note={note} onDelete={onDelete} /></ul> }]);
    render(<RouterProvider router={router} />);
    await userEvent.click(screen.getByRole("button", { name: "Eliminar nota" }));
    await userEvent.click(await screen.findByRole("button", { name: "Sí" }));
    await waitFor(() => expect(onDelete).toHaveBeenCalledWith(note));
    expect(names()).toEqual(["crumple"]);
  });

  it("cambiar de opción hace tic; pulsar la que ya está elegida, no", async () => {
    const Sorter = () => {
      const [value, setValue] = useState("a");
      return <SegmentedControl options={[{ value: "a", label: "A" }, { value: "b", label: "B" }]} value={value} onChange={setValue} label="Orden" pillId="p" />;
    };
    render(<Sorter />);
    await userEvent.click(screen.getByRole("button", { name: "A" }));
    expect(names()).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "B" }));
    expect(names()).toEqual(["tick"]);
  });

  it("escribir suena a lápiz, borrar a goma y llegar al máximo hace toc", async () => {
    localStorage.setItem("token", "t");
    vi.spyOn(window, "fetch").mockResolvedValue({ ok: true, json: async () => [{ tag_id: 1, name: "Deportes" }] });
    render(<NewNote />);
    act(() => openNewNote());
    const title = await screen.findByLabelText("Título");
    await userEvent.type(title, "ab");
    await userEvent.type(title, "{Backspace}");
    expect(names()).toEqual(["pencil", "pencil", "eraser"]);
    play.mockClear();
    // 30 es el máximo del título: ya hay 1 letra, escribimos 29 más.
    await userEvent.type(title, "x".repeat(29));
    expect(names().at(-1)).toBe("limit");
    expect(names().filter((n) => n === "limit")).toHaveLength(1);
    act(() => closeNewNote());
    localStorage.removeItem("token");
    vi.restoreAllMocks();
  });
});
