import { describe, expect, it } from "vitest";
import { DELETE_ANIMATION_WEIGHTS, pickDeleteAnimation, throwPath } from "./deleteAnimations";

// Un "random" que va devolviendo los valores dados, para probar el sorteo.
const sequence = (...values) => {
  let i = 0;
  return () => values[i++ % values.length];
};

describe("pickDeleteAnimation", () => {
  it("romper es la más probable: la mitad de las veces", () => {
    expect(DELETE_ANIMATION_WEIGHTS.romper).toBe(0.5);
    const counts = {};
    for (let i = 0; i < 600; i++) {
      const name = pickDeleteAnimation(() => (i + 0.5) / 600, null);
      counts[name] = (counts[name] || 0) + 1;
    }
    expect(counts.romper).toBe(300);
    expect(counts.arrugar).toBe(100);
    expect(counts.papelera).toBe(100);
    expect(counts.avion).toBe(100);
  });

  it("romper puede salir dos veces seguidas", () => {
    expect(pickDeleteAnimation(sequence(0.1), "romper")).toBe("romper");
  });

  it("las demás nunca salen dos veces seguidas", () => {
    for (const last of ["arrugar", "papelera", "avion"]) {
      for (let r = 0; r < 1; r += 0.01) {
        expect(pickDeleteAnimation(() => r, last)).not.toBe(last);
      }
    }
  });
});

describe("throwPath", () => {
  it("empieza en el origen, llega al destino y sube por encima", () => {
    const { xs, ys } = throwPath(500, 300, { duration: 0.8, apex: 150, steps: 20 });
    expect(xs[0]).toBe(0);
    expect(ys[0]).toBeCloseTo(0);
    expect(xs.at(-1)).toBe(500);
    expect(ys.at(-1)).toBeCloseTo(300);
    expect(Math.min(...ys)).toBeCloseTo(-150, 0);
  });
});
