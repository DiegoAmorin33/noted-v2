import { describe, expect, it } from "vitest";
import { insertCreatedNote } from "./notes";

describe("insertCreatedNote", () => {
  it("pone la nota nueva la primera y la marca como tuya", () => {
    const result = insertCreatedNote([{ note_id: 1 }], { note_id: 2, title: "Nueva" });
    expect(result.map((n) => n.note_id)).toEqual([2, 1]);
    expect(result[0]).toMatchObject({ is_owner: true, my_vote: 0 });
  });

  it("no la duplica si ya estaba en la lista (el bug del PR 13 no vuelve)", () => {
    const notes = [{ note_id: 2 }, { note_id: 1 }];
    expect(insertCreatedNote(notes, { note_id: 2 })).toBe(notes);
  });

  it("ignora una respuesta sin id", () => {
    const notes = [{ note_id: 1 }];
    expect(insertCreatedNote(notes, null)).toBe(notes);
    expect(insertCreatedNote(notes, { title: "sin id" })).toBe(notes);
  });
});
