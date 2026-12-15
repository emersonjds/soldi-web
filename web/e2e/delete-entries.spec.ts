import { expect } from "@playwright/test";

import { requireServer, today as serverToday, test } from "./server";

test("deleting this month's entries empties the ledger and the preview", async ({ page, request }) => {
  await requireServer(request);
  test.setTimeout(90_000);

  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/criar-conta");
  await page.getByLabel("E-mail").fill(`e2e-delete-${Date.now()}@example.com`);
  await page.getByLabel("Senha", { exact: true }).fill("uma-senha-bem-longa");
  await page.getByLabel("Confirmar senha").fill("uma-senha-bem-longa");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("Saldo de hoje").fill("1.000,00");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Pular por agora" }).click();
  await page.getByRole("button", { name: "Ver meu mês" }).click();
  await expect(page.getByRole("region", { name: "Primeiros passos" })).toBeVisible();

  const today = serverToday();
  const month = today.slice(0, 7);
  const categories: { id: string; kind: string }[] = await (await page.request.get("/api/categories")).json();
  const daily = categories.find((category) => category.kind === "daily");
  for (const amount of ["10.00", "20.00"]) {
    const created = await page.request.post("/api/transactions", {
      data: { date: today, amount, kind: "daily", category_id: daily?.id, note: null },
    });
    expect(created.ok()).toBe(true);
  }

  await page.goto("/ajustes/apagar");
  const data = page.getByRole("main");
  await expect(data.getByRole("radio", { name: "Mês atual" })).toBeChecked();
  await expect(data.getByText(/\d{4} \(2 registros\)$/)).toBeVisible();
  const remove = data.getByRole("button", { name: "Excluir Lançamentos" });
  await expect(remove).toBeDisabled();

  await data.getByPlaceholder("CONFIRMAR").fill("CONFIRMAR");
  await remove.click();

  await expect(page.getByText("2 lançamentos apagados")).toBeVisible();
  await expect(data.getByText(/\d{4} \(0 registros\)$/)).toBeVisible();
  await expect(page).toHaveURL(/\/ajustes\/apagar$/);

  await page.goto(`/mes?m=${month}`);
  await expect(page.getByRole("region", { name: "Saldo hoje" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Lançamentos" })).toContainText("Nenhum lançamento neste mês ainda.");
});
