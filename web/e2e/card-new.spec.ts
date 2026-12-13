import { expect, type Locator } from "@playwright/test";

import { expectNoClipped } from "./clipped";
import { requireServer, test, today } from "./server";

test("Novo cartão saves a card in five taps at 375 px and lists it under Cartão (SOL-177)", async ({
  page,
  request,
}) => {
  await requireServer(request);
  test.setTimeout(90_000);
  const api = page.request;
  await api.post("/api/auth/sign-up", {
    data: { email: `e2e-card-new-${Date.now()}@example.com`, password: "uma-senha-bem-longa" },
  });
  await api.post("/api/onboarding", {
    data: { opening_balance: "1000.00", opening_date: `${today().slice(0, 7)}-01` },
  });
  await api.post("/api/me/tour-seen");
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mes");

  let taps = 0;
  const tap = async (target: Locator) => {
    taps += 1;
    await target.click();
  };

  await tap(page.getByRole("navigation", { name: "Navegação principal" }).getByRole("link", { name: "Ajustes" }));
  await tap(page.getByRole("link", { name: /^Contas fixas/ }));
  await tap(page.getByRole("button", { name: "Novo cartão", exact: true }));
  const sheet = page.getByRole("dialog", { name: "Novo cartão" });
  await expect(sheet.getByRole("switch")).toHaveCount(0);
  await expect(sheet.getByLabel("Categoria")).toHaveCount(0);
  await sheet.getByLabel("Nome", { exact: true }).fill("Nubank");
  await sheet.getByLabel("Fecha dia", { exact: true }).fill("5");
  await tap(sheet.getByLabel("Vence dia", { exact: true }));
  await page.keyboard.type("12");
  await expectNoClipped(page);
  await tap(sheet.getByRole("button", { name: "Salvar cartão", exact: true }));
  expect(taps).toBe(5);

  await expect(sheet).toHaveCount(0);
  await expect(page.getByText("Cartão criado")).toBeVisible();
  const row = page.getByRole("list", { name: "Contas fixas" }).getByRole("listitem").filter({ hasText: "Nubank" });
  await expect(row).toContainText("Cartão");
  await expect(row).toContainText("Fecha dia 5 · vence dia 12");

  // Crossing lg swaps the sheet for a dialog and remounts its content, so the wide check opens Novo cartão on its own.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "Novo cartão", exact: true }).click();
  await expect(sheet).toBeVisible();
  for (const [width, height] of [
    [1440, 900],
    [1280, 800],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height });
    await expectNoClipped(page);
  }
});
