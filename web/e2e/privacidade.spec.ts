import { expect } from "@playwright/test";

import { expectNoClipped } from "./clipped";
import { requireServer, test } from "./server";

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

test("the research switch starts off, turns on, survives a reload and turns off; an offline tap is never sent (SOL-251)", async ({
  context,
  page,
  request,
}) => {
  await requireServer(request);
  await page.request.post("/api/auth/sign-up", {
    data: { email: `e2e-privacidade-${Date.now()}@example.com`, password: "uma-senha-bem-longa" },
  });
  await page.request.post("/api/onboarding", { data: { opening_balance: "1000.00", opening_date: "2026-01-01" } });
  await page.request.post("/api/me/tour-seen");
  const changes: string[] = [];
  page.on("request", (sent) => {
    if (sent.method() === "PUT") changes.push(sent.url());
  });

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/ajustes");
  await page.getByRole("link", { name: /^Privacidade/ }).click();
  await expect(page).toHaveURL(/\/ajustes\/privacidade$/);
  const toggle = page.getByRole("switch", { name: "Usar meus lançamentos em estatísticas" });
  const offLine = page.getByText("Desligado. Seus lançamentos não entram em pesquisas.");
  const onLine = page.getByText(/^Ligado desde \d{2}\/\d{2}\/\d{4}\. Obrigado por contribuir\.$/);
  await expect(toggle).not.toBeChecked();
  await expect(offLine).toBeVisible();

  await toggle.click();
  await expect(onLine).toBeVisible();
  await expect(toggle).toBeChecked();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoClipped(page);
  }
  await page.setViewportSize({ width: 375, height: 812 });
  const main = page.getByRole("main");
  for (const target of [
    main.locator("label").filter({ has: toggle }),
    main.getByRole("link", { name: "Política de Privacidade" }),
    main.getByRole("link", { name: "Termos de Uso" }),
  ]) {
    expect((await target.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
  const smallestText = await main
    .locator("section p, section li, section label span")
    .evaluateAll((texts) => Math.min(...texts.map((text) => Number.parseFloat(getComputedStyle(text).fontSize))));
  expect(smallestText).toBeGreaterThanOrEqual(16);

  await page.reload();
  await expect(onLine).toBeVisible();
  await expect(toggle).toBeChecked();

  await toggle.click();
  await expect(offLine).toBeVisible();
  await expect(toggle).not.toBeChecked();
  expect(changes).toHaveLength(2);

  await context.setOffline(true);
  await toggle.click();
  await expect(page.getByText("Você está sem internet. Sua escolha não mudou.")).toBeVisible();
  await expect(toggle).not.toBeChecked();
  await context.setOffline(false);
  await page.waitForLoadState("networkidle");
  expect(changes).toHaveLength(2);
  await page.reload();
  await expect(offLine).toBeVisible();
  expect(changes).toHaveLength(2);
});
