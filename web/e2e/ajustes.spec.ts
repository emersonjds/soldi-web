import { expect } from "@playwright/test";

import { expectNoClipped } from "./clipped";
import { requireServer, test } from "./server";

test("Ajustes is a list of rows and Termômetro fits every tier at 375px (SOL-178)", async ({ page, request }) => {
  await requireServer(request);
  const api = page.request;
  await api.post("/api/auth/sign-up", {
    data: { email: `e2e-ajustes-${Date.now()}@example.com`, password: "uma-senha-bem-longa" },
  });
  await api.post("/api/onboarding", { data: { opening_balance: "1000.00", opening_date: "2026-01-01" } });
  await api.post("/api/me/tour-seen");

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/ajustes");
  await expect(page.getByRole("link", { name: /^Apagar lançamentos/ })).toBeVisible();
  await expect(page.getByRole("group", { name: "Mês" })).toHaveCount(0);
  for (const width of [375, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoClipped(page);
  }

  await page.getByRole("link", { name: /^Termômetro/ }).click();
  await expect(page).toHaveURL(/\/ajustes\/termometro$/);
  const tiers = page.getByRole("region", { name: "Simulação" }).getByRole("listitem");
  await expect(tiers).toHaveCount(5);
  for (const width of [375, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoClipped(page);
  }

  await page.setViewportSize({ width: 375, height: 812 });
  for (const tier of await tiers.all()) {
    const value = await tier.locator(":scope > span").last().boundingBox();
    expect(value?.x).toBeGreaterThanOrEqual(0);
    expect((value?.x ?? 0) + (value?.width ?? Number.POSITIVE_INFINITY)).toBeLessThanOrEqual(375);
  }

  await page.getByRole("main").getByRole("link", { name: "Ajustes", exact: true }).click();
  await expect(page).toHaveURL(/\/ajustes$/);
});
