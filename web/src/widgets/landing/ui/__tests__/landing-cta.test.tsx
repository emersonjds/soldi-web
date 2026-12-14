import Link from "next/link";

import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { router } from "@/test/next-navigation";
import { renderWithQuery } from "@/test/render";
import { ANA, anonymous, signedIn, stubApi } from "@/test/stub-api";

import { LandingCta } from "../landing-cta";

vi.mock("next/navigation", () => import("@/test/next-navigation"));

const renderCta = () =>
  renderWithQuery(
    <LandingCta>
      <Link href="/criar-conta">Começar grátis</Link>
      <Link href="/entrar">Entrar</Link>
    </LandingCta>,
  );

const expectAnonymousLinks = () => {
  expect(screen.getByRole("link", { name: "Começar grátis" })).toHaveAttribute("href", "/criar-conta");
  expect(screen.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/entrar");
  expect(screen.queryByRole("link", { name: "Abrir o Soldi" })).not.toBeInTheDocument();
};

describe("LandingCta", () => {
  beforeEach(() => {
    router.replace.mockClear();
  });

  it("keeps the sign-up and sign-in links for a visitor without a session", async () => {
    const requests = anonymous();
    renderCta();

    await vi.waitFor(() => expect(requests).toHaveLength(1));
    expectAnonymousLinks();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("swaps the links for one Abrir o Soldi pointing at the month for an onboarded user", async () => {
    signedIn();
    renderCta();

    expect(await screen.findByRole("link", { name: "Abrir o Soldi" })).toHaveAttribute("href", "/mes");
    expect(screen.queryByRole("link", { name: "Começar grátis" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Entrar" })).not.toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("points a user who has not onboarded at onboarding", async () => {
    signedIn({}, { ...ANA, onboarded: false });
    renderCta();

    expect(await screen.findByRole("link", { name: "Abrir o Soldi" })).toHaveAttribute("href", "/onboarding");
  });

  it("shows the anonymous links while the session is still loading", () => {
    vi.stubGlobal("fetch", () => new Promise(() => undefined));
    renderCta();

    expectAnonymousLinks();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("keeps the anonymous links when the session cannot be read", async () => {
    const requests = stubApi({ "GET /api/auth/me": { status: 500, body: { title: "Falhou." } } });
    renderCta();

    await vi.waitFor(() => expect(requests).toHaveLength(1));
    expectAnonymousLinks();
  });
});
