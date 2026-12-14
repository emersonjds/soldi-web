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
  await expect(page).toHaveTitle("Soldi: seu mês no verde");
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
  await expect(page.getByRole("link", { name: "Começar grátis" })).toHaveCount(2);
  await expect(page).toHaveURL(/\/$/);
});

for (const width of [375, 1024, 1280, 1440]) {
  test(`nothing clips and nothing scrolls sideways at ${width} (SOL-249)`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await expectNoClipped(page);
  });
}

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

test("with reduced motion the headline shows at once (SOL-249)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("opacity", "1");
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

test("a signed-in visitor gets Abrir o Soldi in place, with no redirect (SOL-249)", async ({ page, request }) => {
  await requireServer(request);
  await page.request.post("/api/auth/sign-up", {
    data: { email: `e2e-landing-${Date.now()}@example.com`, password: "uma-senha-bem-longa" },
  });
  await page.request.post("/api/onboarding", { data: { opening_balance: "1000.00", opening_date: "2026-01-01" } });

  await page.goto("/");

  await expect(page.getByRole("link", { name: "Abrir o Soldi" }).first()).toHaveAttribute("href", "/mes");
  await expect(page.getByRole("link", { name: "Começar grátis" })).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
});
