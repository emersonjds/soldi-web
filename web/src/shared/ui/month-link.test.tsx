import type { ComponentProps } from "react";

import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { setSearch } from "@/test/next-navigation";

import { MonthLink } from "./month-link";

vi.mock("next/navigation", () => import("@/test/next-navigation"));
vi.mock("next/link", () => ({
  default: ({ prefetch, ...props }: ComponentProps<"a"> & { prefetch?: boolean | null }) => (
    <a data-prefetch={String(prefetch)} {...props} />
  ),
}));

describe("MonthLink", () => {
  beforeEach(() => setSearch(""));

  it("carries a valid ?m= and keeps the link's own query", () => {
    setSearch("m=2026-12");
    render(<MonthLink href="/tour?replay=1">Como funciona</MonthLink>);

    expect(screen.getByRole("link", { name: "Como funciona" })).toHaveAttribute("href", "/tour?replay=1&m=2026-12");
  });

  it("keeps a #section after the query", () => {
    setSearch("m=2026-12");
    render(<MonthLink href="/ajustes#diario-previsto">Ajustes</MonthLink>);

    expect(screen.getByRole("link", { name: "Ajustes" })).toHaveAttribute("href", "/ajustes?m=2026-12#diario-previsto");
  });

  it.each(["", "m=garbage", "m=2026-13", "m=x%26lancar%3D1"])("drops ?m= when it is not a month (%s)", (query) => {
    setSearch(query);
    render(<MonthLink href="/mes">Mês</MonthLink>);

    expect(screen.getByRole("link", { name: "Mês" })).toHaveAttribute("href", "/mes");
  });

  it.each([
    ["the pointer", fireEvent.mouseEnter],
    ["focus", fireEvent.focus],
    ["a touch", fireEvent.touchStart],
  ])("prefetches its page only once %s shows intent, never on sight (SOL-253)", (_intent, show) => {
    render(<MonthLink href="/ajustes">Ajustes</MonthLink>);
    const link = screen.getByRole("link", { name: "Ajustes" });
    expect(link).toHaveAttribute("data-prefetch", "false");

    show(link);

    expect(link).toHaveAttribute("data-prefetch", "null");
  });
});
