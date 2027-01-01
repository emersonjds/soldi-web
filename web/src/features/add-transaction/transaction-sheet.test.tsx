import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Schemas } from "@/shared/api/client";
import { KEYPAD_QUERY } from "@/shared/ui/amount-keypad";
import { pickDate } from "@/test/pick-date";
import { renderWithQuery } from "@/test/render";
import {
  ALUGUEL,
  BILL_ALUGUEL,
  BILLS_OF_MONTH,
  CATEGORIES,
  COMIDA,
  EXTRA,
  LUZ,
  MERCADO,
  MONTH,
  problem,
  RESERVA,
  SALARIO,
  SETTINGS,
  stubApi,
  TRANSACTIONS,
  VIAGEM,
  WITH_COFRINHOS,
} from "@/test/stub-api";

import { TransactionSheet } from "./transaction-sheet";

const MERCADO_ROW = TRANSACTIONS[0];
const ALUGUEL_ROW = TRANSACTIONS[1];
const MEMBER = {
  ...ALUGUEL_ROW,
  series: { id: "s1", position: 3, total: 12, last_date: "2027-09-04", open_ended: false, every: "month" as const },
};

const PETS: Schemas["Category"] = {
  id: "c1000000-0000-4000-8000-000000000010",
  name: "Pets",
  kind: "daily",
  icon: "paw-print",
  color: "cat-5",
  is_savings: false,
  is_card_group: false,
};
const RACAO: Schemas["Category"] = {
  ...PETS,
  id: "c1000000-0000-4000-8000-000000000011",
  name: "Ração",
  parent_id: PETS.id,
};

const coarse = () => {
  const base = window.matchMedia("");
  vi.spyOn(window, "matchMedia").mockImplementation((query: string) => ({
    ...base,
    media: query,
    matches: query === KEYPAD_QUERY,
  }));
};

const FOOTER = '[data-slot="responsive-sheet-footer"]';
const DESCRIPTION = "Cadastre uma movimentação pontual ou recorrente";

type SheetProps = Parameters<typeof TransactionSheet>[0];

/** Stands in for the host's bill sheet: names the conta it edits; saves a prefill as is, without its plan when Parcelado opens off. */
const billSheet: NonNullable<SheetProps["billSheet"]> = ({ bill, prefill, parcelado, onOpenChange, onCreate }) => {
  if (bill)
    return (
      <>
        <p>{`Editar conta ${bill.name}`}</p>
        <button type="button" onClick={() => onOpenChange(false)}>
          Fechar conta
        </button>
      </>
    );
  if (!prefill || !onCreate) return null;
  const { installments: _installments, last_month: _lastMonth, ...fixed } = prefill;
  return (
    <button type="button" onClick={() => onCreate(parcelado === false ? fixed : prefill)}>
      Criar conta
    </button>
  );
};

const setup = (props: Partial<SheetProps> = {}, replies = {}) => {
  const requests = stubApi({
    "GET /api/categories": { status: 200, body: CATEGORIES },
    "POST /api/transactions": { status: 201, body: MERCADO_ROW },
    [`PATCH /api/transactions/${MERCADO_ROW.id}`]: { status: 200, body: MERCADO_ROW },
    ...replies,
  });
  const onOpenChange = vi.fn();
  const { client } = renderWithQuery(
    <>
      <TransactionSheet open onOpenChange={onOpenChange} {...props} />
      <Toaster />
    </>,
  );
  const sent = async (method: string) => {
    await waitFor(() => expect(requests.some((request) => request.method === method)).toBe(true));
    return requests.find((request) => request.method === method)?.json();
  };
  return { client, requests, onOpenChange, sent };
};

describe("TransactionSheet", () => {
  beforeEach(() => {
    window.innerWidth = 375;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 5, 12));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("saves a Diário with the defaults: type the amount, tap Salvar", async () => {
    const { onOpenChange, sent } = setup();

    const dialog = await screen.findByRole("dialog", { name: "Lançar" });
    expect(dialog).toHaveAccessibleDescription(DESCRIPTION);
    expect(within(dialog).getByText(DESCRIPTION)).toHaveClass("max-lg:sr-only");
    expect(within(dialog).getByRole("button", { name: "Salvar Lançamento" }).closest(FOOTER)).not.toBeNull();
    expect(await screen.findByRole("radio", { name: "Comida fora" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Diário" })).toBeChecked();
    await userEvent.keyboard("35,90");
    expect(screen.getByLabelText("Valor do gasto")).toHaveValue("35,90");
    expect(screen.getByText(",90")).toHaveClass("text-muted-foreground");
    expect(screen.getByText("Quando foi?")).not.toHaveClass("sr-only");
    expect(screen.getByRole("button", { name: "Hoje" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Outra data" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));

    expect(await sent("POST")).toEqual({
      date: "2026-11-05",
      amount: "35.90",
      kind: "daily",
      category_id: COMIDA.id,
      note: null,
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(await screen.findByText("Lançado")).toBeInTheDocument();
  });

  it("shows the keypad on a coarse pointer under 1024 px, with the system keyboard closed", async () => {
    const base = window.matchMedia("");
    vi.spyOn(window, "matchMedia").mockImplementation((query: string) => ({
      ...base,
      media: query,
      matches: query === KEYPAD_QUERY,
    }));
    setup();

    const amount = await screen.findByLabelText(/^Valor d/);
    expect(amount).toHaveAttribute("inputmode", "none");
    await userEvent.click(screen.getByRole("button", { name: "4" }));
    await userEvent.click(screen.getByRole("button", { name: "2" }));
    expect(amount).toHaveValue("42,00");
  });

  it("types 12.345,67 on the keypad like a calculator and Apagar drops the last cent typed", async () => {
    coarse();
    setup();

    const amount = await screen.findByLabelText(/^Valor d/);
    for (const key of ["1", "2", "3", "4", "5", ",", "6", "7"])
      await userEvent.click(screen.getByRole("button", { name: key }));
    expect(amount).toHaveValue("12.345,67");
    await userEvent.click(screen.getByRole("button", { name: "Apagar" }));
    expect(amount).toHaveValue("12.345,60");
  });

  it("saves a subcategory picked from the parent's Sub: pills", async () => {
    const { sent } = setup({}, { "GET /api/categories": { status: 200, body: [...CATEGORIES, PETS, RACAO] } });

    await userEvent.click(await screen.findByRole("radio", { name: "Pets" }));
    await userEvent.click(screen.getByRole("radio", { name: "Pets › Ração" }));
    await userEvent.type(screen.getByLabelText(/^Valor d/), "4590");
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));

    expect(await sent("POST")).toMatchObject({ amount: "45.90", category_id: RACAO.id });
  });

  it("keeps the numeric system keyboard and no keypad elsewhere", async () => {
    setup();

    expect(await screen.findByLabelText(/^Valor d/)).toHaveAttribute("inputmode", "numeric");
    expect(screen.queryByRole("button", { name: "Apagar" })).not.toBeInTheDocument();
  });

  it("ranks the category row by the current month's entries and keeps the preset chosen", async () => {
    const used = TRANSACTIONS.map((row) => ({ ...row, kind: "daily" as const, category: COMIDA }));
    setup({}, { "GET /api/transactions?month=2026-11": { status: 200, body: used } });

    const row = await screen.findByRole("radiogroup", { name: "Categoria" });
    await waitFor(() =>
      expect(
        within(row)
          .getAllByRole("radio")
          .map((radio) => radio.textContent),
      ).toEqual(["Comida fora", "Mercado"]),
    );
    expect(within(row).getByRole("radio", { name: "Comida fora" })).toHaveAttribute("aria-checked", "true");
  });

  it("switches kind, preselects its first category and takes yesterday and a note", async () => {
    const { sent } = setup();

    await userEvent.click(await screen.findByRole("radio", { name: "Entrada" }));
    expect(await screen.findByRole("radio", { name: "Salário" })).toHaveAttribute("aria-checked", "true");
    await userEvent.click(screen.getByRole("button", { name: "Ver todas" }));
    await userEvent.click(await screen.findByRole("option", { name: "Extra" }));
    await userEvent.type(screen.getByLabelText("Valor da entrada"), "abc1.250,00");
    await userEvent.click(screen.getByRole("button", { name: "Ontem" }));
    const note = screen.getByRole("textbox", { name: "Observação" });
    expect(note).toHaveAttribute("placeholder", "Adicionar nota ou observação...");
    expect(screen.queryByRole("button", { name: "Limpar observação" })).not.toBeInTheDocument();
    await userEvent.type(note, "Rascunho");
    await userEvent.click(screen.getByRole("button", { name: "Limpar observação" }));
    expect(note).toHaveValue("");
    expect(screen.queryByRole("button", { name: "Limpar observação" })).not.toBeInTheDocument();
    await userEvent.type(note, "Freela");
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));

    expect(await sent("POST")).toEqual({
      date: "2026-11-04",
      amount: "1250.00",
      kind: "income",
      category_id: EXTRA.id,
      note: "Freela",
    });
  });

  it("preselects each tab's last category used on a create, Entrada and Conta keeping their own", async () => {
    localStorage.setItem("soldi:last-category:income", EXTRA.id);
    localStorage.setItem("soldi:last-category:bill", LUZ.id);
    const { sent } = setup();

    await userEvent.click(await screen.findByRole("radio", { name: "Mercado" }));
    await userEvent.type(screen.getByLabelText(/^Valor d/), "1000");
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));
    expect(await sent("POST")).toMatchObject({ category_id: MERCADO.id });
    cleanup();
    setup();

    expect(await screen.findByRole("radio", { name: "Mercado" })).toHaveAttribute("aria-checked", "true");
    await userEvent.click(screen.getByRole("radio", { name: "Entrada" }));
    expect(await screen.findByRole("radio", { name: "Extra" })).toHaveAttribute("aria-checked", "true");
    await userEvent.click(screen.getByRole("radio", { name: "Conta" }));
    expect(await screen.findByRole("radio", { name: "Luz" })).toHaveAttribute("aria-checked", "true");
  });

  it("falls back to the first category when the last one used is gone", async () => {
    localStorage.setItem("soldi:last-category:daily", "c1000000-0000-4000-8000-000000000099");
    setup();

    expect(await screen.findByRole("radio", { name: "Comida fora" })).toHaveAttribute("aria-checked", "true");
  });

  it("scrolls the Recorrente block into view on the next frame, instantly under reduced motion", async () => {
    const scroll = vi.spyOn(Element.prototype, "scrollIntoView");
    setup();

    await userEvent.click(await screen.findByRole("switch", { name: "Recorrente" }));
    await waitFor(() => expect(scroll).toHaveBeenCalledWith({ block: "nearest", behavior: "smooth" }));
    expect(scroll.mock.contexts.at(-1)).toContainElement(screen.getByLabelText("Frequência"));

    const base = window.matchMedia("");
    vi.spyOn(window, "matchMedia").mockImplementation((query: string) => ({
      ...base,
      media: query,
      matches: query === "(prefers-reduced-motion: reduce)",
    }));
    await userEvent.click(screen.getByRole("switch", { name: "Recorrente" }));
    await userEvent.click(screen.getByRole("switch", { name: "Recorrente" }));
    await waitFor(() => expect(scroll).toHaveBeenLastCalledWith({ block: "nearest", behavior: "auto" }));
  });

  it("SOL-287: Guardar em a cofrinho asks no category and no type, and saves the Saída in it", async () => {
    const { sent } = setup(
      { initialKind: "bill", initialCategory: RESERVA, cofrinho: "Reserva" },
      { "GET /api/categories": { status: 200, body: WITH_COFRINHOS } },
    );

    const sheet = await screen.findByRole("dialog", { name: "Guardar em Reserva" });
    expect(await within(sheet).findByRole("switch", { name: "Parcelado" })).toBeInTheDocument();
    expect(within(sheet).getByRole("textbox", { name: "Observação" })).toBeInTheDocument();
    expect(within(sheet).getByText("Quando foi?")).toBeInTheDocument();
    expect(within(sheet).queryByText("Categoria")).not.toBeInTheDocument();
    expect(within(sheet).queryByRole("radio", { name: /^(Entrada|Conta|Diário|Economia)/ })).not.toBeInTheDocument();
    await userEvent.keyboard("200,00");
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));

    expect(await sent("POST")).toMatchObject({ amount: "200.00", kind: "bill", category_id: RESERVA.id });
    expect(await screen.findByText("Lançado")).toBeInTheDocument();
    expect(localStorage.getItem("soldi:last-category:bill")).toBeNull();
  });

  it("names the amount of money taken back from a cofrinho, never an entrada (SOL-286)", async () => {
    setup({
      transaction: {
        id: "t1000000-0000-4000-8000-0000000000e2",
        date: "2026-11-05",
        amount: "50.00",
        kind: "income",
        category: VIAGEM,
        cofrinho_id: VIAGEM.id,
        note: null,
      },
    });

    expect(await screen.findByLabelText("Valor resgatado")).toHaveValue("50,00");
    expect(screen.queryByLabelText("Valor da entrada")).not.toBeInTheDocument();
  });

  describe("editing a cofrinho deposit (SOL-287)", () => {
    const DEPOSIT: Schemas["Transaction"] = {
      id: "t1000000-0000-4000-8000-0000000000e1",
      date: "2026-11-05",
      amount: "50.00",
      kind: "bill",
      category: VIAGEM,
      note: null,
    };
    const edit = () =>
      setup(
        { transaction: DEPOSIT },
        {
          "GET /api/categories": { status: 200, body: WITH_COFRINHOS },
          [`PATCH /api/transactions/${DEPOSIT.id}`]: { status: 200, body: DEPOSIT },
        },
      );

    it("names the amount as money put away", async () => {
      edit();

      expect(await screen.findByLabelText("Valor guardado")).toHaveValue("50,00");
    });

    it("moves it to another cofrinho through chips labelled Cofrinho ou categoria", async () => {
      const { sent } = edit();

      expect(await screen.findByRole("radiogroup", { name: "Cofrinho ou categoria" })).toBeInTheDocument();
      expect(screen.queryByText("Categoria")).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole("radio", { name: "Economia › Reserva" }));
      await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));

      expect(await sent("PATCH")).toMatchObject({ category_id: RESERVA.id });
    });

    it("asks for a cofrinho when a change of type and back dropped it", async () => {
      const { requests } = edit();
      await screen.findByRole("radiogroup", { name: "Cofrinho ou categoria" });

      await userEvent.click(screen.getByRole("radio", { name: "Diário" }));
      expect(await screen.findByRole("radiogroup", { name: "Categoria" })).toBeInTheDocument();
      await userEvent.click(screen.getByRole("radio", { name: "Conta" }));
      await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));

      expect(await screen.findByText("Escolha um cofrinho ou categoria")).toBeInTheDocument();
      expect(requests.some(({ method }) => method === "PATCH")).toBe(false);
    });
  });

  describe("a cofrinho deposit like one already made today (SOL-198)", () => {
    const EARLIER: Schemas["Transaction"] = {
      id: "t1000000-0000-4000-8000-0000000000d1",
      date: "2026-11-05",
      amount: "50.00",
      kind: "bill",
      category: VIAGEM,
      note: null,
    };
    const CREATED = { ...EARLIER, id: "t1000000-0000-4000-8000-0000000000d2" };

    const deposit = async (month: Schemas["Transaction"][], deleteReply = { status: 204 }) => {
      const result = setup(
        { initialKind: "bill", initialCategory: VIAGEM },
        {
          "GET /api/categories": { status: 200, body: WITH_COFRINHOS },
          "GET /api/transactions": { status: 200, body: month },
          "POST /api/transactions": { status: 201, body: CREATED },
          [`DELETE /api/transactions/${CREATED.id}`]: deleteReply,
        },
      );
      expect(await screen.findByRole("radio", { name: "Economia › Viagem" })).toHaveAttribute("aria-checked", "true");
      await waitFor(() =>
        expect(result.requests.some((request) => request.url.includes("/api/transactions"))).toBe(true),
      );
      await userEvent.keyboard("50,00");
      await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));
      return result;
    };

    it("says so for Reserva Livre too, by the name the screen uses", async () => {
      const economia = WITH_COFRINHOS.find(({ is_savings, kind }) => is_savings && kind === "bill");
      if (!economia) throw new Error("Economia is missing");
      const earlier = { ...EARLIER, category: economia };
      const { requests } = setup(
        { initialKind: "bill", initialCategory: economia, cofrinho: "Reserva Livre" },
        {
          "GET /api/categories": { status: 200, body: WITH_COFRINHOS },
          "GET /api/transactions": { status: 200, body: [earlier] },
          "POST /api/transactions": { status: 201, body: { ...CREATED, category: economia } },
        },
      );
      await waitFor(() => expect(requests.some(({ url }) => url.includes("/api/transactions"))).toBe(true));
      await userEvent.keyboard("50,00");
      await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));

      expect(await screen.findByText("Guardado de novo: R$ 50,00 em Reserva Livre hoje.")).toBeInTheDocument();
    });

    it("says it was saved again and Desfazer deletes the new entry", async () => {
      const { requests } = await deposit([EARLIER]);

      expect(await screen.findByText("Guardado de novo: R$ 50,00 em Viagem hoje.")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Desfazer" }));

      await waitFor(() =>
        expect(
          requests.some(
            (request) => request.method === "DELETE" && request.url.endsWith(`/api/transactions/${CREATED.id}`),
          ),
        ).toBe(true),
      );
      expect(await screen.findByText("Depósito desfeito")).toBeInTheDocument();
    });

    it("asks to delete from the list when Desfazer fails", async () => {
      await deposit([EARLIER], { status: 500 });

      fireEvent.click(await screen.findByRole("button", { name: "Desfazer" }));

      expect(await screen.findByText("Não foi possível desfazer. Exclua pela lista.")).toBeInTheDocument();
    });

    it("says Lançado with no Desfazer for the first deposit", async () => {
      await deposit([{ ...EARLIER, amount: "50.01" }]);

      expect(await screen.findByText("Lançado")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Desfazer" })).not.toBeInTheDocument();
    });
  });

  it("takes any date from the date input", async () => {
    const { sent } = setup();

    await userEvent.type(await screen.findByLabelText(/^Valor d/), "10");
    await pickDate("Outra data", "2026-10-28");
    await waitFor(() => expect(screen.getByRole("button", { name: "Outra data, 28/10/2026" })).toHaveFocus());
    expect(screen.getByRole("button", { name: "Hoje" })).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));

    expect(await sent("POST")).toMatchObject({ date: "2026-10-28" });
  });

  it("offers no day before the opening date: Ontem leaves and the calendar disables it", async () => {
    setup({}, { "GET /api/settings": { status: 200, body: { ...SETTINGS, opening_date: "2026-11-05" } } });

    const dialog = await screen.findByRole("dialog", { name: "Lançar" });
    await waitFor(() => expect(within(dialog).queryByRole("button", { name: "Ontem" })).not.toBeInTheDocument());
    expect(within(dialog).getByRole("button", { name: "Hoje" })).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Outra data" }));

    expect(await screen.findByRole("button", { name: "quarta-feira, 4 de novembro de 2026" })).toBeDisabled();
  });

  it("asks for an amount and a category inline, without calling the API", async () => {
    const { requests } = setup({}, { "GET /api/categories": { status: 200, body: [SALARIO] } });

    await userEvent.click(await screen.findByRole("button", { name: "Salvar Lançamento" }));
    expect(await screen.findByText("Informe um valor")).toBeInTheDocument();
    const row = screen.getByRole("radiogroup", { name: "Categoria" });
    expect(row).toHaveAttribute("aria-invalid", "true");
    expect(row).toHaveAccessibleDescription("Escolha uma categoria");

    await userEvent.type(screen.getByLabelText(/^Valor d/), "0");
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));
    expect(screen.getByText("Informe um valor")).toBeInTheDocument();
    expect(requests.filter((request) => request.method === "POST")).toHaveLength(0);
  });

  it("edits a transaction with its values filled in and sends the patch", async () => {
    const { onOpenChange, sent } = setup({ transaction: MERCADO_ROW });

    expect(await screen.findByRole("dialog", { name: "Editar lançamento" })).toBeInTheDocument();
    const amount = screen.getByLabelText(/^Valor d/);
    expect(amount).toHaveValue("184,31");
    expect(screen.getByLabelText("Observação")).toHaveValue("Compras da semana");
    expect(await screen.findByRole("radio", { name: "Mercado" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("button", { name: "Hoje" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.clear(amount);
    await userEvent.type(amount, "20000");
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));

    expect(await sent("PATCH")).toEqual({
      date: "2026-11-05",
      amount: "200.00",
      kind: "daily",
      category_id: MERCADO_ROW.category.id,
      note: "Compras da semana",
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(await screen.findByText("Lançamento atualizado")).toBeInTheDocument();
  });

  describe("on a credit card (D28)", () => {
    const PORTO: Schemas["Bill"] = {
      id: "b1000000-0000-4000-8000-000000000009",
      category_id: BILL_ALUGUEL.category_id,
      name: "Porto",
      amount: null,
      closing_day: 3,
      due_day: 10,
      active: true,
      variable: false,
    };
    const withCard = { "GET /api/bills": { status: 200, body: [BILL_ALUGUEL, PORTO] } };
    const NO_CARD = { "GET /api/bills": { status: 200, body: [BILL_ALUGUEL] } };
    const LINK = "Pagou no cartão? Cadastrar cartão";
    const HINT = "Sai do saldo só no dia da fatura.";
    const payWith = () => screen.findByRole("group", { name: "Pagar com" });
    const chipNamed = (name: string) => screen.findByRole("button", { name });
    const save = () => userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));
    const spendOn = async (name: string, amount = "2000") => {
      await userEvent.click(await chipNamed(name));
      await userEvent.type(screen.getByLabelText(/^Valor d/), amount);
      await save();
    };
    const fatura = (total: string, paid = "0.00") => ({ status: 200, body: { month: "2026-12", total, paid } });
    const monthOf = (due_date: string, row: Partial<Schemas["BillOfMonth"]> = {}) => ({
      [`GET /api/months/${due_date.slice(0, 7)}`]: {
        status: 200,
        body: {
          month: due_date.slice(0, 7),
          bills_of_month: [{ bill_id: PORTO.id, due_date, is_card: true, paid: false, skipped: false, ...row }],
        },
      },
    });

    it("asks Pagar com on Diário with Saldo first and chosen, and posts the card", async () => {
      const { sent } = setup({}, withCard);

      const chips = within(await payWith()).getAllByRole("button");
      expect(chips).toHaveLength(2);
      expect(chips[0]).toHaveAccessibleName("Saldo");
      expect(chips[1]).toHaveAccessibleName("Porto");
      expect(chips[0].querySelector("[class*=bg-bank]")).toBeNull();
      expect(chips[1].querySelector(".bg-bank-porto")).not.toBeNull();
      expect(chips[0]).toHaveAttribute("aria-pressed", "true");
      expect(chips[1]).toHaveAttribute("aria-pressed", "false");
      for (const option of chips) expect(option).toHaveClass("min-h-11");
      expect(screen.queryByText(HINT)).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: LINK })).not.toBeInTheDocument();

      await userEvent.click(chips[1]);
      expect(chips[1]).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByText(HINT)).toBeInTheDocument();
      await userEvent.type(screen.getByLabelText(/^Valor d/), "3590");
      await save();

      expect(await sent("POST")).toMatchObject({ kind: "daily", amount: "35.90", card_id: PORTO.id });
    });

    it("posts no card and says Lançado on Saldo", async () => {
      const { sent } = setup({}, withCard);

      await spendOn("Saldo");

      expect(await sent("POST")).not.toHaveProperty("card_id");
      expect(await screen.findByText("Lançado")).toBeInTheDocument();
    });

    it("opens the new card from the link, keeps the draft and selects the card created", async () => {
      const bills = { status: 200, body: [BILL_ALUGUEL] };
      const cardSheet: NonNullable<SheetProps["billSheet"]> = ({ card, onCardCreated, onOpenChange }) =>
        card && (
          <button
            type="button"
            onClick={() => {
              onCardCreated?.(PORTO);
              onOpenChange(false);
            }}
          >
            Criar cartão
          </button>
        );
      const { client, sent } = setup({ billSheet: cardSheet }, { "GET /api/bills": bills });

      await userEvent.click(await screen.findByRole("radio", { name: "Mercado" }));
      await userEvent.type(screen.getByLabelText(/^Valor d/), "2000");
      await userEvent.click(screen.getByRole("button", { name: "Ontem" }));
      await userEvent.type(screen.getByLabelText("Observação"), "Lanche");
      await userEvent.click(await chipNamed(LINK));
      bills.body = [BILL_ALUGUEL, PORTO];
      await client.invalidateQueries({ queryKey: ["bills"] });
      await userEvent.click(screen.getByRole("button", { name: "Criar cartão" }));

      expect(screen.queryByRole("button", { name: "Criar cartão" })).not.toBeInTheDocument();
      expect(await chipNamed("Porto")).toHaveAttribute("aria-pressed", "true");
      await save();
      expect(await sent("POST")).toEqual({
        date: "2026-11-04",
        amount: "20.00",
        kind: "daily",
        category_id: MERCADO.id,
        note: "Lanche",
        card_id: PORTO.id,
      });
    });

    it.each(["Entrada", "Conta"])("shows neither the chips nor the link on %s", async (kind) => {
      setup({ billSheet }, NO_CARD);
      expect(await chipNamed(LINK)).toBeInTheDocument();
      await userEvent.click(screen.getByRole("radio", { name: kind }));
      expect(screen.queryByRole("button", { name: LINK })).not.toBeInTheDocument();
      cleanup();

      setup({ billSheet }, withCard);
      await payWith();
      await userEvent.click(screen.getByRole("radio", { name: kind }));
      expect(screen.queryByRole("group", { name: "Pagar com" })).not.toBeInTheDocument();
    });

    it("offers no new card while the cards load or after they fail", async () => {
      const { client } = setup({ billSheet }, { "GET /api/bills": { status: 500, body: problem(500, "Erro.") } });

      expect(screen.queryByRole("button", { name: LINK })).not.toBeInTheDocument();
      await waitFor(() => expect(client.getQueryState(["bills", false])?.status).toBe("error"));
      expect(await screen.findByRole("radio", { name: "Comida fora" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: LINK })).not.toBeInTheDocument();
    });

    it("drops the card when the kind leaves Diário", async () => {
      const { sent } = setup({}, withCard);

      await userEvent.click(await chipNamed("Porto"));
      await userEvent.click(screen.getByRole("radio", { name: "Conta" }));
      await userEvent.click(screen.getByRole("radio", { name: "Diário" }));
      expect(await chipNamed("Saldo")).toHaveAttribute("aria-pressed", "true");
      await userEvent.click(screen.getByRole("radio", { name: "Conta" }));
      await userEvent.click(screen.getByLabelText(/^Valor d/));
      await userEvent.keyboard("10");
      await save();

      expect(await sent("POST")).not.toHaveProperty("card_id");
    });

    it("keeps the card on every member of a counted Recorrente, and its toast", async () => {
      const { sent } = setup({}, withCard);

      await userEvent.click(await chipNamed("Porto"));
      await userEvent.click(screen.getByRole("switch", { name: "Recorrente" }));
      await userEvent.click(screen.getByRole("radio", { name: "3" }));
      await userEvent.click(screen.getByLabelText(/^Valor d/));
      await userEvent.keyboard("90");
      await save();

      expect(await sent("POST")).toMatchObject({ repeat_months: 3, repeat_every: "month", card_id: PORTO.id });
      expect(await screen.findByText("3 lançamentos criados")).toBeInTheDocument();
    });

    it("sends Sempre on a card spend as an open series on the card, and says Lançado", async () => {
      const { sent } = setup({}, withCard);

      await userEvent.click(await chipNamed("Porto"));
      await userEvent.click(screen.getByRole("switch", { name: "Recorrente" }));
      expect(screen.getByRole("radio", { name: "Sempre" })).toBeChecked();
      await userEvent.click(screen.getByLabelText(/^Valor d/));
      await userEvent.keyboard("2190");
      await save();

      const body = await sent("POST");
      expect(body).toMatchObject({ amount: "21.90", open_ended: true, repeat_every: "month", card_id: PORTO.id });
      expect(body).not.toHaveProperty("repeat_months");
      expect(await screen.findByText("Lançado")).toBeInTheDocument();
    });

    it("preselects the card when editing and Saldo takes it off", async () => {
      const { sent } = setup({ transaction: { ...MERCADO_ROW, card_id: PORTO.id } }, withCard);

      expect(await chipNamed("Porto")).toHaveAttribute("aria-pressed", "true");
      await userEvent.click(await chipNamed("Saldo"));
      await save();

      expect(await sent("PATCH")).toMatchObject({ card_id: null });
      expect(await screen.findByText("Lançamento atualizado")).toBeInTheDocument();
    });

    it("keeps and shows an archived card when editing, even after Saldo is tried", async () => {
      const { sent } = setup({ transaction: { ...MERCADO_ROW, card_id: PORTO.id }, billSheet }, NO_CARD);

      const archived = await chipNamed("Cartão");
      expect(archived).toHaveAttribute("aria-pressed", "true");
      expect(screen.queryByRole("button", { name: LINK })).not.toBeInTheDocument();
      await userEvent.click(await chipNamed("Saldo"));
      await userEvent.click(archived);
      await save();

      expect(await sent("PATCH")).not.toHaveProperty("card_id");
    });

    it("says which fatura the purchase joined, with the total read after the save", async () => {
      const route = `GET /api/months/2026-12/faturas/${PORTO.id}`;
      const { client, requests } = setup({}, { ...withCard, ...monthOf("2026-12-10"), [route]: fatura("240.00") });
      client.setQueryData(["month", "2026-12", "fatura", PORTO.id], { month: "2026-12", total: "220.00" });

      await spendOn("Porto");

      expect(
        await screen.findByText("Anotado no Porto. Fatura de dezembro: R$ 240,00. Sai do saldo dia 10/12."),
      ).toBeInTheDocument();
      expect(screen.queryByText("Lançado")).not.toBeInTheDocument();
      const order = requests.map(({ method, url }) => `${method} ${new URL(url).pathname}`);
      expect(order.indexOf(route)).toBeGreaterThan(order.indexOf("POST /api/transactions"));
    });

    it("reads the fatura and the month again instead of joining reads that began before the save", async () => {
      const route = `GET /api/months/2026-12/faturas/${PORTO.id}`;
      const { client } = setup({}, { ...withCard, ...monthOf("2026-12-10"), [route]: fatura("240.00") });
      const neverAnswers = () => new Promise<never>(() => undefined);
      for (const queryKey of [
        ["month", "2026-12", "fatura", PORTO.id],
        ["month", "2026-12"],
      ])
        void client.fetchQuery({ queryKey, queryFn: neverAnswers }).catch(() => undefined);

      await spendOn("Porto");

      expect(
        await screen.findByText("Anotado no Porto. Fatura de dezembro: R$ 240,00. Sai do saldo dia 10/12."),
      ).toBeInTheDocument();
    });

    it("leaves the total out when the fatura fails", async () => {
      setup({}, { ...withCard, ...monthOf("2026-12-10") });

      await spendOn("Porto");

      expect(await screen.findByText("Anotado no Porto. Sai do saldo dia 10/12.")).toBeInTheDocument();
      expect(screen.queryByText("Não foi possível salvar o lançamento.")).not.toBeInTheDocument();
    });

    it.each([
      ["0.00", "Anotado no Porto. Fatura de dezembro: R$ 240,00."],
      ["240.00", "Fatura de dezembro passou para R$ 240,00"],
    ])("confirms without the day when the month takes over 2 seconds, %s paid", async (paid, said) => {
      const route = `GET /api/months/2026-12/faturas/${PORTO.id}`;
      setup({}, { ...withCard, [route]: fatura("240.00", paid) });
      const reply = globalThis.fetch;
      vi.stubGlobal("fetch", (request: Request) =>
        request.url.endsWith("/months/2026-12") ? new Promise(() => undefined) : reply(request),
      );

      await spendOn("Porto");

      expect(await screen.findByText(said, {}, { timeout: 3000 })).toBeInTheDocument();
    });

    it.each([
      ["part paid", monthOf("2026-12-10", { paid: true, payment_date: "2026-12-01" }), "200.00"],
      ["part marked ahead", monthOf("2026-12-10", { paid: true, payment_date: "2026-12-08" }), "200.00"],
      ["out of the month", monthOf("2026-12-10", { skipped: true }), "0.00"],
      ["in a month that fails", {}, "0.00"],
    ])("names no day for a fatura %s", async (_case, december, paid) => {
      const route = `GET /api/months/2026-12/faturas/${PORTO.id}`;
      setup({}, { ...withCard, ...december, [route]: fatura("240.00", paid) });

      await spendOn("Porto");

      expect(await screen.findByText("Anotado no Porto. Fatura de dezembro: R$ 240,00.")).toBeInTheDocument();
    });

    it.each([
      ["the day before closing", "2026-12-02", 3, 10, "2026-12", "dezembro", "10/12"],
      ["on the closing day, into the next year", "2026-12-03", 3, 10, "2027-01", "janeiro", "10/01"],
      ["closing on the 31st, on a short month's last day", "2026-11-30", 31, 10, "2027-01", "janeiro", "10/01"],
      ["due before it closes", "2026-11-05", 25, 5, "2026-12", "dezembro", "05/12"],
    ])("names the fatura of a purchase %s", async (_case, today, closing_day, due_day, month, name, day) => {
      vi.setSystemTime(new Date(`${today}T12:00:00`));
      setup(
        {},
        {
          "GET /api/bills": { status: 200, body: [{ ...PORTO, closing_day, due_day }] },
          ...monthOf(`${month}-${day.slice(0, 2)}`),
          [`GET /api/months/${month}/faturas/${PORTO.id}`]: fatura("20.00"),
        },
      );

      await spendOn("Porto");

      expect(
        await screen.findByText(`Anotado no Porto. Fatura de ${name}: R$ 20,00. Sai do saldo dia ${day}.`),
      ).toBeInTheDocument();
    });

    describe("in a fatura that already settled (SOL-295)", () => {
      const settled = (month: string, total: string, paid = total) => ({
        [`GET /api/months/${month}/faturas/${PORTO.id}`]: { status: 200, body: { month, total, paid } },
      });
      const faturaReads = (requests: Request[]) => requests.filter(({ url }) => url.includes("/faturas/"));
      const PURCHASE = { ...MERCADO_ROW, card_id: PORTO.id, date: "2026-11-02" };
      const saveEdit = async (saved: Partial<typeof PURCHASE>, replies = {}) => {
        const result = setup(
          { transaction: PURCHASE },
          {
            ...withCard,
            [`PATCH /api/transactions/${PURCHASE.id}`]: { status: 200, body: { ...PURCHASE, ...saved } },
            ...replies,
          },
        );
        await chipNamed("Porto");
        await save();
        return result;
      };

      it.each([
        ["on 1 January", "2027-01-01", "2026-12-02", "2026-12", "dezembro"],
        ["on 29 February, its due day", "2028-02-29", "2028-02-01", "2028-02", "fevereiro"],
      ])("says the fatura's new total for a purchase dated back, %s", async (_case, today, date, month, name) => {
        vi.setSystemTime(new Date(`${today}T12:00:00`));
        const card = month === "2028-02" ? { ...PORTO, due_day: 30 } : PORTO;
        setup({ initialDate: date }, { "GET /api/bills": { status: 200, body: [card] }, ...settled(month, "520.00") });
        await spendOn("Porto");

        expect(await screen.findByText(`Fatura de ${name} passou para R$ 520,00`)).toBeInTheDocument();
        expect(screen.queryByText(/^Anotado/)).not.toBeInTheDocument();
      });

      it("says it for a fatura paid in full before its day too", async () => {
        setup({}, { ...withCard, ...settled("2026-12", "520.00") });
        await spendOn("Porto");

        expect(await screen.findByText("Fatura de dezembro passou para R$ 520,00")).toBeInTheDocument();
      });

      it.each([
        ["2026-12-01", " Sai do saldo dia 01/12."],
        ["2026-11-02", ""],
      ])("says the day a fatura paid in full leaves only while it is ahead, %s", async (payment_date, when) => {
        const row = { bill_id: PORTO.id, due_date: "2026-12-10", is_card: true, paid: true, payment_date };
        const december = { status: 200, body: { month: "2026-12", bills_of_month: [row] } };
        const { client } = setup(
          {},
          { ...withCard, ...settled("2026-12", "520.00"), "GET /api/months/2026-12": december },
        );
        await spendOn("Porto");

        const total = "Fatura de dezembro passou para R$ 520,00";
        expect(await screen.findByText(when ? `${total}.${when}` : total)).toBeInTheDocument();
        expect(client.getQueryData(["month", "2026-12"])).toBeDefined();
        expect(document.querySelectorAll("[data-sonner-toast]")).toHaveLength(1);
      });

      it.each([
        ["part paid", settled("2026-11", "520.00", "300.00")],
        ["unread", {}],
      ])("only confirms the purchase when the fatura is %s", async (_case, replies) => {
        vi.setSystemTime(new Date(2026, 10, 20, 12));
        setup({ initialDate: "2026-11-02" }, { ...withCard, ...replies });
        await spendOn("Porto");

        expect(await screen.findByText("Anotado no Porto.")).toBeInTheDocument();
        expect(screen.queryByText("Não foi possível salvar o lançamento.")).not.toBeInTheDocument();
      });

      describe("edited", () => {
        beforeEach(() => {
          vi.setSystemTime(new Date(2026, 10, 20, 12));
        });

        it.each([
          ["520.00", "R$ 520,00"],
          ["0.00", "R$ 0,00"],
        ])("says the new total, %s", async (total, shown) => {
          await saveEdit({ amount: "10.00" }, settled("2026-11", total));

          expect(await screen.findByText(`Fatura de novembro passou para ${shown}`)).toBeInTheDocument();
          expect(screen.queryByText("Lançamento atualizado")).not.toBeInTheDocument();
        });

        it("says both totals when the purchase leaves one settled fatura for another", async () => {
          await saveEdit({ date: "2026-10-02" }, { ...settled("2026-11", "100.00"), ...settled("2026-10", "284.31") });

          expect(await screen.findByText("Fatura de novembro passou para R$ 100,00")).toBeInTheDocument();
          expect(await screen.findByText("Fatura de outubro passou para R$ 284,31")).toBeInTheDocument();
        });

        it("reads no fatura when only the note changed", async () => {
          const { requests } = await saveEdit({ note: "Feira" }, settled("2026-11", "520.00"));
          expect(await screen.findByText("Lançamento atualizado")).toBeInTheDocument();
          expect(faturaReads(requests)).toHaveLength(0);
        });

        it.each([
          ["part paid", settled("2026-11", "520.00", "300.00")],
          ["unread", {}],
        ])("keeps Lançamento atualizado when the fatura is %s", async (_case, replies) => {
          await saveEdit({ amount: "10.00" }, replies);

          expect(await screen.findByText("Lançamento atualizado")).toBeInTheDocument();
          expect(screen.queryByText("Não foi possível salvar o lançamento.")).not.toBeInTheDocument();
        });
      });
    });
  });

  it("tells when the server refuses", async () => {
    setup({}, { "POST /api/transactions": { status: 422, body: problem(422, "amount") } });

    await userEvent.type(await screen.findByLabelText(/^Valor d/), "5");
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));

    expect(await screen.findByText("Não foi possível salvar o lançamento.")).toBeInTheDocument();
  });

  it("creates a category from the picker, selects it and keeps the sheet open", async () => {
    const carro = { ...MERCADO, id: "c1000000-0000-4000-8000-000000000099", name: "Carro", icon: "car" };
    setup();

    await userEvent.click(await screen.findByRole("button", { name: "Ver todas" }));
    await userEvent.click(
      within(await screen.findByRole("dialog", { name: "Categoria" })).getByRole("button", { name: "Nova categoria" }),
    );
    const create = await screen.findByRole("dialog", { name: "Nova categoria" });
    const requests = stubApi({
      "GET /api/categories": { status: 200, body: [...CATEGORIES, carro] },
      "POST /api/categories": { status: 201, body: carro },
    });
    await userEvent.type(within(create).getByLabelText("Nome"), "Carro{Enter}");

    expect(await screen.findByRole("radio", { name: "Carro" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("dialog", { name: "Lançar" })).toBeInTheDocument();
    expect(requests.filter((request) => request.url.endsWith("/api/transactions"))).toHaveLength(0);
  });

  it("repeats a launch: Recorrente on preselects Sempre, a count changes the summary and the POST", async () => {
    const { sent } = setup();

    const repeat = await screen.findByRole("switch", { name: "Recorrente" });
    expect(repeat).not.toBeChecked();
    expect(screen.queryByRole("radio", { name: "Sempre" })).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/^Valor d/), "15000");
    await userEvent.click(repeat);

    const counts = screen.getByRole("radiogroup", { name: "Quantas vezes" });
    expect(
      within(counts)
        .getAllByRole("radio")
        .map((chip) => chip.textContent),
    ).toEqual(["Sempre", "2", "3", "6", "12", "Outro"]);
    expect(screen.getByText("Quantas vezes")).toBeVisible();
    expect(screen.getByRole("radio", { name: "Sempre" })).toBeChecked();
    expect(screen.getByText("Repete todo dia 5, sem data para parar.")).toBeInTheDocument();
    expect(screen.queryByText("Em meses mais curtos, cai no último dia.")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "3" }));
    expect(screen.getByText("3× de R$ 150,00 · repete todo dia 5 até jan 2027")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));

    const body = await sent("POST");
    expect(body).toMatchObject({ amount: "150.00", repeat_months: 3, repeat_every: "month" });
    expect(body).not.toHaveProperty("open_ended");
    expect(await screen.findByText("3 lançamentos criados")).toBeInTheDocument();
  });

  it("sends Sempre on an Entrada as an open series, with no Começa na parcela", async () => {
    const { sent } = setup({ initialKind: "income" });

    await userEvent.type(await screen.findByLabelText(/^Valor d/), "500000");
    await userEvent.click(screen.getByRole("switch", { name: "Recorrente" }));
    expect(screen.queryByRole("button", { name: "Já começou em outra parcela?" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "6" }));
    expect(screen.queryByRole("button", { name: "Já começou em outra parcela?" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "Sempre" }));
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));

    const body = await sent("POST");
    expect(body).toMatchObject({ kind: "income", amount: "5000.00", open_ended: true, repeat_every: "month" });
    expect(body).not.toHaveProperty("repeat_months");
    expect(await screen.findByText("Lançado")).toBeInTheDocument();
  });

  it("offers Conta fixa and Parcelado on a Conta, exclusive, with no Recorrente nor Criar como Conta Fixa link", async () => {
    setup({ initialKind: "bill", billSheet });

    const fixed = await screen.findByRole("switch", { name: "Conta fixa" });
    const parcelado = screen.getByRole("switch", { name: "Parcelado" });
    expect(screen.queryByRole("switch", { name: "Recorrente" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Criar como Conta Fixa" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Prefere transformar/)).not.toBeInTheDocument();
    for (const row of [fixed, parcelado]) expect(row.closest("label")).toHaveClass("min-h-11", "bg-muted");

    await userEvent.click(fixed);
    expect(fixed).toBeChecked();
    expect(screen.getByText("Todo mês, sem fim. Ao salvar, abre o cadastro da conta fixa.")).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Mensal" })).not.toBeInTheDocument();
    expect(screen.queryByRole("radiogroup", { name: "Quantas parcelas" })).not.toBeInTheDocument();

    await userEvent.click(parcelado);
    expect(parcelado).toBeChecked();
    expect(fixed).not.toBeChecked();
    expect(screen.queryByText(/Todo mês, sem fim/)).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Mensal" })).toBeChecked();
    expect(screen.getByText("Quantas parcelas")).toBeVisible();
    expect(screen.queryByText("Quantas vezes")).not.toBeInTheDocument();
    const counts = screen.getByRole("radiogroup", { name: "Quantas parcelas" });
    const chips = within(counts).getAllByRole("radio");
    expect(chips.map((chip) => chip.textContent)).toEqual(["2", "3", "6", "12", "Outro"]);
    for (const chip of chips) expect(chip).not.toBeChecked();

    await userEvent.click(fixed);
    expect(parcelado).not.toBeChecked();
    await userEvent.click(screen.getByRole("radio", { name: "Diário" }));
    expect(screen.getByRole("switch", { name: "Recorrente" })).not.toBeChecked();
    expect(screen.queryByRole("radiogroup", { name: "Quantas vezes" })).not.toBeInTheDocument();
  });

  it("asks how many parcelas before saving a Parcelado Conta, weekly included, with only Parcelado without a bill sheet", async () => {
    const { requests, sent } = setup({ initialKind: "bill" });

    await userEvent.type(await screen.findByLabelText(/^Valor d/), "9000");
    expect(screen.queryByRole("switch", { name: "Conta fixa" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("switch", { name: "Parcelado" }));
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));
    expect(requests.filter((request) => request.method === "POST")).toHaveLength(0);
    expect(screen.getByRole("alert")).toHaveTextContent("Escolha quantas parcelas.");

    await userEvent.click(screen.getByRole("radio", { name: "Semanal" }));
    await userEvent.click(screen.getByRole("radio", { name: "3" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByText("3× de R$ 90,00 · repete toda semana até 19 nov 2026")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));

    expect(await sent("POST")).toMatchObject({ kind: "bill", repeat_months: 3, repeat_every: "week" });
    expect(await screen.findByText("3 lançamentos criados")).toBeInTheDocument();
  });

  it("turns Salvar on a Conta fixa into the conta fixa, from the plain entry", async () => {
    const { requests } = setup(
      { initialKind: "bill", billSheet },
      {
        "POST /api/transactions": { status: 201, body: ALUGUEL_ROW },
        "POST /api/bills": { status: 201, body: BILL_ALUGUEL },
      },
    );

    await userEvent.type(await screen.findByLabelText(/^Valor d/), "9000");
    await userEvent.click(screen.getByRole("switch", { name: "Conta fixa" }));
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));
    await userEvent.click(screen.getByRole("button", { name: "Criar conta" }));

    expect(await screen.findByText("Conta fixa criada")).toBeInTheDocument();
    const post = requests.find((request) => request.url.endsWith("/api/transactions"));
    const body = await post?.json();
    expect(body).toMatchObject({ kind: "bill", amount: "90.00" });
    expect(body).not.toHaveProperty("open_ended");
    expect(body).not.toHaveProperty("repeat_every");
  });

  describe("monthly Parcelado on a Conta becomes a conta parcelada (SOL-162)", () => {
    const REPLIES = {
      "POST /api/transactions": { status: 201, body: ALUGUEL_ROW },
      [`PATCH /api/transactions/${ALUGUEL_ROW.id}`]: { status: 200, body: ALUGUEL_ROW },
      "POST /api/bills": { status: 201, body: BILL_ALUGUEL },
    };
    const REPEAT_KEYS = ["repeat_months", "repeat_every", "open_ended", "installments", "first_installment"];
    const CAPTION = /^Vira uma conta parcelada/;

    const fill = async (count: string) => {
      await userEvent.type(await screen.findByLabelText(/^Valor d/), "10000");
      await userEvent.type(screen.getByLabelText("Observação"), "Geladeira");
      await userEvent.click(screen.getByRole("switch", { name: "Parcelado" }));
      await userEvent.click(screen.getByRole("radio", { name: count }));
    };
    const salvar = () => userEvent.click(screen.getByRole("button", { name: /^Salvar Lançamento/ }));
    const writes = (requests: Request[]) => requests.filter((request) => request.method !== "GET");
    const billsCalls = (requests: Request[]) =>
      requests.filter((request) => request.method === "POST" && request.url.includes("/api/bills"));
    const plan = (installments: number, lastMonth: string, dueDay = 5) => ({
      name: "Geladeira",
      amount: "100.00",
      due_day: dueDay,
      category_id: ALUGUEL.id,
      installments,
      last_month: lastMonth,
    });

    it("A1: posts the plain entry, then the parcelada linked to it, with no second sheet", async () => {
      const { requests, onOpenChange } = setup({ initialKind: "bill", billSheet }, REPLIES);

      await fill("3");
      expect(
        screen.getByText(
          "Vira uma conta parcelada: este lançamento paga a parcela 1 e as próximas ficam em Contas a pagar até jan/27.",
        ),
      ).toBeInTheDocument();
      await salvar();

      expect(await screen.findByText("Conta parcelada criada")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Criar conta" })).not.toBeInTheDocument();
      expect(onOpenChange).toHaveBeenCalledWith(false);
      const sent = writes(requests);
      expect(sent.map((request) => new URL(request.url).pathname)).toEqual(["/api/transactions", "/api/bills"]);
      expect(await sent[0].json()).toEqual({
        date: "2026-11-05",
        amount: "100.00",
        kind: "bill",
        category_id: ALUGUEL.id,
        note: "Geladeira",
      });
      expect(new URL(sent[1].url).searchParams.get("transaction_id")).toBe(ALUGUEL_ROW.id);
      expect(await sent[1].json()).toEqual(plan(3, "2027-01-01"));
    });

    it("A2: Começa na parcela 4 of 6 keeps the typed parcela and ends the plan 3 months on", async () => {
      const { requests } = setup({ initialKind: "bill" }, REPLIES);

      await fill("6");
      await userEvent.click(screen.getByRole("button", { name: "Já começou em outra parcela?" }));
      const first = screen.getByLabelText("Começa na parcela");
      await userEvent.clear(first);
      await userEvent.type(first, "4");
      expect(screen.getByText("3× de R$ 100,00 · repete todo dia 5 até jan 2027")).toBeInTheDocument();
      expect(screen.getByText(CAPTION)).toHaveTextContent("paga a parcela 4 e as próximas");
      await salvar();

      expect(await screen.findByText("Conta parcelada criada")).toBeInTheDocument();
      const [entry, bill] = writes(requests);
      const body = await entry.json();
      expect(body).toMatchObject({ amount: "100.00" });
      for (const key of REPEAT_KEYS) expect(body).not.toHaveProperty(key);
      expect(await bill.json()).toEqual(plan(6, "2027-01-01"));
    });

    it("A3: the last parcela ends the plan this month", async () => {
      const { requests } = setup({ initialKind: "bill" }, REPLIES);

      await fill("3");
      await userEvent.click(screen.getByRole("button", { name: "Já começou em outra parcela?" }));
      const first = screen.getByLabelText("Começa na parcela");
      await userEvent.clear(first);
      await userEvent.type(first, "3");
      expect(screen.getByText("Vira uma conta parcelada: este lançamento paga a última parcela.")).toBeInTheDocument();
      await salvar();

      await waitFor(() => expect(billsCalls(requests)).toHaveLength(1));
      expect(await billsCalls(requests)[0].json()).toEqual(plan(3, "2026-11-01"));
    });

    it("A4: an entry next month owes from its day, its plan counted from that month", async () => {
      const { requests } = setup({ initialKind: "bill" }, REPLIES);

      await fill("3");
      await pickDate("Outra data", "2026-12-10");
      expect(screen.getByText(CAPTION)).toHaveTextContent("até fev/27.");
      await salvar();

      await waitFor(() => expect(billsCalls(requests)).toHaveLength(1));
      expect(await billsCalls(requests)[0].json()).toEqual(plan(3, "2027-02-01", 10));
    });

    it.each([
      ["Semanal", "2026-11-05", "week"],
      ["Anual", "2026-11-05", "year"],
      ["Mensal", "2026-10-05", "month"],
      ["Mensal", "2027-01-05", "month"],
    ])("A5: %s on %s stays a series", async (frequency, date, every) => {
      const { requests, sent } = setup({ initialKind: "bill" }, REPLIES);

      await fill("3");
      await userEvent.click(screen.getByRole("radio", { name: frequency }));
      if (date !== "2026-11-05") await pickDate("Outra data", date);
      expect(screen.queryByText(CAPTION)).not.toBeInTheDocument();
      await salvar();

      expect(await sent("POST")).toMatchObject({ kind: "bill", repeat_months: 3, repeat_every: every });
      expect(await screen.findByText("3 lançamentos criados")).toBeInTheDocument();
      expect(billsCalls(requests)).toHaveLength(0);
    });

    it("A6: reads Valor da parcela while Parcelado is on, whatever the frequency", async () => {
      setup({ initialKind: "bill", billSheet });

      expect(await screen.findByLabelText("Valor do gasto")).toBeInTheDocument();
      await userEvent.click(screen.getByRole("switch", { name: "Parcelado" }));
      expect(screen.getByLabelText("Valor da parcela")).toBeInTheDocument();
      await userEvent.click(screen.getByRole("radio", { name: "Semanal" }));
      expect(screen.getByLabelText("Valor da parcela")).toBeInTheDocument();
      await userEvent.click(screen.getByRole("switch", { name: "Conta fixa" }));
      expect(screen.getByLabelText("Valor do gasto")).toBeInTheDocument();
    });

    it("A7: Editar on a standalone Conta patches the edits first, then links the parcelada to it", async () => {
      const { requests } = setup({ transaction: ALUGUEL_ROW, billSheet }, REPLIES);

      await userEvent.type(await screen.findByLabelText("Observação"), "Geladeira");
      await userEvent.click(screen.getByRole("switch", { name: "Parcelado" }));
      await userEvent.click(screen.getByRole("radio", { name: "3" }));
      expect(screen.queryByRole("button", { name: "Já começou em outra parcela?" })).not.toBeInTheDocument();
      await salvar();

      expect(await screen.findByText("Conta parcelada criada")).toBeInTheDocument();
      const [patch, bill] = writes(requests);
      expect(patch.method).toBe("PATCH");
      const body = await patch.json();
      expect(body).toMatchObject({ note: "Geladeira", amount: "1200.00" });
      for (const key of REPEAT_KEYS) expect(body).not.toHaveProperty(key);
      expect(new URL(bill.url).searchParams.get("transaction_id")).toBe(ALUGUEL_ROW.id);
      expect(await bill.json()).toEqual({ ...plan(3, "2027-01-01", 4), amount: "1200.00" });
    });

    it("A7: a refused patch says the entry was not saved and asks for no conta", async () => {
      const { requests } = setup(
        { transaction: ALUGUEL_ROW },
        { ...REPLIES, [`PATCH /api/transactions/${ALUGUEL_ROW.id}`]: { status: 422, body: problem(422, "date") } },
      );

      await userEvent.click(await screen.findByRole("switch", { name: "Parcelado" }));
      await userEvent.click(screen.getByRole("radio", { name: "3" }));
      await salvar();

      expect(await screen.findByText("Não foi possível salvar o lançamento.")).toBeInTheDocument();
      expect(billsCalls(requests)).toHaveLength(0);
    });

    it("A8: a failed entry asks for no conta", async () => {
      const { requests } = setup(
        { initialKind: "bill" },
        { ...REPLIES, "POST /api/transactions": { status: 500, body: problem(500, "boom") } },
      );

      await fill("3");
      await salvar();

      expect(await screen.findByText("Não foi possível salvar o lançamento.")).toBeInTheDocument();
      expect(billsCalls(requests)).toHaveLength(0);
    });

    it.each([422, 500])("A8: a %i on the conta says the entry was saved, never the server's text", async (status) => {
      setup(
        { initialKind: "bill" },
        { ...REPLIES, "POST /api/bills": { status, body: problem(status, "Servidor diz") } },
      );

      await fill("3");
      await salvar();

      expect(
        await screen.findByText(
          "O lançamento foi salvo, mas a conta parcelada não foi criada. Tente de novo em Editar.",
        ),
      ).toBeInTheDocument();
      expect(screen.queryByText("Servidor diz")).not.toBeInTheDocument();
    });
  });

  it("words Sempre in each step: todo dia, toda {weekday}, todo dia/mês", async () => {
    setup();

    await userEvent.click(await screen.findByRole("switch", { name: "Recorrente" }));
    await userEvent.click(screen.getByRole("radio", { name: "Semanal" }));
    expect(screen.getByText("Repete toda quinta-feira, sem data para parar.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "Anual" }));
    expect(screen.getByText("Repete todo 5/11, sem data para parar.")).toBeInTheDocument();
    await pickDate("Outra data", "2026-11-01");
    await userEvent.click(screen.getByRole("radio", { name: "Semanal" }));
    expect(screen.getByText("Repete todo domingo, sem data para parar.")).toBeInTheDocument();
  });

  it("starts a counted Recorrente at a later parcela: hidden on Sempre, 1 to N, posted as parcelas", async () => {
    const { requests, sent } = setup();

    await userEvent.type(await screen.findByLabelText(/^Valor d/), "10000");
    await userEvent.click(screen.getByRole("switch", { name: "Recorrente" }));
    const link = "Já começou em outra parcela?";
    expect(screen.queryByRole("button", { name: link })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "6" }));
    expect(screen.queryByLabelText("Começa na parcela")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: link }));
    const first = screen.getByLabelText("Começa na parcela");
    expect(first).toHaveValue("1");
    expect(first).toHaveClass("text-base");
    await userEvent.clear(first);
    await userEvent.type(first, "7");
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));

    expect(first).toHaveAccessibleDescription("Escolha de 1 a 6.");
    expect(requests.filter((request) => request.method === "POST")).toHaveLength(0);
    await userEvent.clear(first);
    await userEvent.type(first, "4");
    expect(screen.getByText("3× de R$ 100,00 · repete todo dia 5 até jan 2027")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));

    const body = await sent("POST");
    expect(body).toMatchObject({ amount: "600.00", installments: 6, first_installment: 4 });
    expect(body).not.toHaveProperty("repeat_months");
    expect(body).not.toHaveProperty("repeat_every");
    expect(await screen.findByText("3 lançamentos criados")).toBeInTheDocument();
  });

  it("sends a count from parcela 1 as a plain repeat", async () => {
    const { sent } = setup();

    await userEvent.type(await screen.findByLabelText(/^Valor d/), "10000");
    await userEvent.click(screen.getByRole("switch", { name: "Recorrente" }));
    await userEvent.click(screen.getByRole("radio", { name: "2" }));
    await userEvent.click(screen.getByRole("button", { name: "Já começou em outra parcela?" }));
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));

    const body = await sent("POST");
    expect(body).toMatchObject({ amount: "100.00", repeat_months: 2 });
    expect(body).not.toHaveProperty("first_installment");
  });

  it("clears every Recorrente field from the payload when it turns off", async () => {
    const { sent } = setup();

    await userEvent.type(await screen.findByLabelText(/^Valor d/), "10000");
    const repeat = screen.getByRole("switch", { name: "Recorrente" });
    await userEvent.click(repeat);
    await userEvent.click(screen.getByRole("radio", { name: "Semanal" }));
    await userEvent.click(screen.getByRole("radio", { name: "6" }));
    await userEvent.click(repeat);
    expect(screen.queryByRole("radiogroup", { name: "Quantas vezes" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));

    const body = await sent("POST");
    for (const field of ["repeat_months", "repeat_every", "open_ended", "installments", "first_installment"])
      expect(body).not.toHaveProperty(field);
  });

  it("keeps the duration chips and fields thumb-sized at 375px", async () => {
    setup();

    await userEvent.click(await screen.findByRole("switch", { name: "Recorrente" }));
    const counts = screen.getByRole("radiogroup", { name: "Quantas vezes" });
    expect(counts).toHaveClass("grid-cols-3");
    for (const chip of within(counts).getAllByRole("radio")) expect(chip).toHaveClass("h-11");
    await userEvent.click(screen.getByRole("radio", { name: "Outro" }));
    expect(screen.getByLabelText("Meses")).toHaveClass("text-base", "md:text-base");
  });

  it("tells only the last month while the amount is missing", async () => {
    setup();

    await userEvent.click(await screen.findByRole("switch", { name: "Recorrente" }));
    await userEvent.click(screen.getByRole("radio", { name: "12" }));

    expect(screen.getByText("repete todo dia 5 até out 2027")).toBeInTheDocument();
    expect(screen.queryByText(/12× de/)).not.toBeInTheDocument();
  });

  it("takes Outro from 2 to 60 months, inline error otherwise, and warns about short months from day 29", async () => {
    const { requests, sent } = setup();

    await userEvent.type(await screen.findByLabelText(/^Valor d/), "1000");
    await pickDate("Outra data", "2026-10-31");
    await userEvent.click(screen.getByRole("switch", { name: "Recorrente" }));
    expect(screen.getByText("Em meses mais curtos, cai no último dia.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "Outro" }));
    const months = screen.getByLabelText("Meses");
    await userEvent.type(months, "61");
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));

    expect(months).toHaveAccessibleDescription("Escolha de 2 a 60 vezes.");
    expect(months).toHaveAttribute("aria-invalid", "true");
    expect(requests.filter((request) => request.method === "POST")).toHaveLength(0);
    await userEvent.clear(months);
    await userEvent.type(months, "24");
    expect(screen.getByText("24× de R$ 10,00 · repete todo dia 31 até set 2028")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));

    expect(await sent("POST")).toMatchObject({ date: "2026-10-31", repeat_months: 24 });
  });

  it("turns a standalone entry into a series from Editar", async () => {
    const { sent } = setup({ transaction: MERCADO_ROW });

    await userEvent.click(await screen.findByRole("switch", { name: "Recorrente" }));
    await userEvent.click(screen.getByRole("radio", { name: "2" }));
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));

    expect(await sent("PATCH")).toMatchObject({ repeat_months: 2 });
    expect(await screen.findByText("2 lançamentos criados")).toBeInTheDocument();
  });

  describe("Editar conta on a bill payment (SOL-161)", () => {
    const PAYMENT = { ...ALUGUEL_ROW, recurring_bill_id: BILL_ALUGUEL.id };
    const PORTO_CARD: Schemas["Bill"] = {
      ...BILL_ALUGUEL,
      id: "b1000000-0000-4000-8000-000000000009",
      name: "Porto",
      amount: null,
      closing_day: 3,
    };
    const bills = (body: Schemas["Bill"][]) => ({
      "GET /api/bills": { status: 200, body },
    });

    it("offers Editar conta instead of Repetir and opens the conta in the bill sheet", async () => {
      setup({ transaction: PAYMENT, billSheet }, bills([BILL_ALUGUEL]));

      const edit = await screen.findByRole("button", { name: "Editar conta" });
      await waitFor(() => expect(edit).toBeEnabled());
      expect(screen.queryByRole("switch", { name: "Recorrente" })).not.toBeInTheDocument();
      await userEvent.click(edit);

      expect(await screen.findByText(`Editar conta ${BILL_ALUGUEL.name}`)).toBeInTheDocument();
      expect(screen.getByRole("dialog", { name: "Editar lançamento" })).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Fechar conta" }));
      expect(screen.queryByText(`Editar conta ${BILL_ALUGUEL.name}`)).not.toBeInTheDocument();
    });

    it("names a card's payment Editar cartão", async () => {
      setup({ transaction: { ...PAYMENT, recurring_bill_id: PORTO_CARD.id }, billSheet }, bills([PORTO_CARD]));

      expect(await screen.findByRole("button", { name: "Editar cartão" })).toBeInTheDocument();
    });

    it("says the conta was deleted when the list no longer holds it", async () => {
      setup({ transaction: PAYMENT, billSheet }, bills([]));

      expect(await screen.findByText("A conta deste pagamento foi excluída.")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Editar conta" })).not.toBeInTheDocument();
    });

    it("keeps the button disabled while the contas load or fail to load", async () => {
      setup({ transaction: PAYMENT, billSheet }, { "GET /api/bills": { status: 500, body: problem(500, "Erro.") } });

      expect(await screen.findByRole("button", { name: "Editar conta" })).toBeDisabled();
    });

    it("offers nothing without a bill sheet host", async () => {
      setup({ transaction: PAYMENT }, bills([BILL_ALUGUEL]));

      await screen.findByRole("dialog", { name: "Editar lançamento" });
      expect(screen.queryByRole("button", { name: "Editar conta" })).not.toBeInTheDocument();
      expect(screen.queryByText("A conta deste pagamento foi excluída.")).not.toBeInTheDocument();
    });
  });

  describe("the month a conta fixa payment settles (SOL-290)", () => {
    const GAS: Schemas["Bill"] = { ...BILL_ALUGUEL, name: "Gás", due_day: 4 };
    const PAYMENT: Schemas["Transaction"] = {
      ...ALUGUEL_ROW,
      date: "2026-12-30",
      recurring_bill_id: GAS.id,
      bill_month: "2026-12",
    };
    const OFF_MONTH = { ...PAYMENT, date: "2027-01-04" };
    const failing = { status: 500, body: problem(500, "Erro.") };
    const owed = (due: string, row: Partial<Schemas["BillOfMonth"]> = {}) => ({
      [`GET /api/months/${due.slice(0, 7)}`]: {
        status: 200,
        body: { ...MONTH, month: due.slice(0, 7), bills_of_month: [{ ...BILLS_OF_MONTH[1], due_date: due, ...row }] },
      },
    });
    const edit = (transaction = PAYMENT, replies = {}, bill = GAS) =>
      setup(
        { transaction },
        {
          "GET /api/bills": { status: 200, body: [bill] },
          [`PATCH /api/transactions/${PAYMENT.id}`]: { status: 200, body: transaction },
          ...owed("2027-01-04"),
          ...replies,
        },
      );
    const question = { name: "Esta conta é de qual mês?" };
    const month = (name: string) => screen.findByRole("button", { name });
    const helper = "Paga a conta de dezembro. O dinheiro sai em 04/01/2027.";
    const saveButton = () => screen.getByRole("button", { name: "Salvar Lançamento" });
    const askedMonths = (requests: Request[]) => requests.filter(({ url }) => url.includes("/api/months/"));

    beforeEach(() => {
      vi.setSystemTime(new Date(2026, 11, 30, 12));
    });

    it("moves December's gas to January: janeiro is preselected and saved", async () => {
      const { sent } = edit();
      await pickDate("Outra data", "2027-01-04");
      expect(await month("janeiro")).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByRole("group", question)).toBeInTheDocument();
      expect(screen.getByText(/^Paga a conta de janeiro/)).toHaveClass("sr-only");
      await userEvent.click(saveButton());
      expect(await sent("PATCH")).toMatchObject({ date: "2027-01-04", bill_month: "2027-01" });
    });

    it("keeps December for a late payment of a bill due on 28, until janeiro is chosen", async () => {
      const { sent } = edit({ ...PAYMENT, date: "2026-12-28" }, owed("2027-01-28"), { ...GAS, due_day: 28 });
      await pickDate("Outra data", "2027-01-04");
      expect(await month("dezembro")).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByText(helper)).toBeInTheDocument();
      await userEvent.click(await month("janeiro"));
      expect(screen.queryByText(helper)).not.toBeInTheDocument();
      await userEvent.click(saveButton());
      expect(await sent("PATCH")).toMatchObject({ date: "2027-01-04", bill_month: "2027-01" });
    });

    it("asks nothing inside the stored month and still sends it", async () => {
      const { requests, sent } = edit();
      await pickDate("Outra data", "2026-12-27");
      expect(screen.queryByRole("group", question)).not.toBeInTheDocument();
      expect(screen.queryByText(/^Paga a conta/)).not.toBeInTheDocument();
      await userEvent.click(saveButton());
      expect(await sent("PATCH")).toMatchObject({ date: "2026-12-27", bill_month: "2026-12" });
      expect(askedMonths(requests)).toHaveLength(0);
    });

    it("names the month of an off-month payment and keeps it when the date stays in its calendar month", async () => {
      const { requests, sent } = edit(OFF_MONTH);
      expect(await screen.findByText(helper)).toBeInTheDocument();
      await pickDate("Outra data", "2027-01-05");
      expect(screen.getByText("Paga a conta de dezembro. O dinheiro sai em 05/01/2027.")).toBeInTheDocument();
      expect(screen.queryByRole("group", question)).not.toBeInTheDocument();
      await userEvent.click(saveButton());
      expect(await sent("PATCH")).toMatchObject({ date: "2027-01-05", bill_month: "2026-12" });
      expect(askedMonths(requests)).toHaveLength(0);
    });

    it("keeps the month of an off-month payment when only the note changes", async () => {
      const { sent } = edit(OFF_MONTH);
      await userEvent.type(await screen.findByLabelText("Observação"), " extra");
      await userEvent.click(saveButton());
      expect(await sent("PATCH")).toMatchObject({ date: "2027-01-04", bill_month: "2026-12" });
    });

    it("drops the question and the choice when the date goes back to the stored month", async () => {
      const { sent } = edit();
      await pickDate("Outra data", "2027-01-04");
      await userEvent.click(await month("janeiro"));
      await pickDate("Outra data", "2026-12-28");
      expect(screen.queryByRole("group", question)).not.toBeInTheDocument();
      await userEvent.click(saveButton());
      expect(await sent("PATCH")).toMatchObject({ date: "2026-12-28", bill_month: "2026-12" });
    });

    it("preselects again by due date when the date reaches yet another month", async () => {
      edit(PAYMENT, owed("2027-02-04"));
      await pickDate("Outra data", "2027-01-04");
      await userEvent.click(await month("dezembro"));
      await pickDate("Outra data", "2027-02-04");
      expect(await month("fevereiro")).toHaveAttribute("aria-pressed", "true");
    });

    it.each([
      [{ paid: true }, "janeiro · já paga"],
      [{ skipped: true }, "janeiro · fora do saldo"],
    ])("disables a settled January %j and sends December", async (row, name) => {
      const { sent } = edit(PAYMENT, owed("2027-01-04", row));
      await pickDate("Outra data", "2027-01-04");
      expect(await month(name)).toBeDisabled();
      expect(screen.getByText(helper)).toBeInTheDocument();
      await userEvent.click(saveButton());
      expect(await sent("PATCH")).toMatchObject({ date: "2027-01-04", bill_month: "2026-12" });
    });

    it.each([
      ["January", { "GET /api/months/2027-01": failing }],
      ["the contas", { "GET /api/bills": failing }],
    ])("holds the button while the answer loads, then sends December when %s fails to load", async (_what, replies) => {
      const { sent } = edit(PAYMENT, replies);
      const stubbed = globalThis.fetch;
      let release: () => void = () => undefined;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      vi.stubGlobal("fetch", async (request: Request) => {
        if (request.url.includes("/api/months/")) await gate;
        return stubbed(request);
      });
      await pickDate("Outra data", "2027-01-04");
      expect(saveButton()).toBeDisabled();
      expect(screen.queryByText(helper)).not.toBeInTheDocument();
      release();
      expect(await screen.findByText(helper)).toBeInTheDocument();
      expect(screen.queryByRole("group", question)).not.toBeInTheDocument();
      await userEvent.click(saveButton());
      expect(await sent("PATCH")).toMatchObject({ date: "2027-01-04", bill_month: "2026-12" });
    });

    it("asks nothing when January does not owe the conta", async () => {
      edit(PAYMENT, owed("2027-01-04", { bill_id: "another" }));
      await pickDate("Outra data", "2027-01-04");
      expect(await screen.findByText(helper)).toBeInTheDocument();
      expect(screen.queryByRole("group", question)).not.toBeInTheDocument();
    });

    it("asks the month of a fatura", async () => {
      edit(PAYMENT, owed("2027-01-28", { is_card: true }), { ...GAS, closing_day: 20, due_day: 28 });
      await pickDate("Outra data", "2027-01-04");
      expect(await screen.findByRole("group", { name: "Esta fatura é de qual mês?" })).toBeInTheDocument();
      expect(screen.getByText("Paga a fatura de dezembro. O dinheiro sai em 04/01/2027.")).toBeInTheDocument();
    });

    it.each([
      [409, "bill-already-paid", "A conta de janeiro já está paga."],
      [422, "bill-ended", "Esta conta termina antes de janeiro."],
      [422, "before-opening-date", "Escolha uma data a partir de 01/11/2026."],
      [500, "internal", "Não foi possível salvar o lançamento."],
    ])("words the refusal %i %s", async (status, slug, message) => {
      const refusal = { ...problem(status, "Refused"), type: `urn:soldi:error:${slug}` };
      edit(PAYMENT, {
        "GET /api/settings": { status: 200, body: SETTINGS },
        [`PATCH /api/transactions/${PAYMENT.id}`]: { status, body: refusal },
      });
      await pickDate("Outra data", "2027-01-04");
      await month("janeiro");
      await userEvent.click(saveButton());
      expect(await screen.findByText(message)).toBeInTheDocument();
    });

    it("sends no month for an entry that pays no conta", async () => {
      const { requests, sent } = edit({ ...ALUGUEL_ROW, date: "2026-12-30", bill_month: null });
      await pickDate("Outra data", "2027-01-04");
      expect(screen.queryByRole("group", question)).not.toBeInTheDocument();
      await userEvent.click(saveButton());
      expect(await sent("PATCH")).not.toHaveProperty("bill_month");
      expect(askedMonths(requests)).toHaveLength(0);
    });
  });

  it("keeps a bill payment a Saída: no Tipo to pick, and a refused kind says why", async () => {
    const payment = { ...ALUGUEL_ROW, recurring_bill_id: "b1" };
    setup(
      { transaction: payment },
      {
        [`PATCH /api/transactions/${payment.id}`]: {
          status: 422,
          body: {
            ...problem(422, "Invalid."),
            errors: [{ field: "kind", message: "a conta fixa payment stays a Saída" }],
          },
        },
      },
    );

    await screen.findByRole("dialog", { name: "Editar lançamento" });
    expect(screen.queryByRole("radio", { name: "Diário" })).not.toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Entrada" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));

    expect(await screen.findByText("Um pagamento de conta fixa continua sendo Saída.")).toBeInTheDocument();
  });

  it("offers no Repetir, Tipo or Categoria for a resgate", async () => {
    setup({ transaction: { ...TRANSACTIONS[2], cofrinho_id: "c1" }, billSheet });

    expect(await screen.findByRole("dialog", { name: "Editar lançamento" })).toBeInTheDocument();
    expect(screen.getByLabelText("Observação")).toBeInTheDocument();
    expect(screen.queryByRole("radiogroup", { name: "Tipo" })).not.toBeInTheDocument();
    expect(screen.queryByText("Categoria")).not.toBeInTheDocument();
    expect(screen.queryByRole("switch", { name: "Recorrente" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Editar conta" })).not.toBeInTheDocument();
    expect(screen.queryByText("A conta deste pagamento foi excluída.")).not.toBeInTheDocument();
  });

  it("edits a series member as Stitch draws it: chip, title, the member, Escopo first, then value, duration and day", async () => {
    window.innerWidth = 1440;
    const { requests } = setup(
      { transaction: MEMBER, onDelete: vi.fn() },
      { [`PATCH /api/transactions/${MEMBER.id}`]: { status: 200, body: MEMBER } },
    );

    const dialog = await screen.findByRole("dialog", { name: "Editar Lançamento Recorrente" });
    expect(within(dialog).getByText("Parte de uma série de 12 meses")).toBeInTheDocument();
    expect(within(dialog).getByText(/^Você está editando/)).toHaveTextContent(
      'Você está editando a parcela 3 de 12: "Aluguel" (R$ 1.200,00)',
    );
    expect(screen.queryByRole("switch", { name: "Recorrente" })).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Tipo" })).not.toBeInTheDocument();
    const scope = screen.getByRole("radiogroup", { name: "Escopo da Alteração" });
    const amount = screen.getByLabelText("Valor por parcela");
    const months = screen.getByRole("radiogroup", { name: "Quantas vezes" });
    const day = screen.getByText("Dia de vencimento");
    const note = screen.getByLabelText("Observação");
    const follows = (first: Element, second: Element) =>
      expect(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    follows(scope, amount);
    follows(amount, months);
    follows(months, day);
    follows(day, note);
    expect(screen.getByRole("radio", { name: "Só este lançamento" })).toBeChecked();
    expect(screen.getByText("Novo valor aplicado só a esta cobrança.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "Este e os próximos" }));
    expect(screen.getByText("Novo valor monetário aplicado a partir desta cobrança.")).toBeInTheDocument();
    const footer = screen.getByRole("button", { name: "Salvar Alterações na Série" }).closest(FOOTER) as HTMLElement;
    expect(footer).toHaveTextContent(/^CancelarSalvar Alterações na Série$/);
    follows(note, screen.getByRole("button", { name: "Excluir da Série..." }));
    await userEvent.click(screen.getByRole("button", { name: "Salvar Alterações na Série" }));

    await waitFor(() => expect(requests.some((request) => request.method === "PATCH")).toBe(true));
    const patch = requests.find((request) => request.method === "PATCH");
    expect(new URL(patch?.url ?? "").searchParams.get("scope")).toBe("following");
    expect(await screen.findByText("Série atualizada")).toBeInTheDocument();
  });

  it("reads Toda a série on the first member", async () => {
    setup({ transaction: { ...MEMBER, series: { ...MEMBER.series, position: 1 } } });

    expect(await screen.findByRole("radio", { name: "Toda a série (12 lançamentos)" })).toBeInTheDocument();
  });

  it("closes and hands Excluir da Série... to the host", async () => {
    const onDelete = vi.fn();
    const { onOpenChange } = setup({ transaction: MEMBER, onDelete });

    await userEvent.click(await screen.findByRole("button", { name: "Excluir da Série..." }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onDelete).toHaveBeenCalledOnce();
  });

  it("closes and hands Excluir lançamento to the host for a single entry", async () => {
    const onDelete = vi.fn();
    const { onOpenChange } = setup({ transaction: ALUGUEL_ROW, onDelete });

    await userEvent.click(await screen.findByRole("button", { name: "Excluir lançamento" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onDelete).toHaveBeenCalledOnce();
  });

  it("offers no Excluir da Série... without a host to delete", async () => {
    setup({ transaction: MEMBER });

    await screen.findByRole("button", { name: "Salvar Alterações na Série" });
    expect(screen.queryByRole("button", { name: "Excluir da Série..." })).not.toBeInTheDocument();
  });

  const resize = { [`PATCH /api/transactions/${MEMBER.id}`]: { status: 200, body: MEMBER } };

  it("resizes a series member: Duração da série on the total, chips below the position off, helpers name the change", async () => {
    const { sent } = setup({ transaction: MEMBER }, resize);

    const months = await screen.findByRole("radiogroup", { name: "Quantas vezes" });
    expect(screen.getByText("Quantas vezes")).toBeVisible();
    expect(within(months).getByRole("radio", { name: "12" })).toBeChecked();
    expect(within(months).getByRole("radio", { name: "3" })).toBeEnabled();
    expect(screen.queryByText(/Série encurtada|Série estendida/)).not.toBeInTheDocument();

    await userEvent.click(within(months).getByRole("radio", { name: "6" }));
    expect(screen.getByText("Série encurtada: Remove os 6 últimos meses. Termina em Março/2027.")).toBeInTheDocument();
    await userEvent.click(within(months).getByRole("radio", { name: "Outro" }));
    const custom = screen.getByLabelText("Meses");
    await userEvent.clear(custom);
    await userEvent.type(custom, "15");
    expect(screen.getByText("Série estendida: Adiciona 3 meses. Termina em Dezembro/2027.")).toBeInTheDocument();
    expect(screen.queryByText(/Economia projetada/)).not.toBeInTheDocument();
    const amount = screen.getByLabelText("Valor por parcela");
    await userEvent.clear(amount);
    await userEvent.type(amount, "9990");
    await userEvent.click(screen.getByRole("button", { name: "Salvar Alterações na Série" }));

    expect(await sent("PATCH")).toMatchObject({ amount: "99.90", repeat_months: 15 });
    expect(await screen.findByText("Série ajustada com sucesso para 15 meses futuros.")).toBeInTheDocument();
  });

  it("shortens 12 to 6 from a March 2026 first member: ends Agosto/2026 and projects the saving", async () => {
    const first = {
      ...MEMBER,
      date: "2026-03-04",
      series: { id: "s1", position: 1, total: 12, last_date: "2027-02-04", open_ended: false, every: "month" as const },
    };
    setup({ transaction: first }, { [`PATCH /api/transactions/${MEMBER.id}`]: { status: 200, body: first } });

    await userEvent.click(await screen.findByRole("radio", { name: "6" }));
    expect(screen.getByText("Série encurtada: Remove os 6 últimos meses. Termina em Agosto/2026.")).toBeInTheDocument();
    expect(screen.getByText("Economia projetada de R$ 7.200,00 no orçamento previsto.")).toBeInTheDocument();
  });

  it("projects no saving when an income series shortens", async () => {
    setup({ transaction: { ...TRANSACTIONS[2], series: MEMBER.series } });

    await userEvent.click(await screen.findByRole("radio", { name: "6" }));
    expect(screen.getByText(/Série encurtada/)).toBeInTheDocument();
    expect(screen.queryByText(/Economia projetada/)).not.toBeInTheDocument();
  });

  it("resets to the current total, not 12, on Ciclo Atual", async () => {
    setup({ transaction: { ...MEMBER, series: { ...MEMBER.series, total: 6 } } });

    await userEvent.click(await screen.findByRole("radio", { name: "12" }));
    expect(screen.getByRole("radio", { name: "12" })).toBeChecked();
    await userEvent.click(screen.getByRole("button", { name: "Ciclo Atual" }));
    expect(screen.getByRole("radio", { name: "6" })).toBeChecked();
    expect(screen.queryByText(/Série estendida/)).not.toBeInTheDocument();
  });

  it("says Remove o último mês for one month and sends no count when it stays on the total", async () => {
    const { sent } = setup({ transaction: MEMBER }, resize);

    await userEvent.click(await screen.findByRole("radio", { name: "Outro" }));
    const custom = screen.getByLabelText("Meses");
    await userEvent.clear(custom);
    await userEvent.type(custom, "11");
    expect(screen.getByText("Série encurtada: Remove o último mês. Termina em Agosto/2027.")).toBeInTheDocument();
    expect(screen.getByText("Economia projetada de R$ 1.200,00 no orçamento previsto.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "12" }));
    expect(screen.queryByText(/Série encurtada|Série estendida/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Salvar Alterações na Série" }));

    expect(await sent("PATCH")).not.toHaveProperty("repeat_months");
    expect(await screen.findByText("Lançamento atualizado")).toBeInTheDocument();
  });

  it("preselects Outro for a total off the presets and asks for at least the member's position", async () => {
    const { requests } = setup(
      { transaction: { ...MEMBER, series: { ...MEMBER.series, position: 5, total: 7 } } },
      resize,
    );

    expect(await screen.findByRole("radio", { name: "Outro" })).toBeChecked();
    const custom = screen.getByLabelText("Meses");
    expect(custom).toHaveValue("7");
    expect(screen.getByRole("radio", { name: "3" })).toBeDisabled();
    expect(screen.getByRole("radio", { name: "6" })).toBeEnabled();
    await userEvent.clear(custom);
    await userEvent.type(custom, "4");
    await userEvent.click(screen.getByRole("button", { name: "Salvar Alterações na Série" }));

    expect(custom).toHaveAccessibleDescription("Escolha de 5 a 60 vezes.");
    expect(requests.filter((request) => request.method === "PATCH")).toHaveLength(0);
  });

  it("keeps Sempre off a bounded series in Editar", async () => {
    setup({ transaction: MEMBER }, resize);

    expect(await screen.findByRole("radio", { name: "12" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Sempre" })).toBeDisabled();
  });

  it("reads an open series as Sempre in Editar and sends no count", async () => {
    const open = { ...MEMBER, series: { ...MEMBER.series, open_ended: true } };
    const { sent } = setup({ transaction: open }, resize);

    expect(await screen.findByRole("radio", { name: "Sempre" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "6" })).toBeDisabled();
    expect(screen.queryByText(/Série encurtada|Série estendida/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Salvar Alterações na Série" }));

    const body = await sent("PATCH");
    expect(body).not.toHaveProperty("repeat_months");
    expect(body).not.toHaveProperty("open_ended");
  });

  describe("Parar recorrência and Tornar sem fim", () => {
    const open = { ...MEMBER, series: { ...MEMBER.series, open_ended: true } };
    const patches = (requests: Request[]) => requests.filter((request) => request.method === "PATCH");

    it("stops an open member from this one on, toasts, and Desfazer reopens it", async () => {
      const { requests } = setup({ transaction: open }, resize);

      expect(await screen.findByText("Lançamento recorrente, todo mês")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Tornar sem fim" })).not.toBeInTheDocument();
      const stop = screen.getByRole("button", { name: "Parar recorrência" });
      expect(stop).toHaveClass("h-12", "text-base");
      await userEvent.click(stop);

      expect(await screen.findByText("Recorrência parada. Sai dos próximos meses.")).toBeInTheDocument();
      const [first] = patches(requests);
      expect(new URL(first.url).searchParams.get("scope")).toBeNull();
      expect(await first.json()).toEqual({ open_ended: false });

      // The sheet stays open under a mocked onOpenChange; its overlay blocks pointer events.
      fireEvent.click(screen.getByRole("button", { name: "Desfazer" }));
      await waitFor(() => expect(patches(requests)).toHaveLength(2));
      expect(await patches(requests)[1].json()).toEqual({ open_ended: true });
    });

    it("reads a weekly open member as toda semana", async () => {
      setup({ transaction: { ...open, series: { ...open.series, every: "week" as const } } }, resize);

      expect(await screen.findByText("Lançamento recorrente, toda semana")).toBeInTheDocument();
    });

    it("shows its fixed copy when the server refuses the stop, never the server's", async () => {
      setup(
        { transaction: open },
        {
          [`PATCH /api/transactions/${MEMBER.id}`]: {
            status: 422,
            body: { type: "urn:soldi:error:rate-limited", title: "Slow.", status: 422, detail: "Server words." },
          },
        },
      );

      await userEvent.click(await screen.findByRole("button", { name: "Parar recorrência" }));

      expect(
        await screen.findByText("Muitas alterações seguidas. Espere um pouco e tente de novo."),
      ).toBeInTheDocument();
      expect(screen.queryByText("Server words.")).not.toBeInTheDocument();
    });

    it("falls back to the generic copy on any other refusal", async () => {
      setup(
        { transaction: open },
        { [`PATCH /api/transactions/${MEMBER.id}`]: { status: 500, body: problem(500, "Boom") } },
      );

      await userEvent.click(await screen.findByRole("button", { name: "Parar recorrência" }));

      expect(await screen.findByText("Não foi possível salvar o lançamento.")).toBeInTheDocument();
    });

    it("never offers Tornar sem fim on a bill member, which only a Conta Fixa repeats", async () => {
      setup({ transaction: MEMBER }, resize);

      expect(await screen.findByText("Parte de uma série de 12 meses")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Tornar sem fim" })).not.toBeInTheDocument();
    });

    it("turns a bounded member into an open series", async () => {
      const { sent } = setup({ transaction: { ...MEMBER, kind: "daily" as const } }, resize);

      expect(await screen.findByText("Parte de uma série de 12 meses")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Parar recorrência" })).not.toBeInTheDocument();
      const turn = screen.getByRole("button", { name: "Tornar sem fim" });
      expect(turn).toHaveClass("h-12", "text-base");
      await userEvent.click(turn);

      expect(await sent("PATCH")).toEqual({ open_ended: true });
      expect(await screen.findByText("Série atualizada")).toBeInTheDocument();
    });

    it("offers neither on an entry outside a series", async () => {
      setup({ transaction: ALUGUEL_ROW });

      await screen.findByLabelText("Observação");
      expect(screen.queryByRole("button", { name: "Parar recorrência" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Tornar sem fim" })).not.toBeInTheDocument();
    });
  });

  it("saves an edit to the only member left in a series without a count or a scope to pick", async () => {
    const { requests } = setup(
      { transaction: { ...MEMBER, series: { ...MEMBER.series, position: 1, total: 1 } } },
      resize,
    );

    const amount = await screen.findByLabelText("Valor por parcela");
    expect(screen.queryByRole("radiogroup", { name: "Escopo da Alteração" })).not.toBeInTheDocument();
    await userEvent.clear(amount);
    await userEvent.type(amount, "9990");
    await userEvent.click(screen.getByRole("button", { name: "Salvar Alterações na Série" }));

    await waitFor(() => expect(requests.some((request) => request.method === "PATCH")).toBe(true));
    const patch = requests.find((request) => request.method === "PATCH");
    expect(new URL(patch?.url ?? "").searchParams.get("scope")).toBe("this");
    const body = await patch?.json();
    expect(body).toMatchObject({ amount: "99.90" });
    expect(body).not.toHaveProperty("repeat_months");
  });

  it("pads the selected duration chip so its check clears the edge", async () => {
    setup();

    await userEvent.click(await screen.findByRole("switch", { name: "Recorrente" }));
    for (const name of ["Sempre", "6", "Outro"]) {
      await userEvent.click(screen.getByRole("radio", { name }));
      expect(screen.getByRole("radio", { name })).toHaveClass("gap-1.5", "pl-3!");
    }
  });

  it("locks Duração da série while the member's date moves and sends no count", async () => {
    const { sent } = setup({ transaction: MEMBER }, resize);

    const months = await screen.findByRole("radiogroup", { name: "Quantas vezes" });
    await userEvent.click(within(months).getByRole("radio", { name: "6" }));
    expect(screen.getByText(/Série encurtada/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Hoje" }));
    expect(within(months).getByRole("radio", { name: "12" })).toBeDisabled();
    expect(screen.queryByText(/Série encurtada|Série estendida/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Salvar Alterações na Série" }));

    const body = await sent("PATCH");
    expect(body).toMatchObject({ date: "2026-11-05" });
    expect(body).not.toHaveProperty("repeat_months");
  });

  it("moves the day of this and the following members: the note shows only after the day changes, toast Série movida", async () => {
    const { sent } = setup({ transaction: MEMBER }, resize);

    await userEvent.click(await screen.findByRole("radio", { name: "Este e os próximos" }));
    expect(screen.queryByText(/serão movidos/)).not.toBeInTheDocument();
    await pickDate("Outra data", "2026-11-10");
    expect(
      screen.getByText("Os próximos lançamentos também serão movidos automaticamente para o dia 10."),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "12" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Salvar Alterações na Série" }));

    const body = await sent("PATCH");
    expect(body).toMatchObject({ date: "2026-11-10" });
    expect(body).not.toHaveProperty("repeat_months");
    expect(await screen.findByText("Série movida para o dia 10")).toBeInTheDocument();
  });

  it("says Toda a série on the first member and warns about shorter months from day 29", async () => {
    setup({ transaction: { ...MEMBER, series: { ...MEMBER.series, position: 1 } } });

    await userEvent.click(await screen.findByRole("radio", { name: "Toda a série (12 lançamentos)" }));
    await pickDate("Outra data", "2026-11-28");
    expect(screen.getByText("Toda a série vai para o dia 28.")).toBeInTheDocument();
    await pickDate("Outra data", "2026-11-30");
    expect(
      screen.getByText("Toda a série vai para o dia 30. Nos meses mais curtos, no último dia."),
    ).toBeInTheDocument();
  });

  it("shows no day helper with Só este", async () => {
    setup({ transaction: MEMBER });

    await screen.findByRole("radio", { name: "Só este lançamento" });
    await pickDate("Outra data", "2026-12-10");
    expect(screen.queryByText(/para o dia/)).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("blocks a month change with Este e os próximos until Só este is chosen", async () => {
    const { requests, sent } = setup({ transaction: MEMBER }, resize);

    await userEvent.click(await screen.findByRole("radio", { name: "Este e os próximos" }));
    await pickDate("Outra data", "2026-12-10");
    expect(screen.getByRole("alert")).toHaveTextContent("Para mudar o mês, use Só este.");
    expect(screen.queryByText(/para o dia/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Salvar Alterações na Série" }));
    expect(requests.filter((request) => request.method === "PATCH")).toHaveLength(0);

    await userEvent.click(screen.getByRole("radio", { name: "Só este lançamento" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Salvar Alterações na Série" }));

    expect(await sent("PATCH")).toMatchObject({ date: "2026-12-10" });
    expect(await screen.findByText("Lançamento atualizado")).toBeInTheDocument();
  });

  const dateRefused = (message: string) => ({
    [`PATCH /api/transactions/${MEMBER.id}`]: {
      status: 422,
      body: { ...problem(422, "Invalid."), errors: [{ field: "date", message }] },
    },
  });

  it("tells a shared month apart from any other failure of a day move", async () => {
    setup({ transaction: MEMBER }, dateRefused("must not move a series with two entries in one month"));

    await userEvent.click(await screen.findByRole("radio", { name: "Este e os próximos" }));
    await pickDate("Outra data", "2026-11-10");
    await userEvent.click(screen.getByRole("button", { name: "Salvar Alterações na Série" }));

    expect(
      await screen.findByText("Outro lançamento da série está no mesmo mês. Mova-o com Só este antes."),
    ).toBeInTheDocument();
  });

  it("says the save failed when a day move is refused for its date bounds", async () => {
    setup({ transaction: MEMBER }, dateRefused("must be from 2000 to 2100"));

    await userEvent.click(await screen.findByRole("radio", { name: "Este e os próximos" }));
    await pickDate("Outra data", "2026-11-10");
    await userEvent.click(screen.getByRole("button", { name: "Salvar Alterações na Série" }));

    expect(await screen.findByText("Não foi possível salvar o lançamento.")).toBeInTheDocument();
    expect(screen.queryByText(/Outro lançamento da série/)).not.toBeInTheDocument();
  });

  it("keeps the stored date when its own day is picked again: no month alert, no day helper", async () => {
    const { sent } = setup({ transaction: MEMBER }, resize);

    await userEvent.click(await screen.findByRole("radio", { name: "Este e os próximos" }));
    await pickDate("Outra data", MEMBER.date);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByText(/para o dia/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Salvar Alterações na Série" }));

    expect(await sent("PATCH")).toMatchObject({ date: MEMBER.date });
  });

  it("says the save failed when a day move fails for another reason", async () => {
    setup(
      { transaction: MEMBER },
      { [`PATCH /api/transactions/${MEMBER.id}`]: { status: 500, body: problem(500, "No.") } },
    );

    await userEvent.click(await screen.findByRole("radio", { name: "Este e os próximos" }));
    await pickDate("Outra data", "2026-11-10");
    await userEvent.click(screen.getByRole("button", { name: "Salvar Alterações na Série" }));

    expect(await screen.findByText("Não foi possível salvar o lançamento.")).toBeInTheDocument();
  });

  it("launches the Saída, then turns it into a bill prefilled from it", async () => {
    const { requests, onOpenChange } = setup(
      { billSheet },
      {
        "POST /api/transactions": { status: 201, body: ALUGUEL_ROW },
        "POST /api/bills": { status: 201, body: BILL_ALUGUEL },
      },
    );

    await userEvent.click(await screen.findByRole("radio", { name: "Conta" }));
    expect(await screen.findByRole("radio", { name: "Aluguel" })).toHaveAttribute("aria-checked", "true");
    await userEvent.type(screen.getByLabelText(/^Valor d/), "120000");
    await userEvent.click(screen.getByRole("switch", { name: "Conta fixa" }));
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));
    expect(requests.some((request) => request.method === "POST")).toBe(false);
    await userEvent.click(screen.getByRole("button", { name: "Criar conta" }));

    expect(await screen.findByText("Conta fixa criada")).toBeInTheDocument();
    const posts = requests.filter((request) => request.method === "POST");
    expect(posts.map((request) => new URL(request.url).pathname)).toEqual(["/api/transactions", "/api/bills"]);
    expect(await posts[0].json()).toMatchObject({ amount: "1200.00", kind: "bill", category_id: ALUGUEL.id });
    expect(new URL(posts[1].url).searchParams.get("transaction_id")).toBe(ALUGUEL_ROW.id);
    expect(await posts[1].json()).toEqual({ name: "Aluguel", amount: "1200.00", due_day: 5, category_id: ALUGUEL.id });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("says the entry was launched when the bill is refused", async () => {
    const { requests } = setup(
      { initialKind: "bill", billSheet },
      {
        "POST /api/transactions": { status: 201, body: ALUGUEL_ROW },
        "POST /api/bills": { status: 422, body: problem(422, "cannot-become-bill") },
      },
    );

    await userEvent.type(await screen.findByLabelText(/^Valor d/), "100");
    await userEvent.type(screen.getByLabelText("Observação"), "Internet");
    await userEvent.click(screen.getByRole("switch", { name: "Conta fixa" }));
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));
    await userEvent.click(screen.getByRole("button", { name: "Criar conta" }));

    expect(await screen.findByText("Lançado, mas a conta fixa não foi criada.")).toBeInTheDocument();
    const bill = requests.find((request) => request.method === "POST" && request.url.includes("/api/bills"));
    expect(await bill?.json()).toMatchObject({ name: "Internet" });
  });

  it("does not ask for a bill when the launch itself fails", async () => {
    const { requests } = setup(
      { initialKind: "bill", billSheet },
      { "POST /api/transactions": { status: 422, body: problem(422, "amount") } },
    );

    await userEvent.type(await screen.findByLabelText(/^Valor d/), "100");
    await userEvent.click(screen.getByRole("switch", { name: "Conta fixa" }));
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));
    await userEvent.click(screen.getByRole("button", { name: "Criar conta" }));

    expect(await screen.findByText("Não foi possível salvar o lançamento.")).toBeInTheDocument();
    expect(requests.some((request) => request.method === "POST" && request.url.includes("/api/bills"))).toBe(false);
  });

  it("turns the stored Saída into a bill with the bills call only, ignoring unsaved edits", async () => {
    const { requests } = setup(
      { transaction: ALUGUEL_ROW, billSheet },
      { "POST /api/bills": { status: 422, body: problem(422, "cannot-become-bill") } },
    );

    await userEvent.type(await screen.findByLabelText("Observação"), "Rascunho");
    await userEvent.click(screen.getByRole("switch", { name: "Conta fixa" }));
    await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));
    await userEvent.click(screen.getByRole("button", { name: "Criar conta" }));

    expect(await screen.findByText("Não foi possível criar a conta fixa.")).toBeInTheDocument();
    const posts = requests.filter((request) => request.method === "POST");
    expect(posts).toHaveLength(1);
    expect(new URL(posts[0].url).searchParams.get("transaction_id")).toBe(ALUGUEL_ROW.id);
    expect(await posts[0].json()).toEqual({ name: "Aluguel", amount: "1200.00", due_day: 4, category_id: ALUGUEL.id });
  });

  it("offers only Parcelado in Editar when the stored entry is not a Saída", async () => {
    setup({ transaction: MERCADO_ROW, billSheet });

    await userEvent.click(await screen.findByRole("radio", { name: "Conta" }));
    expect(screen.getByRole("switch", { name: "Parcelado" })).toBeInTheDocument();
    expect(screen.queryByRole("switch", { name: "Conta fixa" })).not.toBeInTheDocument();
    expect(screen.queryByText("Transformar em conta")).not.toBeInTheDocument();
  });

  describe("Transformar em conta on a series member (SOL-152, SOL-160)", () => {
    const FIXA_AHEAD =
      "Os lançamentos desta série até este mês viram pagamentos desta conta. Os dos próximos meses saem da lista: a conta fixa prevê todo mês, sem fim.";
    const FIXA_NOW =
      "Os lançamentos desta série viram pagamentos desta conta. Daqui em diante, a conta fixa prevê todo mês, sem fim.";
    const PARCELADA_AHEAD =
      "Os lançamentos desta série até este mês viram pagamentos desta conta. Os dos próximos meses saem da lista: a conta prevê cada parcela até abr/28.";
    const PARCELADA_NOW = "Os lançamentos desta série viram pagamentos desta conta. A última parcela é deste mês.";
    const SERIES: Schemas["TransactionSeries"] = {
      id: "s",
      position: 8,
      total: 26,
      last_date: "2028-04-01",
      every: "month",
      open_ended: false,
    };
    const PORTO_MEMBER: Schemas["Transaction"] = { ...ALUGUEL_ROW, note: "Porto", date: "2026-10-01", series: SERIES };
    const PLAN = {
      name: "Porto",
      amount: "1200.00",
      due_day: 1,
      category_id: ALUGUEL.id,
      installments: 26,
      last_month: "2028-04-01",
    };
    const member = (series: Partial<Schemas["TransactionSeries"]>, date = PORTO_MEMBER.date) => ({
      ...PORTO_MEMBER,
      date,
      series: { ...SERIES, ...series },
    });
    const convertWith = async (transaction: Schemas["Transaction"], replies = {}, kind = "Conta parcelada") => {
      const sheet = vi.fn(billSheet);
      const { requests } = setup({ transaction, billSheet: sheet }, replies);
      await userEvent.click(await screen.findByRole("button", { name: kind }));
      const bills = async () => {
        const posts = requests.filter((request) => request.method === "POST");
        expect(posts).toHaveLength(1);
        expect(new URL(posts[0].url).pathname).toBe("/api/bills");
        expect(new URL(posts[0].url).searchParams.get("transaction_id")).toBe(PORTO_MEMBER.id);
        return posts[0].json();
      };
      return { bills, props: sheet.mock.lastCall?.[0] };
    };
    const created = { "POST /api/bills": { status: 201, body: BILL_ALUGUEL } };

    it("offers Conta fixa and Conta parcelada under Quantas vezes, with the end month; no link, no new switch", async () => {
      setup({ transaction: PORTO_MEMBER, billSheet });

      const counts = await screen.findByRole("radiogroup", { name: "Quantas vezes" });
      expect(within(counts).getByRole("radio", { name: "Sempre" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Ciclo Atual" })).toBeInTheDocument();
      expect(screen.getByText("Transformar em conta")).toBeInTheDocument();
      for (const name of ["Conta fixa", "Conta parcelada"])
        expect(screen.getByRole("button", { name })).toHaveClass("min-h-12", "text-base");
      expect(screen.getByText("Fixa: todo mês, sem fim. Parcelada: termina em abr/28.")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Criar como Conta Fixa" })).not.toBeInTheDocument();
      for (const name of ["Conta fixa", "Parcelado", "Recorrente"])
        expect(screen.queryByRole("switch", { name })).not.toBeInTheDocument();
    });

    it("opens Conta fixa with Parcelado off and the plan kept for the switch, posting no plan", async () => {
      const { bills, props } = await convertWith(PORTO_MEMBER, created, "Conta fixa");

      expect(props?.parcelado).toBe(false);
      expect(props?.prefill).toEqual(PLAN);
      expect(props?.hint?.(false)).toBe(FIXA_AHEAD);
      expect(props?.hint?.(true)).toBe(PARCELADA_AHEAD);
      await userEvent.click(screen.getByRole("button", { name: "Criar conta" }));

      expect(await screen.findByText("Conta fixa criada")).toBeInTheDocument();
      expect(await bills()).toEqual({ name: "Porto", amount: "1200.00", due_day: 1, category_id: ALUGUEL.id });
    });

    it("opens Conta parcelada with Parcelado on and the series' plan, posting it", async () => {
      const { bills, props } = await convertWith(PORTO_MEMBER, created);

      expect(props?.parcelado).toBe(true);
      expect(props?.prefill).toEqual(PLAN);
      expect(props?.hint?.(true)).toBe(PARCELADA_AHEAD);
      expect(props?.hint?.(false)).toBe(FIXA_AHEAD);
      await userEvent.click(screen.getByRole("button", { name: "Criar conta" }));

      expect(await screen.findByText("Conta parcelada criada")).toBeInTheDocument();
      expect(await bills()).toEqual(PLAN);
    });

    it("offers both on a series ending this month, with the hints of a last month", async () => {
      const { props } = await convertWith(member({ last_date: "2026-11-01", total: 9 }));

      expect(props?.prefill).toEqual({ ...PLAN, installments: 9, last_month: "2026-11-01" });
      expect(props?.hint?.(true)).toBe(PARCELADA_NOW);
      expect(props?.hint?.(false)).toBe(FIXA_NOW);
    });

    it("shows both buttons on a series ending this month", async () => {
      setup({ transaction: member({ last_date: "2026-11-01", total: 9 }), billSheet });

      expect(await screen.findByRole("button", { name: "Conta fixa" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Conta parcelada" })).toBeInTheDocument();
      expect(screen.getByText("Fixa: todo mês, sem fim. Parcelada: termina em nov/26.")).toBeInTheDocument();
    });

    it("offers only Conta fixa on a series that ended before this month, posting no plan", async () => {
      const transaction = member({ last_date: "2026-10-01", total: 8 });
      const sheet = vi.fn(billSheet);
      const { requests } = setup({ transaction, billSheet: sheet }, created);

      expect(
        await screen.findByText("A série terminou em out/26. Como conta fixa, volta a prever todo mês."),
      ).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Conta parcelada" })).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Conta fixa" }));
      const props = sheet.mock.lastCall?.[0];
      expect(props?.parcelado).toBe(false);
      expect(props?.prefill).toEqual({ name: "Porto", amount: "1200.00", due_day: 1, category_id: ALUGUEL.id });
      expect(props?.hint?.(false)).toBe(FIXA_NOW);
      await userEvent.click(screen.getByRole("button", { name: "Criar conta" }));

      expect(await screen.findByText("Conta fixa criada")).toBeInTheDocument();
      const post = requests.find((request) => request.method === "POST");
      expect(await post?.json()).toEqual({ name: "Porto", amount: "1200.00", due_day: 1, category_id: ALUGUEL.id });
    });

    it("prefills the series' month span when deleted members leave its total short", async () => {
      const { props } = await convertWith(member({ position: 1, total: 2, last_date: "2027-01-05" }, "2026-11-05"));

      expect(props?.prefill).toMatchObject({ due_day: 5, installments: 3, last_month: "2027-01-01" });
    });

    it("takes the larger day when the last member sits clamped on its month's last day", async () => {
      const { props } = await convertWith(member({ last_date: "2027-02-28" }, "2026-10-31"));

      expect(props?.prefill).toMatchObject({ due_day: 31, installments: 26, last_month: "2027-02-01" });
    });

    it.each([
      ["a weekly member", member({ every: "week" })],
      ["a yearly member", member({ every: "year" })],
      ["a bill payment", { ...PORTO_MEMBER, recurring_bill_id: BILL_ALUGUEL.id }],
      ["a resgate", { ...PORTO_MEMBER, cofrinho_id: "c1000000-0000-4000-8000-000000000001" }],
      ["a card spend", { ...PORTO_MEMBER, card_id: BILL_ALUGUEL.id }],
      ["a Diário series", { ...PORTO_MEMBER, kind: "daily" as const }],
      ["an Entrada series", { ...PORTO_MEMBER, kind: "income" as const }],
    ])("offers no Transformar em conta on %s", async (_, transaction) => {
      setup({ transaction, billSheet });

      expect(await screen.findByLabelText("Observação")).toBeInTheDocument();
      expect(screen.queryByText("Transformar em conta")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Conta fixa" })).not.toBeInTheDocument();
    });

    it("offers no Transformar em conta without a bill sheet host", async () => {
      setup({ transaction: PORTO_MEMBER });

      expect(await screen.findByLabelText("Observação")).toBeInTheDocument();
      expect(screen.queryByText("Transformar em conta")).not.toBeInTheDocument();
    });

    it("says a series with two entries in one month cannot become a conta fixa", async () => {
      await convertWith(PORTO_MEMBER, {
        "POST /api/bills": {
          status: 422,
          body: { ...problem(422, "Shared."), type: "urn:soldi:error:series-shared-month" },
        },
      });
      await userEvent.click(screen.getByRole("button", { name: "Criar conta" }));

      expect(
        await screen.findByText("Esta série tem dois lançamentos no mesmo mês. Exclua um deles e tente de novo."),
      ).toBeInTheDocument();
    });

    it("says only that the conta was not created on any other refusal, never the server's text", async () => {
      await convertWith(PORTO_MEMBER, { "POST /api/bills": { status: 422, body: problem(422, "Server says no.") } });
      await userEvent.click(screen.getByRole("button", { name: "Criar conta" }));

      expect(await screen.findByText("Não foi possível criar a conta fixa.")).toBeInTheDocument();
      expect(screen.queryByText(/Server says no/)).not.toBeInTheDocument();
    });
  });

  it("saves on Enter in Valor", async () => {
    const { sent } = setup();
    await screen.findByRole("radiogroup", { name: "Categoria" });
    await userEvent.keyboard("35,90{Enter}");
    expect(await sent("POST")).toMatchObject({ amount: "35.90", kind: "daily" });
  });

  it("is a 560px centered dialog from 1024px: titled Lançar, its description shown, Hoje with the day, no Quando foi?, no Enter hint", async () => {
    window.innerWidth = 1440;
    setup();

    const dialog = await screen.findByRole("dialog", { name: "Lançar" });
    expect(dialog).toHaveAttribute("data-slot", "dialog-content");
    expect(within(dialog).getByText(DESCRIPTION)).not.toHaveClass("sr-only");
    expect(screen.getByRole("button", { name: "Hoje (5 nov)" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Quando foi?")).toHaveClass("sr-only");
    const footer = screen.getByRole("button", { name: "Salvar Lançamento" }).closest(FOOTER) as HTMLElement;
    expect(footer).toHaveTextContent(/^CancelarSalvar Lançamento$/);
    expect(dialog).toHaveClass("lg:max-w-[560px]");
  });

  it("keeps the description for screen readers only in Editar from 1024px", async () => {
    window.innerWidth = 1440;
    setup({ transaction: MERCADO_ROW });

    const dialog = await screen.findByRole("dialog", { name: "Editar lançamento" });
    expect(within(dialog).getByText(DESCRIPTION)).toHaveClass("sr-only");
  });

  it("closes on Cancelar from 1024px without writing", async () => {
    window.innerWidth = 1440;
    const { requests, onOpenChange } = setup();

    await userEvent.click(await screen.findByRole("button", { name: "Cancelar" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(requests.filter((request) => request.method === "POST")).toHaveLength(0);
  });

  it("offers only Salvar Lançamento, full width, in the pinned footer under 1024 px", async () => {
    setup();

    const save = await screen.findByRole("button", { name: "Salvar Lançamento" });
    expect(save.closest(FOOTER)).not.toBeNull();
    expect(save).toHaveClass("w-full");
    expect(screen.queryByRole("button", { name: "Cancelar" })).not.toBeInTheDocument();
    expect(screen.queryByText("Enter ↵")).not.toBeInTheDocument();
  });

  it("keeps Enter in the note from saving", async () => {
    const { requests } = setup();
    await screen.findByRole("radiogroup", { name: "Categoria" });
    await userEvent.keyboard("35,90");
    await userEvent.type(screen.getByLabelText("Observação"), "Feira{Enter}");

    expect(screen.getByLabelText("Observação")).toHaveValue("Feira");
    expect(requests.filter((request) => request.method === "POST")).toHaveLength(0);
  });

  it("docks the keypad in the pinned footer right above Salvar Lançamento, under the whole form", async () => {
    coarse();
    setup();

    const erase = await screen.findByRole("button", { name: "Apagar" });
    const save = screen.getByRole("button", { name: "Salvar Lançamento" });
    const repeat = screen.getByRole("switch", { name: "Recorrente" });
    expect(erase.closest(FOOTER)).toBe(save.closest(FOOTER));
    expect(erase.compareDocumentPosition(save) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(repeat.compareDocumentPosition(erase) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("sums a series: 12× de R$ 39,90 · repete todo dia 10 até out 2027", async () => {
    setup();
    await userEvent.type(await screen.findByLabelText(/^Valor d/), "3990");
    await pickDate("Outra data", "2026-11-10");
    await userEvent.click(screen.getByRole("switch", { name: "Recorrente" }));
    await userEvent.click(screen.getByRole("radio", { name: "12" }));

    expect(screen.getByText("12× de R$ 39,90 · repete todo dia 10 até out 2027")).toBeInTheDocument();
  });

  describe("series step", () => {
    const WEEKLY = {
      ...MEMBER,
      series: { id: "s1", position: 3, total: 8, last_date: "2026-12-10", open_ended: false, every: "week" as const },
    };
    const weekly = { [`PATCH /api/transactions/${WEEKLY.id}`]: { status: 200, body: WEEKLY } };

    it("picks Mensal, Semanal, Anual or Diária under Repetir: the summary follows and the POST carries the step", async () => {
      const { sent } = setup();

      await userEvent.type(await screen.findByLabelText(/^Valor d/), "15000");
      expect(screen.queryByRole("group", { name: "Frequência" })).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole("switch", { name: "Recorrente" }));
      expect(screen.getByRole("radio", { name: "Mensal" })).toBeChecked();
      await userEvent.click(screen.getByRole("radio", { name: "12" }));
      await userEvent.click(screen.getByRole("radio", { name: "Semanal" }));
      expect(screen.getByText("12× de R$ 150,00 · repete toda semana até 21 jan 2027")).toBeInTheDocument();
      await userEvent.click(screen.getByRole("radio", { name: "Anual" }));
      expect(screen.getByText("12× de R$ 150,00 · repete todo ano em 5 nov até 2037")).toBeInTheDocument();
      await userEvent.click(screen.getByRole("radio", { name: "Diária" }));
      expect(screen.getByText("12× de R$ 150,00 · repete todo dia até 16 nov 2026")).toBeInTheDocument();
      await userEvent.click(screen.getByRole("radio", { name: "Semanal" }));
      await userEvent.click(screen.getByRole("radio", { name: "3" }));
      expect(screen.getByText("3× de R$ 150,00 · repete toda semana até 19 nov 2026")).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));

      expect(await sent("POST")).toMatchObject({ repeat_months: 3, repeat_every: "week" });
      expect(await screen.findByText("3 lançamentos criados")).toBeInTheDocument();
    });

    it("words the custom count in the step's unit", async () => {
      setup();

      await userEvent.click(await screen.findByRole("switch", { name: "Recorrente" }));
      await userEvent.click(screen.getByRole("radio", { name: "Anual" }));
      await userEvent.click(screen.getByRole("radio", { name: "Outro" }));
      await userEvent.type(screen.getByLabelText("Anos"), "61");
      await userEvent.click(screen.getByRole("button", { name: "Salvar Lançamento" }));

      expect(screen.getByLabelText("Anos")).toHaveAccessibleDescription("Escolha de 2 a 60 vezes.");
    });

    it("resets the step to Mensal and the count to Sempre when Recorrente turns off", async () => {
      setup();

      const repeat = await screen.findByRole("switch", { name: "Recorrente" });
      await userEvent.click(repeat);
      await userEvent.click(screen.getByRole("radio", { name: "Anual" }));
      await userEvent.click(screen.getByRole("radio", { name: "3" }));
      await userEvent.click(repeat);
      expect(screen.queryByRole("radiogroup", { name: "Frequência" })).not.toBeInTheDocument();
      await userEvent.click(repeat);
      expect(screen.getByRole("radio", { name: "Mensal" })).toBeChecked();
      expect(screen.getByRole("radio", { name: "Sempre" })).toBeChecked();
    });

    it("edits a weekly series in weeks: eyebrow, chips, resize line and toast", async () => {
      const { sent } = setup({ transaction: WEEKLY }, weekly);

      expect(await screen.findByText("Parte de uma série de 8 semanas")).toBeInTheDocument();
      expect(screen.queryByRole("group", { name: "Frequência" })).not.toBeInTheDocument();
      expect(screen.getByRole("radio", { name: "3" })).toBeEnabled();
      await userEvent.click(screen.getByRole("radio", { name: "6" }));
      expect(
        screen.getByText("Série encurtada: Remove as 2 últimas semanas. Termina em 26/11/2026."),
      ).toBeInTheDocument();
      await userEvent.click(screen.getByRole("radio", { name: "Outro" }));
      const custom = screen.getByLabelText("Semanas");
      await userEvent.clear(custom);
      await userEvent.type(custom, "10");
      expect(screen.getByText("Série estendida: Adiciona 2 semanas. Termina em 24/12/2026.")).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Salvar Alterações na Série" }));

      expect(await sent("PATCH")).toMatchObject({ repeat_months: 10 });
      expect(await screen.findByText("Série ajustada com sucesso para 10 semanas futuras.")).toBeInTheDocument();
    });

    it("moves a weekly series inside its week only, naming the weekday", async () => {
      const { requests } = setup({ transaction: WEEKLY }, weekly);

      await userEvent.click(await screen.findByRole("radio", { name: "Este e os próximos" }));
      await pickDate("Outra data", "2026-11-10");
      expect(screen.getByRole("alert")).toHaveTextContent("Para mudar a semana, use Só este.");
      await userEvent.click(screen.getByRole("button", { name: "Salvar Alterações na Série" }));
      expect(requests.filter((request) => request.method === "PATCH")).toHaveLength(0);

      await pickDate("Outra data", "2026-11-02");
      expect(
        screen.getByText("Os próximos lançamentos também serão movidos automaticamente para segunda-feira."),
      ).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Salvar Alterações na Série" }));

      expect(await screen.findByText("Série movida para segunda-feira")).toBeInTheDocument();
    });

    it("tells a shared week apart", async () => {
      setup({ transaction: WEEKLY }, dateRefused("must not move a series with two entries in one week"));

      await userEvent.click(await screen.findByRole("radio", { name: "Este e os próximos" }));
      await pickDate("Outra data", "2026-11-02");
      await userEvent.click(screen.getByRole("button", { name: "Salvar Alterações na Série" }));

      expect(
        await screen.findByText("Outro lançamento da série está na mesma semana. Mova-o com Só este antes."),
      ).toBeInTheDocument();
    });
  });

  describe("Toda a série from a middle member", () => {
    it("asks first: Cancelar saves nothing, confirming sends scope=all", async () => {
      const { requests } = setup({ transaction: MEMBER }, resize);

      await userEvent.click(await screen.findByRole("radio", { name: "Toda a série (12 lançamentos)" }));
      const amount = screen.getByLabelText("Valor por parcela");
      await userEvent.clear(amount);
      await userEvent.type(amount, "9990");
      await userEvent.click(screen.getByRole("button", { name: "Salvar Alterações na Série" }));
      const ask = await screen.findByRole("alertdialog", { name: "Alterar toda a série?" });
      expect(ask).toHaveTextContent("2 lançamentos anteriores a este também mudam, inclusive em meses já fechados.");
      await userEvent.click(within(ask).getByRole("button", { name: "Cancelar" }));
      expect(requests.filter((request) => request.method === "PATCH")).toHaveLength(0);

      await userEvent.click(screen.getByRole("button", { name: "Salvar Alterações na Série" }));
      await userEvent.click(
        within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Alterar toda a série" }),
      );

      await waitFor(() => expect(requests.some((request) => request.method === "PATCH")).toBe(true));
      const patch = requests.find((request) => request.method === "PATCH");
      expect(new URL(patch?.url ?? "").searchParams.get("scope")).toBe("all");
      expect(await screen.findByText("Série atualizada")).toBeInTheDocument();
    });

    it("says the whole series moves under Toda a série", async () => {
      setup({ transaction: MEMBER });

      await userEvent.click(await screen.findByRole("radio", { name: "Toda a série (12 lançamentos)" }));
      await pickDate("Outra data", "2026-11-10");

      expect(screen.getByText("Toda a série vai para o dia 10.")).toBeInTheDocument();
    });
  });
});
