import { describe, expect, it } from "vitest";

import { BANKS } from "@/entities/bill/bank";

import { readFileSync } from "node:fs";

const preset = readFileSync("src/styles/presets/soldi.css", "utf8");
const blockOf = (selector: string) => {
  const [, body = ""] = preset.split(`\n${selector} {\n`);
  return new Map([...body.split("\n}")[0].matchAll(/--([\w-]+): ([^;]+);/g)].map(([, name, value]) => [name, value]));
};
const light = blockOf(':root[data-theme-preset="soldi"]');
const darkOnly = blockOf(':root[data-theme-preset="soldi"].dark');
const THEMES = [
  { theme: "light", tokens: light },
  { theme: "dark", tokens: new Map([...light, ...darkOnly]) },
];
const palette = new Map([...light].filter(([name]) => name.startsWith("cat-")));
const token = (name: string, tokens = light) => tokens.get(name) ?? "";
const glyph = "#ffffff";

type Rgb = [number, number, number];
type Matrix = [Rgb, Rgb, Rgb];

const linear = (hex: string): Rgb => {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return [r, g, b];
};

const luminance = (hex: string) => {
  const [r, g, b] = linear(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (one: string, other: string) => {
  const [high, low] = [luminance(one), luminance(other)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
};

/** The color a translucent `tint` gives over a solid `surface`. */
const over = (tint: string, surface: string, alpha: number) =>
  `#${[1, 3, 5]
    .map((start) => {
      const [front, back] = [tint, surface].map((hex) => Number.parseInt(hex.slice(start, start + 2), 16));
      return Math.round(front * alpha + back * (1 - alpha))
        .toString(16)
        .padStart(2, "0");
    })
    .join("")}`;

const multiply = (matrix: Matrix, [r, g, b]: Rgb): Rgb => {
  const [x, y, z] = matrix.map((row) => row[0] * r + row[1] * g + row[2] * b);
  return [x, y, z];
};

const oklab = (rgb: Rgb) => {
  const [l, m, s] = multiply(
    [
      [0.4122214708, 0.5363325363, 0.0514459929],
      [0.2119034982, 0.6806995451, 0.1073969566],
      [0.0883024619, 0.2817188376, 0.6299787005],
    ],
    rgb,
  ).map(Math.cbrt);
  return multiply(
    [
      [0.2104542553, 0.793617785, -0.0040720468],
      [1.9779984951, -2.428592205, 0.4505937099],
      [0.0259040371, 0.7827717662, -0.808675766],
    ],
    [l, m, s],
  );
};

// Machado, Oliveira & Fernandes (2009), severity 1.0, the model the dataviz palette validator uses.
const VISION: Record<string, (rgb: Rgb) => Rgb> = {
  normal: (rgb) => rgb,
  protan: (rgb) =>
    multiply(
      [
        [0.152286, 1.052583, -0.204868],
        [0.114503, 0.786281, 0.099216],
        [-0.003882, -0.048116, 1.051998],
      ],
      rgb,
    ),
  deutan: (rgb) =>
    multiply(
      [
        [0.367322, 0.860646, -0.227968],
        [0.280085, 0.672501, 0.047413],
        [-0.01182, 0.04294, 0.968881],
      ],
      rgb,
    ),
  tritan: (rgb) =>
    multiply(
      [
        [1.255528, -0.076749, -0.178779],
        [-0.078411, 0.930809, 0.147602],
        [0.004733, 0.691367, 0.3039],
      ],
      rgb,
    ),
};

/** OKLab distance (0..1) between two colors as a viewer with that vision sees them. */
const distance = (one: string, other: string, vision = "normal") => {
  const unit = (channel: number) => Math.min(1, Math.max(0, channel));
  const clamp = ([r, g, b]: Rgb): Rgb => [unit(r), unit(g), unit(b)];
  const [a, b] = [one, other].map((hex) => oklab(clamp(VISION[vision](linear(hex)))));
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
};

const pairs = (names: string[]) => names.flatMap((name, index) => names.slice(index + 1).map((other) => [name, other]));
const hex = (name: string) => palette.get(name) ?? "";
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => `cat-${from + index}`);

/** A new account's Diário holds 15 categories painted cat-1..cat-15. */
const SEEDED_KIND = range(1, 15);

describe("category palette", () => {
  it("ships the 24 tokens", () => {
    expect([...palette.keys()]).toEqual(range(1, 24));
  });

  it.each(range(1, 24))("%s reaches 3:1 against both cards and under its white glyph", (name) => {
    for (const { tokens } of THEMES) expect(contrast(hex(name), token("card", tokens))).toBeGreaterThanOrEqual(3);
    expect(contrast(hex(name), glyph)).toBeGreaterThanOrEqual(3);
  });

  it("keeps every two of the 24 tokens at least 0.05 apart in OKLab", () => {
    for (const [one, other] of pairs(range(1, 24))) {
      expect(distance(hex(one), hex(other)), `${one} ${other}`).toBeGreaterThanOrEqual(0.05);
    }
  });

  it.each(["protan", "deutan"])(
    "keeps the 15 colors of a seeded kind at least 0.03 apart under %s vision",
    (vision) => {
      for (const [one, other] of pairs(SEEDED_KIND)) {
        expect(distance(hex(one), hex(other), vision), `${one} ${other}`).toBeGreaterThanOrEqual(0.03);
      }
    },
  );

  it("keeps the 12 defaults at least 0.05 apart under tritan vision", () => {
    for (const [one, other] of pairs(range(1, 12))) {
      expect(distance(hex(one), hex(other), "tritan"), `${one} ${other}`).toBeGreaterThanOrEqual(0.05);
    }
  });
});

const UNCHANGED_IN_DARK = [
  "chart-3",
  "chart-5",
  ...["1", "2", "3", "4", "5"].map((dot) => `logo-${dot}`),
  ...range(1, 24),
  ...BANKS.flatMap(({ key }) => [`bank-${key}`, `bank-${key}-foreground`]),
];

describe("dark block", () => {
  it("repaints every color and shadow of the light block but the named ones", () => {
    const painted = [...light].filter(([, value]) => /#|rgb\(/.test(value)).map(([name]) => name);

    expect([...darkOnly.keys()].sort()).toEqual(painted.filter((name) => !UNCHANGED_IN_DARK.includes(name)).sort());
  });

  it("tells the browser to draw its own controls dark", () => {
    expect(preset).toMatch(/\.dark \{\n {2}color-scheme: dark;/);
  });
});

const SURFACES = ["background", "card", "popover", "secondary", "accent"];

describe.each(THEMES)("brand and text contrast, $theme", ({ tokens }) => {
  it.each([
    ...SURFACES.flatMap((surface) => [
      ["foreground", surface],
      ["muted-foreground", surface],
      ["destructive", surface],
    ]),
    ["card-foreground", "card"],
    ["popover-foreground", "popover"],
    ["secondary-foreground", "secondary"],
    ["accent-foreground", "accent"],
    ["sidebar-foreground", "sidebar"],
    ["foreground", "brand-soft"],
    ["muted-foreground", "brand-soft"],
    ["primary", "card"],
    ["brand-foreground", "brand"],
    ["brand-foreground", "brand-hover"],
    ["primary-foreground", "primary"],
    ["sidebar-primary-foreground", "sidebar-primary"],
    ["brand-hover", "brand-soft"],
    ["hero-foreground", "hero"],
    ["hero-foreground", "hero-chip"],
    ["sidebar-accent-foreground", "sidebar-accent"],
    ["income-text", "card"],
    ["expense-text", "card"],
    ["wordmark", "card"],
  ])("%s on %s reaches 4.5:1", (text, surface) => {
    expect(contrast(token(text, tokens), token(surface, tokens))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(["card", "popover"])("destructive on its own button and menu tint over the %s reaches 4.5:1", (surface) => {
    const source = ["button", "dropdown-menu"]
      .map((component) => readFileSync(`src/components/ui/${component}.tsx`, "utf8"))
      .join();
    const alphas = [...source.matchAll(/bg-destructive\/(\d+)/g)].map(([, percent]) => Number(percent) / 100);
    expect(alphas.length).toBeGreaterThanOrEqual(3);
    const destructive = token("destructive", tokens);
    for (const alpha of alphas) {
      const tint = over(destructive, token(surface, tokens), alpha);
      expect(contrast(destructive, tint), `${alpha}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(["primary", "ring", "income", "expense", "split-daily"])("%s reaches 3:1 on the card", (graphic) => {
    expect(contrast(token(graphic, tokens), token("card", tokens))).toBeGreaterThanOrEqual(3);
  });
});

const TIERS = ["tier-red", "tier-light-red", "tier-yellow", "tier-light-green", "tier-green"];

describe.each(THEMES)("termômetro tiers, $theme", ({ tokens }) => {
  it.each(TIERS)("%s foreground on its soft and on the card reaches 4.5:1", (tier) => {
    for (const surface of [`${tier}-soft`, "card"]) {
      expect(contrast(token(`${tier}-foreground`, tokens), token(surface, tokens))).toBeGreaterThanOrEqual(4.5);
    }
  });
});

it.each(TIERS)("%s reaches 3:1 on the dark card", (tier) => {
  const dark = THEMES[1].tokens;
  expect(contrast(token(tier, dark), token("card", dark))).toBeGreaterThanOrEqual(3);
});

describe.each(THEMES)("termômetro solids, $theme", ({ tokens }) => {
  it.each(Object.keys(VISION))("stay at least 0.05 apart under %s vision", (vision) => {
    for (const [one, other] of pairs(TIERS)) {
      expect(distance(token(one, tokens), token(other, tokens), vision), `${one} ${other}`).toBeGreaterThanOrEqual(
        0.05,
      );
    }
  });
});

it("carries white text on the solid light Folga pill at 4.5:1", () => {
  expect(contrast(glyph, token("tier-green"))).toBeGreaterThanOrEqual(4.5);
});

describe("bank colors (SOL-311)", () => {
  it("ships one pair of tokens per bank and exposes both to the class names", () => {
    const names = BANKS.flatMap(({ key }) => [`bank-${key}`, `bank-${key}-foreground`]);
    const theme = readFileSync("src/app/globals.css", "utf8");

    expect([...light.keys()].filter((name) => name.startsWith("bank-"))).toEqual(names);
    for (const name of names) expect(theme).toContain(`--color-${name}: var(--${name});`);
  });

  it.each(BANKS)("$key reads at 4.5:1 on both ends of its face", ({ key, face, inverse, depth }) => {
    const [background, text] = [token(`bank-${key}`), token(`bank-${key}-foreground`)];
    const [, tint, percent] = depth.match(/^to-(black|white)\/(\d+)$/) ?? [];
    const end = over(tint === "black" ? "#000000" : "#ffffff", background, Number(percent) / 100);

    expect(face).toBe(`bg-bank-${key} text-bank-${key}-foreground`);
    expect(inverse).toBe(`bg-bank-${key}-foreground text-bank-${key}`);
    expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(text, end)).toBeGreaterThanOrEqual(4.5);
  });
});
