import { describe, expect, it, vi } from "vitest";
import { shareLink } from "./share";

const data = { title: "Mi nota", url: "https://noted.example/noteDetail/1" };

describe("shareLink", () => {
  it("usa el menú de compartir del sistema si existe", async () => {
    const nav = { share: vi.fn().mockResolvedValue(), clipboard: { writeText: vi.fn() } };
    expect(await shareLink(data, nav)).toBe("shared");
    expect(nav.share).toHaveBeenCalledWith(data);
    expect(nav.clipboard.writeText).not.toHaveBeenCalled();
  });

  it("cerrar el menú sin elegir no cuenta como error", async () => {
    const abort = Object.assign(new Error("cancelado"), { name: "AbortError" });
    const nav = { share: vi.fn().mockRejectedValue(abort), clipboard: { writeText: vi.fn() } };
    expect(await shareLink(data, nav)).toBe("cancelled");
  });

  it("sin menú de compartir, copia el enlace", async () => {
    const nav = { clipboard: { writeText: vi.fn().mockResolvedValue() } };
    expect(await shareLink(data, nav)).toBe("copied");
    expect(nav.clipboard.writeText).toHaveBeenCalledWith(data.url);
  });

  it("si no se puede copiar, lo dice", async () => {
    const nav = { clipboard: { writeText: vi.fn().mockRejectedValue(new Error("no")) } };
    expect(await shareLink(data, nav)).toBe("failed");
  });
});
