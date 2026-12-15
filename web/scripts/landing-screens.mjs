// Regenerates the landing feature screens in public/landing/ (SOL-264).
//
// Needs the e2e stack of .github/workflows/ci.yml (job e2e), on a fresh database:
//   - Postgres on 5441 (user, password and database soldi), migrated by soldi-api's db/migrate.ts
//   - soldi-api: SOLDI_TEST_CLOCK=1 SOLDI_TODAY=2026-11-16 PORT=8090 SOLDI_PUBLIC_URL=http://localhost:8089 node src/server.ts
//   - the web image: docker build -t soldi-web:e2e web
//     docker run -d --network host -e PORT=8089 -e SOLDI_API_UPSTREAM=127.0.0.1:8090 soldi-web:e2e
// Then, from web/: node scripts/landing-screens.mjs  (LANDING_BASE_URL overrides http://localhost:8089)

import { chromium } from "@playwright/test";

import { mkdir, mkdtemp, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const sharp = createRequire(createRequire(import.meta.url).resolve("next"))("sharp");

const BASE_URL = process.env.LANDING_BASE_URL ?? "http://localhost:8089";
const TODAY = "2026-11-16";
const EMAIL = "demo@getsoldi.app";
const PASSWORD = "uma-senha-bem-longa";
const OUTPUT = new URL("../public/landing/", import.meta.url).pathname;
const WIDTHS = [360, 720];
const MAX_BYTES = 60 * 1024;
const VIEWPORT = { width: 390, height: 844 };

const months = Array.from({ length: 11 }, (_, index) => `2026-${String(index + 1).padStart(2, "0")}`);

const DAILY = [
  { day: 3, name: "Mercado", amount: 612.4 },
  { day: 7, name: "Comer fora", amount: 86.5 },
  { day: 9, name: "Uber", amount: 42.8 },
  { day: 12, name: "iFood", amount: 58.9 },
  { day: 15, name: "Farmácia", amount: 47.3 },
  { day: 18, name: "Mercado", amount: 389.7 },
  { day: 24, name: "Lazer", amount: 120 },
  { day: 27, name: "Uber", amount: 31.6 },
];

const BILLS = [
  { name: "Aluguel", amount: 1900, due_day: 10, variable: false },
  { name: "Luz", amount: 168.4, due_day: 15, variable: true },
  { name: "Internet", amount: 99.9, due_day: 20, variable: false },
  { name: "Plano de saúde", amount: 289, due_day: 25, variable: false },
];

const money = (amount) => amount.toFixed(2);

const call = async (request, method, url, data) => {
  const response = await request.fetch(url, { method, data });
  // The API allows 120 writes a minute per user; the seed spends a little more.
  if (response.status() === 429) {
    await new Promise((resolve) => setTimeout(resolve, 61_000));
    return call(request, method, url, data);
  }
  if (!response.ok()) throw new Error(`${method} ${url} -> ${response.status()} ${await response.text()}`);
  return response.status() === 204 ? null : response.json();
};

/** Signs the demo user up on a fresh database; on a second run it signs in and reuses the seed. Returns whether it is new. */
const signIn = async (request) => {
  const credentials = { data: { email: EMAIL, password: PASSWORD } };
  const signUp = await request.post("/api/auth/sign-up", credentials);
  if (!signUp.ok()) {
    await call(request, "POST", "/api/auth/sign-in", credentials.data);
    return false;
  }
  await call(request, "POST", "/api/onboarding", { opening_balance: "1850.00", opening_date: "2026-01-01" });
  await call(request, "POST", "/api/me/tour-seen");
  return true;
};

const seed = async (request) => {
  const categories = await call(request, "GET", "/api/categories");
  const category = (name) => {
    const found = categories.find((item) => item.name === name);
    if (!found) throw new Error(`no category ${name}`);
    return found.id;
  };
  const savings = categories.find((item) => item.is_savings && !item.parent_id && item.kind === "bill");
  const post = (data) => call(request, "POST", "/api/transactions", data);

  await post({
    date: "2026-01-05",
    amount: "5200.00",
    kind: "income",
    category_id: category("Salário"),
    repeat_months: 12,
  });
  await post({ date: "2026-07-20", amount: "1200.00", kind: "income", category_id: category("Extra") });

  for (const bill of BILLS) {
    const { name, amount, ...rest } = bill;
    const created = await call(request, "POST", "/api/bills", {
      name,
      amount: money(amount),
      category_id: category(name),
      ...rest,
    });
    for (const [index, month] of months.entries()) {
      const day = `${month}-${String(bill.due_day).padStart(2, "0")}`;
      if (day > TODAY) continue;
      const paid = money(bill.variable ? amount + ((index * 37) % 60) - 30 : amount);
      await call(request, "POST", `/api/bills/${created.id}/pay?month=${month}`, { date: day, amount: paid });
    }
  }

  const card = await call(request, "POST", "/api/bills", { name: "Nubank", closing_day: 5, due_day: 12 });
  let novemberInvoice = 0;
  for (const [index, month] of months.entries()) {
    const factor = 1 + (((index * 7) % 5) - 2) * 0.06;
    for (const { day, name, amount } of DAILY) {
      const date = `${month}-${String(day).padStart(2, "0")}`;
      if (date > TODAY) continue;
      const onCard = month >= "2026-10" && (name === "Comer fora" || name === "Lazer");
      if (onCard && date < "2026-11-06") novemberInvoice += Number(money(amount * factor));
      await post({
        date,
        amount: money(amount * factor),
        kind: "daily",
        category_id: category(name),
        ...(onCard ? { card_id: card.id } : {}),
      });
    }
  }

  await call(request, "POST", `/api/bills/${card.id}/pay?month=2026-11`, {
    date: "2026-11-12",
    amount: money(novemberInvoice),
  });

  const cofrinho = async (name, target, deadline) =>
    (await call(request, "POST", "/api/categories", { name, kind: "bill", parent_id: savings.id, target, deadline }))
      .id;
  const viagem = await cofrinho("Viagem", "6000.00", "2027-07-01");
  const reserva = await cofrinho("Reserva", "12000.00", null);
  await post({ date: "2026-03-06", amount: "450.00", kind: "bill", category_id: viagem, repeat_months: 9 });
  await post({ date: "2026-01-06", amount: "300.00", kind: "bill", category_id: reserva, repeat_months: 11 });

  await call(request, "PATCH", "/api/settings", { daily_estimate: "60.00", daily_estimate_on: true });
};

const SCREENS = [
  { file: "mes", path: "/mes", ready: (page) => page.getByRole("heading", { level: 1 }).first().waitFor() },
  {
    file: "lancar",
    path: "/mes",
    ready: async (page) => {
      await page
        .getByRole("navigation", { name: "Navegação principal" })
        .getByRole("button", { name: "Lançar" })
        .click();
      await page.getByRole("dialog").waitFor();
    },
  },
  { file: "contas-fixas", path: "/ajustes/contas", ready: (page) => page.getByText("Aluguel").first().waitFor() },
  { file: "cofrinhos", path: "/economia", ready: (page) => page.getByText("Viagem").first().waitFor() },
  { file: "meu-ano", path: "/meu-ano", ready: (page) => page.getByRole("region", { name: "Resumo do ano" }).waitFor() },
  {
    file: "para-onde-vai",
    path: "/para-onde-vai",
    ready: (page) => page.getByRole("heading", { level: 1, name: "Para onde vai" }).waitFor(),
  },
];

const encode = async (source, width, format) => {
  const target = join(OUTPUT, `${source.file}-${width}.${format}`);
  for (let quality = format === "avif" ? 60 : 80; quality >= 20; quality -= 8) {
    await sharp(source.png)
      .resize({ width })
      [format]({ quality, effort: format === "avif" ? 7 : 6 })
      .toFile(target);
    const { size } = await stat(target);
    if (size <= MAX_BYTES) return { target, size, quality };
  }
  throw new Error(`${target} stays above ${MAX_BYTES} bytes`);
};

const main = async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    baseURL: BASE_URL,
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    reducedMotion: "reduce",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
  });
  await context.clock.setFixedTime(new Date(`${TODAY}T12:00:00-03:00`));
  const page = await context.newPage();
  if (await signIn(page.request)) await seed(page.request);

  const scratch = await mkdtemp(join(tmpdir(), "landing-screens-"));
  await mkdir(OUTPUT, { recursive: true });
  for (const screen of SCREENS) {
    await page.goto(screen.path);
    await screen.ready(page);
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => document.fonts.ready);
    const png = join(scratch, `${screen.file}.png`);
    await page.screenshot({ path: png });
    for (const width of WIDTHS) {
      for (const format of ["avif", "webp"]) {
        const { target, size, quality } = await encode({ file: screen.file, png }, width, format);
        console.log(`${target} ${size} B q${quality}`);
      }
    }
  }
  await browser.close();
  console.log(`raw captures in ${scratch}`);
};

await main();
