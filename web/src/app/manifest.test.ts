import { describe, expect, it } from "vitest";

import manifest from "./manifest";

describe("manifest.webmanifest", () => {
  it("names Soldi in Portuguese with the brand color and the existing icons", () => {
    expect(manifest()).toMatchObject({
      name: "Soldi",
      short_name: "Soldi",
      description: expect.stringContaining("planejamento do mês"),
      lang: "pt-BR",
      start_url: "/",
      display: "standalone",
      theme_color: "#357a6d",
      background_color: "#ffffff",
      icons: [
        { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
        { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
      ],
    });
  });
});
