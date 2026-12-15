import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Features } from "../features";

describe("Features (SOL-264)", () => {
  it("shows each feature as a real Soldi screen in AVIF and WebP, sized and described", () => {
    render(<Features />);
    const items = within(screen.getByRole("list")).getAllByRole("listitem");

    expect(items).toHaveLength(6);
    for (const item of items) {
      const picture = item.querySelector("picture");
      const avif = picture?.querySelector('source[type="image/avif"]');
      const webp = picture?.querySelector('source[type="image/webp"]');
      const image = within(item).getByRole("img");

      expect(avif?.getAttribute("srcset")).toMatch(
        /^\/landing\/[a-z-]+-360\.avif 360w, \/landing\/[a-z-]+-720\.avif 720w$/,
      );
      expect(webp?.getAttribute("srcset")).toMatch(
        /^\/landing\/[a-z-]+-360\.webp 360w, \/landing\/[a-z-]+-720\.webp 720w$/,
      );
      expect(image).toHaveAttribute("width", "360");
      expect(image).toHaveAttribute("height", "779");
      expect(image).toHaveAttribute("loading", "lazy");
      expect(image).toHaveAttribute("decoding", "async");
      expect(image.getAttribute("alt")?.length).toBeGreaterThan(20);
    }
  });

  it("describes the Mês screen with its balance and projection", () => {
    render(<Features />);

    expect(screen.getByRole("img", { name: /Tela Mês do Soldi/ })).toHaveAttribute("src", "/landing/mes-720.webp");
  });
});
