import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

// Simulamos que la persona activó "reducir movimiento" en su sistema.
vi.mock("motion/react", async (importOriginal) => ({
  ...(await importOriginal()),
  useReducedMotion: () => true,
}));

import { StoreProvider } from "../hooks/useGlobalReducer";
import { Navbar } from "./Navbar";

describe("logo con reducir movimiento", () => {
  it("no hay lluvia de post-its aunque hagas cinco clics", async () => {
    window.scrollTo = vi.fn();
    render(
      <StoreProvider>
        <MemoryRouter>
          <Navbar />
        </MemoryRouter>
      </StoreProvider>
    );
    const logo = screen.getByRole("link", { name: "Noted, ir al inicio" });
    for (let i = 0; i < 5; i++) await userEvent.click(logo);
    expect(document.body.querySelector(".tw\\:z-\\[60\\]")).toBeNull();
    // Y sube sin animación (behavior "auto").
    expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: "auto" });
  });
});
