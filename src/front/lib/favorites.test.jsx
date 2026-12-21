import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { toggleFavorite } from "./favorites";
import Toaster from "../ui/Toaster";

const fakeActions = () => ({
  addFavorite: vi.fn().mockResolvedValue(undefined),
  removeFavorite: vi.fn().mockResolvedValue(undefined),
  getFavorites: vi.fn().mockResolvedValue(undefined),
});

describe("toggleFavorite", () => {
  it("guardar no muestra aviso de deshacer", async () => {
    const actions = fakeActions();
    render(<Toaster />);
    await act(() => toggleFavorite(actions, 5, false));
    expect(actions.addFavorite).toHaveBeenCalledWith(5);
    expect(screen.queryByRole("button", { name: "Deshacer" })).not.toBeInTheDocument();
  });

  it("quitar se puede deshacer desde el aviso", async () => {
    const actions = fakeActions();
    render(<Toaster />);
    await act(() => toggleFavorite(actions, 5, true, { refresh: true }));
    expect(actions.removeFavorite).toHaveBeenCalledWith(5);

    await userEvent.click(screen.getByRole("button", { name: "Deshacer" }));

    expect(actions.addFavorite).toHaveBeenCalledWith(5);
    expect(actions.getFavorites).toHaveBeenCalled();
    // El aviso se cierra al pulsar (tras su animación de salida).
    await waitFor(() => expect(screen.queryByRole("button", { name: "Deshacer" })).not.toBeInTheDocument());
  });
});
