import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { StoreProvider } from "../hooks/useGlobalReducer";
import { Navbar } from "./Navbar";
import { setSoundEnabled } from "../lib/sound";

describe("botón de sonido de la barra", () => {
  afterEach(() => setSoundEnabled(true));

  it("cambia aria-pressed y guarda la elección", async () => {
    setSoundEnabled(true);
    render(
      <StoreProvider>
        <MemoryRouter>
          <Navbar />
        </MemoryRouter>
      </StoreProvider>
    );
    // Hay dos (escritorio y móvil); el CSS oculta uno, jsdom no aplica CSS.
    const [button] = screen.getAllByRole("button", { name: "Silenciar sonidos" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-pressed", "true");
    expect(localStorage.getItem("noted-sound")).toBe("off");
  });
});
