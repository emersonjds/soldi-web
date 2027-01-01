import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SessionGate } from "@/entities/user/session";
import { setPathname } from "@/test/next-navigation";
import { renderWithQuery } from "@/test/render";
import { ANA, signedIn } from "@/test/stub-api";

import CartoesPage from "./page";

vi.mock("next/navigation", () => import("@/test/next-navigation"));

const open = (features: "cards"[]) => {
  setPathname("/cartoes");
  const requests = signedIn({ "GET /api/bills": { status: 200, body: [] } }, { ...ANA, features });
  renderWithQuery(
    <SessionGate>
      <CartoesPage />
    </SessionGate>,
  );
  return requests;
};

describe("Cartões", () => {
  it("shows the cards when the feature is on", async () => {
    open(["cards"]);

    expect(await screen.findByRole("heading", { level: 1, name: "Cartões" })).toBeInTheDocument();
    expect(await screen.findByText("Nenhum cartão ainda")).toBeInTheDocument();
  });

  it("is not found while the feature is off and reads nothing but the session", async () => {
    const requests = open([]);

    expect(await screen.findByRole("heading", { level: 1, name: "Página não encontrada." })).toBeInTheDocument();
    expect(screen.queryByText("Cartões")).toBeNull();
    expect(requests.map((request) => new URL(request.url).pathname)).toEqual(["/api/auth/me"]);
  });
});
