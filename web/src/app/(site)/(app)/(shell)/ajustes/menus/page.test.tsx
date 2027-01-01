import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SessionGate } from "@/entities/user/session";
import { setPathname } from "@/test/next-navigation";
import { renderWithQuery } from "@/test/render";
import { ANA, signedIn } from "@/test/stub-api";

import MenusPage from "./page";

vi.mock("next/navigation", () => import("@/test/next-navigation"));

const open = (admin: boolean) => {
  setPathname("/ajustes/menus");
  const requests = signedIn(
    { "GET /api/admin/features": { status: 200, body: [{ feature: "cards", state: "off", changed_at: null }] } },
    { ...ANA, admin },
  );
  renderWithQuery(
    <SessionGate>
      <MenusPage />
    </SessionGate>,
  );
  return requests;
};

describe("Menus em teste", () => {
  it("shows the switches to the owner under a back link to Ajustes", async () => {
    open(true);

    expect(await screen.findByRole("radiogroup", { name: "Cartões" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Menus em teste" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ajustes" })).toHaveAttribute("href", "/ajustes");
  });

  it("is not found for anyone else and sends no admin request", async () => {
    const requests = open(false);

    expect(await screen.findByRole("heading", { level: 1, name: "Página não encontrada." })).toBeInTheDocument();
    expect(screen.queryByText("Menus em teste")).toBeNull();
    expect(requests.map((request) => new URL(request.url).pathname)).toEqual(["/api/auth/me"]);
  });
});
