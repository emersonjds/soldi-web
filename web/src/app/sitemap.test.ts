import { describe, expect, it } from "vitest";

import sitemap from "./sitemap";

describe("sitemap.xml", () => {
  it("lists the landing page first, weekly and dated, then the public sign-up and sign-in pages", () => {
    const [landing, ...auth] = sitemap();

    expect(landing).toEqual({
      url: "https://getsoldi.app/",
      lastModified: expect.any(Date),
      changeFrequency: "weekly",
      priority: 1,
    });
    expect(auth.map(({ url }) => url)).toEqual(["https://getsoldi.app/criar-conta", "https://getsoldi.app/entrar"]);
  });
});
