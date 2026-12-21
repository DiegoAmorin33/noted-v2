import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import NewNote, { NOTE_CREATED_EVENT, closeNewNote, counterMessage, openNewNote, validateNote } from "./NewNote";
import { DRAFT_KEY } from "../hooks/useDraft";

const TAGS = [{ tag_id: 1, name: "Deportes", color_hex: "#1ea546" }];

// fetch falso: GET /api/tags devuelve las etiquetas y POST /api/notes crea la nota.
const mockFetch = () =>
  vi.spyOn(window, "fetch").mockImplementation(async (url, options = {}) => {
    if (String(url).endsWith("/api/tags")) return new Response(JSON.stringify(TAGS), { status: 200 });
    if (options.method === "POST") {
      return new Response(JSON.stringify({ note_id: 7, ...JSON.parse(options.body) }), { status: 201 });
    }
    return new Response("{}", { status: 404 });
  });

const openModal = async () => {
  render(<NewNote />);
  act(() => openNewNote());
  await screen.findByRole("button", { name: /Deportes/ });
};

describe("NewNote", () => {
  beforeEach(() => localStorage.setItem("token", "token-de-prueba"));
  afterEach(() => act(() => closeNewNote()));

  it("marca los campos vacíos junto a cada campo y lleva el foco al primero", async () => {
    const fetchSpy = mockFetch();
    await openModal();

    await userEvent.click(screen.getByRole("button", { name: "Publicar" }));

    const title = screen.getByLabelText("Título");
    expect(screen.getByText("Ponle un título a tu nota.")).toBeInTheDocument();
    expect(title).toHaveAttribute("aria-invalid", "true");
    expect(title).toHaveFocus();
    expect(fetchSpy.mock.calls.some(([, opts]) => opts?.method === "POST")).toBe(false);
  });

  it("publica con Ctrl+Enter, avisa al inicio y borra el borrador", async () => {
    const fetchSpy = mockFetch();
    const onCreated = vi.fn();
    window.addEventListener(NOTE_CREATED_EVENT, onCreated);
    await openModal();

    await userEvent.type(screen.getByLabelText("Título"), "Mi nota");
    await userEvent.type(screen.getByLabelText("Tu nota"), "Hola a todos");
    await userEvent.click(screen.getByRole("button", { name: "Deportes" }));
    await userEvent.keyboard("{Control>}{Enter}{/Control}");

    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    const [, options] = fetchSpy.mock.calls.find(([, opts]) => opts?.method === "POST");
    expect(JSON.parse(options.body)).toEqual({ title: "Mi nota", content: "Hola a todos", tags: ["Deportes"], is_anonymous: true });
    const { detail } = onCreated.mock.calls[0][0];
    expect(detail.note.note_id).toBe(7);
    // Punto de partida del vuelo al tablero (en jsdom todo mide 0, pero existe).
    expect(detail.from).toEqual(expect.objectContaining({ left: expect.any(Number), width: expect.any(Number) }));
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
    window.removeEventListener(NOTE_CREATED_EVENT, onCreated);
  });

  it("recupera el borrador al abrir y permite empezar de cero", async () => {
    mockFetch();
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ title: "A medias", content: "", tag: null, isAnonymous: true }));
    await openModal();

    expect(screen.getByText("Recuperamos tu borrador.")).toBeInTheDocument();
    expect(screen.getByLabelText("Título")).toHaveValue("A medias");

    await userEvent.click(screen.getByRole("button", { name: "Empezar de cero" }));
    expect(screen.getByLabelText("Título")).toHaveValue("");
  });
});

describe("límites de una nota", () => {
  beforeEach(() => localStorage.setItem("token", "token-de-prueba"));
  afterEach(() => act(() => closeNewNote()));

  it("el título admite 30 caracteres y el texto 250, como la API", async () => {
    mockFetch();
    await openModal();
    expect(screen.getByLabelText("Título")).toHaveAttribute("maxLength", "30");
    expect(screen.getByLabelText("Tu nota")).toHaveAttribute("maxLength", "250");
  });
});

describe("validateNote", () => {
  it("devuelve un error por cada campo que falta", () => {
    expect(validateNote({ title: " ", content: "", tag: null })).toEqual({
      title: "Ponle un título a tu nota.",
      content: "Escribe algo en tu nota.",
      tag: "Elige una etiqueta.",
    });
    expect(validateNote({ title: "a", content: "b", tag: "c" })).toEqual({});
  });
});

describe("counterMessage", () => {
  it("solo habla al cruzar los umbrales del 80 %, 90 % y el límite", () => {
    expect(counterMessage(10, 100)).toBe("");
    expect(counterMessage(80, 100)).toMatch("80 %");
    expect(counterMessage(95, 100)).toMatch("90 %");
    expect(counterMessage(100, 100)).toMatch("límite");
  });
});
