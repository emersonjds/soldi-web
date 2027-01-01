import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BankMark } from "./bank-mark";

const markOf = (name: string, size?: "row" | "chip") => {
  const { container } = render(<BankMark name={name} size={size} />);
  return container.firstElementChild;
};

describe("BankMark", () => {
  it.each(["row", "chip"] as const)("draws the initial in the bank's color, hidden from screen readers, %s", (size) => {
    const mark = markOf("Porto Seguro", size);

    expect(mark).toHaveAttribute("aria-hidden", "true");
    expect(mark).toHaveTextContent(/^P$/);
    expect(mark?.querySelector(".bg-bank-porto.text-bank-porto-foreground")).not.toBeNull();
  });

  it("draws the card icon for an unknown bank", () => {
    const mark = markOf("Padaria");

    expect(mark).toHaveTextContent(/^$/);
    expect(mark?.querySelector(".bg-bank-neutral svg")).not.toBeNull();
  });

  it("keeps the 40px slot of a row and is 24 by 16 in a chip", () => {
    expect(markOf("Porto")).toHaveClass("size-10");
    expect(markOf("Porto", "chip")?.querySelector(".bg-bank-porto")).toHaveClass("h-4", "w-6");
  });
});
