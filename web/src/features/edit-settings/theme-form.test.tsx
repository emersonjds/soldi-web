import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { AppTheme } from "@/shared/lib/theme";

import { ThemeForm } from "./theme-form";

const open = () =>
  render(
    <>
      <AppTheme />
      <ThemeForm />
    </>,
  );

describe("ThemeForm", () => {
  it("starts on Claro and says what Automático does", () => {
    open();

    expect(screen.getByRole("radiogroup", { name: "Tema do app" })).toBeInTheDocument();
    expect(screen.getAllByRole("radio").map((radio) => radio.getAttribute("value"))).toEqual(["light", "dark", "auto"]);
    expect(screen.getByRole("radio", { name: "Claro" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Automático" })).toHaveAccessibleDescription("Segue o seu aparelho");
  });

  it("applies and remembers a choice on tap", async () => {
    open();

    await userEvent.click(screen.getByText("Escuro"));

    expect(screen.getByRole("radio", { name: "Escuro" })).toBeChecked();
    expect(document.documentElement).toHaveClass("dark");
    expect(localStorage.getItem("soldi:theme")).toBe("dark");

    await userEvent.click(screen.getByText("Claro"));

    expect(document.documentElement).not.toHaveClass("dark");
    expect(localStorage.getItem("soldi:theme")).toBe("light");
  });

  it("keeps the choice for the visit when the browser blocks storage", async () => {
    const blocked = () => {
      throw new DOMException("Blocked", "SecurityError");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
    open();
    expect(screen.getByRole("radio", { name: "Claro" })).toBeChecked();

    await userEvent.click(screen.getByText("Escuro"));

    expect(screen.getByRole("radio", { name: "Escuro" })).toBeChecked();
    expect(document.documentElement).toHaveClass("dark");
  });
});
