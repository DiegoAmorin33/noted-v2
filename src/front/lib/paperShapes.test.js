import { describe, expect, it } from "vitest";
import { paperBall, paperPlane } from "./paperShapes";

describe("paperBall", () => {
  it("dibuja un SVG decorativo con caras y pliegues", () => {
    const svg = paperBall("rgb(48, 159, 216)", 74);
    expect(svg.namespaceURI).toBe("http://www.w3.org/2000/svg");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.querySelectorAll("polygon").length).toBeGreaterThan(20);
    expect(svg.querySelectorAll("polyline").length).toBe(8);
  });

  it("con la misma semilla sale la misma bola", () => {
    expect(paperBall("red", 74, 3).innerHTML).toBe(paperBall("red", 74, 3).innerHTML);
    expect(paperBall("red", 74, 3).innerHTML).not.toBe(paperBall("red", 74, 4).innerHTML);
  });
});

describe("paperPlane", () => {
  it("dibuja las dos alas y el pliegue", () => {
    const svg = paperPlane("red");
    expect(svg.querySelectorAll("polygon")).toHaveLength(3);
  });
});
