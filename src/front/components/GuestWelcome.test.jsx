import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { GuestWelcome, WELCOME_CLOSED_KEY } from "./GuestWelcome";

const renderIt = () => render(<MemoryRouter><GuestWelcome /></MemoryRouter>);

describe("GuestWelcome", () => {
  afterEach(() => localStorage.clear());

  it("sin sesión presenta Noted y lleva a crear cuenta", () => {
    renderIt();
    expect(screen.getByRole("heading", { name: /tablero de post-its/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Crear cuenta gratis" })).toHaveAttribute("href", "/RegisterForm");
  });

  it("con la sesión iniciada no sale", () => {
    localStorage.setItem("token", "t");
    renderIt();
    expect(screen.queryByRole("heading", { name: /tablero de post-its/ })).not.toBeInTheDocument();
  });

  it("al cerrarla se recuerda", async () => {
    renderIt();
    await userEvent.click(screen.getByRole("button", { name: "Cerrar presentación" }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: /tablero de post-its/ })).not.toBeInTheDocument());
    expect(localStorage.getItem(WELCOME_CLOSED_KEY)).toBe("1");
  });
});
