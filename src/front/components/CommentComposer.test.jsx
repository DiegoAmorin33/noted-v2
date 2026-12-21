import React, { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CommentComposer } from "./CommentComposer";

// La página guarda el texto en su estado; aquí lo imitamos con useState.
const Harness = ({ onSubmit, max = 20, sending = false }) => {
  const [value, setValue] = useState("");
  return <CommentComposer value={value} onChange={setValue} onSubmit={onSubmit} max={max} sending={sending} />;
};

describe("CommentComposer", () => {
  it("Enviar está desactivado mientras el campo está vacío", () => {
    render(<Harness onSubmit={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Enviar" })).toBeDisabled();
  });

  it("Ctrl+Enter envía el comentario", async () => {
    const onSubmit = vi.fn((e) => e.preventDefault());
    render(<Harness onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText("Agregar un comentario"), "Muy bueno{Control>}{Enter}{/Control}");
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("Enter solo hace salto de línea, no envía", async () => {
    const onSubmit = vi.fn((e) => e.preventDefault());
    render(<Harness onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText("Agregar un comentario"), "uno{Enter}dos");
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Agregar un comentario")).toHaveValue("uno\ndos");
  });

  it("el contador solo aparece cerca del límite", async () => {
    render(<Harness onSubmit={vi.fn()} max={20} />);
    const field = screen.getByLabelText("Agregar un comentario");
    await userEvent.type(field, "corto");
    expect(screen.queryByText(/\/20$/)).not.toBeInTheDocument();
    await userEvent.type(field, " y ya casi lleno");
    expect(screen.getByText(`${field.value.length}/20`)).toBeInTheDocument();
  });

  it("mientras envía, el botón está ocupado y no se puede pulsar", () => {
    render(<CommentComposer value="hola" onChange={vi.fn()} onSubmit={vi.fn()} max={20} sending />);
    const button = screen.getByRole("button", { name: /Enviar/ });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
  });
});
