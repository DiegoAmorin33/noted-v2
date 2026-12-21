import { describe, expect, it } from "vitest";
import { profileStats } from "./profileStats";

describe("profileStats", () => {
  it("suma me gusta y comentarios recibidos", () => {
    const stats = profileStats([
      { positive_votes: 3, comments_count: 1, tags: [{ name: "Deportes" }] },
      { positive_votes: 2, comments_count: 4, tags: [{ name: "Deportes" }] },
      { tags: [{ name: "Culinario" }] },
    ]);
    expect(stats.likes).toBe(5);
    expect(stats.comments).toBe(5);
  });

  it("reparte las notas por etiqueta, la más usada primero", () => {
    const { tags } = profileStats([{ tags: [{ name: "Culinario" }] }, { tags: [{ name: "Deportes" }] }, { tags: [{ name: "Deportes" }] }, { tags: [] }]);
    expect(tags.map((t) => [t.name, t.count, t.percent])).toEqual([
      ["Deportes", 2, 50],
      ["Culinario", 1, 25],
      ["Sin etiqueta", 1, 25],
    ]);
  });

  it("sin notas no divide entre cero", () => {
    expect(profileStats([])).toEqual({ likes: 0, comments: 0, tags: [] });
  });
});
