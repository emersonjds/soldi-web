import { expect, type Page } from "@playwright/test";

import { expectNoClipped } from "./clipped";
import { requireServer, test } from "./server";

const DARK = "rgb(20, 25, 26)";
const LIGHT = "rgb(255, 255, 255)";

const expectBackground = (page: Page, color: string) =>
  expect.poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(color);

test("Escuro survives a reload with no flash, Automático follows the device, signed-out pages stay light (SOL-289)", async ({
  page,
  request,
}) => {
  await requireServer(request);
  const api = page.request;
  await api.post("/api/auth/sign-up", {
    data: { email: `e2e-dark-${Date.now()}@example.com`, password: "uma-senha-bem-longa" },
  });
  await api.post("/api/onboarding", { data: { opening_balance: "1000.00", opening_date: "2026-01-01" } });
  await api.post("/api/me/tour-seen");

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/ajustes");
  await page.getByRole("link", { name: /^Aparência\s*Claro$/ }).click();
  await expect(page).toHaveURL(/\/ajustes\/aparencia$/);
  await expect(page.getByRole("radio", { name: "Claro" })).toBeChecked();
  await expectBackground(page, LIGHT);

  for (const width of [375, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoClipped(page);
    for (const option of await page.getByRole("radiogroup", { name: "Tema do app" }).locator("label").all()) {
      expect((await option.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }
  }

  await page.getByText("Escuro").click();
  await expectBackground(page, DARK);

  // Without the app's JavaScript only the inline script can have painted the page.
  await page.route("**/_next/static/**/*.js*", (route) => route.abort());
  await page.goto("/mes");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expectBackground(page, DARK);
  await page.unroute("**/_next/static/**/*.js*");

  await page.reload();
  await expect(page.getByRole("region", { name: "Saldo hoje" })).toBeVisible();
  await expectBackground(page, DARK);

  await page.goto("/ajustes/aparencia");
  await page.emulateMedia({ colorScheme: "light" });
  await page.getByText("Automático").click();
  await expectBackground(page, LIGHT);
  await page.emulateMedia({ colorScheme: "dark" });
  await expectBackground(page, DARK);

  await page.getByText("Escuro").click();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expectBackground(page, LIGHT);

  await page.goto("/ajustes/conta");
  await expectBackground(page, DARK);
  await page.getByRole("main").getByRole("button", { name: "Sair da conta (Logout)" }).click();
  await expect(page).toHaveURL(/\/entrar$/);
  await expectBackground(page, LIGHT);
  expect(await page.evaluate(() => localStorage.getItem("soldi:theme"))).toBe("dark");
  await page.reload();
  await expect(page.getByLabel("E-mail")).toBeVisible();
  await expectBackground(page, LIGHT);
});
