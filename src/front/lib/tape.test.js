import { describe, expect, it } from "vitest";
import { TAPE_PATTERNS, getTapeStyle } from "./tape";

describe("getTapeStyle", () => {
  it("alterna tira y esquinas según el id", () => {
    expect(getTapeStyle(10).kind).toBe("strip");
    expect(getTapeStyle(11).kind).toBe("corners");
  });

  it("da siempre la misma cinta a la misma nota", () => {
    expect(getTapeStyle(7)).toEqual(getTapeStyle("7"));
  });

  it("usa los tres estampados y las dos esquinas no coinciden", () => {
    const patterns = new Set([0, 1, 2].map((id) => getTapeStyle(id).pattern));
    expect([...patterns].sort()).toEqual([...TAPE_PATTERNS].sort());
    const { pattern, secondPattern } = getTapeStyle(5);
    expect(secondPattern).not.toBe(pattern);
  });

  it("no falla con un id raro", () => {
    expect(TAPE_PATTERNS).toContain(getTapeStyle(undefined).pattern);
    expect(TAPE_PATTERNS).toContain(getTapeStyle(-3).pattern);
  });
});
