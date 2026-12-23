import { expect } from "@playwright/test";

import { expectNoClipped } from "./clipped";
import { test } from "./server";

const LEGAL_PAGES = [
  {
    path: "/privacidade",
    title: "Política de Privacidade",
    lastSection: "9. Mudanças neste texto",
    lastSentence: "Se mudarmos algo, a data no começo da página muda também.",
  },
  {
    path: "/termos",
    title: "Termos de Uso",
    lastSection: "9. Dúvidas e problemas",
    lastSentence: "sem tirar seu direito de usar a Justiça da sua cidade quando a lei permitir.",
  },
];
const WIDTHS = [375, 1024, 1280, 1440];

for (const { path, title, lastSection, lastSentence } of LEGAL_PAGES) {
  test(`${path} answers 200 and reads in full without JavaScript (SOL-251)`, async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    const response = await page.goto(path);

    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(`${title} | Soldi`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText([title]);
    await expect(page.getByRole("heading", { level: 2 })).toHaveCount(10);
    await expect(page.getByRole("heading", { level: 2 }).first()).toHaveText("Resumo");
    await expect(page.getByRole("heading", { level: 2, name: lastSection })).toBeVisible();
    await expect(page.getByText(lastSentence)).toBeVisible();
    await context.close();
  });

  test(`${path} asks the API for nothing and keeps the default palette, even with a session (SOL-251)`, async ({
    page,
  }) => {
    await page.addInitScript(() => {
      localStorage.setItem("soldi-signed-in", "1");
      localStorage.setItem("soldi-palette", "violeta");
    });
    const apiRequests: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname.startsWith("/api")) apiRequests.push(request.url());
    });
    await page.goto(path, { waitUntil: "networkidle" });

    expect(apiRequests).toEqual([]);
    await expect(page.locator("html")).not.toHaveAttribute("data-palette");
  });

  for (const width of WIDTHS) {
    test(`${path} fits ${width} with readable text and lines (SOL-251)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);

      await expectNoClipped(page);
      const reading = await page.evaluate(() => {
        const texts = [...document.querySelectorAll("main p, main li")];
        const lineLengths = texts.flatMap((element) => {
          const charactersPerLine = new Map<number, number>();
          const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            for (let index = 0; index < (node.textContent ?? "").length; index += 1) {
              const range = document.createRange();
              range.setStart(node, index);
              range.setEnd(node, index + 1);
              const line = Math.round(range.getBoundingClientRect().bottom);
              charactersPerLine.set(line, (charactersPerLine.get(line) ?? 0) + 1);
            }
          }
          return [...charactersPerLine.values()];
        });
        return {
          smallestText: Math.min(...texts.map((element) => Number.parseFloat(getComputedStyle(element).fontSize))),
          longestLine: Math.max(...lineLengths),
          shortLinks: [...document.querySelectorAll("a")]
            .filter((link) => link.getBoundingClientRect().height < 44)
            .map((link) => link.textContent),
        };
      });
      expect(reading.smallestText).toBeGreaterThanOrEqual(16);
      expect(reading.shortLinks).toEqual([]);
      if (width >= 1024) expect(reading.longestLine).toBeLessThanOrEqual(75);
    });
  }
}

test("the landing footer leads to both pages, and their footer leads back to a landing section (SOL-251)", async ({
  page,
}) => {
  for (const { path, title } of LEGAL_PAGES) {
    await page.goto("/");
    await page.getByRole("contentinfo").locator(`a[href="${path}"]`).click();
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await page.getByRole("contentinfo").getByRole("link", { name: "Perguntas" }).click();
    await expect(page).toHaveURL(/\/#perguntas$/);
  }
});

for (const width of WIDTHS) {
  test(`the sign-up notice fits ${width} with two separate 44 px links (SOL-251)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/criar-conta");
    const terms = page.getByRole("link", { name: "Termos de Uso (abre em outra aba)" });
    const policy = page.getByRole("link", { name: "Política de Privacidade (abre em outra aba)" });
    await expect(terms).toBeVisible();

    await expectNoClipped(page);
    const [termsBox, policyBox] = [await terms.boundingBox(), await policy.boundingBox()];
    if (!termsBox || !policyBox) throw new Error("a legal link has no box");
    expect(termsBox.height).toBeGreaterThanOrEqual(44);
    expect(policyBox.height).toBeGreaterThanOrEqual(44);
    expect(termsBox.y + termsBox.height).toBeLessThanOrEqual(policyBox.y);
  });
}

test("reading the terms from sign-up keeps what was typed (SOL-251)", async ({ context, page }) => {
  await page.goto("/criar-conta");
  await page.getByLabel("E-mail").fill("ana@example.com");
  await page.getByLabel("Senha", { exact: true }).fill("segredo123");

  const opened = context.waitForEvent("page");
  await page.getByRole("link", { name: "Termos de Uso (abre em outra aba)" }).click();
  await expect((await opened).getByRole("heading", { level: 1, name: "Termos de Uso" })).toBeVisible();

  await expect(page.getByLabel("E-mail")).toHaveValue("ana@example.com");
  await expect(page.getByLabel("Senha", { exact: true })).toHaveValue("segredo123");
});
