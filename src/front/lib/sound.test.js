import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SOUND_NAMES, __resetSoundForTests, play, setSoundEnabled, unlockAudio } from "./sound";

// jsdom no tiene Web Audio API. Este doble cuenta cuántos osciladores y
// fuentes de ruido se crean: si se crea alguno, el sonido "sonó".
const makeParam = () => ({
  value: 0,
  setValueAtTime: vi.fn(),
  exponentialRampToValueAtTime: vi.fn(),
});
const makeNode = (extra = {}) => ({
  connect: vi.fn(function connect(next) { return next; }),
  start: vi.fn(),
  stop: vi.fn(),
  ...extra,
});
let created;
class FakeAudioContext {
  constructor() {
    this.state = "running";
    this.currentTime = 0;
    this.sampleRate = 8000;
    this.destination = {};
  }
  resume() { this.state = "running"; return Promise.resolve(); }
  createGain() { return makeNode({ gain: makeParam() }); }
  createBiquadFilter() { return makeNode({ frequency: makeParam(), Q: makeParam() }); }
  createBuffer(channels, length) { return { getChannelData: () => new Float32Array(length) }; }
  createBufferSource() { created.sources++; return makeNode(); }
  createOscillator() { created.oscillators++; return makeNode({ frequency: makeParam() }); }
}

describe("sonidos", () => {
  beforeEach(() => {
    created = { oscillators: 0, sources: 0 };
    window.AudioContext = FakeAudioContext;
    __resetSoundForTests();
  });
  afterEach(() => {
    delete window.AudioContext;
  });

  it("no suena antes del primer clic o tecla (política de autoplay)", () => {
    expect(play("stick")).toBe(false);
    expect(created.oscillators + created.sources).toBe(0);
  });

  it("después del primer gesto, publicar suena: papel y ploc", () => {
    unlockAudio();
    expect(play("peel")).toBe(true);
    expect(created.sources).toBeGreaterThan(0);
    expect(play("stick")).toBe(true);
    expect(created.oscillators).toBeGreaterThan(0);
  });

  it("silenciado no crea ningún sonido", () => {
    unlockAudio();
    setSoundEnabled(false);
    expect(play("peel")).toBe(false);
    expect(play("stick")).toBe(false);
    expect(play("incoming")).toBe(false);
    expect(created.oscillators + created.sources).toBe(0);
    expect(localStorage.getItem("noted-sound")).toBe("off");
  });

  it("varias notas nuevas seguidas suenan una sola vez", () => {
    unlockAudio();
    expect(play("incoming")).toBe(true);
    expect(play("incoming")).toBe(false);
    expect(play("incoming")).toBe(false);
    expect(created.oscillators).toBe(2); // las dos notas de un solo aviso
  });

  it("con la pestaña oculta no suena", () => {
    unlockAudio();
    const spy = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    expect(play("incoming")).toBe(false);
    spy.mockRestore();
  });

  it("sin Web Audio en el navegador no rompe nada", () => {
    delete window.AudioContext;
    __resetSoundForTests();
    expect(() => unlockAudio()).not.toThrow();
    expect(play("stick")).toBe(false);
  });

  it("todos los sonidos se pueden construir sin errores", () => {
    unlockAudio();
    SOUND_NAMES.forEach((name) => expect(play(name)).toBe(true));
  });

  describe("vibración", () => {
    const setCoarse = (coarse) => {
      window.matchMedia = vi.fn().mockReturnValue({ matches: coarse });
    };
    afterEach(() => {
      delete navigator.vibrate;
      delete window.matchMedia;
    });

    it("en el móvil, borrar una nota vibra además de sonar", () => {
      navigator.vibrate = vi.fn();
      setCoarse(true);
      unlockAudio();
      expect(play("crumple")).toBe(true);
      expect(navigator.vibrate).toHaveBeenCalledWith([12, 30, 12, 30, 20]);
    });

    it("con ratón (sin pantalla táctil) no vibra", () => {
      navigator.vibrate = vi.fn();
      setCoarse(false);
      unlockAudio();
      play("like");
      expect(navigator.vibrate).not.toHaveBeenCalled();
    });

    it("silenciado tampoco vibra", () => {
      navigator.vibrate = vi.fn();
      setCoarse(true);
      unlockAudio();
      setSoundEnabled(false);
      play("like");
      expect(navigator.vibrate).not.toHaveBeenCalled();
    });

    it("los sonidos sin vibración no vibran", () => {
      navigator.vibrate = vi.fn();
      setCoarse(true);
      unlockAudio();
      play("tick");
      expect(navigator.vibrate).not.toHaveBeenCalled();
    });
  });
});
