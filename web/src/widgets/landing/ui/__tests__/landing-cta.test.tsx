import Link from "next/link";

import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { router } from "@/test/next-navigation";
import { ANA, anonymous, signedIn, stubApi } from "@/test/stub-api";

import { LandingCta } from "../landing-cta";

vi.mock("next/navigation", () => import("@/test/next-navigation"));

const MARKER = "soldi-signed-in";

const renderCta = () =>
  render(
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

  it("never asks for the session when this browser never signed in", async () => {
    const requests = anonymous();
    renderCta();

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(requests).toHaveLength(0);
    expectAnonymousLinks();
  });

  it("keeps the sign-up and sign-in links and drops a stale marker when the session expired", async () => {
    localStorage.setItem(MARKER, "1");
    const requests = anonymous();
    renderCta();

    await vi.waitFor(() => expect(localStorage.getItem(MARKER)).toBeNull());
    expect(requests).toHaveLength(1);
    expectAnonymousLinks();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("swaps the links for one Abrir o Soldi pointing at the month for an onboarded user", async () => {
    localStorage.setItem(MARKER, "1");
    signedIn();
    renderCta();

    expect(await screen.findByRole("link", { name: "Abrir o Soldi" })).toHaveAttribute("href", "/mes");
    expect(screen.queryByRole("link", { name: "Começar grátis" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Entrar" })).not.toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("points a user who has not onboarded at onboarding", async () => {
    localStorage.setItem(MARKER, "1");
    signedIn({}, { ...ANA, onboarded: false });
    renderCta();

    expect(await screen.findByRole("link", { name: "Abrir o Soldi" })).toHaveAttribute("href", "/onboarding");
  });

  it("shows the anonymous links while the session is still loading", () => {
    localStorage.setItem(MARKER, "1");
    vi.stubGlobal("fetch", () => new Promise(() => undefined));
    renderCta();

    expectAnonymousLinks();
  });

  it("keeps the anonymous links and the marker when the session cannot be read", async () => {
    localStorage.setItem(MARKER, "1");
    const requests = stubApi({ "GET /api/auth/me": { status: 500, body: { title: "Falhou." } } });
    renderCta();

    await vi.waitFor(() => expect(requests).toHaveLength(1));
    expectAnonymousLinks();
    expect(localStorage.getItem(MARKER)).toBe("1");
  });
});
