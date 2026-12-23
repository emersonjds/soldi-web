import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { anonymous } from "@/test/stub-api";

import { PrivacyPolicy, TermsOfUse } from ".";
import { readFileSync } from "node:fs";

const FILLED = {
  controllerName: "Pessoa de Teste",
  controllerDocument: "CPF de teste",
  privacyEmail: "privacidade@example.com",
  dataProtectionContact: "Contato de Teste",
  courtVenue: "Foro de Teste",
  reviewedOn: "2026-12-20",
  policyVersion: "2026-12-23",
};
const UNKNOWN = {
  controllerName: "",
  controllerDocument: "",
  privacyEmail: "",
  dataProtectionContact: "",
  courtVenue: " ",
  reviewedOn: "",
  policyVersion: "2026-12-23",
};
const PLACEHOLDERS = {
  controllerName: "[pendente: nome do responsável]",
  controllerDocument: "[pendente: CPF ou CNPJ]",
  privacyEmail: "[pendente: e-mail de privacidade]",
  dataProtectionContact: "[pendente: contato de proteção de dados]",
  courtVenue: "[pendente: foro]",
};
const DRAFT_NOTICE = "Rascunho em revisão. Este texto ainda não está valendo.";

const brief = readFileSync("../docs/specs/cards/SOL-251.md", "utf8");

/** The approved text of the brief, one entry per line, without its Markdown marks. */
const briefText = (from: string, to: string, values: Record<string, string>) =>
  brief
    .slice(brief.indexOf(from), brief.indexOf(to))
    .split("\n")
    .slice(1)
    .filter((line) => line.trim() && !line.startsWith(">"))
    .map((line) =>
      line
        .replace(/^\*\*(Title|Line under it):\*\* /, "")
        .replace(/^- /, "")
        .replaceAll("**", "")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/\{(\w+)\}/g, (_mark, key: string) => values[key]),
    );

const pageText = () =>
  [...screen.getByRole("main").querySelectorAll("h1, h2, p, li")].map((element) => element.textContent);

describe.each([
  { name: "/privacidade", Page: PrivacyPolicy, from: "### 1.1 Draft", to: "### 1.2 Draft" },
  { name: "/termos", Page: TermsOfUse, from: "### 1.2 Draft", to: "## 2. Constants" },
])("$name", ({ Page, from, to }) => {
  it("shows the text of the brief word for word, with no notice, once every value is filled", () => {
    render(<Page legal={FILLED} />);

    expect(pageText()).toEqual(briefText(from, to, { ...FILLED, policyVersion: "23/12/2026" }));
  });

  it("starts with the draft notice and shows a placeholder for each unknown value", () => {
    render(<Page legal={UNKNOWN} />);

    expect(pageText()).toEqual([
      DRAFT_NOTICE,
      ...briefText(from, to, { ...PLACEHOLDERS, policyVersion: "23/12/2026" }),
    ]);
  });

  it("has one h1, then the summary, then an h2 with its own id per section", () => {
    render(<Page legal={FILLED} />);
    const headings = screen.getAllByRole("heading");
    const sections = headings.slice(1);

    expect(headings[0].tagName).toBe("H1");
    expect(sections.every(({ tagName }) => tagName === "H2")).toBe(true);
    expect(sections.map(({ textContent }) => textContent?.split(" ")[0])).toEqual([
      "Resumo",
      ..."123456789".split("").map((number) => `${number}.`),
    ]);
    expect(new Set(sections.map(({ id }) => id).filter(Boolean)).size).toBe(sections.length);
  });

  it("leads home, to both texts and to the landing sections, without asking the API even with a session", () => {
    localStorage.setItem("soldi-signed-in", "1");
    const requests = anonymous();
    render(<Page legal={FILLED} />);

    expect(within(screen.getByRole("banner")).getByRole("link", { name: "Soldi" })).toHaveAttribute("href", "/");
    const footer = within(screen.getByRole("contentinfo"));
    expect(footer.getByRole("link", { name: "Privacidade" })).toHaveAttribute("href", "/privacidade");
    expect(footer.getByRole("link", { name: "Termos" })).toHaveAttribute("href", "/termos");
    expect(footer.getByRole("link", { name: "Recursos" })).toHaveAttribute("href", "/#recursos");
    expect(footer.getByRole("link", { name: "Entrar" })).toHaveAttribute("href", "/entrar");
    expect(requests).toHaveLength(0);
  });
});

it("links the terms to the privacy policy", () => {
  render(<TermsOfUse legal={FILLED} />);

  expect(within(screen.getByRole("main")).getByRole("link", { name: "Política de Privacidade" })).toHaveAttribute(
    "href",
    "/privacidade",
  );
});
