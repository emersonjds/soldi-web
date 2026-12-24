import { describe, expect, it } from "vitest";

import { readFileSync } from "node:fs";

const styles = readFileSync("src/app/globals.css", "utf8");

describe("landing entrance animations", () => {
  it.each(["lift", "rise", "word-up"])("%s never fades text, so the contrast audit reads its real color", (name) => {
    const keyframes = styles.match(new RegExp(`@keyframes ${name} \\{[\\s\\S]*?\\}\\s*\\}`))?.[0];

    expect(keyframes).toContain("transform");
    expect(keyframes).not.toContain("opacity");
  });
});
