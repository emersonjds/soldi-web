import { expect } from "@playwright/test";

import { expectNoClipped } from "./clipped";
import { requireServer, test, today } from "./server";

test("a purchase on a card registered from Lançar joins its fatura and leaves the day's balance alone (SOL-296)", async ({
  page,
  request,
}) => {
  await requireServer(request);
  test.setTimeout(90_000);
  const api = page.request;
  const month = today().slice(0, 7);
  await api.post("/api/auth/sign-up", {
    data: { email: `e2e-pay-with-card-${Date.now()}@example.com`, password: "uma-senha-bem-longa" },
  });
  await api.post("/api/onboarding", { data: { opening_balance: "1000.00", opening_date: `${month}-01` } });
  await api.post("/api/me/tour-seen");
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/mes");

  await page.getByRole("navigation", { name: "Navegação principal" }).getByRole("button", { name: "Lançar" }).click();
  const launch = page.getByRole("dialog", { name: "Lançar" });
  await launch.getByLabel("Valor").fill("20,00");
  await launch.getByLabel("Observação", { exact: true }).fill("Lanche");
  await launch.getByRole("button", { name: "Pagou no cartão? Cadastrar cartão" }).click();
  const sheet = page.getByRole("dialog", { name: "Novo cartão" });
  await sheet.getByLabel("Nome", { exact: true }).fill("C6");
  await sheet.getByLabel("Fecha dia", { exact: true }).fill("3");
  await sheet.getByLabel("Vence dia", { exact: true }).fill("10");
  await sheet.getByRole("button", { name: "Salvar cartão", exact: true }).click();

  await expect(sheet).toHaveCount(0);
  const chip = launch.getByRole("button", { name: "C6", exact: true });
  await expect(chip).toHaveAttribute("aria-pressed", "true");
  await expect(launch.getByLabel("Valor")).toHaveValue("20,00");
  await expect(launch.getByLabel("Observação", { exact: true })).toHaveValue("Lanche");
  await expect(launch.getByText("Sai do saldo só no dia da fatura.")).toBeVisible();
  for (const [width, height] of [
    [1440, 900],
    [1280, 800],
    [1024, 768],
    [375, 812],
  ]) {
    await page.setViewportSize({ width, height });
    await expectNoClipped(page);
    expect((await chip.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }

  await launch.getByRole("button", { name: "Salvar" }).click();
  const saved = page.getByText(/^Anotado no C6\. Fatura de \S+: R\$\s20,00\. Sai do saldo dia 10\/\d{2}\.$/);
  await expect(saved).toBeVisible();

  const { days }: { days: { date: string; balance: string }[] } = await (await api.get(`/api/months/${month}`)).json();
  expect(days.find(({ date }) => date === today())?.balance).toBe("1000.00");
});
