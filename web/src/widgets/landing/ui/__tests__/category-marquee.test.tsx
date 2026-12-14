import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CategoryMarquee } from "../category-marquee";

describe("CategoryMarquee (SOL-249 slice 3)", () => {
  it("reads the chips once and hides the duplicated track from assistive tech", () => {
    const { container } = render(<CategoryMarquee />);
    const tracks = container.querySelectorAll("ul");

    expect(tracks).toHaveLength(2);
    expect(tracks[0]).not.toHaveAttribute("aria-hidden");
    expect(tracks[1]).toHaveAttribute("aria-hidden", "true");
    const region = screen.getByRole("region", { name: "Categorias do Soldi" });
    expect(within(region).getByRole("list")).toBe(tracks[0]);
    expect(within(region).getAllByText("Mercado")).toHaveLength(2);
  });
});
