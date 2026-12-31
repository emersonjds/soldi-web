import { expect, type Page } from "@playwright/test";

import { expectNoClipped } from "./clipped";
import { pickDate } from "./pick-date";
import { requireServer, today as serverToday, test } from "./server";

const monthFrom = (offset: number) => {
  const today = serverToday();
  return new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 + offset, 1))
    .toISOString()
    .slice(0, 7);
};
const nameOf = (month: string) =>
  new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" }).format(new Date(`${month}-01`));
const slash = (date: string) => date.split("-").reverse().join("/");
/** The year shows only when it is not the viewed month's. */
const seenFrom = (month: string, date: string) =>
  month.slice(0, 4) === date.slice(0, 4) ? slash(date).slice(0, 5) : slash(date);

const widths = async (page: Page) => {
  for (const width of [375, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expectNoClipped(page);
  }
  await page.setViewportSize({ width: 375, height: 812 });
};

/** A new account with R$ 3.000,00 on the first of this month; returns a Conta category. */
const signUp = async (page: Page, flow: string) => {
  const api = page.request;
  await api.post("/api/auth/sign-up", {
    data: { email: `e2e-${flow}-${Date.now()}@example.com`, password: "uma-senha-bem-longa" },
  });
  await api.post("/api/onboarding", { data: { opening_balance: "3000.00", opening_date: `${monthFrom(0)}-01` } });
  await api.post("/api/me/tour-seen");
  const categories: { id: string; kind: string; is_savings: boolean }[] = await (
    await api.get("/api/categories")
  ).json();
  return categories.find((each) => each.kind === "bill" && !each.is_savings)?.id;
};

test("a conta is paid on any date and keeps the month it settles (SOL-290)", async ({ page, request }) => {
  await requireServer(request);
  test.setTimeout(120_000);
  const today = serverToday();
  const december = monthFrom(1);
  const january = monthFrom(2);
  const payday = `${january}-04`;

  const api = page.request;
  const categoryId = await signUp(page, "pay-any-date");
  for (const [name, amount] of [
    ["Gás", "120.00"],
    ["Luz", "180.00"],
    ["Internet", "99.90"],
  ]) {
    const created = await api.post("/api/bills", { data: { name, amount, due_day: 28, category_id: categoryId } });
    expect(created.ok()).toBe(true);
  }

  await page.setViewportSize({ width: 375, height: 812 });
  const bills = page.getByRole("region", { name: "Contas a pagar" });
  const row = (name: string) => bills.getByRole("listitem", { name });
  const sheet = (name: string, month: string) => page.getByRole("dialog", { name: `${name} · ${nameOf(month)}` });
  const question = { name: "Esta conta é de qual mês?" };
  const mark = { name: `Marcar para ${slash(payday).slice(0, 5)}` };
  const open = (name: string) =>
    row(name)
      .getByRole("button", { name: new RegExp(`ajustar pagamento de ${name}$`) })
      .click();

  // December's Gás, paid on January 4th, stays December's.
  await page.goto(`/mes?m=${december}`);
  await open("Gás");
  const gas = sheet("Gás", december);
  await expect(gas.getByRole("group", question)).toHaveCount(0);
  await pickDate(gas, "Outra data", payday);
  const months = gas.getByRole("group", question);
  await expect(months.getByRole("button", { name: nameOf(december) })).toHaveAttribute("aria-pressed", "true");
  await expect(gas).toContainText(`Paga a conta de ${nameOf(december)}. O dinheiro sai em ${slash(payday)}.`);
  await expectNoClipped(page);
  await gas.getByRole("button", mark).click();
  await expect(page.getByText(`Gás de ${nameOf(december)} marcada para ${slash(payday).slice(0, 5)}`)).toBeVisible();
  await expect(row("Gás")).toContainText(`Marcada para ${seenFrom(december, payday)}`);
  await expect(row("Gás")).not.toContainText("Pago");
  await widths(page);

  // Luz, opened in December, settles January once chosen.
  await open("Luz");
  const luz = sheet("Luz", december);
  await pickDate(luz, "Outra data", payday);
  await luz.getByRole("button", { name: nameOf(january), exact: true }).click();
  await expect(luz.getByLabel(`Valor de ${nameOf(january)}`)).toHaveValue("180,00");
  await luz.getByRole("button", mark).click();
  await expect(page.getByText(`Luz de ${nameOf(january)} marcada para ${slash(payday).slice(0, 5)}`)).toBeVisible();
  await expect(row("Luz")).not.toContainText("Marcada");

  // January is now settled: its chip is disabled.
  await open("Luz");
  await pickDate(luz, "Outra data", payday);
  await expect(luz.getByRole("button", { name: `${nameOf(january)} · já marcada` })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(luz).toBeHidden();

  // January's Internet leaves the account today, with nothing asked.
  await page.goto(`/mes?m=${january}`);
  await expect(row("Luz")).toContainText(`Marcada para ${seenFrom(january, payday)}`);
  await expect(row("Gás")).not.toContainText("Marcada");
  await open("Internet");
  const internet = sheet("Internet", january);
  await internet.getByRole("button", { name: /^Hoje/ }).click();
  await expect(internet.getByRole("group", question)).toHaveCount(0);
  await expect(internet).toContainText(`Paga a conta de ${nameOf(january)}. O dinheiro sai em ${slash(today)}.`);
  await internet.getByRole("button", { name: "Pagar", exact: true }).click();
  await expect(row("Internet")).toContainText(`Paga em ${seenFrom(january, today)}`);

  // January's Lista holds the money of December's Gás under its own month.
  const ledger = page.getByRole("region", { name: "Lançamentos" });
  await expect(ledger.getByText(new RegExp(`^Conta de ${nameOf(december)}`))).toBeVisible();
  await widths(page);
});

test("a payment dated in December moves to January and settles January (SOL-290)", async ({ page, request }) => {
  await requireServer(request);
  test.setTimeout(120_000);
  const december = monthFrom(1);
  const january = monthFrom(2);
  const payday = `${january}-04`;

  const api = page.request;
  const categoryId = await signUp(page, "move-payment");
  const created = await api.post("/api/bills", {
    data: { name: "Gás", amount: "120.00", due_day: 4, category_id: categoryId },
  });
  expect(created.ok()).toBe(true);
  const { id } = await created.json();
  const paid = await api.post(`/api/bills/${id}/pay?month=${december}`, {
    data: { date: `${december}-30`, amount: "120.00" },
  });
  expect(paid.ok()).toBe(true);
  const balanceOn = async (date: string) => {
    const view: { days: { date: string; balance: string }[] } = await (
      await api.get(`/api/months/${date.slice(0, 7)}`)
    ).json();
    return view.days.find((day) => day.date === date)?.balance;
  };
  expect(await balanceOn(`${december}-31`)).toBe("2880.00");

  await page.setViewportSize({ width: 375, height: 812 });
  const gas = page.getByRole("region", { name: "Contas a pagar" }).getByRole("listitem", { name: "Gás" });
  await page.goto(`/mes?m=${december}`);
  await expect(gas).toContainText(`Marcada para ${seenFrom(december, `${december}-30`)}`);
  await page
    .getByRole("region", { name: "Lançamentos" })
    .getByRole("button", { name: /R\$\s120,00/ })
    .click();
  const sheet = page.getByRole("dialog", { name: "Editar lançamento" });
  const question = sheet.getByRole("group", { name: "Esta conta é de qual mês?" });
  await expect(sheet).toBeVisible();
  await expect(question).toHaveCount(0);
  await pickDate(sheet, "Outra data", payday);
  await expect(question.getByRole("button", { name: nameOf(january) })).toHaveAttribute("aria-pressed", "true");
  await expect(question.getByRole("button", { name: nameOf(december) })).toHaveAttribute("aria-pressed", "false");
  await widths(page);
  await sheet.getByRole("button", { name: "Salvar Lançamento" }).click();
  await expect(page.getByText("Lançamento atualizado")).toBeVisible();
  await expect(gas).not.toContainText("Marcada");

  await page.goto(`/mes?m=${january}`);
  await expect(gas).toContainText(`Marcada para ${seenFrom(january, payday)}`);
  expect(await balanceOn(`${december}-31`)).toBe("3000.00");
  expect(await balanceOn(`${january}-03`)).toBe("3000.00");
  expect(await balanceOn(payday)).toBe("2880.00");
  expect(await balanceOn(`${january}-31`)).toBe("2880.00");
});
