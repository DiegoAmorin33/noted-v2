import { describe, expect, it } from "vitest";
import { normalize, noteMatches, splitMatches } from "./search";

describe("search", () => {
  it("ignora mayúsculas y tildes", () => {
    expect(normalize("Café CON Leña")).toBe("cafe con lena");
  });

  it("busca en el título y en el texto", () => {
    const note = { title: "Receta de tortilla", content: "Con cebolla, siempre." };
    expect(noteMatches(note, "TORTILLA")).toBe(true);
    expect(noteMatches(note, "cebolla")).toBe(true);
    expect(noteMatches(note, "patata")).toBe(false);
    expect(noteMatches(note, "   ")).toBe(true);
  });

  it("parte el texto original para resaltar, con sus tildes", () => {
    expect(splitMatches("Un café y otro Cafe", "cafe")).toEqual([
      { text: "Un ", match: false },
      { text: "café", match: true },
      { text: " y otro ", match: false },
      { text: "Cafe", match: true },
    ]);
  });

  it("sin búsqueda devuelve el texto entero", () => {
    expect(splitMatches("Hola", "")).toEqual([{ text: "Hola", match: false }]);
  });

  it("no se rompe con emojis", () => {
    expect(splitMatches("👌 buena idea", "idea")).toEqual([
      { text: "👌 buena ", match: false },
      { text: "idea", match: true },
    ]);
  });
});
