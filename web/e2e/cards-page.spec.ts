import { expect, type Locator, type Page } from "@playwright/test";

import { expectNoClipped } from "./clipped";
import { requireServer, test, today } from "./server";

const WIDTHS = [375, 1024, 1280, 1440];
/** 100 characters, what the API takes, with a word wider than the face. */
const LONG_NAME = "Cartão de crédito da cooperativa ".padEnd(100, "professores");
const FACE_MAX = 360;

const signUpByApi = async (page: Page, name: string) => {
  const api = page.request;
  await api.post("/api/auth/sign-up", {
    data: { email: `e2e-${name}-${Date.now()}@example.com`, password: "uma-senha-bem-longa" },
  });
  await api.post("/api/onboarding", {
    data: { opening_balance: "1000.00", opening_date: `${today().slice(0, 7)}-01` },
  });
  await api.post("/api/me/tour-seen");
};

/** The server answers `cards` only to the accounts the owner opened it to. */
const turnCardsOn = (page: Page) =>
  page.route("**/api/auth/me", async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), features: ["cards"] } });
  });

const expectTouchTarget = async (target: Locator) => {
  const box = await target.boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(44);
};

const expectFace = async (face: Locator, color: string) => {
  const box = await face.boundingBox();
  expect(box?.width).toBeLessThanOrEqual(FACE_MAX);
  expect(box?.height).toBeGreaterThanOrEqual((box?.width ?? 0) / 1.586 - 1);
  await expect(face).toHaveCSS("background-color", color);
  await expect(face).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(face).toHaveCSS("box-shadow", /1px inset/);
};

test("Cartões lists each card with its fatura, launches a purchase on it and fits every width (SOL-297)", async ({
  page,
  request,
}) => {
  await requireServer(request);
  test.setTimeout(90_000);
  await signUpByApi(page, "cards-page");
  await turnCardsOn(page);
  await page.setViewportSize({ width: 375, height: 812 });

  await page.goto("/ajustes");
  await page.getByRole("link", { name: /^Cartões/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Cartões" })).toBeVisible();
  await expect(page.getByText("Nenhum cartão ainda")).toBeVisible();
  await expectTouchTarget(page.getByRole("button", { name: "Adicionar cartão" }));
  await expectNoClipped(page);

  const categories: { id: string; kind: string; is_savings: boolean }[] = await (
    await page.request.get("/api/categories")
  ).json();
  const idOf = (kind: string) => categories.find((category) => category.kind === kind && !category.is_savings)?.id;
  const cardIds: string[] = [];
  for (const name of ["Nubank", LONG_NAME]) {
    const created = await page.request.post("/api/bills", {
      data: { name, category_id: idOf("bill"), closing_day: 5, due_day: 12 },
    });
    expect(created.ok()).toBe(true);
    cardIds.push((await created.json()).id);
  }
  const bought = await page.request.post("/api/transactions", {
    data: { date: today(), kind: "daily", category_id: idOf("daily"), card_id: cardIds[0], amount: "1234567.89" },
  });
  expect(bought.ok()).toBe(true);

  await page.reload();
  const rows = page.getByRole("list", { name: "Cartões" }).getByRole("listitem");
  await expect(rows).toHaveCount(2);
  const longName = page.getByRole("button", { name: new RegExp(`^${LONG_NAME}: `) });
  const nubank = page.getByRole("button", { name: /^Nubank: R\$\s1\.234\.567,89, sai do saldo dia 12\// });
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await expect(nubank).toBeVisible();
    await expectNoClipped(page);
    await expectTouchTarget(nubank);
    await expectFace(nubank, "rgb(130, 10, 209)");
    await expectFace(longName, "rgb(95, 102, 112)");
    await expectTouchTarget(page.getByRole("button", { name: "Lançar compra no Nubank" }));
    await expectTouchTarget(page.getByRole("button", { name: "Novo cartão" }));
  }

  await page.getByRole("link", { name: "Cartões", exact: true }).click();
  await expect(page).toHaveURL(/\/cartoes/);

  await page.setViewportSize({ width: 375, height: 812 });
  await nubank.click();
  await expect(page.getByRole("dialog", { name: "Fatura Nubank" })).toContainText("R$ 1.234.567,89");
  await page.keyboard.press("Escape");

  await nubank.click();
  await page.getByRole("dialog", { name: "Fatura Nubank" }).getByRole("button", { name: "Editar cartão" }).click();
  const edit = page.getByRole("dialog", { name: "Editar conta" });
  const limit = edit.getByLabel("Limite (opcional)");
  await limit.scrollIntoViewIfNeeded();
  await expectTouchTarget(limit);
  expect(await limit.evaluate((field) => Number.parseFloat(getComputedStyle(field).fontSize))).toBeGreaterThanOrEqual(
    16,
  );
  await limit.fill("999999999999");
  await expect(limit).toHaveValue("9.999.999.999,99");
  await expectNoClipped(page);
  await edit.getByRole("button", { name: "Salvar Conta Fixa" }).click();
  await expect(edit).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(rows.filter({ hasText: "Nubank" })).toContainText(/Limite R\$\s9\.999\.999\.999,99/);
  await expectNoClipped(page);

  const buy = page.getByRole("button", { name: "Lançar compra no Nubank" });
  // A mouse over the toast keeps it open, and Playwright does not scroll a button out from under the tab bar.
  await page.mouse.move(0, 0);
  await buy.evaluate((button) => button.scrollIntoView({ block: "center" }));
  await buy.click();
  await expect(
    page.getByRole("dialog", { name: "Lançar" }).getByRole("button", { name: "Nubank", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("Cartões does not exist while its feature is off (SOL-297)", async ({ page, request }) => {
  await requireServer(request);
  await signUpByApi(page, "cards-off");

  await page.goto("/ajustes");
  await expect(page.getByRole("link", { name: /^Contas fixas/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /^Cartões/ })).toHaveCount(0);

  await page.goto("/cartoes");
  await expect(page.getByRole("heading", { level: 1, name: "Página não encontrada." })).toBeVisible();
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoClipped(page);
  }
});

test("Cartões shows a card in its bank's color and the network chosen for it (SOL-311)", async ({ page, request }) => {
  await requireServer(request);
  await signUpByApi(page, "card-look");
  await turnCardsOn(page);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/cartoes");

  await page.getByRole("button", { name: "Adicionar cartão" }).click();
  const form = page.getByRole("dialog", { name: "Novo cartão" });
  const network = form.getByLabel("Bandeira (opcional)");
  await expect(network.locator("option:checked")).toHaveText("Nenhuma");
  await expectTouchTarget(network);
  await expect(network).toHaveCSS("font-size", "16px");
  await expectNoClipped(page);
  await form.getByLabel("Nome").fill("Porto");
  await form.getByLabel("Fecha dia").fill("5");
  await form.getByLabel("Vence dia").fill("12");
  await form.getByRole("button", { name: "Salvar cartão" }).click();
  await expect(form).toBeHidden();

  const face = page.getByRole("button", { name: /^Porto(:|, bandeira)/ });
  await expect(face).toHaveAccessibleName(/^Porto: R\$/);
  await expectFace(face, "rgb(0, 71, 187)");
  await expect(face.getByText("P", { exact: true })).toBeVisible();
  await expect(face.getByText("Visa")).toHaveCount(0);

  const choose = async (option: string) => {
    await face.click();
    await page.getByRole("dialog", { name: "Fatura Porto" }).getByRole("button", { name: "Editar cartão" }).click();
    const edit = page.getByRole("dialog", { name: "Editar conta" });
    await edit.getByLabel("Bandeira (opcional)").selectOption(option);
    await edit.getByRole("button", { name: "Salvar Conta Fixa" }).click();
    await expect(edit).toBeHidden();
    await page.keyboard.press("Escape");
  };
  await choose("Visa");
  await expect(face).toHaveAccessibleName(/^Porto, bandeira Visa: R\$/);
  await expect(face.getByText("Visa", { exact: true })).toBeVisible();
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoClipped(page);
    await expectFace(face, "rgb(0, 71, 187)");
  }

  await page.setViewportSize({ width: 375, height: 812 });
  await choose("Nenhuma");
  await expect(face).toHaveAccessibleName(/^Porto: R\$/);
  await expect(face.getByText("Visa")).toHaveCount(0);
});
