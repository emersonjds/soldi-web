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
    expect(anchors).toEqual(["#como-funciona", "#recursos", "#perguntas"]);
    for (const anchor of anchors) {
      expect(container.querySelector(`section${anchor}`)).not.toBeNull();
    }
    expect(sectionOf("Tudo para o seu dinheiro, em um lugar")).toHaveAttribute("id", "recursos");
    expect(sectionOf("Perguntas frequentes")).toHaveAttribute("id", "perguntas");
  });

  it("shows the six features, each with its screen", () => {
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
    expect(features.getAllByRole("img")).toHaveLength(6);
  });

  it("makes no open source claim and links nowhere on GitHub, JSON-LD included", () => {
    const { container } = renderPage();

    expect(container.querySelectorAll('a[href*="github.com"]')).toHaveLength(0);
    expect(container.textContent).not.toMatch(/código aberto|open source|AGPL|licença/i);
    expect(container.querySelector("#codigo-aberto")).toBeNull();
  });

  it("promises no more about the visitor's data than the product keeps", () => {
    const { container } = renderPage();

    expect(screen.getByText("Sem cartão de crédito.")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/seus dados são seus/i);
    expect(screen.getByText(/Sem planilha e sem custo\.$/)).toBeInTheDocument();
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
    expect(questions).toHaveLength(6);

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
      operatingSystem: "Web, iOS, Android",
      inLanguage: "pt-BR",
      url: "https://getsoldi.app/",
      offers: { "@type": "Offer", price: "0", priceCurrency: "BRL" },
    });

    const faqPage = data["@graph"].find((node) => node["@type"] === "FAQPage");
    const shown = [...sectionOf("Perguntas frequentes").querySelectorAll("details")].map((item) => ({
      name: item.querySelector("h3")?.textContent,
      answer: item.querySelector("p")?.textContent,
    }));
    expect(shown).toHaveLength(6);
    expect(
      (faqPage?.mainEntity ?? []).map((entry) => ({ name: entry.name, answer: entry.acceptedAnswer.text })),
    ).toEqual(shown);
    expect(shown[0]).toEqual({
      name: "O Soldi é mesmo de graça?",
      answer: "Sim. Hoje o Soldi é gratuito e não tem anúncio.",
    });
    expect(script?.textContent).not.toMatch(/github|licen|código aberto|open source|codeRepository/i);
  });

  it("ends with a footer whose two link columns lead to the sections and the account", () => {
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
    expect(linksOf("Conta")).toEqual([
      ["Entrar", "/entrar"],
      ["Começar grátis", "/criar-conta"],
    ]);
    expect(footer.getAllByRole("navigation").map((nav) => nav.getAttribute("aria-label"))).toEqual([
      "Produto",
      "Conta",
    ]);
  });

  it("links the privacy policy and the terms in the footer, and nothing external", () => {
    renderPage();
    const footer = within(screen.getByRole("contentinfo"));

    expect(footer.getByRole("link", { name: "Privacidade" })).toHaveAttribute("href", "/privacidade");
    expect(footer.getByRole("link", { name: "Termos" })).toHaveAttribute("href", "/termos");
    const hrefs = footer.getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(hrefs.filter((href) => href?.startsWith("http"))).toEqual([]);
  });

  it("carries the brand block and the bottom bar", () => {
    renderPage();
    const footer = within(screen.getByRole("contentinfo"));

    expect(footer.getByRole("img", { name: "Soldi" })).toBeInTheDocument();
    expect(footer.getByText("Seu mês no verde.")).toBeInTheDocument();
    expect(footer.getByText("Gestão financeira pessoal para o dia a dia.")).toBeInTheDocument();
    expect(footer.getByText("Apps iOS e Android em breve")).toBeInTheDocument();
    expect(footer.getByText(/^© \d{4} Soldi · Feito no Brasil$/)).toBeInTheDocument();
  });

  it("swaps the account column for Abrir o Soldi when the visitor is signed in", async () => {
    localStorage.setItem("soldi-signed-in", "1");
    signedIn();
    renderWithQuery(<LandingPage />);
    const account = within(within(screen.getByRole("contentinfo")).getByRole("navigation", { name: "Conta" }));

    expect(await account.findByRole("link", { name: "Abrir o Soldi" })).toBeInTheDocument();
    expect(account.queryByRole("link", { name: "Começar grátis" })).not.toBeInTheDocument();
    expect(account.queryByRole("link", { name: "Entrar" })).not.toBeInTheDocument();
  });
});
