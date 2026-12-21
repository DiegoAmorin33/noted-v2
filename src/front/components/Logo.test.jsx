import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { StoreProvider } from "../hooks/useGlobalReducer";
import { Navbar } from "./Navbar";

const renderAt = (path) =>
  render(
    <StoreProvider>
      <MemoryRouter initialEntries={[path]}>
        <Navbar />
        <Routes>
          <Route path="/" element={<p>Página de inicio</p>} />
          <Route path="/about" element={<p>Sobre nosotros</p>} />
        </Routes>
      </MemoryRouter>
    </StoreProvider>
  );

// La lluvia de post-its se pinta en un portal: son divs dentro de un
// contenedor aria-hidden con z-[60].
const rain = () => document.body.querySelector(".tw\\:z-\\[60\\]");

describe("logo de Noted", () => {
  it("sigue llevando al inicio", async () => {
    renderAt("/about");
    await userEvent.click(screen.getByRole("link", { name: "Noted, ir al inicio" }));
    expect(screen.getByText("Página de inicio")).toBeInTheDocument();
  });

  it("cinco clics seguidos hacen caer los post-its", async () => {
    window.scrollTo = vi.fn();
    renderAt("/");
    const logo = screen.getByRole("link", { name: "Noted, ir al inicio" });
    for (let i = 0; i < 4; i++) await userEvent.click(logo);
    expect(rain()).toBeNull();
    await userEvent.click(logo);
    expect(rain()).not.toBeNull();
    expect(rain().children).toHaveLength(12);
  });
});
