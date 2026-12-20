import { afterEach, describe, expect, it } from "vitest";
import { clearFeed, readFeed, saveFeed } from "./feedCache";

describe("feedCache", () => {
  afterEach(() => {
    clearFeed();
    localStorage.clear();
  });

  it("devuelve el tablero guardado con la misma sesión", () => {
    localStorage.setItem("token", "a");
    saveFeed({ notes: [{ note_id: 1 }], visibleCount: 72 });
    expect(readFeed()).toMatchObject({ notes: [{ note_id: 1 }], visibleCount: 72 });
  });

  it("no lo devuelve si cambió la sesión (las notas llevan tu voto)", () => {
    localStorage.setItem("token", "a");
    saveFeed({ notes: [{ note_id: 1, my_vote: 1 }] });
    localStorage.setItem("token", "b");
    expect(readFeed()).toBeNull();
  });
});
