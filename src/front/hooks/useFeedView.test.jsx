import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { useFeedView } from "./useFeedView";

// Pantalla mínima: enseña el orden y la búsqueda que lee de la URL, y la URL.
const Probe = () => {
  const { sort, query, tag, setView } = useFeedView();
  const location = useLocation();
  return (
    <>
      <p>orden: {sort}</p>
      <p>busqueda: {query || "(vacía)"}</p>
      <p>etiqueta: {tag || "(todas)"}</p>
      <p>url: {location.search || "(sin parámetros)"}</p>
      <button type="button" onClick={() => setView({ sort: "voted" })}>votadas</button>
      <button type="button" onClick={() => setView({ sort: "recent", query: "" })}>limpiar</button>
      <button type="button" onClick={() => setView({ query: "  pan  " })}>buscar pan</button>
      <button type="button" onClick={() => setView({ tag: "Deportes" })}>deportes</button>
      <button type="button" onClick={() => setView({ tag: "" })}>todas</button>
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

  it("la etiqueta se guarda en minúsculas y quitarla limpia la URL", async () => {
    renderAt("/?q=pan");
    await userEvent.click(screen.getByRole("button", { name: "deportes" }));
    expect(screen.getByText("etiqueta: deportes")).toBeInTheDocument();
    expect(screen.getByText("url: ?q=pan&etiqueta=deportes")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "todas" }));
    expect(screen.getByText("url: ?q=pan")).toBeInTheDocument();
  });

  it("lee la etiqueta de la URL sin importar las mayúsculas", () => {
    renderAt("/?etiqueta=Salud%20Mental");
    expect(screen.getByText("etiqueta: salud mental")).toBeInTheDocument();
  });
});
