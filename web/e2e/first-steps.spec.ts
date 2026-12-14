import { expect, type Page } from "@playwright/test";

import { expectNoClipped } from "./clipped";
import { requireServer, test } from "./server";

const signUp = async (page: Page, prefix: string) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/criar-conta");
  await page.getByLabel("E-mail").fill(`e2e-${prefix}-${Date.now()}@example.com`);
  await page.getByLabel("Senha", { exact: true }).fill("uma-senha-bem-longa");
  await page.getByLabel("Confirmar senha").fill("uma-senha-bem-longa");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("Saldo de hoje").fill("1.000,00");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Pular por agora" }).click();
  await page.getByRole("button", { name: "Ver meu mês" }).click();
};

test("a new user lands on Mês with Primeiros passos, which opens Lançar on Diário once (SOL-130)", async ({
  page,
  request,
}) => {
  await requireServer(request);
  await signUp(page, "first-steps");

  const card = page.getByRole("region", { name: "Primeiros passos" });
  await expect(card).toBeVisible();
  await expect(page).toHaveURL(/\/mes$/);
  await expect(card).toContainText("A projeção mostra como seu mês vai fechar.");
  await expect(page.getByText("Lance seu primeiro gasto para ver a projeção do mês.")).toBeVisible();
  for (const width of [375, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(card).toBeVisible();
    await expectNoClipped(page);
  }

  await page.setViewportSize({ width: 375, height: 812 });
  const seen = page.waitForResponse((response) => response.url().endsWith("/api/me/tour-seen"));
  await card.getByRole("button", { name: "Lançar primeiro gasto", exact: true }).click();
  await seen;
  const sheet = page.getByRole("dialog", { name: "Lançar" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("radio", { name: "Diário" })).toBeChecked();
  await expect(card).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole("region", { name: "Saldo hoje" })).toBeVisible();
  await expect(card).toHaveCount(0);
  await expect(page.getByText("Lance seu primeiro gasto para ver a projeção do mês.")).toBeVisible();
});

test("Como funciona replays the four-card tour without marking it seen", async ({ page, request }) => {
  await requireServer(request);
  await signUp(page, "replay");
  await expect(page.getByRole("region", { name: "Primeiros passos" })).toBeVisible();

  await page.goto("/tour?replay=1");
  for (const [step, title] of ["Entradas", "Saídas e Diário", "Projeção do fim do mês", "Economia"].entries()) {
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.getByText(`Passo ${step + 1} de 4`)).toBeAttached();
    if (step < 3) await page.getByRole("button", { name: "Próximo" }).click();
  }
  await page.getByRole("button", { name: "Começar" }).click();

  await expect(page).toHaveURL(/\/mes$/);
  await expect(page.getByRole("region", { name: "Primeiros passos" })).toBeVisible();
});
