import { render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { DefaultPalette } from "./default-palette";

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.palette;
});

describe("DefaultPalette", () => {
  it("drops the picked palette while mounted and brings it back on unmount", () => {
    localStorage.setItem("soldi-palette", "violeta");
    document.documentElement.dataset.palette = "violeta";

    const { unmount } = render(<DefaultPalette />);
    expect(document.documentElement.dataset.palette).toBeUndefined();

    unmount();
    expect(document.documentElement.dataset.palette).toBe("violeta");
  });

  it("restores nothing for an unknown or missing stored value", () => {
    localStorage.setItem("soldi-palette", "roxo");
    render(<DefaultPalette />).unmount();
    expect(document.documentElement.dataset.palette).toBeUndefined();

    localStorage.clear();
    render(<DefaultPalette />).unmount();
    expect(document.documentElement.dataset.palette).toBeUndefined();
  });
});
