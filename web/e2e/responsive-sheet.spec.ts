import { expect } from "@playwright/test";

import { expectNoClipped } from "./clipped";
import { requireServer, test, today } from "./server";

test("Lançar keeps the typed amount and note when the window crosses 1024px (SOL-259)", async ({ page, request }) => {
  await requireServer(request);
  const api = page.request;
  await api.post("/api/auth/sign-up", {
    data: { email: `e2e-responsive-sheet-${Date.now()}@example.com`, password: "uma-senha-bem-longa" },
  });
  await api.post("/api/onboarding", {
    data: { opening_balance: "1000.00", opening_date: `${today().slice(0, 7)}-01` },
  });
  await api.post("/api/me/tour-seen");

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/mes");
  await page.getByRole("banner").getByRole("button", { name: "Lançar" }).click();
  const launch = page.getByRole("dialog", { name: "Lançar" });
  const amount = launch.getByLabel("Valor");
  const note = launch.getByLabel("Observação", { exact: true });
  const description = launch.getByText("Cadastre uma movimentação pontual ou recorrente");
  await amount.fill("12,50");
  await note.fill("Feira do bairro");
  await expect(note).toBeFocused();

  for (const width of [768, 375, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const dialogWidth = width >= 1024 ? 560 : Math.min(width, 512);
    const placement = async () => {
      const box = await launch.boundingBox();
      return box && { width: Math.round(box.width), docked: Math.round(box.y + box.height) === 800 };
    };
    await expect.poll(placement).toEqual({ width: dialogWidth, docked: width < 1024 });
    await expect(amount).toHaveValue("12,50");
    await expect(note).toHaveValue("Feira do bairro");
    await expect(note).toBeFocused();
    await expect(description).toHaveCSS("position", width >= 1024 ? "static" : "absolute");
    await expectNoClipped(page);
  }
});
