import { describe, expect, it } from "vitest";
import { insertCreatedComment, sortComments } from "./comments";

describe("insertCreatedComment", () => {
  const old = [{ comment_id: 1, content: "hola" }];

  it("pone el comentario nuevo arriba", () => {
    const list = insertCreatedComment(old, { comment_id: 2, content: "nuevo" });
    expect(list.map((c) => c.comment_id)).toEqual([2, 1]);
  });

  it("no lo duplica si ya estaba", () => {
    expect(insertCreatedComment(old, { comment_id: 1, content: "hola" })).toBe(old);
  });

  it("ignora una respuesta sin id", () => {
    expect(insertCreatedComment(old, {})).toBe(old);
  });
});

describe("sortComments", () => {
  const list = [
    { comment_id: 1, created_at: "2026-12-01T10:00:00Z", positive_votes: 5, negative_votes: 0 },
    { comment_id: 2, created_at: "2026-12-03T10:00:00Z", positive_votes: 0, negative_votes: 0 },
    { comment_id: 3, created_at: "2026-12-02T10:00:00Z", positive_votes: 6, negative_votes: 4 },
    { comment_id: 4, created_at: "2026-12-04T10:00:00Z", positive_votes: 2, negative_votes: 0 },
  ];
  const ids = (l) => l.map((c) => c.comment_id);

  it("más votados: por votos netos, y si empatan el más nuevo", () => {
    // netos: 1 -> 5, 2 -> 0, 3 -> 2, 4 -> 2 (4 es más nuevo que 3)
    expect(ids(sortComments(list, "top"))).toEqual([1, 4, 3, 2]);
  });

  it("más recientes: el más nuevo primero", () => {
    expect(ids(sortComments(list, "recent"))).toEqual([4, 2, 3, 1]);
  });

  it("no cambia la lista original", () => {
    sortComments(list, "recent");
    expect(ids(list)).toEqual([1, 2, 3, 4]);
  });
});
