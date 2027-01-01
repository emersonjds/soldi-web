import { onlineManager, QueryClient } from "@tanstack/react-query";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Schemas } from "@/shared/api/client";
import { renderWithQuery } from "@/test/render";
import { ANA, BILL_ALUGUEL, CATEGORIES, MERCADO, MONTH, problem, SETTINGS, signedIn } from "@/test/stub-api";

import { Cards } from "./cards";

const card = (id: string, name: string, closing_day: number, due_day: number): Schemas["Bill"] => ({
  ...BILL_ALUGUEL,
  id,
  name,
  amount: null,
  closing_day,
  due_day,
});
const NUBANK = card("nubank", "Nubank", 3, 10);
const INTER = card("inter", "Inter", 1, 8);

const month = (name: string, bills: Partial<Schemas["BillOfMonth"]>[] = []) => ({
  [`GET /api/months/${name}`]: {
    status: 200,
    body: {
      ...MONTH,
      month: name,
      bills_of_month: bills.map((bill) => ({ is_card: true, variable: false, skipped: false, paid: false, ...bill })),
    },
  },
});
const fatura = (name: string, cardId: string, total: string, paid = "0.00") => ({
  [`GET /api/months/${name}/faturas/${cardId}`]: {
    status: 200,
    body: { month: name, total, paid, carried: "0.00", entries: [], ahead: [{ month: "2027-03", total: "0.00" }] },
  },
});
const bills = (...list: Schemas["Bill"][]) => ({ "GET /api/bills": { status: 200, body: list } });

/** Today is 2027-01-05: January is closed and waiting, February gathers. */
const REPLIES = {
  "GET /api/settings": { status: 200, body: { ...SETTINGS, opening_date: "2026-01-01" } },
  "GET /api/categories": { status: 200, body: CATEGORIES },
  "GET /api/transactions": { status: 200, body: [] },
  ...bills(NUBANK, BILL_ALUGUEL, INTER),
  ...month("2027-01"),
  ...month("2027-02"),
  ...fatura("2027-01", "nubank", "240.00"),
  ...fatura("2027-02", "nubank", "80.00"),
  ...fatura("2027-01", "inter", "0.00"),
  ...fatura("2027-02", "inter", "35.00"),
};

const text = (element: Element) => element.textContent?.replace(/\s+/g, " ");
const list = () => screen.findByRole("list", { name: "Cartões" });
const paths = (requests: Request[]) => requests.map((request) => new URL(request.url).pathname);

describe("Cards", () => {
  beforeEach(() => {
    window.innerWidth = 375;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2027, 0, 5, 12));
  });

  afterEach(() => {
    onlineManager.setOnline(true);
    vi.useRealTimers();
  });

  it("lists only the cards, first the one whose money leaves first, reading two months", async () => {
    const requests = signedIn(REPLIES);
    renderWithQuery(<Cards />);

    expect(screen.getAllByTestId("row-skeleton")).toHaveLength(2);
    const rows = within(await list()).getAllByRole("listitem");
    expect(rows.map(text)).toEqual([
      expect.stringMatching(
        /^NNubankR\$ 240,00Sai do saldo dia 10\/01 · fatura fechadaJuntando para 10\/02: R\$ 80,00Entram compras até 02\/02/,
      ),
      expect.stringMatching(/^IInterR\$ 35,00Sai do saldo dia 08\/02Entram compras até 31\/01/),
    ]);
    expect(
      paths(requests)
        .filter((path) => path.startsWith("/api/months/"))
        .sort(),
    ).toEqual([
      "/api/months/2027-01",
      "/api/months/2027-01/faturas/inter",
      "/api/months/2027-01/faturas/nubank",
      "/api/months/2027-02",
      "/api/months/2027-02/faturas/inter",
      "/api/months/2027-02/faturas/nubank",
    ]);
  });

  it("shows the amount of a payment the fatura has not caught up with", async () => {
    const paid = {
      bill_id: "nubank",
      amount: "240.00",
      due_date: "2027-01-10",
      paid: true,
      payment_date: "2027-01-05",
    };
    signedIn({ ...REPLIES, ...bills(NUBANK), ...month("2027-01", [paid]) });
    renderWithQuery(<Cards />);

    expect(text(await list())).toContain("Fatura de janeiro saiu dia 05/01: R$ 240,00");
  });

  it("offers a retry when only the current month failed, and brings back the earlier fatura", async () => {
    vi.setSystemTime(new Date(2027, 0, 26, 12));
    const late = card("nubank", "Nubank", 25, 10);
    const scheduled = {
      bill_id: "nubank",
      amount: "50.00",
      due_date: "2027-01-10",
      paid: true,
      payment_date: "2027-01-30",
    };
    const replies = { ...REPLIES, ...bills(late), ...month("2027-03"), ...fatura("2027-03", "nubank", "0.00") };
    signedIn({ ...replies, "GET /api/months/2027-01": { status: 500, body: problem(500, "Erro.") } });
    renderWithQuery(<Cards />);
    const retry = await screen.findByRole("button", { name: "Tentar de novo" });

    signedIn({ ...replies, ...month("2027-01", [scheduled]) });
    await userEvent.click(retry);

    await waitFor(() => expect(text(screen.getByRole("list", { name: "Cartões" }))).toContain("R$ 50,00"));
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).not.toBeInTheDocument();
  });

  it("asks for no month before the opening one", async () => {
    vi.setSystemTime(new Date(2027, 0, 2, 12));
    const opened = { ...SETTINGS, opening_date: "2027-01-01" };
    const requests = signedIn({ ...REPLIES, ...bills(NUBANK), "GET /api/settings": { status: 200, body: opened } });
    renderWithQuery(<Cards />);

    expect(
      within(await list()).getByRole("button", { name: /^Nubank: R\$\s240,00, sai do saldo dia 10\/01\./ }),
    ).toBeInTheDocument();
    expect(paths(requests).filter((path) => path.includes("2026-12"))).toEqual([]);
  });

  it.each([
    ["closing before it is due", NUBANK, "2027-02-05", ["2027-02", "2027-03"], "2027-01-10", "2027-02-10", "10\\/02"],
    [
      "due in the month after it closes",
      card("nubank", "Nubank", 28, 5),
      "2026-12-28",
      ["2027-01", "2027-02"],
      "2026-12-05",
      "2027-01-04",
      "04\\/01",
    ],
  ])("keeps an earlier fatura marked ahead, %s", async (_case, nubank, today, months, due_date, payment_date, day) => {
    vi.setSystemTime(new Date(`${today}T12:00:00`));
    const marked = { bill_id: "nubank", due_date, payment_date, paid: true, amount: "240.00" };
    signedIn({
      ...REPLIES,
      ...bills(nubank),
      ...Object.assign({}, ...months.map((name) => ({ ...month(name), ...fatura(name, "nubank", "0.00") }))),
      ...month(today.slice(0, 7), [marked, { ...marked, bill_id: "inter" }]),
    });
    renderWithQuery(<Cards />);

    expect(
      within(await list()).getByRole("button", { name: new RegExp(`^Nubank: R\\$\\s240,00, marcada para ${day},`) }),
    ).toBeInTheDocument();
  });

  it("opens the leading fatura from the row, with its empty words when nothing was bought", async () => {
    signedIn(REPLIES);
    renderWithQuery(<Cards />);

    const row = await screen.findByRole("button", {
      name: /^Nubank: R\$\s240,00, sai do saldo dia 10\/01, fatura fechada; juntando R\$\s80,00 para 10\/02\. Abrir fatura$/,
    });
    expect(row).toHaveAccessibleDescription(/Entram compras até 02\/02/);
    expect(within(row).queryByRole("button")).toBeNull();
    await userEvent.click(row);

    const sheet = await screen.findByRole("dialog", { name: "Fatura Nubank" });
    expect(await within(sheet).findByText("Nenhuma compra neste cartão em janeiro.")).toBeInTheDocument();
  });

  it("opens Lançar with that card chosen", async () => {
    signedIn(REPLIES);
    renderWithQuery(<Cards />);

    const launch = await screen.findByRole("button", { name: "Lançar compra no Inter" });
    expect(launch).toHaveClass("min-h-11");
    await userEvent.click(launch);

    const sheet = await screen.findByRole("dialog", { name: "Lançar" });
    expect(await within(sheet).findByRole("button", { name: "Inter" })).toHaveAttribute("aria-pressed", "true");
    expect(within(sheet).getByRole("button", { name: "Saldo" })).toHaveAttribute("aria-pressed", "false");
  });

  it("draws the face in the bank's color, with the initial and no network until one is chosen (SOL-311)", async () => {
    const porto = card("nubank", "Porto", 3, 10);
    signedIn({ ...REPLIES, ...bills({ ...porto, network: "visa" }, card("inter", "Padaria", 1, 8)) });
    renderWithQuery(<Cards />);

    const visa = await screen.findByRole("button", {
      name: /^Porto, bandeira Visa: R\$\s240,00, sai do saldo dia 10\/01, /,
    });
    expect(visa).toHaveClass("bg-bank-porto", "text-bank-porto-foreground", "aspect-[1.586]");
    expect(text(visa)).toBe("PPortoR$ 240,00Sai do saldo dia 10/01 · fatura fechadaVisa");
    expect(within(visa).getByText("P")).toHaveAttribute("aria-hidden", "true");

    const unknown = screen.getByRole("button", { name: /^Padaria: R/ });
    expect(unknown).toHaveClass("bg-bank-neutral");
    expect(text(unknown)).toBe("PadariaR$ 35,00Sai do saldo dia 08/02");
  });

  it("shows the limit as the row's last line, only on the card that has one", async () => {
    signedIn({ ...REPLIES, ...bills({ ...NUBANK, credit_limit: "5000.00" }, INTER) });
    renderWithQuery(<Cards />);

    const [nubank, inter] = within(await list()).getAllByRole("listitem");
    const row = within(nubank).getByRole("button", { name: /^Nubank/ });
    expect(text(row)).not.toContain("Limite");
    expect(row).toHaveAccessibleDescription(/Limite R\$\s5\.000,00$/);
    expect(row).not.toHaveAccessibleName(/Limite/);
    expect(within(nubank).getByText(/^Limite/)).toHaveClass("text-xs");
    expect(text(inter)).not.toContain("Limite");
  });

  it("opens the card's edit and a purchase from the fatura", async () => {
    const entry = { id: "t1", date: "2027-01-02", amount: "240.00", kind: "daily", category: MERCADO, note: "Feira" };
    const january = { month: "2027-01", total: "240.00", paid: "0.00", carried: "0.00", entries: [entry], ahead: [] };
    signedIn({
      ...REPLIES,
      "GET /api/auth/me": { status: 200, body: { ...ANA, features: ["cards"] } },
      "GET /api/months/2027-01/faturas/nubank": { status: 200, body: january },
    });
    renderWithQuery(<Cards />);

    await userEvent.click(await screen.findByRole("button", { name: /^Nubank: / }));
    const sheet = await screen.findByRole("dialog", { name: "Fatura Nubank" });
    await userEvent.click(await within(sheet).findByRole("button", { name: "Editar cartão" }));
    const edit = await screen.findByRole("dialog", { name: "Editar conta" });
    expect(within(edit).getByLabelText("Nome da conta fixa")).toHaveValue("Nubank");
    expect(await within(edit).findByLabelText("Limite (opcional)")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");

    await userEvent.click(await within(sheet).findByRole("button", { name: /Feira/ }));
    expect(await screen.findByRole("dialog", { name: "Editar lançamento" })).toBeInTheDocument();
  });

  it("closes the fatura once its card is saved, back on a row that stayed while the new days load", async () => {
    const pending = Promise.withResolvers<void>();
    const replies = {
      ...REPLIES,
      "GET /api/auth/me": { status: 200, body: { ...ANA, features: ["cards"] } },
      "PATCH /api/bills/nubank": { status: 200, body: NUBANK },
    };
    signedIn(replies);
    renderWithQuery(<Cards />);
    await userEvent.click(await screen.findByRole("button", { name: /^Nubank: / }));
    await userEvent.click(await screen.findByRole("button", { name: "Editar cartão" }));
    const edit = await screen.findByRole("dialog", { name: "Editar conta" });

    signedIn({
      ...replies,
      ...bills({ ...NUBANK, name: "Roxinho", closing_day: 20, due_day: 27 }, INTER),
      ...month("2026-12"),
      ...fatura("2026-12", "nubank", "0.00"),
      ...fatura("2027-01", "nubank", "320.00"),
    });
    const reply = globalThis.fetch;
    vi.stubGlobal("fetch", async (request: Request) => {
      if (request.url.includes("/2026-12")) await pending.promise;
      return reply(request);
    });
    await userEvent.click(within(edit).getByRole("button", { name: /^Salvar/ }));

    const row = await screen.findByRole("button", { name: /^Roxinho: / });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(row).toHaveFocus());
    expect(screen.queryByTestId("row-skeleton")).toBeNull();
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).toBeNull();
    expect(screen.getByRole("button", { name: /^Inter: R\$\s35,00/ })).toBeInTheDocument();
    pending.resolve();
    expect(await screen.findByRole("button", { name: /^Roxinho: R\$\s320,00/ })).toBe(row);
  });

  it("keeps the other rows while a new card loads, which shows no amount yet", async () => {
    const pending = Promise.withResolvers<void>();
    signedIn({ ...REPLIES, ...bills(NUBANK) });
    const { client } = renderWithQuery(<Cards />);
    const nubank = await screen.findByRole("button", { name: /^Nubank: / });

    signedIn(REPLIES);
    const reply = globalThis.fetch;
    vi.stubGlobal("fetch", async (request: Request) => {
      if (request.url.endsWith("/faturas/inter")) await pending.promise;
      return reply(request);
    });
    await act(() => client.invalidateQueries({ queryKey: ["bills"] }));

    const inter = await screen.findByRole("button", { name: /^Inter: valor indisponível/ });
    expect(nubank).toBeInTheDocument();
    expect(screen.queryByTestId("row-skeleton")).toBeNull();
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).toBeNull();
    pending.resolve();
    await waitFor(() => expect(inter).toHaveAccessibleName(/^Inter: R\$\s35,00/));
  });

  it("turns a Conta typed from a card into a conta fixa", async () => {
    signedIn(REPLIES);
    renderWithQuery(<Cards />);

    await userEvent.click(await screen.findByRole("button", { name: "Lançar compra no Inter" }));
    const sheet = await screen.findByRole("dialog", { name: "Lançar" });
    await userEvent.click(await within(sheet).findByRole("radio", { name: "Conta" }));
    await userEvent.type(within(sheet).getByLabelText(/^Valor d/), "2000");
    await userEvent.click(await within(sheet).findByRole("radio", { name: "Aluguel" }));
    await userEvent.click(within(sheet).getByRole("switch", { name: "Conta fixa" }));
    await userEvent.click(within(sheet).getByRole("button", { name: "Salvar Lançamento" }));
    expect(await screen.findByRole("dialog", { name: "Nova conta" })).toBeInTheDocument();
  });

  it("opens Novo cartão from the header", async () => {
    signedIn(REPLIES);
    renderWithQuery(<Cards />);
    await list();

    expect(screen.getByRole("heading", { level: 1, name: "Cartões" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Novo cartão" }));
    expect(await screen.findByRole("dialog", { name: "Novo cartão" })).toBeInTheDocument();
  });

  it("offers the first card when there is none, without the header button", async () => {
    signedIn({ ...REPLIES, ...bills(BILL_ALUGUEL) });
    renderWithQuery(<Cards />);

    expect(await screen.findByText("Nenhum cartão ainda")).toBeInTheDocument();
    expect(screen.getByText("Cadastre seu cartão. Cada compra nele se junta numa fatura só.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Novo cartão" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Adicionar cartão" }));
    expect(await screen.findByRole("dialog", { name: "Novo cartão" })).toBeInTheDocument();
  });

  it("says the list failed and reads it again", async () => {
    signedIn({ ...REPLIES, "GET /api/bills": { status: 500, body: problem(500, "Erro.") } });
    renderWithQuery(<Cards />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível carregar.");
    signedIn(REPLIES);
    await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(within(await list()).getAllByRole("listitem")).toHaveLength(2);
  });

  it("keeps a card whose total failed, and reads the total again", async () => {
    const failed = { status: 500, body: problem(500, "Erro.") };
    signedIn({ ...REPLIES, "GET /api/months/2027-01/faturas/nubank": failed });
    renderWithQuery(<Cards />);

    const [nubank, inter] = within(await list()).getAllByRole("listitem");
    expect(text(nubank)).toMatch(/^NNubank—Sai do saldo dia 10\/01/);
    expect(
      within(nubank).getByRole("button", { name: /^Nubank: valor indisponível, sai do saldo dia 10\/01/ }),
    ).toBeInTheDocument();
    expect(within(nubank).getByRole("button", { name: "Lançar compra no Nubank" })).toBeInTheDocument();
    expect(within(inter).queryByRole("button", { name: "Tentar de novo" })).toBeNull();

    signedIn(REPLIES);
    await userEvent.click(within(nubank).getByRole("button", { name: "Tentar de novo" }));
    await waitFor(() => expect(text(nubank)).toMatch(/^NNubankR\$ 240,00/));
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).toBeNull();
  });

  it("shows the cached rows offline, and the error when there is no cache", async () => {
    signedIn(REPLIES);
    const first = renderWithQuery(<Cards />);
    await list();
    first.unmount();
    onlineManager.setOnline(false);

    const { unmount } = renderWithQuery(<Cards />, first.client);
    expect(within(await list()).getAllByRole("listitem")).toHaveLength(2);
    unmount();

    renderWithQuery(<Cards />, new QueryClient());
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível carregar.");
  });

  it("wraps a long name, never cut, and the amount only when it has no room", async () => {
    const name = "Cartão de crédito internacional da cooperativa dos professores do interior";
    signedIn({ ...REPLIES, ...bills({ ...NUBANK, name }) });
    renderWithQuery(<Cards />);

    const row = await screen.findByRole("button", { name: new RegExp(`^${name}: R`) });
    expect(within(row).getByText(name)).toHaveClass("wrap-anywhere");
    expect(within(row).getByText(name).className).not.toMatch(/line-clamp|truncate|overflow-hidden/);
    const amount = within(row).getByText(/^R\$\s240,00$/);
    expect(amount).toHaveClass("wrap-anywhere", "text-2xl", "font-semibold", "tabular-nums");
    expect(amount).not.toHaveClass("whitespace-nowrap");
  });
});
