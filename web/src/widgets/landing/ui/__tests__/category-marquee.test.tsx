import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CategoryMarquee } from "../category-marquee";

describe("CategoryMarquee (SOL-249 slice 3)", () => {
  it("reads the chips once and hides the copy tracks from assistive tech, with enough copies for a 4K screen", () => {
    const { container } = render(<CategoryMarquee />);
    const tracks = container.querySelectorAll("ul");

    expect(tracks).toHaveLength(4);
    expect(tracks[0]).not.toHaveAttribute("aria-hidden");
    expect(tracks[1]).toHaveAttribute("aria-hidden", "true");
    expect(tracks[2]).toHaveAttribute("aria-hidden", "true");
    expect(tracks[3]).toHaveAttribute("aria-hidden", "true");
    const region = screen.getByRole("region", { name: "Categorias do Soldi" });
    expect(within(region).getByRole("list")).toBe(tracks[0]);
    expect(within(region).getAllByText("Mercado")).toHaveLength(4);
  });
});
