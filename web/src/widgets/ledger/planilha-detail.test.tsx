import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useBills, useCards } from "@/entities/bill/bill-queries";
import { categoriesQuery } from "@/entities/category/categories-query";
import type { Schemas } from "@/shared/api/client";
import { monthRangeQuery } from "@/shared/api/month-range";
import { stubIntersection } from "@/test/intersection";
import { renderWithQuery } from "@/test/render";
import {
  BILL_ALUGUEL,
  COMIDA,
  ESTIMATE_MONTH,
  EXTRA,
  LUZ,
  MERCADO,
  PLANILHA_MONTH,
  problem,
  RESERVA,
  RESGATE,
  SALARIO,
  stubApi,
  WITH_COFRINHOS,
} from "@/test/stub-api";

import { Planilha } from "./planilha";

vi.mock("next/navigation", () => import("@/test/next-navigation"));

type Reply = { status: number; body?: unknown };

/** PLANILHA_MONTH with the 10th's conta as the second of six parcelas. */
const VIEW: Schemas["MonthView"] = {
  ...PLANILHA_MONTH,
  bills_of_month: PLANILHA_MONTH.bills_of_month.map((bill) =>
    bill.name === "Financiamento" ? { ...bill, installment: 2, installments: 6 } : bill,
  ),
};

/** The entries behind PLANILHA_MONTH's cells. */
const ENTRIES: Schemas["Transaction"][] = [
  { id: "p1", date: "2026-11-02", amount: "300.00", kind: "income", category: SALARIO },
  { id: "p2", date: "2026-11-02", amount: "50.00", kind: "income", category: RESGATE, cofrinho_id: RESERVA.id },
  {
    id: "t4",
    date: "2026-11-03",
    amount: "200.00",
    kind: "bill",
    category: LUZ,
    recurring_bill_id: VIEW.bills_of_month[0].bill_id,
  },
  { id: "p4", date: "2026-11-04", amount: "30.25", kind: "daily", category: MERCADO, note: "Feira" },
  { id: "p5", date: "2026-11-05", amount: "19.75", kind: "daily", category: COMIDA },
];

const CARD: Schemas["Bill"] = {
  ...BILL_ALUGUEL,
  id: "b3000000-0000-4000-8000-000000000003",
  name: "Porto",
  amount: null,
  closing_day: 3,
};

/** Diário spends on CARD: the server keeps them out of the day's Diário (D28). */
const CARD_SPENDS: Schemas["Transaction"][] = [
  { id: "c5", date: "2026-11-05", amount: "80.00", kind: "daily", category: COMIDA, note: "Jantar", card_id: CARD.id },
  {
    id: "c1",
    date: "2026-11-01",
    amount: "25.00",
    kind: "daily",
    category: MERCADO,
    note: "Padaria",
    card_id: CARD.id,
  },
];

/** ENTRIES with the 2nd's 300,00 of Entrada in two entries. */
const TWO_INCOMES: Schemas["Transaction"][] = [
  { ...ENTRIES[0], amount: "200.00" },
  { ...ENTRIES[0], id: "p1b", amount: "100.00", category: EXTRA },
  ...ENTRIES.slice(1),
];

const REPLIES: Record<string, Reply> = {
  "GET /api/months/2026-11": { status: 200, body: VIEW },
  "GET /api/transactions": { status: 200, body: ENTRIES },
  "GET /api/categories": { status: 200, body: [...WITH_COFRINHOS, RESGATE] },
};

const show = (replies: Record<string, Reply> = {}, openingDate = "2026-03-10", estimate?: string) => {
  const requests = stubApi({ ...REPLIES, ...replies });
  const intersection = stubIntersection();
  const { client, rerender } = renderWithQuery(
    <Planilha today="2026-11-05" openingDate={openingDate} estimate={estimate} />,
  );
  intersection.show(screen.getByRole("table", { name: "Novembro 2026" }));
  return {
    client,
    rerender,
    ranges: () => requests.flatMap(({ url }) => (new URL(url).pathname === "/api/months" ? [new URL(url).search] : [])),
  };
};

/** The row of `day`'s button and its cells: Data, Entrada, Saída, Diário, Saldo. */
const row = async (name: string) => {
  const tr = (await screen.findByRole("button", { name })).closest("tr");
  if (!tr) throw new Error(`no row for ${name}`);
  return { tr, cells: within(tr).getAllByRole("cell") };
};

const tap = async (name: string) => {
  await userEvent.click((await row(name)).cells[4]);
  return screen.findByRole("dialog");
};

const text = (element: Element) => element.textContent?.replace(/\s+/g, " ").trim();

/** Each group as `[name, total, ...items]`, an item as `title | amount | caption`. */
const groups = (detail: HTMLElement) =>
  within(detail)
    .queryAllByRole("region")
    .map((group) => [
      group.getAttribute("aria-label"),
      text(within(group).getByRole("heading")),
      ...within(group)
        .getAllByRole("listitem")
        .map((item) =>
          [...(item.firstElementChild?.children ?? [])]
            .filter((child) => !child.classList.contains("sr-only"))
            .map(text)
            .filter(Boolean)
            .join(" | "),
        ),
    ]);

describe("Planilha day detail", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 5, 12));
  });
  afterEach(() => vi.useRealTimers());

  it("opens a bottom sheet on a tap anywhere on the row, with the day's entries under totals equal to its cells", async () => {
    const { ranges } = show();
    const { cells } = await row("Segunda-feira, 2 de novembro");

    const detail = await tap("Segunda-feira, 2 de novembro");

    expect(detail).toHaveAccessibleName("2 nov");
    expect(detail).toHaveAttribute("data-slot", "sheet-content");
    expect(document.querySelector('[data-slot="popover-content"]')).toBeNull();
    expect(within(detail).getByText("Saldo ao final:")).toBeInTheDocument();
    expect(groups(detail)).toEqual([
      ["Entrada", "Entrada R$ 300,00", "Salário | + R$ 300,00 | Entrada"],
      ["Saída", "Saída + R$ 50,00", "Resgate › Reserva | + R$ 50,00 | Voltou pra conta"],
    ]);
    expect(text(within(detail).getByRole("heading", { name: /Entrada/ }))).toContain(cells[1].textContent);
    expect(within(detail).getByRole("button", { name: "Close" })).toBeInTheDocument();
    expect(within(detail).queryByRole("button", { name: /Editar|Excluir/ })).not.toBeInTheDocument();
    expect(ranges()).toEqual(["?from=2026-03&to=2027-10"]);
  });

  it("lists a day's paid conta, then its unpaid contas after the entries, and Diário last", async () => {
    show();

    expect(groups(await tap("Terça-feira, 3 de novembro"))).toEqual([
      ["Saída", "Saída R$ 200,00", "Luz | - R$ 200,00 | Conta fixa · paga"],
    ]);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));

    const { cells } = await row("Quinta-feira, 5 de novembro, hoje");
    const today = await tap("Quinta-feira, 5 de novembro, hoje");
    expect(today).toHaveAccessibleName("Hoje, 5 nov");
    expect(groups(today)).toEqual([
      ["Saída", "Saída R$ 400,00", "Internet | - R$ 400,00 | Conta fixa · a pagar"],
      ["Diário", "Diário R$ 19,75", "Comida fora | - R$ 19,75 | Diário"],
    ]);
    expect(text(within(today).getByRole("heading", { name: /Saída/ }))).toContain(cells[2].textContent?.slice(0, 6));
    expect(text(within(today).getByRole("heading", { name: /Diário/ }))).toContain(cells[3].textContent);
  });

  it("shows a future day's landed parcela under Projeção, never an estimated Diário", async () => {
    show();

    const detail = await tap("Terça-feira, 10 de novembro");

    expect(detail).toHaveAccessibleName("Previsto · 10 nov");
    expect(within(detail).getByText("Projeção:")).toBeInTheDocument();
    expect(groups(detail)).toEqual([
      ["Saída", "Saída R$ 1.850,00", "Financiamento | - R$ 1.850,00 | Parcela 2/6 · a pagar"],
    ]);
  });

  it("says when a day has nothing, in the past and ahead", async () => {
    show();

    expect(await tap("Domingo, 1 de novembro")).toHaveTextContent("Nada lançado neste dia.");
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    const ahead = await tap("Quarta-feira, 11 de novembro");
    expect(ahead).toHaveTextContent("Nada previsto para este dia.");
    expect(groups(ahead)).toEqual([]);
  });

  it("says a day before the opening date has no balance yet", async () => {
    show({}, "2026-11-03");

    const detail = await tap("Domingo, 1 de novembro");

    expect(detail).toHaveTextContent("Este dia é anterior ao seu saldo inicial.");
    expect(within(detail).queryByText("Saldo ao final:")).not.toBeInTheDocument();
    expect(detail).not.toHaveTextContent("Nada lançado neste dia.");
  });

  it("returns focus to the day when the sheet closes", async () => {
    show();
    await tap("Domingo, 1 de novembro");

    await userEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Domingo, 1 de novembro" })).toHaveFocus();
  });

  it("keeps the cells and the day's entries when a reload fails, with a retry", async () => {
    await reloadFails(show());
    expect((await row("Segunda-feira, 2 de novembro")).cells[1]).toHaveTextContent("300,00");

    const detail = await tap("Quinta-feira, 5 de novembro, hoje");

    expect(await within(detail).findByText("Não foi possível carregar os lançamentos deste dia.")).toBeInTheDocument();
    expect(within(detail).getByText("Comida fora")).toBeInTheDocument();
    expect(detail).not.toHaveTextContent("Nada lançado neste dia.");
    const retry = within(detail).getByRole("button", { name: "Tentar de novo" });
    expect(retry).toHaveClass("min-h-11");

    stubApi(REPLIES);
    await userEvent.click(retry);

    await waitFor(() =>
      expect(within(detail).queryByText("Não foi possível carregar os lançamentos deste dia.")).not.toBeInTheDocument(),
    );
    expect(within(detail).getByText("Comida fora")).toBeInTheDocument();
  });

  it("lists a card spend in Diário after the cash ones, on the fatura and out of the total, which stays the cell's", async () => {
    show({
      "GET /api/transactions": { status: 200, body: [...ENTRIES, ...CARD_SPENDS] },
      "GET /api/bills": { status: 200, body: [CARD] },
    });
    const { cells } = await row("Quinta-feira, 5 de novembro, hoje");

    const today = await tap("Quinta-feira, 5 de novembro, hoje");

    await within(today).findByText("Porto · na fatura");
    expect(groups(today)).toEqual([
      ["Saída", "Saída R$ 400,00", "Internet | - R$ 400,00 | Conta fixa · a pagar"],
      ["Diário", "Diário R$ 19,75", "Comida fora | - R$ 19,75 | Diário", "Jantar | - R$ 80,00 | Porto · na fatura"],
    ]);
    expect(text(within(today).getByRole("heading", { name: /Diário/ }))).toContain(cells[3].textContent);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));

    const only = await tap("Domingo, 1 de novembro");
    expect(groups(only)).toEqual([["Diário", "Diário", "Padaria | - R$ 25,00 | Porto · na fatura"]]);
    expect(only).not.toHaveTextContent("Nada lançado neste dia.");
  });
});

/** The planilha loaded, then its reload failed: the cells stay, the entries read as failed (SOL-253). */
const reloadFails = async ({ client }: ReturnType<typeof show>) => {
  await ready(client);
  stubApi({ ...REPLIES, "GET /api/transactions": { status: 500, body: problem(500, "boom") } });
  await act(() => client.refetchQueries({ queryKey: ["month", "range"] }));
};

const ready = (client: ReturnType<typeof show>["client"]) =>
  waitFor(() =>
    expect(client.getQueryCache().find({ queryKey: ["month", "range"], exact: false })?.state.status).toBe("success"),
  );

describe("Planilha cell actions (SOL-171)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 5, 12));
  });
  afterEach(() => vi.useRealTimers());

  it("A4: opens Lançar on a '-' with the column's kind and the row's date, then gives focus back to the day", async () => {
    const { client } = show({ "GET /api/bills": { status: 200, body: [] } });
    await ready(client);

    await userEvent.click((await row("Domingo, 1 de novembro")).cells[1]);
    const income = await screen.findByRole("dialog", { name: "Lançar" });
    expect(within(income).getByRole("radio", { name: "Entrada" })).toBeChecked();
    expect(within(income).getByRole("button", { name: /01\/11\/2026/ })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.getByRole("button", { name: "Domingo, 1 de novembro" })).toHaveFocus());

    await userEvent.click((await row("Quarta-feira, 11 de novembro")).cells[2]);
    const bill = await screen.findByRole("dialog", { name: "Lançar" });
    expect(within(bill).getByRole("radio", { name: "Conta" })).toBeChecked();
    expect(await within(bill).findByRole("switch", { name: "Conta fixa" })).toBeInTheDocument();
    expect(within(bill).getByRole("button", { name: /11\/11\/2026/ })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");

    await userEvent.click((await row("Quarta-feira, 11 de novembro")).cells[3]);
    expect(
      within(await screen.findByRole("dialog", { name: "Lançar" })).getByRole("radio", { name: "Diário" }),
    ).toBeChecked();
  });

  it("A5: opens Lista's Editar lançamento on a cell that is exactly one lançamento, a paid conta included", async () => {
    const { client } = show();
    await ready(client);

    await userEvent.click((await row("Quarta-feira, 4 de novembro")).cells[3]);
    const feira = await screen.findByRole("dialog", { name: /^Editar lançamento/i });
    expect(within(feira).getByRole("button", { name: /^Excluir (lançamento|da Série)/ })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.getByRole("button", { name: "Quarta-feira, 4 de novembro" })).toHaveFocus());

    await userEvent.click((await row("Terça-feira, 3 de novembro")).cells[2]);
    expect(await screen.findByRole("dialog", { name: /^Editar lançamento/i })).toBeInTheDocument();
  });

  describe("money taken back from a cofrinho (SOL-286)", () => {
    const MONDAY = "Segunda-feira, 2 de novembro";
    const BACK = ENTRIES[1];
    const DEPOSIT: Schemas["Transaction"] = {
      id: "d1",
      date: BACK.date,
      amount: "50.00",
      kind: "bill",
      category: RESERVA,
    };
    const SKIPPED: Schemas["BillOfMonth"] = {
      ...VIEW.bills_of_month[1],
      bill_id: "b-clube",
      name: "Clube",
      amount: "40.00",
      due_date: BACK.date,
      lands_on: null,
      skipped: true,
    };
    const showMonday = async (
      transactions: Schemas["Transaction"][],
      monday: Partial<Schemas["Day"]>,
      extraBills: Schemas["BillOfMonth"][] = [],
    ) => {
      const { client } = show({
        "GET /api/transactions": { status: 200, body: transactions },
        "GET /api/months/2026-11": {
          status: 200,
          body: {
            ...VIEW,
            days: VIEW.days.map((day) => (day.date === BACK.date ? { ...day, income: "0.00", ...monday } : day)),
            bills_of_month: [...VIEW.bills_of_month, ...extraBills],
          },
        },
      });
      await ready(client);
    };

    it("a Saída cell of one resgate opens that entry, a skipped conta on the day aside", async () => {
      await showMonday([BACK], {}, [SKIPPED]);

      await userEvent.click((await row(MONDAY)).cells[2]);

      expect(await screen.findByRole("dialog", { name: "Editar lançamento" })).toBeInTheDocument();
      expect(screen.getByLabelText(/^Valor/)).toHaveValue("50,00");
    });

    it("the Entrada cell of that day creates an Entrada", async () => {
      await showMonday([BACK], {});

      await userEvent.click((await row(MONDAY)).cells[1]);

      const sheet = await screen.findByRole("dialog", { name: "Lançar" });
      expect(within(sheet).getByRole("radio", { name: "Entrada" })).toBeChecked();
    });

    it("a deposit and its resgate open the detail, both listed, under a total equal to the cell", async () => {
      await showMonday([DEPOSIT, BACK], { bills: "50.00" });
      const { cells } = await row(MONDAY);

      await userEvent.click(cells[2]);

      expect(cells[2]).toHaveTextContent(/^0,00$/);
      expect(groups(await screen.findByRole("dialog", { name: "2 nov" }))).toEqual([
        [
          "Saída",
          "Saída R$ 0,00",
          "Economia › Reserva | - R$ 50,00 | Guardado",
          "Resgate › Reserva | + R$ 50,00 | Voltou pra conta",
        ],
      ]);
    });

    it("shows a resgate and a total below zero in income color", async () => {
      await showMonday([BACK], {}, [SKIPPED]);

      const detail = await tap(MONDAY);

      expect(within(detail).getAllByText(/^\+ R\$\s50,00$/)).toHaveLength(2);
      for (const money of within(detail).getAllByText(/^\+ R\$\s50,00$/)) expect(money).toHaveClass("text-income-text");
      expect(within(detail).queryByText("Clube")).not.toBeInTheDocument();
    });

    it("a resgate still saving stays text", async () => {
      await showMonday([{ ...BACK, id: "optimistic-1" }], {});

      await userEvent.click((await row(MONDAY)).cells[2]);

      const detail = await screen.findByRole("dialog", { name: "2 nov" });
      expect(within(detail).getByText("Resgate › Reserva")).toBeInTheDocument();
      expect(within(detail).queryByRole("button", { name: /Resgate › Reserva/ })).not.toBeInTheDocument();
    });

    it("an Entrada in Resgate without a cofrinho stays in Entrada", async () => {
      await showMonday([{ ...BACK, cofrinho_id: null }], { income: "50.00", withdrawn: "0.00" });

      expect(groups(await tap(MONDAY))).toEqual([["Entrada", "Entrada R$ 50,00", "Resgate | + R$ 50,00 | Entrada"]]);
    });
  });

  it("A6/A8/A9: opens the detail on a cell summing several entries, an unpaid conta or a card spend under a '-'", async () => {
    const { client } = show({
      "GET /api/transactions": { status: 200, body: [...TWO_INCOMES, ...CARD_SPENDS] },
      "GET /api/bills": { status: 200, body: [CARD] },
    });
    await ready(client);

    await userEvent.click((await row("Segunda-feira, 2 de novembro")).cells[1]);
    expect(await screen.findByRole("dialog")).toHaveAccessibleName("2 nov");
    await userEvent.click(screen.getByRole("button", { name: "Close" }));

    await userEvent.click((await row("Domingo, 1 de novembro")).cells[3]);
    expect(await screen.findByRole("dialog")).toHaveAccessibleName("1 nov");
  });

  it("A6/A8/A11: the detail's items open Lista's sheet or Editar conta, and Lançar neste dia creates on that day", async () => {
    const internet = VIEW.bills_of_month.find(({ name }) => name === "Internet");
    const { client } = show({
      "GET /api/transactions": { status: 200, body: [...TWO_INCOMES, ...CARD_SPENDS] },
      "GET /api/bills": {
        status: 200,
        body: [CARD, { ...BILL_ALUGUEL, id: internet?.bill_id ?? "", name: "Internet" }],
      },
    });
    await ready(client);

    await userEvent.click((await row("Segunda-feira, 2 de novembro")).cells[1]);
    const detail = await screen.findByRole("dialog", { name: "2 nov" });
    const salario = within(detail).getByRole("button", { name: /Salário/ });
    await waitFor(() => expect(salario).toHaveFocus());
    await userEvent.click(salario);
    const sheet = await screen.findByRole("dialog", { name: /^Editar lançamento/i });
    expect(within(sheet).getByRole("button", { name: /^Excluir (lançamento|da Série)/ })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.getByRole("button", { name: "Segunda-feira, 2 de novembro" })).toHaveFocus());

    const today = await tap("Quinta-feira, 5 de novembro, hoje");
    await userEvent.click(within(today).getByRole("button", { name: /^Abrir\s*Internet/ }));
    const month = await screen.findByRole("dialog", { name: "Internet · novembro" });
    const edit = within(month).getByRole("button", { name: "Editar conta" });
    await waitFor(() => expect(edit).toBeEnabled());
    await userEvent.click(edit);
    expect(await screen.findByRole("dialog", { name: /Editar conta/ })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");

    const first = await tap("Domingo, 1 de novembro");
    await userEvent.click(within(first).getByRole("button", { name: "Lançar Diário em 1 de novembro" }));
    expect(
      within(await screen.findByRole("dialog", { name: "Lançar" })).getByRole("radio", { name: "Diário" }),
    ).toBeChecked();
  });

  it("A14: opens the detail, never Lançar, while the entries cannot be read", async () => {
    await reloadFails(show());

    await userEvent.click((await row("Domingo, 1 de novembro")).cells[1]);

    const detail = await screen.findByRole("dialog");
    expect(detail).toHaveAccessibleName("1 nov");
  });

  it("opens the detail, never Lançar, on a day before the opening date", async () => {
    const { client } = show({}, "2026-11-03");
    await ready(client);

    await userEvent.click((await row("Domingo, 1 de novembro")).cells[2]);

    expect(await screen.findByRole("dialog")).toHaveTextContent("Este dia é anterior ao seu saldo inicial.");
  });
});

/** ESTIMATE_MONTH's typed Diário ahead, plus a card spend on the 7th kept out of the total. */
const AHEAD: Schemas["Transaction"][] = [
  ...ENTRIES,
  { id: "a7", date: "2026-11-07", amount: "20.00", kind: "daily", category: MERCADO, note: "Padaria" },
  { id: "k7", date: "2026-11-07", amount: "90.00", kind: "daily", category: COMIDA, note: "Jantar", card_id: CARD.id },
  { id: "a8", date: "2026-11-08", amount: "80.00", kind: "daily", category: MERCADO, note: "Feira grande" },
];

const ESTIMATED: Record<string, Reply> = {
  "GET /api/months/2026-11": { status: 200, body: ESTIMATE_MONTH },
  "GET /api/transactions": { status: 200, body: AHEAD },
  "GET /api/bills": { status: 200, body: [CARD] },
};

describe("Planilha opens a conta's month or a fatura (SOL-173)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 5, 12));
  });
  afterEach(() => vi.useRealTimers());

  const due = (rest: Partial<Schemas["BillOfMonth"]>): Schemas["BillOfMonth"] => ({
    ...PLANILHA_MONTH.bills_of_month[2],
    due_date: "2026-11-24",
    lands_on: "2026-11-24",
    ...rest,
  });
  const CAIXA = due({ bill_id: "b-caixa", name: "Caixa Habitação", amount: "1045.26" });
  const PORTO = due({ bill_id: CARD.id, name: "Porto Black", amount: "101.47", is_card: true });
  const ACADEMIA = due({ bill_id: "b-academia", name: "Academia", amount: "99.00", skipped: true, lands_on: null });
  const NUBANK = due({ bill_id: "b-nubank", name: "Nubank", amount: "60.00", is_card: true, lands_on: "2026-11-20" });
  const CLUBE = due({ bill_id: "b-clube", name: "Clube", amount: "40.00", skipped: true, due_date: "2026-11-25" });
  const MONTH_24: Schemas["MonthView"] = {
    ...ESTIMATE_MONTH,
    bills_of_month: [...ESTIMATE_MONTH.bills_of_month, CAIXA, PORTO, ACADEMIA, NUBANK, { ...CLUBE, lands_on: null }],
  };
  const DAY_24 = "Terça-feira, 24 de novembro";
  const open24 = async () => {
    const { client } = show(
      {
        "GET /api/months/2026-11": { status: 200, body: MONTH_24 },
        "GET /api/bills": { status: 200, body: [CARD, { ...BILL_ALUGUEL, id: CAIXA.bill_id, name: CAIXA.name }] },
      },
      "2026-03-10",
      "50.00",
    );
    await ready(client);
  };

  it("lists the day's conta and fatura with a chevron each, the deleted one absent", async () => {
    await open24();
    const { cells } = await row(DAY_24);
    const detail = await tap(DAY_24);

    expect(groups(detail)[0]).toEqual([
      "Saída",
      "Saída R$ 1.146,73",
      "Caixa Habitação | - R$ 1.045,26 | Conta fixa · a pagar",
      "Porto Black | - R$ 101,47 | Fatura · a pagar",
    ]);
    expect(text(cells[2])).toBe("1.146,73 inclui conta a pagar");
    for (const name of [/^Abrir\s*Caixa Habitação.*a pagar/, /^Ver fatura\s*Porto Black.*a pagar/])
      expect(within(detail).getByRole("button", { name }).querySelector(".lucide-chevron-right")).not.toBeNull();
    expect(within(detail).queryByText("Academia")).not.toBeInTheDocument();
    const previsto = within(detail).getByText("Diário previsto");
    expect(previsto.closest("button")).toBeNull();
    expect(previsto.parentElement?.querySelector(".lucide-chevron-right")).toBeNull();
  });

  it("opens the conta's month and gives focus back to the day; the fatura item opens its fatura", async () => {
    await open24();

    await userEvent.click(within(await tap(DAY_24)).getByRole("button", { name: /^Abrir\s*Caixa Habitação/ }));
    expect(await screen.findByRole("dialog", { name: "Caixa Habitação · novembro" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.getByRole("button", { name: DAY_24 })).toHaveFocus());

    await userEvent.click(within(await tap(DAY_24)).getByRole("button", { name: /^Ver fatura\s*Porto Black/ }));
    expect(await screen.findByRole("dialog", { name: "Fatura Porto Black" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.getByRole("button", { name: DAY_24 })).toHaveFocus());
  });

  it("a Saída cell of one unpaid conta or one fatura opens it; two items open the detail, a skipped-only one creates a Saída", async () => {
    await open24();

    await userEvent.click((await row("Quinta-feira, 5 de novembro, hoje")).cells[2]);
    expect(await screen.findByRole("dialog", { name: "Internet · novembro" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");

    await userEvent.click((await row("Sexta-feira, 20 de novembro")).cells[2]);
    expect(await screen.findByRole("dialog", { name: "Fatura Nubank" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");

    await userEvent.click((await row(DAY_24)).cells[2]);
    expect(await screen.findByRole("dialog")).toHaveAccessibleName("Previsto · 24 nov");
    await userEvent.click(screen.getByRole("button", { name: "Close" }));

    await userEvent.click((await row("Quarta-feira, 25 de novembro")).cells[2]);
    expect(
      within(await screen.findByRole("dialog", { name: "Lançar" })).getByRole("radio", { name: "Conta" }),
    ).toBeChecked();
    await userEvent.keyboard("{Escape}");

    const day25 = await tap("Quarta-feira, 25 de novembro");
    expect(within(day25).queryByText("Clube")).not.toBeInTheDocument();
  });
});

describe("Planilha Diário previsto (SOL-164)", () => {
  const media = window.matchMedia;
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 5, 12));
  });
  afterEach(() => {
    window.matchMedia = media;
    vi.useRealTimers();
  });

  it("A10: a Diário cell summing a lançamento and the previsto opens the detail, never Editar / Excluir", async () => {
    const { client } = show(ESTIMATED, "2026-03-10", "50.00");
    await ready(client);

    await userEvent.click((await row("Sábado, 7 de novembro")).cells[3]);

    const detail = await screen.findByRole("dialog");
    expect(detail).toHaveAccessibleName(/7 nov/);
    expect(within(detail).getByRole("region", { name: "Diário" })).toBeInTheDocument();
  });

  it("A15: opens the detail, never Lançar or Excluir, on a cell whose entry left the list or is still saving", async () => {
    const pending = ENTRIES.filter(({ id }) => id !== "p5").map((each) =>
      each.id === "p4" ? { ...each, id: "optimistic-1" } : each,
    );
    const { client } = show({
      "GET /api/transactions": { status: 200, body: pending },
      "GET /api/bills": { status: 200, body: [] },
    });
    await ready(client);

    await userEvent.click((await row("Quinta-feira, 5 de novembro, hoje")).cells[3]);
    expect(await screen.findByRole("dialog")).toHaveAccessibleName("Hoje, 5 nov");
    await userEvent.click(screen.getByRole("button", { name: "Close" }));

    await userEvent.click((await row("Quarta-feira, 4 de novembro")).cells[3]);
    const detail = await screen.findByRole("dialog", { name: "Ontem, 4 nov" });
    expect(within(detail).getByText("Feira")).toBeInTheDocument();
    expect(within(detail).queryByRole("button", { name: /Feira/ })).not.toBeInTheDocument();
  });

  it("A19: takes the keyboard to Ajustar Diário previsto in the popover, and Esc gives focus back to the day", async () => {
    window.matchMedia = (query) => ({ ...media(query), matches: query === "(hover: hover) and (pointer: fine)" });
    show(ESTIMATED, "2026-03-10", "50.00");
    const day = await screen.findByRole("button", { name: "Sexta-feira, 6 de novembro" });

    day.focus();
    await userEvent.keyboard("{Enter}");
    const popover = await screen.findByRole("dialog");

    expect(popover).toHaveAttribute("data-slot", "popover-content");
    expect(within(popover).getByRole("button", { name: "Lançar Entrada em 6 de novembro" })).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(within(popover).getByRole("link", { name: "Ajustar Diário previsto" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(day).toHaveFocus();
  });

  it("A12: shows a future Diário cell with the estimate, italic, read as including it; today unchanged", async () => {
    show(ESTIMATED, "2026-03-10", "50.00");

    const sixth = (await row("Sexta-feira, 6 de novembro")).cells[3];
    expect(sixth).toHaveTextContent(/^50,00 inclui Diário previsto$/);
    expect(sixth).toHaveClass("italic");
    expect(within(sixth).getByText("inclui Diário previsto")).toHaveClass("sr-only");
    expect((await row("Sábado, 7 de novembro")).cells[3]).toHaveTextContent(/^50,00 inclui Diário previsto$/);
    expect((await row("Domingo, 8 de novembro")).cells[3]).toHaveTextContent(/^80,00$/);
    expect((await row("Quinta-feira, 5 de novembro, hoje")).cells[3]).toHaveTextContent(/^19,75$/);
  });

  it("A12: lists the estimate in an otherwise empty day's Diário, total equal to the cell, with a link to the setting", async () => {
    show(ESTIMATED, "2026-03-10", "50.00");

    const detail = await tap("Sexta-feira, 6 de novembro");

    expect(groups(detail)).toEqual([
      ["Diário", "Diário R$ 50,00", "Diário previsto | - R$ 50,00 | Estimativa de R$ 50,00/dia"],
    ]);
    expect(within(detail).getByText("Diário previsto")).toHaveClass("italic");
    expect(detail).not.toHaveTextContent("Nada previsto para este dia.");
    const link = within(detail).getByRole("link", { name: "Ajustar Diário previsto" });
    expect(link).toHaveAttribute("href", "/ajustes/termometro#diario-previsto");
    expect(link).toHaveClass("min-h-11", "text-primary", "focus-visible:outline-ring");
  });

  it("keeps a stale month's previsto out of the Diário cell while the estimate is off", async () => {
    show(ESTIMATED);

    expect((await row("Sábado, 7 de novembro")).cells[3]).toHaveTextContent(/^20,00$/);
    expect((await row("Sexta-feira, 6 de novembro")).cells[3]).not.toHaveTextContent("inclui Diário previsto");
  });

  it("S8: puts the estimate after the typed cash Diário and before the card spend, outside the fatura", async () => {
    show(ESTIMATED, "2026-03-10", "50.00");

    const detail = await tap("Sábado, 7 de novembro");

    await within(detail).findByText("Porto · na fatura");
    expect(groups(detail)).toEqual([
      [
        "Diário",
        "Diário R$ 50,00",
        "Padaria | - R$ 20,00 | Diário",
        "Diário previsto | - R$ 30,00 | Estimativa de R$ 50,00/dia, menos R$ 20,00 lançados",
        "Jantar | - R$ 90,00 | Porto · na fatura",
      ],
    ]);
  });

  it("keeps a deleted card purchase out of the day while its DELETE waits, whatever refetches (SOL-303)", async () => {
    const { client } = show(ESTIMATED);
    const detail = await tap("Sábado, 7 de novembro");
    await userEvent.click(await within(detail).findByText("Jantar"));
    await screen.findByRole("button", { name: "Porto" });
    await userEvent.click(screen.getByRole("button", { name: "Excluir lançamento" }));
    await act(() => client.invalidateQueries({ queryKey: ["month"] }));

    const again = await tap("Sábado, 7 de novembro");
    expect(within(again).getByText("Padaria")).toBeInTheDocument();
    expect(within(again).queryByText("Jantar")).not.toBeInTheDocument();
  });

  it("S13: shows no estimate item or link once the typed Diário reaches it", async () => {
    show(ESTIMATED, "2026-03-10", "50.00");

    const detail = await tap("Domingo, 8 de novembro");

    await within(detail).findByText("Feira grande");
    expect(detail).not.toHaveTextContent("Diário previsto");
  });

  it("notes the estimate under the legend, and nothing while off", async () => {
    show(ESTIMATED, "2026-03-10", "50.00");
    expect(screen.getByRole("link", { name: /^Inclui Diário previsto de R\$\s50,00\/dia$/ })).toBeInTheDocument();
    cleanup();

    show();
    expect(screen.queryByRole("link", { name: /Inclui Diário previsto/ })).not.toBeInTheDocument();
  });
});

describe("Planilha day detail with a fine pointer", () => {
  const media = window.matchMedia;
  beforeEach(() => {
    window.matchMedia = (query) => ({ ...media(query), matches: query === "(hover: hover) and (pointer: fine)" });
  });
  afterEach(() => {
    window.matchMedia = media;
    vi.useRealTimers();
  });

  /** Waits for November's entries, then takes over the clock. */
  const loaded = async () => {
    const shown = show();
    await screen.findByRole("button", { name: "Segunda-feira, 2 de novembro" });
    await waitFor(() =>
      expect(shown.client.getQueryCache().find({ queryKey: ["month", "range"], exact: false })?.state.status).toBe(
        "success",
      ),
    );
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    vi.setSystemTime(new Date(2026, 10, 5, 12));
    return shown;
  };

  const rowOf = (name: string) => {
    const tr = screen.getByRole("button", { name }).closest("tr");
    if (!tr) throw new Error(`no row for ${name}`);
    return tr;
  };

  const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

  it("opens the popover after a 300 ms hover on a day with entries or contas, never on an empty day", async () => {
    await loaded();

    fireEvent.pointerEnter(rowOf("Domingo, 1 de novembro"));
    wait(1000);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.pointerLeave(rowOf("Domingo, 1 de novembro"));

    fireEvent.pointerEnter(rowOf("Segunda-feira, 2 de novembro"));
    wait(299);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    wait(1);
    const popover = screen.getByRole("dialog");
    expect(popover).toHaveAttribute("data-slot", "popover-content");
    expect(popover).toHaveAccessibleName("2 nov");
    expect(document.querySelector('[data-slot="dialog-content"]')).toBeNull();
    expect(within(popover).getByText("Saldo ao final:")).toBeInTheDocument();
  });

  it("closes 150 ms after the pointer leaves both the row and the popover", async () => {
    await loaded();
    const tr = rowOf("Quinta-feira, 5 de novembro, hoje");
    fireEvent.pointerEnter(tr);
    wait(300);
    const popover = screen.getByRole("dialog");

    fireEvent.pointerLeave(tr);
    wait(100);
    fireEvent.pointerEnter(popover);
    wait(500);
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.pointerLeave(popover);
    wait(149);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    wait(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens on a click on any day, empty ones included, and Esc gives focus back to the day", async () => {
    show();
    await screen.findByRole("button", { name: "Domingo, 1 de novembro" });

    await userEvent.click(rowOf("Domingo, 1 de novembro").cells[4]);
    const past = await screen.findByRole("dialog");
    expect(past).toHaveAttribute("data-slot", "popover-content");
    expect(await within(past).findByText("Nada lançado neste dia.")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Domingo, 1 de novembro" })).toHaveFocus();

    screen.getByRole("button", { name: "Quarta-feira, 11 de novembro" }).focus();
    await userEvent.keyboard("{Enter}");
    expect(await screen.findByText("Nada previsto para este dia.")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Quarta-feira, 11 de novembro" })).toHaveFocus();
  });

  it("gives focus back to the day when a clicked popover closes on pointer leave", async () => {
    await loaded();
    const tr = rowOf("Quinta-feira, 5 de novembro, hoje");
    fireEvent.click(tr.cells[4]);
    const popover = screen.getByRole("dialog");
    wait(0);
    expect(popover.contains(document.activeElement)).toBe(true);

    fireEvent.pointerLeave(tr);
    wait(150);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Quinta-feira, 5 de novembro, hoje" })).toHaveFocus();
  });

  it("closes on a click on the row of the open popover, without opening it again", async () => {
    show();
    await screen.findByRole("button", { name: "Domingo, 1 de novembro" });
    await userEvent.click(rowOf("Domingo, 1 de novembro").cells[4]);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();

    await userEvent.click(rowOf("Domingo, 1 de novembro").cells[4]);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Domingo, 1 de novembro" })).toHaveFocus();
  });

  it("A12: pins a hover popover on a click on the day, closes it on a second, and a money cell trades it for its action", async () => {
    await loaded();
    const tr = rowOf("Quarta-feira, 4 de novembro");
    const day = screen.getByRole("button", { name: "Quarta-feira, 4 de novembro" });
    fireEvent.pointerEnter(tr);
    wait(300);
    const popover = screen.getByRole("dialog");

    fireEvent.click(day);
    wait(0);
    expect(screen.getByRole("dialog")).toBe(popover);
    expect(popover.contains(document.activeElement)).toBe(true);
    fireEvent.click(day);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.pointerEnter(tr);
    wait(300);
    fireEvent.click(tr.cells[3]);
    wait(0);

    expect(document.querySelector('[data-slot="popover-content"]')).toBeNull();
    expect(screen.getByRole("dialog")).toHaveAccessibleName(/^Editar lançamento/i);
  });

  it("drops a pending hover when the planilha goes", async () => {
    const { client, rerender } = await loaded();
    const Kept = () => {
      useQuery(monthRangeQuery("2026-03", "2027-10"));
      useQuery(categoriesQuery);
      useBills({ includeInactive: true });
      useCards({ includeInactive: true });
      return null;
    };
    const before = vi.getTimerCount();
    fireEvent.pointerEnter(rowOf("Segunda-feira, 2 de novembro"));
    expect(vi.getTimerCount()).toBe(before + 1);

    rerender(
      <QueryClientProvider client={client}>
        <Kept />
      </QueryClientProvider>,
    );
    act(() => vi.advanceTimersByTime(1));
    const pending = vi.getTimerCount();
    act(() => vi.advanceTimersByTime(300));

    // The queries' own timers run for a minute or more; a leaked hover would fire here.
    expect(vi.getTimerCount()).toBe(pending);
  });
});
