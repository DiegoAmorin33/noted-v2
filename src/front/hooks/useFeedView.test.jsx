import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { useFeedView } from "./useFeedView";

// Pantalla mínima: enseña el orden y la búsqueda que lee de la URL, y la URL.
const Probe = () => {
  const { sort, query, setView } = useFeedView();
  const location = useLocation();
  return (
    <>
      <p>orden: {sort}</p>
      <p>busqueda: {query || "(vacía)"}</p>
      <p>url: {location.search || "(sin parámetros)"}</p>
      <button type="button" onClick={() => setView({ sort: "voted" })}>votadas</button>
      <button type="button" onClick={() => setView({ sort: "recent", query: "" })}>limpiar</button>
      <button type="button" onClick={() => setView({ query: "  pan  " })}>buscar pan</button>
    </>
  );
};

const renderAt = (url) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Probe />
    </MemoryRouter>
  );

describe("useFeedView", () => {
  it("al volver al tablero recupera orden y búsqueda de la URL", () => {
    renderAt("/?orden=voted&q=pan");
    expect(screen.getByText("orden: voted")).toBeInTheDocument();
    expect(screen.getByText("busqueda: pan")).toBeInTheDocument();
  });

  it("sin parámetros (o con uno inventado) usa Recientes", () => {
    renderAt("/?orden=hackeado");
    expect(screen.getByText("orden: recent")).toBeInTheDocument();
  });

  it("cambiar el orden lo escribe en la URL sin tocar la búsqueda", async () => {
    renderAt("/?q=pan");
    await userEvent.click(screen.getByRole("button", { name: "votadas" }));
    expect(screen.getByText("url: ?q=pan&orden=voted")).toBeInTheDocument();
  });

  it("la búsqueda se guarda sin espacios y los valores por defecto no ensucian la URL", async () => {
    renderAt("/?orden=voted");
    await userEvent.click(screen.getByRole("button", { name: "buscar pan" }));
    expect(screen.getByText("busqueda: pan")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "limpiar" }));
    expect(screen.getByText("url: (sin parámetros)")).toBeInTheDocument();
  });
});
