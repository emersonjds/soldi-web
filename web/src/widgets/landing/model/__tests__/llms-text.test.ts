import { describe, expect, it } from "vitest";

import { FAQ_ITEMS } from "../faq-items";
import { llmsFullText, llmsText } from "../llms-text";

describe.each([
  ["llms.txt", llmsText],
  ["llms-full.txt", llmsFullText],
])("%s", (_name, build) => {
  const text = build();

  it("opens with the H1 and a blockquote summary saying what Soldi is and what it costs", () => {
    const [title, , summary] = text.split("\n");

    expect(title).toBe("# Soldi");
    expect(summary).toMatch(/^> Soldi é .*gestão financeira pessoal.*gratuito/);
  });

  it("links the landing page, sign-up, sign-in and the legal pages on the canonical host", () => {
    expect(text).toContain("(https://getsoldi.app/)");
    expect(text).toContain("(https://getsoldi.app/criar-conta)");
    expect(text).toContain("(https://getsoldi.app/entrar)");
    expect(text).toContain("(https://getsoldi.app/privacidade)");
    expect(text).toContain("(https://getsoldi.app/termos)");
  });

  it("names every FAQ question and every platform", () => {
    for (const { question } of FAQ_ITEMS) expect(text).toContain(question);
    expect(text).toMatch(/iOS e Android em breve/);
  });

  it("never mentions open source, GitHub or a data ownership promise", () => {
    expect(text).not.toMatch(/código aberto|open source|github|seus dados são seus|nada sai do seu celular/i);
  });
});

describe("llms.txt and llms-full.txt", () => {
  it("keeps the short file to the questions and points at the full one, which carries every answer", () => {
    const short = llmsText();
    const full = llmsFullText();

    expect(short).toContain("(https://getsoldi.app/llms-full.txt)");
    for (const { answer } of FAQ_ITEMS) {
      expect(full).toContain(answer);
      expect(short).not.toContain(answer);
    }
  });
});
