import React from "react";
import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Toaster from "./Toaster";
import { toast, useToasts } from "./toast";

describe("avisos (toasts)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("se cierran solos al acabar su tiempo", () => {
    render(<Toaster />);
    // Leemos la lista de avisos del store (la salida animada no importa aquí).
    const { result } = renderHook(() => useToasts());
    act(() => { toast.success("Guardado"); });
    act(() => { vi.advanceTimersByTime(3900); });
    expect(result.current.map((t) => t.message)).toContain("Guardado");
    act(() => { vi.advanceTimersByTime(200); });
    expect(result.current.map((t) => t.message)).not.toContain("Guardado");
  });

  it("pasar el ratón por encima pausa la cuenta y la barra", () => {
    render(<Toaster />);
    act(() => { toast.info("Nota eliminada", { action: { label: "Deshacer", onClick: () => {} } }); });
    const bar = document.querySelector("[data-toast-progress]");
    expect(bar.style.animationDuration).toBe("7000ms");
    act(() => { vi.advanceTimersByTime(3000); });
    fireEvent.mouseEnter(screen.getByText("Nota eliminada"));
    expect(bar.style.animationPlayState).toBe("paused");
    act(() => { vi.advanceTimersByTime(20000); });
    expect(screen.getByRole("button", { name: "Deshacer" })).toBeInTheDocument();
    fireEvent.mouseLeave(screen.getByText("Nota eliminada"));
    expect(bar.style.animationPlayState).toBe("running");
  });
});
