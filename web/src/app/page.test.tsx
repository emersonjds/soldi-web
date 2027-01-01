import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { router, setPathname } from "@/test/next-navigation";
import { renderWithQuery } from "@/test/render";
import { anonymous } from "@/test/stub-api";

import RootPage, { metadata, siteVerification } from "./page";

vi.mock("next/navigation", () => import("@/test/next-navigation"));

describe("/ metadata", () => {
  it("fits the title in 60 characters and the description in 155, in Portuguese with the search terms", () => {
    expect(metadata.title).toEqual({ absolute: "Soldi: controle financeiro pessoal grátis e sem anúncios" });
    expect(metadata.description).toMatch(/planejamento do mês/);
    expect(metadata.description?.length).toBeLessThanOrEqual(155);
  });

  it("declares the canonical, the pt-BR alternate, the share cards and the app facts", () => {
    expect(metadata.alternates).toEqual({ canonical: "/", languages: { "pt-BR": "/" } });
    expect(metadata.openGraph).toMatchObject({
      type: "website",
      locale: "pt_BR",
      siteName: "Soldi",
      images: [{ url: "/og.png", width: 1200, height: 630, alt: expect.any(String) }],
    });
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image" });
    expect(metadata).toMatchObject({
      applicationName: "Soldi",
      authors: [{ name: "Soldi", url: "https://getsoldi.app" }],
      creator: "Soldi",
      category: "finance",
      formatDetection: { telephone: false },
    });
  });

  it("emits a search console token only when one is set", () => {
    expect(siteVerification(undefined, undefined)).toEqual({});
    expect(siteVerification("google-token", "bing-token")).toEqual({
      google: "google-token",
      other: { "msvalidate.01": "bing-token" },
    });
  });
});

describe("/", () => {
  it("shows the landing page to a visitor without a session instead of sending them to sign-in", async () => {
    const requests = anonymous();
    setPathname("/");
    renderWithQuery(<RootPage />);

    expect(requests.filter(({ url }) => url.includes("/api/auth/"))).toHaveLength(0);
    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent("Seu mês no verde.");
    expect(screen.getAllByRole("link", { name: "Começar grátis" })[0]).toHaveAttribute("href", "/criar-conta");
    expect(screen.getAllByRole("link", { name: "Entrar" })[0]).toHaveAttribute("href", "/entrar");
    expect(screen.getByRole("heading", { level: 2, name: "Três passos para saber como o mês termina" })).toBeVisible();
    expect(router.replace).not.toHaveBeenCalled();
  });
});
