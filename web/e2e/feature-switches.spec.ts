import { expect } from "@playwright/test";

import { expectNoClipped } from "./clipped";
import { requireServer, test } from "./server";

test("Menus em teste does not exist for an account that is not the owner (SOL-301)", async ({ page, request }) => {
  await requireServer(request);
  const api = page.request;
  await api.post("/api/auth/sign-up", {
    data: { email: `e2e-menus-${Date.now()}@example.com`, password: "uma-senha-bem-longa" },
  });
  await api.post("/api/onboarding", { data: { opening_balance: "1000.00", opening_date: "2026-01-01" } });
  await api.post("/api/me/tour-seen");
  const adminRequests: string[] = [];
  page.on("request", (sent) => {
    if (sent.url().includes("/api/admin/")) adminRequests.push(sent.url());
  });

  await page.goto("/ajustes");
  await expect(page.getByRole("link", { name: /^Apagar lançamentos/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Menus em teste/ })).toHaveCount(0);

  await page.goto("/ajustes/menus");
  await expect(page.getByRole("heading", { level: 1, name: "Página não encontrada." })).toBeVisible();
  for (const width of [375, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoClipped(page);
    const back = await page.getByRole("link", { name: "Voltar ao início" }).boundingBox();
    expect(back?.height).toBeGreaterThanOrEqual(44);
  }
  expect(adminRequests).toEqual([]);
});
