import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { applyPalette, PALETTE_KEY, PALETTES, paletteBootScript } from "./palettes";

const boot = () => new Function(paletteBootScript)();

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  delete document.documentElement.dataset.palette;
});

describe("palettes", () => {
  it("lists the eight palettes with Mel e menta first, keyed in soldi-palette", () => {
    expect(PALETTES.map(({ value }) => value)).toEqual([
      "mel",
      "violeta",
      "ameixa",
      "indigo",
      "petroleo",
      "berinjela",
      "marinho",
      "floresta",
    ]);
    expect(PALETTES[1]).toEqual({
      value: "violeta",
      name: "Violeta original",
      hero: "#2a2775",
      brand: "#5341cd",
      soft: "#edecff",
    });
    expect(PALETTE_KEY).toBe("soldi-palette");
  });

  it("sets data-palette on <html>, and removes it for Mel e menta", () => {
    applyPalette("marinho");
    expect(document.documentElement.dataset.palette).toBe("marinho");

    applyPalette("mel");
    expect(document.documentElement.dataset.palette).toBeUndefined();
  });
});

describe("boot script", () => {
  beforeEach(() => window.history.replaceState(null, "", "/mes"));
  afterAll(() => window.history.replaceState(null, "", "/"));

  it("leaves the landing in the default palette whatever is stored (SOL-249)", () => {
    window.history.replaceState(null, "", "/");
    localStorage.setItem("soldi-palette", "violeta");
    boot();
    expect(document.documentElement.dataset.palette).toBeUndefined();
  });

  it.each([
    "/entrar",
    "/criar-conta/",
    "/esqueci-senha",
    "/redefinir-senha",
    "/verificar-email",
    "/privacidade",
    "/termos/",
  ])("leaves %s in the default palette whatever is stored (SOL-267, SOL-251)", (path) => {
    window.history.replaceState(null, "", path);
    localStorage.setItem("soldi-palette", "violeta");
    boot();
    expect(document.documentElement.dataset.palette).toBeUndefined();
  });

  it("applies a stored palette from the allowed list", () => {
    localStorage.setItem("soldi-palette", "floresta");
    boot();
    expect(document.documentElement.dataset.palette).toBe("floresta");
  });

  it("does nothing for an unknown value, the default or nothing stored", () => {
    for (const stored of ["roxo", "mel", null]) {
      if (stored) localStorage.setItem("soldi-palette", stored);
      boot();
      expect(document.documentElement.dataset.palette).toBeUndefined();
    }
  });

  it("does nothing when storage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(boot).not.toThrow();
    expect(document.documentElement.dataset.palette).toBeUndefined();
  });
});
