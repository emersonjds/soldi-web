import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithQuery } from "@/test/render";
import { anonymous, signedIn } from "@/test/stub-api";

import { LandingPage } from "../landing-page";

vi.mock("next/navigation", () => import("@/test/next-navigation"));

const renderPage = () => {
  anonymous();
  return renderWithQuery(<LandingPage />);
};

const sectionOf = (name: string) => {
  const heading = screen.getByRole("heading", { level: 2, name });
  const section = heading.closest("section");
  if (!section) throw new Error(`no section around ${name}`);
  return section;
};

describe("LandingPage, below the fold (SOL-249 slice 2)", () => {
  it("links every header anchor to a section with that id", () => {
    const { container } = renderPage();
    const nav = screen.getByRole("navigation", { name: "Principal" });

    const anchors = within(nav)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    expect(anchors).toEqual(["#como-funciona", "#recursos", "#codigo-aberto", "#perguntas"]);
    for (const anchor of anchors) {
      expect(container.querySelector(`section${anchor}`)).not.toBeNull();
    }
    expect(sectionOf("Tudo para o seu dinheiro, em um lugar")).toHaveAttribute("id", "recursos");
    expect(sectionOf("De graça pra sempre. Código aberto de verdade.")).toHaveAttribute("id", "codigo-aberto");
    expect(sectionOf("Perguntas frequentes")).toHaveAttribute("id", "perguntas");
  });

  it("shows the six features, each with its sample composition", () => {
    renderPage();
    const features = within(sectionOf("Tudo para o seu dinheiro, em um lugar"));

    expect(features.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual([
      "Mês: o termômetro da projeção",
      "Lançar: entrada, conta ou diário",
      "Contas fixas e cartões",
      "Cofrinhos: metas que você enxerga",
      "Meu ano: quanto você economizou",
      "Para onde vai: gastos por categoria",
    ]);
    expect(features.getByText("Telas de exemplo, com dados fictícios.")).toBeInTheDocument();
    expect(features.getByText("R$ 42,90")).toBeInTheDocument();
    expect(features.getByText("Cartão Nu")).toBeInTheDocument();
  });

  it("points the three GitHub cards at the public repos, in a new tab, naming only soldi-web's license", () => {
    renderPage();
    const links = within(sectionOf("De graça pra sempre. Código aberto de verdade.")).getAllByRole("link");

    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "https://github.com/emersonjds/soldi-web",
      "https://github.com/emersonjds/soldi-api",
      "https://github.com/emersonjds/soldi-app",
    ]);
    for (const link of links) {
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
      expect(link).toHaveAccessibleName(/\(abre em nova aba\)$/);
    }
    expect(links[0]).toHaveTextContent("AGPL-3.0");
    expect(links[1]).not.toHaveTextContent("AGPL");
    expect(links[1]).toHaveTextContent("Código aberto");
    expect(links[2]).toHaveTextContent("Código aberto");
  });

  it("closes with a sign-up band whose CTAs lead to sign-up and sign-in", () => {
    renderPage();
    const band = within(sectionOf("Comece o mês no verde."));

    expect(band.getByRole("link", { name: "Começar grátis" })).toHaveAttribute("href", "/criar-conta");
    expect(band.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/entrar");
    expect(band.getByText("iOS e Android em breve.")).toBeInTheDocument();
  });

  it("opens a FAQ answer when its question is clicked", () => {
    renderPage();
    const faq = sectionOf("Perguntas frequentes");
    const questions = within(faq).getAllByRole("heading", { level: 3 });
    expect(questions).toHaveLength(7);

    const item = questions[3].closest("details");
    expect(item).not.toHaveAttribute("open");
    fireEvent.click(questions[3]);
    expect(item).toHaveAttribute("open");
    expect(within(item as HTMLElement).getByText(/Nada de acesso ao seu banco\./)).toBeVisible();
  });

  it("emits JSON-LD with the app offer and the same questions and answers the FAQ shows", () => {
    const { container } = renderPage();
    const script = container.querySelector('script[type="application/ld+json"]');
    const data: {
      "@graph": Array<
        Record<string, unknown> & { mainEntity?: Array<{ name: string; acceptedAnswer: { text: string } }> }
      >;
    } = JSON.parse(script?.textContent ?? "{}");

    const app = data["@graph"].find((node) => node["@type"] === "SoftwareApplication");
    expect(app).toMatchObject({
      name: "Soldi",
      applicationCategory: "FinanceApplication",
      operatingSystem: "Web",
      inLanguage: "pt-BR",
      url: "https://getsoldi.app",
      offers: { "@type": "Offer", price: "0", priceCurrency: "BRL" },
    });

    const faqPage = data["@graph"].find((node) => node["@type"] === "FAQPage");
    const shown = [...sectionOf("Perguntas frequentes").querySelectorAll("details")].map((item) => ({
      name: item.querySelector("h3")?.textContent,
      answer: item.querySelector("p")?.textContent,
    }));
    expect(shown).toHaveLength(7);
    expect(
      (faqPage?.mainEntity ?? []).map((entry) => ({ name: entry.name, answer: entry.acceptedAnswer.text })),
    ).toEqual(shown);
    expect(shown[0]).toEqual({
      name: "O Soldi é mesmo de graça?",
      answer: "Sim. Não existe plano pago nem anúncio. O projeto é mantido como código aberto.",
    });
  });

  it("ends with a footer whose three link columns lead to the sections, the repos and the account", () => {
    renderPage();
    const footer = within(screen.getByRole("contentinfo"));
    const linksOf = (label: string) =>
      within(footer.getByRole("navigation", { name: label }))
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")]);

    expect(linksOf("Produto")).toEqual([
      ["Como funciona", "#como-funciona"],
      ["Recursos", "#recursos"],
      ["Perguntas", "#perguntas"],
    ]);
    expect(linksOf("Código aberto")).toEqual([
      ["soldi-web (abre em nova aba)", "https://github.com/emersonjds/soldi-web"],
      ["soldi-api (abre em nova aba)", "https://github.com/emersonjds/soldi-api"],
      ["soldi-app (abre em nova aba)", "https://github.com/emersonjds/soldi-app"],
    ]);
    expect(linksOf("Conta")).toEqual([
      ["Entrar", "/entrar"],
      ["Começar grátis", "/criar-conta"],
    ]);
  });

  it("opens the repos and the license in a new tab, with no privacy or terms pages", () => {
    renderPage();
    const footer = within(screen.getByRole("contentinfo"));
    const license = footer.getByRole("link", { name: /Licença AGPL-3.0/ });
    const external = [
      ...within(footer.getByRole("navigation", { name: "Código aberto" })).getAllByRole("link"),
      license,
    ];

    for (const link of external) {
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
    expect(license).toHaveAttribute("href", "https://github.com/emersonjds/soldi-web/blob/developer/LICENSE");
    const hrefs = footer.getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(hrefs.filter((href) => href === "/privacidade" || href === "/termos")).toEqual([]);
  });

  it("carries the brand block and the bottom bar", () => {
    renderPage();
    const footer = within(screen.getByRole("contentinfo"));

    expect(footer.getByRole("img", { name: "Soldi" })).toBeInTheDocument();
    expect(footer.getByText("Seu mês no verde.")).toBeInTheDocument();
    expect(footer.getByText("Gestão financeira pessoal, grátis para sempre e de código aberto.")).toBeInTheDocument();
    expect(footer.getByText("Apps iOS e Android em breve")).toBeInTheDocument();
    expect(footer.getByText(/^© \d{4} Soldi$/)).toBeInTheDocument();
    expect(footer.getByText("Feito no Brasil")).toBeInTheDocument();
  });

  it("swaps the account column for Abrir o Soldi when the visitor is signed in", async () => {
    signedIn();
    renderWithQuery(<LandingPage />);
    const account = within(within(screen.getByRole("contentinfo")).getByRole("navigation", { name: "Conta" }));

    expect(await account.findByRole("link", { name: "Abrir o Soldi" })).toBeInTheDocument();
    expect(account.queryByRole("link", { name: "Começar grátis" })).not.toBeInTheDocument();
    expect(account.queryByRole("link", { name: "Entrar" })).not.toBeInTheDocument();
  });
});
