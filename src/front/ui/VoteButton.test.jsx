import React, { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { VoteButton } from "./VoteButton";

// Un voto de verdad cambia "active" y el número desde el padre; aquí lo
// imitamos con un useState para probar el botón como lo usa la app.
const Harness = () => {
  const [active, setActive] = useState(false);
  const count = active ? 4 : 3;
  return (
    <VoteButton active={active} tone="up" label="Me gusta" count={count} onClick={() => setActive((a) => !a)}>
      <span>👍</span>
    </VoteButton>
  );
};

describe("VoteButton", () => {
  it("dice si ya votaste y cuántos votos hay", async () => {
    render(<Harness />);
    const button = screen.getByRole("button", { name: "Me gusta (3)" });
    expect(button).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(button);

    const pressed = screen.getByRole("button", { name: "Me gusta (4)" });
    expect(pressed).toHaveAttribute("aria-pressed", "true");
  });

  it("sin número (comentarios) el nombre es solo la etiqueta", () => {
    render(<VoteButton label="Me gusta este comentario" variant="solid" onClick={() => {}}><span>👍</span></VoteButton>);
    expect(screen.getByRole("button", { name: "Me gusta este comentario" })).toBeInTheDocument();
  });
});
