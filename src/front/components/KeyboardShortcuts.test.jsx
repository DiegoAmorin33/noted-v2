import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

// Sustituimos openNewNote para saber si el atajo "n" lo llamó, sin montar el modal.
vi.mock("./NewNote", () => ({ openNewNote: vi.fn() }));

import { openNewNote } from "./NewNote";
import { KeyboardShortcuts } from "./KeyboardShortcuts";
import { closeShortcutsHelp, setShortcutsEnabled } from "../lib/shortcuts";
import { setSoundEnabled, soundEnabled } from "../lib/sound";

const renderApp = () =>
  render(
    <MemoryRouter>
      <KeyboardShortcuts />
      <label htmlFor="campo">Campo</label>
      <input id="campo" />
    </MemoryRouter>
  );

describe("atajos de teclado", () => {
  afterEach(() => {
    closeShortcutsHelp();
    setShortcutsEnabled(true);
    openNewNote.mockClear();
  });

  it("? abre la lista de atajos", async () => {
    renderApp();
    await userEvent.keyboard("?");
    expect(screen.getByRole("dialog", { name: "Atajos de teclado" })).toBeInTheDocument();
  });

  it("n abre una nota nueva si has iniciado sesión", async () => {
    localStorage.setItem("token", "t");
    renderApp();
    await userEvent.keyboard("n");
    expect(openNewNote).toHaveBeenCalledTimes(1);
  });

  it("escribir una n en un campo no dispara el atajo", async () => {
    localStorage.setItem("token", "t");
    renderApp();
    await userEvent.type(screen.getByLabelText("Campo"), "nada");
    expect(openNewNote).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Campo")).toHaveValue("nada");
  });

  it("se pueden desactivar (WCAG 2.1.4)", async () => {
    localStorage.setItem("token", "t");
    renderApp();
    await userEvent.keyboard("?");
    await userEvent.click(screen.getByRole("checkbox", { name: /Atajos de una tecla/ }));
    await userEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    await userEvent.keyboard("n");
    expect(openNewNote).not.toHaveBeenCalled();
    expect(localStorage.getItem("noted-shortcuts")).toBe("off");
  });

  it("m silencia y vuelve a activar los sonidos", async () => {
    renderApp();
    setSoundEnabled(true);
    await userEvent.keyboard("m");
    expect(soundEnabled()).toBe(false);
    expect(localStorage.getItem("noted-sound")).toBe("off");
    await userEvent.keyboard("m");
    expect(soundEnabled()).toBe(true);
  });
});
