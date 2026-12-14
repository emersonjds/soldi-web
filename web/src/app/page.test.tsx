import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { router, setPathname } from "@/test/next-navigation";
import { renderWithQuery } from "@/test/render";
import { anonymous } from "@/test/stub-api";

import RootPage from "./page";

vi.mock("next/navigation", () => import("@/test/next-navigation"));

describe("/", () => {
  it("shows the landing page to a visitor without a session instead of sending them to sign-in", async () => {
    const requests = anonymous();
    setPathname("/");
    renderWithQuery(<RootPage />);

    await vi.waitFor(() => expect(requests).toHaveLength(1));
    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent("Seu mês no verde.");
    expect(screen.getAllByRole("link", { name: "Começar grátis" })[0]).toHaveAttribute("href", "/criar-conta");
    expect(screen.getAllByRole("link", { name: "Entrar" })[0]).toHaveAttribute("href", "/entrar");
    expect(screen.getByRole("heading", { level: 2, name: "Três passos para saber como o mês termina" })).toBeVisible();
    expect(router.replace).not.toHaveBeenCalled();
  });
});
