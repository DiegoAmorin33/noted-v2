import React, { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Sustituimos play() para saber qué sonido pide cada acción.
vi.mock("./sound", () => ({ play: vi.fn() }));

import { play } from "./sound";
import { toggleFavorite } from "./favorites";
import { toast } from "../ui/toast";
import { VoteButton } from "../ui/VoteButton";

const names = () => play.mock.calls.map(([name]) => name);

const Harness = () => {
  const [active, setActive] = useState(false);
  return (
    <VoteButton active={active} tone="up" label="Me gusta" count={active ? 1 : 0} onClick={() => setActive((a) => !a)}>
      <span>👍</span>
    </VoteButton>
  );
};

describe("sonidos de cada acción", () => {
  beforeEach(() => play.mockClear());

  it("dar me gusta hace pop; quitarlo no suena", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Me gusta (0)" }));
    expect(names()).toEqual(["like"]);
    await userEvent.click(screen.getByRole("button", { name: "Me gusta (1)" }));
    expect(names()).toEqual(["like"]);
  });

  it("guardar en favoritos suena; si la API falla, no", async () => {
    await toggleFavorite({ addFavorite: () => Promise.resolve() }, 1, false);
    expect(names()).toEqual(["favorite"]);
    play.mockClear();
    await expect(toggleFavorite({ addFavorite: () => Promise.reject(new Error("500")) }, 1, false)).rejects.toThrow();
    expect(names()).not.toContain("favorite");
  });

  it("los avisos de error suenan y los de éxito no", () => {
    toast.success("Guardado");
    expect(names()).toEqual([]);
    toast.error("No se pudo guardar");
    expect(names()).toEqual(["error"]);
  });
});
