import { describe, expect, it } from "vitest";
import { insertCreatedComment } from "./comments";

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
