import { expect } from "@playwright/test";

import { expectNoClipped } from "./clipped";
import { requireServer, test } from "./server";

test("the landing page is the prerendered root, with the sign-up CTAs even without JavaScript (SOL-249)", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  const response = await page.goto("/");

  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("Soldi: controle financeiro pessoal grátis e sem anúncios");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Seu mês no verde.");
  expect(await response?.text()).toContain("Começar grátis");
  await context.close();
});

test("every CTA leads to sign-up or sign-in and the page stays on / (SOL-249)", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  for (const link of await page.getByRole("link", { name: "Começar grátis" }).all()) {
    await expect(link).toHaveAttribute("href", "/criar-conta");
  }
  for (const link of await page.getByRole("link", { name: "Entrar", exact: true }).all()) {
    await expect(link).toHaveAttribute("href", "/entrar");
  }
  await expect(page.getByRole("link", { name: "Começar grátis" })).toHaveCount(4);
  await expect(page).toHaveURL(/\/$/);
});

for (const width of [375, 1024, 1280, 1440]) {
  test(`nothing clips and nothing scrolls sideways at ${width}, with motion on (SOL-249)`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const heroCard = page.locator("#topo figure");
    await heroCard.scrollIntoViewIfNeeded();
    await expect(heroCard.getByText("R$ 1.248,90", { exact: true }).first()).toBeVisible();
    await expect(heroCard.locator(".thermo-fill")).toHaveCount(0);
    await page.evaluate(() => window.scrollTo(0, 0));

    await expectNoClipped(page);
  });
}

test("a palette picked in the app never reaches the landing (SOL-249)", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("soldi-palette", "violeta"));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  await expect(page.locator("html")).not.toHaveAttribute("data-palette");
  const hero = page.locator("#topo");
  expect(await hero.evaluate((section) => getComputedStyle(section).backgroundColor)).toBe("rgb(255, 255, 255)");
  const [text, background] = await hero
    .getByRole("link", { name: "Entrar", exact: true })
    .evaluate((link) => [getComputedStyle(link).color, getComputedStyle(link).backgroundColor]);
  expect(text).not.toBe(background);
  await expect(hero.locator("figure").getByText("R$ 1.248,90", { exact: true }).first()).toBeVisible();
});

test("every link and button in view at 375 is at least 44 px tall (SOL-249)", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");

  const heights = await page.evaluate(() =>
    [...document.querySelectorAll("a, button")]
      .filter(
        (element) =>
          element.checkVisibility() &&
          !element.classList.contains("sr-only") &&
          element.getBoundingClientRect().top < window.innerHeight,
      )
      .map((element) => ({ name: element.textContent?.trim(), height: element.getBoundingClientRect().height })),
  );
  expect(heights.length).toBeGreaterThan(0);
  expect(heights.filter(({ height }) => height < 44)).toEqual([]);
});

for (const width of [375, 1024, 1280, 1440]) {
  test(`the footer fits ${width} with nothing clipped and every link 44 px tall (SOL-249)`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const footer = page.getByRole("contentinfo");
    await footer.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

    await expectNoClipped(page);
    const layout = await footer.evaluate((element) => ({
      right: element.getBoundingClientRect().right,
      scrollWidth: document.documentElement.scrollWidth,
      shortLinks: [...element.querySelectorAll("a")]
        .filter((link) => link.getBoundingClientRect().height < 44)
        .map((link) => link.textContent?.trim()),
    }));
    expect(layout.right).toBeLessThanOrEqual(width);
    expect(layout.scrollWidth).toBeLessThanOrEqual(width);
    expect(layout.shortLinks).toEqual([]);
  });
}

test("with reduced motion the headline and CTAs show at once, with nothing moving (SOL-249)", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/", { waitUntil: "domcontentloaded" });

  const heading = page.getByRole("heading", { level: 1 });
  const cta = page.getByRole("link", { name: "Começar grátis" }).first();
  expect(await heading.isVisible()).toBe(true);
  expect(await cta.isVisible()).toBe(true);
  const running = await page.evaluate(
    () => document.getAnimations().filter((animation) => animation.playState === "running").length,
  );
  expect(running).toBe(0);
  await expect(heading).toHaveCSS("opacity", "1");
  await expect(page.locator("#topo .word-up").first()).toHaveCSS("transform", "none");
  await context.close();
});

test("robots.txt and sitemap.xml answer with the canonical host (SOL-249)", async ({ request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(robots.headers()["content-type"]).toContain("text/plain");
  expect(await robots.text()).toContain("Sitemap: https://getsoldi.app/sitemap.xml");

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  expect(sitemap.headers()["content-type"]).toContain("xml");
  expect(await sitemap.text()).toContain("<loc>https://getsoldi.app/</loc>");
});

test("an anonymous visit never asks for the session and logs no console error or warning (SOL-260, SOL-261)", async ({
  page,
}) => {
  const sessionRequests: string[] = [];
  const consoleProblems: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/auth/me") sessionRequests.push(request.url());
  });
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") consoleProblems.push(message.text());
  });
  page.on("pageerror", (error) => consoleProblems.push(error.message));

  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.mouse.wheel(0, 4000);
  await page.waitForLoadState("networkidle");

  expect(sessionRequests).toEqual([]);
  expect(consoleProblems).toEqual([]);
});

test("a signed-in visitor gets Abrir o Soldi in place, with no redirect (SOL-249)", async ({ page, request }) => {
  await requireServer(request);
  await page.request.post("/api/auth/sign-up", {
    data: { email: `e2e-landing-${Date.now()}@example.com`, password: "uma-senha-bem-longa" },
  });
  await page.request.post("/api/onboarding", { data: { opening_balance: "1000.00", opening_date: "2026-01-01" } });
  // The browser-side sign-in leaves this marker; page.request does not run the app (SOL-260).
  await page.addInitScript(() => localStorage.setItem("soldi-signed-in", "1"));

  await page.goto("/");

  await expect(page.getByRole("link", { name: "Abrir o Soldi" }).first()).toHaveAttribute("href", "/mes");
  await expect(page.getByRole("link", { name: "Começar grátis" })).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
});

test("the header anchors scroll to features and FAQ, and the FAQ opens (SOL-249)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Principal" });

  for (const [label, heading] of [
    ["Recursos", "Tudo para o seu dinheiro, em um lugar"],
    ["Perguntas", "Perguntas frequentes"],
  ]) {
    await nav.getByRole("link", { name: label }).click();
    await expect(page.getByRole("heading", { level: 2, name: heading })).toBeInViewport();
  }
  await expect(page.getByRole("heading", { level: 2, name: "Comece o mês no verde." })).toBeAttached();

  const answer = page.getByText("Nada de acesso ao seu banco.", { exact: false });
  await expect(answer).toBeHidden();
  await page.getByRole("heading", { level: 3, name: "O Soldi conecta na minha conta do banco?" }).click();
  await expect(answer).toBeVisible();
});

test("the page has no GitHub link, no open source claim and no privacy or terms link (SOL-249)", async ({ page }) => {
  await page.goto("/");

  await expect(page.locator('a[href*="github.com"]')).toHaveCount(0);
  await expect(page.getByText(/código aberto/i)).toHaveCount(0);
  await expect(page.locator("#codigo-aberto")).toHaveCount(0);
  await expect(page.getByRole("contentinfo").locator('a[href="/privacidade"], a[href="/termos"]')).toHaveCount(0);
  const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
  expect(JSON.parse(jsonLd ?? "{}")["@graph"]).toHaveLength(5);
  expect(jsonLd).not.toMatch(/github|código aberto|open source|licen/i);
});

test("the JSON-LD graph parses and carries every schema.org type (SOL-262)", async ({ page }) => {
  await page.goto("/");

  const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
  const graph: Array<{ "@type": string }> = JSON.parse(jsonLd ?? "{}")["@graph"];
  expect(graph.map((node) => node["@type"])).toEqual([
    "Organization",
    "WebSite",
    "WebPage",
    "SoftwareApplication",
    "FAQPage",
  ]);
});

test("llms.txt answers in plain text and robots.txt names the AI crawlers (SOL-262)", async ({ request }) => {
  const llms = await request.get("/llms.txt");
  expect(llms.status()).toBe(200);
  expect(llms.headers()["content-type"]).toMatch(/text\/(plain|markdown)/);
  expect(await llms.text()).toMatch(/^# Soldi\n/);

  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("User-Agent: GPTBot");
  expect(robots).toContain("User-Agent: ClaudeBot");
});

test("the dot map of Brazil loads on a desktop with motion on, and never on the phone or under reduced motion (SOL-249)", async ({
  page,
}) => {
  const canvas = page.locator("#topo canvas");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(canvas).toHaveCount(1);

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await expect(canvas).toHaveCount(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await expect(canvas).toHaveCount(0);
});
