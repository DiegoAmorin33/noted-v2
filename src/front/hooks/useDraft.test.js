import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DRAFT_DELAY_MS, DRAFT_KEY, readDraft, useDraft } from "./useDraft";

describe("useDraft", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("guarda el borrador cuando dejas de escribir, no en cada tecla", () => {
    const { result } = renderHook(() => useDraft());

    act(() => result.current.update({ title: "Hola" }));
    act(() => vi.advanceTimersByTime(DRAFT_DELAY_MS - 50));
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();

    act(() => vi.advanceTimersByTime(50));
    expect(JSON.parse(localStorage.getItem(DRAFT_KEY)).title).toBe("Hola");
  });

  it("recupera un borrador guardado y avisa con restored", () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ title: "Viejo", content: "texto", tag: "Deportes", isAnonymous: false }));
    const { result } = renderHook(() => useDraft());

    expect(result.current.restored).toBe(true);
    expect(result.current.draft).toEqual({ title: "Viejo", content: "texto", tag: "Deportes", isAnonymous: false });
  });

  it("reset() vacía el borrador y lo borra del almacenamiento", () => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ title: "Viejo", content: "" }));
    const { result } = renderHook(() => useDraft());

    act(() => result.current.reset());
    act(() => vi.advanceTimersByTime(DRAFT_DELAY_MS));

    expect(result.current.draft.title).toBe("");
    expect(result.current.restored).toBe(false);
    expect(localStorage.getItem(DRAFT_KEY)).toBeNull();
  });
});

describe("readDraft", () => {
  it("ignora datos con forma inesperada (localStorage lo puede editar cualquiera)", () => {
    localStorage.setItem(DRAFT_KEY, "{no es json");
    expect(readDraft()).toBeNull();

    localStorage.setItem(DRAFT_KEY, JSON.stringify({ title: 42, content: ["x"], tag: {}, isAnonymous: "sí" }));
    expect(readDraft()).toEqual({ title: "", content: "", tag: null, isAnonymous: true });
  });
});
