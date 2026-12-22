import { describe, expect, it } from "vitest";
import { countTags, matchesTag, noteTagKey } from "./tagFilter";

const note = (name) => ({ tags: name ? [{ name }] : [] });

describe("tagFilter", () => {
  it("cuenta las notas de cada etiqueta, la más usada primero", () => {
    const tags = countTags([note("Deportes"), note("Culinario"), note("deportes"), note(null)]);
    expect(tags.map((t) => [t.key, t.count])).toEqual([
      ["deportes", 2],
      ["culinario", 1],
    ]);
  });

  it("si empatan, ordena por nombre", () => {
    const tags = countTags([note("Salud mental"), note("Culinario")]);
    expect(tags.map((t) => t.name)).toEqual(["Culinario", "Salud mental"]);
  });

  it("sin etiqueta elegida pasan todas; con una, solo las suyas", () => {
    expect(matchesTag(note("Deportes"), "")).toBe(true);
    expect(matchesTag(note("Deportes"), "deportes")).toBe(true);
    expect(matchesTag(note("Culinario"), "deportes")).toBe(false);
    expect(matchesTag(note(null), "deportes")).toBe(false);
  });

  it("la clave no depende de mayúsculas ni espacios", () => {
    expect(noteTagKey(note("  Salud Mental "))).toBe("salud mental");
  });
});
