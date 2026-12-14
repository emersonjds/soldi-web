import { describe, expect, it } from "vitest";

import sitemap from "./sitemap";

describe("sitemap.xml", () => {
  it("lists the landing page first and the public sign-up and sign-in pages", () => {
    expect(sitemap()).toEqual([
      { url: "https://getsoldi.app/", changeFrequency: "monthly", priority: 1 },
      { url: "https://getsoldi.app/criar-conta", changeFrequency: "monthly", priority: 0.5 },
      { url: "https://getsoldi.app/entrar", changeFrequency: "monthly", priority: 0.5 },
    ]);
  });
});
