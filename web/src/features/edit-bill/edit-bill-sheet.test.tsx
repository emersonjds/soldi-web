import { useState } from "react";

import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster, toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Schemas } from "@/shared/api/client";
import { renderWithQuery } from "@/test/render";
import { ALUGUEL, ANA, BILL_ALUGUEL, CATEGORIES, problem, stubApi } from "@/test/stub-api";

import { EditBillSheet, useArchiveLater } from "./edit-bill-sheet";

const PORTO = { name: "Porto", amount: "1200.00", category_id: ALUGUEL.id };

const create = (
  prefill: Schemas["CreateBill"],
  props: Partial<Pick<Parameters<typeof EditBillSheet>[0], "parcelado" | "hint">> = {},
) => {
  stubApi({ "GET /api/categories": { status: 200, body: CATEGORIES } });
  const onCreate = vi.fn();
  renderWithQuery(<EditBillSheet open onOpenChange={vi.fn()} prefill={prefill} onCreate={onCreate} {...props} />);
  return onCreate;
};

const sheet = () => screen.findByRole("dialog", { name: "Nova conta" });

describe("EditBillSheet with a series prefill (SOL-152)", () => {
  beforeEach(() => {
    window.innerWidth = 375;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 5, 12));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("posts a plan ending this month as prefilled, though this month's due day has passed", async () => {
    const onCreate = create({ ...PORTO, due_day: 1, installments: 9, last_month: "2026-11-01" });

    const form = await sheet();
    expect(within(form).queryByText(/termina em/)).not.toBeInTheDocument();
    await userEvent.click(within(form).getByRole("button", { name: "Salvar Conta Fixa" }));

    expect(onCreate).toHaveBeenCalledWith({ ...PORTO, due_day: 1, installments: 9, last_month: "2026-11-01" });
  });

  it("posts the series' month span through its last month on a series with deleted members", async () => {
    const onCreate = create({ ...PORTO, due_day: 5, installments: 3, last_month: "2027-01-01" });

    const form = await sheet();
    expect(within(form).getByText("Parcela 1/3 em nov/26 · termina em jan/27")).toBeInTheDocument();
    await userEvent.click(within(form).getByRole("button", { name: "Salvar Conta Fixa" }));

    expect(onCreate).toHaveBeenCalledWith({ ...PORTO, due_day: 5, installments: 3, last_month: "2027-01-01" });
  });

  it("works the plan out again once Parcela atual changes", async () => {
    const onCreate = create({ ...PORTO, due_day: 1, installments: 9, last_month: "2026-11-01" });

    const form = await sheet();
    await userEvent.clear(within(form).getByLabelText("Parcela atual"));
    await userEvent.type(within(form).getByLabelText("Parcela atual"), "3");
    await userEvent.click(within(form).getByRole("button", { name: "Salvar Conta Fixa" }));

    expect(onCreate).toHaveBeenCalledWith({ ...PORTO, due_day: 1, installments: 9, last_month: "2027-06-01" });
  });

  it("opens with Parcelado off when told to, keeping the plan for the switch, and posts no plan", async () => {
    const onCreate = create({ ...PORTO, due_day: 5, installments: 3, last_month: "2027-01-01" }, { parcelado: false });

    const form = await sheet();
    expect(within(form).getByRole("switch", { name: "Parcelado" })).not.toBeChecked();
    expect(within(form).queryByLabelText("Quantas parcelas")).not.toBeInTheDocument();
    await userEvent.click(within(form).getByRole("button", { name: "Salvar Conta Fixa" }));

    expect(onCreate).toHaveBeenLastCalledWith({ ...PORTO, due_day: 5 });
    await userEvent.click(within(form).getByRole("switch", { name: "Parcelado" }));
    expect(within(form).getByLabelText("Quantas parcelas")).toHaveValue("3");
    expect(within(form).getByLabelText("Parcela atual")).toHaveValue("1");
    expect(within(form).getByText("Parcela 1/3 em nov/26 · termina em jan/27")).toBeInTheDocument();
    await userEvent.click(within(form).getByRole("button", { name: "Salvar Conta Fixa" }));

    expect(onCreate).toHaveBeenLastCalledWith({ ...PORTO, due_day: 5, installments: 3, last_month: "2027-01-01" });
  });

  it("swaps the hint with the Parcelado switch", async () => {
    create(
      { ...PORTO, due_day: 1, installments: 9, last_month: "2026-11-01" },
      { parcelado: true, hint: (parcelado) => (parcelado ? "Parcelada." : "Fixa.") },
    );

    const form = await sheet();
    expect(within(form).getByText("Parcelada.")).toBeInTheDocument();
    await userEvent.click(within(form).getByRole("switch", { name: "Parcelado" }));

    expect(within(form).getByText("Fixa.")).toBeInTheDocument();
    expect(within(form).queryByText("Parcelada.")).not.toBeInTheDocument();
  });
});

describe("EditBillSheet removal (SOL-153)", () => {
  const edit = (bill: Schemas["Bill"]) => {
    stubApi({ "GET /api/categories": { status: 200, body: CATEGORIES } });
    const onArchive = vi.fn();
    renderWithQuery(<EditBillSheet open onOpenChange={vi.fn()} bill={bill} onArchive={onArchive} />);
    return onArchive;
  };

  it("names the removal Excluir conta de todos os meses and says the payments stay", async () => {
    const onArchive = edit(BILL_ALUGUEL);

    const form = await screen.findByRole("dialog", { name: "Editar conta" });
    const remove = within(form).getByRole("button", { name: "Excluir conta de todos os meses" });
    expect(remove).toHaveClass("min-h-11");
    expect(
      within(form).getByText("Sai de todos os meses; os pagamentos já feitos continuam nos lançamentos."),
    ).toBeInTheDocument();
    await userEvent.click(remove);

    expect(onArchive).toHaveBeenCalledWith(BILL_ALUGUEL);
  });

  it("keeps a card's word: Excluir cartão", async () => {
    edit({ ...BILL_ALUGUEL, name: "Porto", amount: null, closing_day: 3 });

    const form = await screen.findByRole("dialog", { name: "Editar conta" });
    expect(within(form).getByRole("button", { name: "Excluir cartão" })).toBeInTheDocument();
    expect(within(form).queryByRole("button", { name: "Excluir conta de todos os meses" })).not.toBeInTheDocument();
  });
});

describe("EditBillSheet switches a conta between fixa and parcelada (SOL-161)", () => {
  beforeEach(() => {
    window.innerWidth = 375;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 5, 12));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const FIES: Schemas["Bill"] = { ...BILL_ALUGUEL, name: "Fies", installments: 3, last_month: "2027-01-01" };

  const edit = async (bill: Schemas["Bill"]) => {
    const requests = stubApi({
      "GET /api/categories": { status: 200, body: CATEGORIES },
      [`PATCH /api/bills/${bill.id}`]: { status: 200, body: bill },
    });
    renderWithQuery(
      <>
        <EditBillSheet open onOpenChange={vi.fn()} bill={bill} />
        <Toaster />
      </>,
    );
    const form = await screen.findByRole("dialog", { name: "Editar conta" });
    const save = async () => {
      await userEvent.click(within(form).getByRole("button", { name: "Salvar Conta Fixa" }));
      await waitFor(() => expect(requests.some((request) => request.method === "PATCH")).toBe(true));
      return requests.find((request) => request.method === "PATCH")?.json();
    };
    return { form, save };
  };

  it("turns a parcelada into a conta fixa: Parcelado off, the helper, no Ativa, both plan keys null", async () => {
    const { form, save } = await edit(FIES);

    const parcelado = within(form).getByRole("switch", { name: "Parcelado" });
    expect(parcelado).toBeChecked();
    await userEvent.click(parcelado);

    expect(
      within(form).getByText("Vira conta fixa: todo mês, sem fim. Os pagamentos feitos ficam como estão."),
    ).toBeInTheDocument();
    expect(within(form).queryByRole("switch", { name: "Ativa" })).not.toBeInTheDocument();
    const body = await save();
    expect(body).toMatchObject({ installments: null, last_month: null });
    expect(body).not.toHaveProperty("active");
    expect(await screen.findByText("Agora é uma conta fixa")).toBeInTheDocument();
  });

  it("sends no plan keys on a parcelada switched off and on again", async () => {
    const { form, save } = await edit(FIES);

    await userEvent.click(within(form).getByRole("switch", { name: "Parcelado" }));
    await userEvent.click(within(form).getByRole("switch", { name: "Parcelado" }));
    const body = await save();

    expect(body).not.toHaveProperty("installments");
    expect(body).not.toHaveProperty("last_month");
    expect(await screen.findByText("Conta salva")).toBeInTheDocument();
  });

  it("never sends null for a fixa saved as is", async () => {
    const { save } = await edit(BILL_ALUGUEL);

    const body = await save();

    expect(body).not.toHaveProperty("installments");
    expect(body).not.toHaveProperty("last_month");
  });

  it("turns a fixa into a parcelada and says so", async () => {
    const { form, save } = await edit(BILL_ALUGUEL);

    await userEvent.click(within(form).getByRole("switch", { name: "Parcelado" }));
    await userEvent.type(within(form).getByLabelText("Quantas parcelas"), "3");

    expect(await save()).toMatchObject({ installments: 3 });
    expect(await screen.findByText("Agora é uma conta parcelada")).toBeInTheDocument();
  });

  it("shows no Parcelado on a card", async () => {
    const { form } = await edit({ ...BILL_ALUGUEL, name: "Porto", amount: null, closing_day: 3 });

    expect(within(form).queryByRole("switch", { name: "Parcelado" })).not.toBeInTheDocument();
  });

  it("still says so when its host unmounts the sheet on close, as Editar conta on a payment does", async () => {
    stubApi({
      "GET /api/categories": { status: 200, body: CATEGORIES },
      [`PATCH /api/bills/${FIES.id}`]: { status: 200, body: FIES },
    });
    const Host = () => {
      const [open, setOpen] = useState(true);
      return (
        <>
          {open && <EditBillSheet open onOpenChange={setOpen} bill={FIES} />}
          <Toaster />
        </>
      );
    };
    renderWithQuery(<Host />);

    const form = await screen.findByRole("dialog", { name: "Editar conta" });
    await userEvent.click(within(form).getByRole("switch", { name: "Parcelado" }));
    await userEvent.click(within(form).getByRole("button", { name: "Salvar Conta Fixa" }));

    expect(await screen.findByText("Agora é uma conta fixa")).toBeInTheDocument();
  });

  it("offers no Excluir without onArchive", async () => {
    const { form } = await edit(FIES);

    expect(within(form).queryByRole("button", { name: "Excluir conta de todos os meses" })).not.toBeInTheDocument();
  });

  describe("says a fixed amount pays itself (SOL-186)", () => {
    const SELF = "Paga sozinha no dia do vencimento.";
    const VARIES = "Ex.: luz, água, cartão. O valor fica como estimativa e você ajusta ao pagar.";

    it("on Editar conta with Valor varia off, and swaps it for the estimate helper once on", async () => {
      const { form } = await edit(BILL_ALUGUEL);

      expect(within(form).getByText(SELF)).toBeInTheDocument();
      await userEvent.click(within(form).getByRole("switch", { name: "Valor varia todo mês" }));
      expect(within(form).queryByText(SELF)).not.toBeInTheDocument();
      expect(within(form).getByText(VARIES)).toBeInTheDocument();
    });

    it("on Nova conta", async () => {
      create({ ...PORTO, due_day: 10 });

      expect(within(await sheet()).getByText(SELF)).toBeInTheDocument();
    });

    it("never on a card", async () => {
      const { form } = await edit({ ...BILL_ALUGUEL, name: "Porto", amount: null, closing_day: 3 });

      expect(within(form).queryByText(SELF)).not.toBeInTheDocument();
      expect(within(form).queryByText(VARIES)).not.toBeInTheDocument();
    });
  });
});

describe("useArchiveLater (SOL-153)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ["Date", "setTimeout", "clearTimeout"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  type Props = { bill: Schemas["Bill"]; onRestore: (id: string) => void };

  const Archiver = ({ bill, onRestore }: Props) => {
    const archive = useArchiveLater(vi.fn(), onRestore);
    return (
      <button type="button" onClick={() => archive(bill)}>
        Excluir
      </button>
    );
  };

  const Screen = (props: Props) => {
    const [here, setHere] = useState(true);
    return (
      <>
        {here && <Archiver {...props} />}
        <button type="button" onClick={() => setHere(false)}>
          Sair
        </button>
        <Toaster />
      </>
    );
  };

  const archive = async (bill: Schemas["Bill"], reply: { status: number; body?: unknown }) => {
    const requests = stubApi({ [`DELETE /api/bills/${bill.id}`]: reply });
    const onRestore = vi.fn();
    renderWithQuery(<Screen bill={bill} onRestore={onRestore} />);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(screen.getByRole("button", { name: "Excluir" }));
    const deletes = () => requests.filter((request) => request.method === "DELETE");
    return { onRestore, user, deletes };
  };

  it("says so and brings the bill back when the DELETE fails after the screen is gone", async () => {
    const { onRestore, user } = await archive(BILL_ALUGUEL, { status: 500, body: problem(500, "Erro.") });
    await screen.findByText("Conta fixa excluída");
    await user.click(screen.getByRole("button", { name: "Sair" }));
    act(() => vi.advanceTimersByTime(6000));

    expect(await screen.findByText("Não foi possível excluir a conta fixa.")).toBeInTheDocument();
    expect(onRestore).toHaveBeenCalledWith(BILL_ALUGUEL.id);
  });

  it("names a card in its failure", async () => {
    await archive({ ...BILL_ALUGUEL, amount: null, closing_day: 3 }, { status: 500, body: problem(500, "Erro.") });
    await screen.findByText("Cartão excluído");
    act(() => vi.advanceTimersByTime(6000));

    expect(await screen.findByText("Não foi possível excluir o cartão.")).toBeInTheDocument();
  });

  it("deletes once when the toast closes on its timer and is dismissed too", async () => {
    const { deletes } = await archive(BILL_ALUGUEL, { status: 204 });
    await screen.findByText("Conta fixa excluída");
    act(() => vi.advanceTimersByTime(5000));
    act(() => {
      toast.dismiss();
    });

    await waitFor(() => expect(deletes()).toHaveLength(1));
    act(() => vi.advanceTimersByTime(1000));
    expect(deletes()).toHaveLength(1);
  });
});

describe("EditBillSheet category on a new conta fixa (SOL-175)", () => {
  const CASA = { ...ALUGUEL, id: "c1000000-0000-4000-8000-000000000030", name: "Casa" };
  const CASA_ALUGUEL = { ...ALUGUEL, id: "c1000000-0000-4000-8000-000000000031", parent_id: CASA.id };

  it("picks none until the name matches a bill subcategory, and asks for one on Salvar", async () => {
    stubApi({ "GET /api/categories": { status: 200, body: [...CATEGORIES, CASA, CASA_ALUGUEL] } });
    const onCreate = vi.fn();
    renderWithQuery(<EditBillSheet open onOpenChange={vi.fn()} onCreate={onCreate} />);

    const dialog = await sheet();
    const select = within(dialog).getByLabelText("Categoria");
    await within(dialog).findByRole("option", { name: "Casa › Aluguel" });
    expect(select).toHaveValue("");
    const name = within(dialog).getByLabelText("Nome da conta fixa");
    await userEvent.type(name, " aluguel ");
    expect(select).toHaveDisplayValue("Casa › Aluguel");
    await userEvent.clear(name);
    await userEvent.type(name, "Academia");
    expect(select).toHaveValue("");
    await userEvent.click(within(dialog).getByRole("button", { name: "Salvar Conta Fixa" }));

    expect(within(dialog).getByText("Escolha a categoria.")).toBeInTheDocument();
    expect(onCreate).not.toHaveBeenCalled();
  });

  it("never matches a cofrinho by name", async () => {
    const ECONOMIA = { ...CASA, id: "c1000000-0000-4000-8000-000000000032", name: "Economia", is_savings: true };
    const VIAGEM = { ...ALUGUEL, id: "c1000000-0000-4000-8000-000000000033", name: "Viagem", parent_id: ECONOMIA.id };
    stubApi({ "GET /api/categories": { status: 200, body: [...CATEGORIES, CASA, CASA_ALUGUEL, ECONOMIA, VIAGEM] } });
    renderWithQuery(<EditBillSheet open onOpenChange={vi.fn()} onCreate={vi.fn()} />);

    const dialog = await sheet();
    await within(dialog).findByRole("option", { name: "Casa › Aluguel" });
    await userEvent.type(within(dialog).getByLabelText("Nome da conta fixa"), "Viagem");

    expect(within(dialog).getByLabelText("Categoria")).toHaveValue("");
  });
});

describe("EditBillSheet for a new card (SOL-177)", () => {
  beforeEach(() => {
    window.innerWidth = 375;
  });

  const openCard = (replies: Parameters<typeof stubApi>[0] = {}) => {
    const requests = stubApi({ "GET /api/categories": { status: 200, body: CATEGORIES }, ...replies });
    const onOpenChange = vi.fn();
    renderWithQuery(
      <>
        <EditBillSheet card open onOpenChange={onOpenChange} />
        <Toaster />
      </>,
    );
    return { requests, onOpenChange };
  };

  const cardSheet = () => screen.findByRole("dialog", { name: "Novo cartão" });
  const posts = (requests: Request[]) => requests.filter((request) => request.method === "POST");

  it("asks only Nome, Fecha dia and Vence dia: no Categoria, Valor, Periodicidade or switches", async () => {
    openCard();

    const form = await cardSheet();
    expect(within(form).getAllByRole("textbox")).toEqual([
      within(form).getByLabelText("Nome"),
      within(form).getByLabelText("Fecha dia"),
      within(form).getByLabelText("Vence dia"),
    ]);
    expect(within(form).getByLabelText("Nome")).toHaveAttribute("placeholder", "Ex.: Nubank");
    expect(within(form).getByText("Dia em que a fatura fecha.")).toBeInTheDocument();
    expect(within(form).getByText("Dia de pagar a fatura.")).toBeInTheDocument();
    expect(within(form).queryByRole("switch")).not.toBeInTheDocument();
    expect(within(form).queryByLabelText("Categoria")).not.toBeInTheDocument();
    expect(within(form).queryByText(/Valor/)).not.toBeInTheDocument();
    expect(within(form).queryByText("Periodicidade")).not.toBeInTheDocument();
    expect(
      within(form).getByRole("button", { name: "Salvar cartão" }).closest('[data-slot="responsive-sheet-footer"]'),
    ).not.toBeNull();
  });

  it("checks each day from 1 to 31, lets Fecha equal Vence and posts the card with no category", async () => {
    const { requests, onOpenChange } = openCard({ "POST /api/bills": { status: 201, body: BILL_ALUGUEL } });

    const form = await cardSheet();
    await userEvent.click(within(form).getByRole("button", { name: "Salvar cartão" }));
    expect(within(form).getByText("Informe o nome.")).toBeInTheDocument();
    expect(within(form).getAllByText("Escolha um dia de 1 a 31.")).toHaveLength(2);

    await userEvent.type(within(form).getByLabelText("Nome"), " Nubank ");
    await userEvent.type(within(form).getByLabelText("Fecha dia"), "32");
    await userEvent.type(within(form).getByLabelText("Vence dia"), "10");
    await userEvent.click(within(form).getByRole("button", { name: "Salvar cartão" }));
    expect(within(form).getByLabelText("Fecha dia")).toHaveAttribute("aria-invalid", "true");
    expect(within(form).getByLabelText("Vence dia")).toHaveAttribute("aria-invalid", "false");
    expect(posts(requests)).toHaveLength(0);

    await userEvent.clear(within(form).getByLabelText("Fecha dia"));
    await userEvent.type(within(form).getByLabelText("Fecha dia"), "10");
    await userEvent.click(within(form).getByRole("button", { name: "Salvar cartão" }));

    await waitFor(() => expect(posts(requests)).toHaveLength(1));
    expect(await posts(requests)[0].json()).toEqual({ name: "Nubank", due_day: 10, closing_day: 10 });
    expect(await screen.findByText("Cartão criado")).toBeInTheDocument();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("stays open with the values kept and the error inline when the API refuses", async () => {
    const { onOpenChange } = openCard({ "POST /api/bills": { status: 422, body: problem(422, "Nome repetido.") } });

    const form = await cardSheet();
    await userEvent.type(within(form).getByLabelText("Nome"), "Nubank");
    await userEvent.type(within(form).getByLabelText("Fecha dia"), "3");
    await userEvent.type(within(form).getByLabelText("Vence dia"), "10");
    await userEvent.click(within(form).getByRole("button", { name: "Salvar cartão" }));

    expect(await within(form).findByText("Nome repetido.")).toBeInTheDocument();
    expect(within(form).getByLabelText("Nome")).toHaveValue("Nubank");
    expect(within(form).getByLabelText("Fecha dia")).toHaveValue("3");
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("shows the network error toast offline and stays open", async () => {
    const { onOpenChange } = openCard();
    const form = await cardSheet();
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Failed to fetch");
    });

    await userEvent.type(within(form).getByLabelText("Nome"), "Nubank");
    await userEvent.type(within(form).getByLabelText("Fecha dia"), "3");
    await userEvent.type(within(form).getByLabelText("Vence dia"), "10");
    await userEvent.click(within(form).getByRole("button", { name: "Salvar cartão" }));

    expect(await screen.findByText("Não foi possível salvar a conta.")).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});

describe("EditBillSheet limit of a card (SOL-297)", () => {
  beforeEach(() => {
    window.innerWidth = 375;
  });

  const LIMIT = "Limite (opcional)";
  const MOVES = "Vale também para compras já anotadas. Faturas que já saíram podem mudar, e o Saldo junto.";
  const NUBANK: Schemas["Bill"] = { ...BILL_ALUGUEL, name: "Nubank", amount: null, closing_day: 3 };
  const withCards = { "GET /api/auth/me": { status: 200, body: { ...ANA, features: ["cards"] } } };

  const open = async (bill?: Schemas["Bill"], replies: Parameters<typeof stubApi>[0] = withCards) => {
    const requests = stubApi({
      "GET /api/categories": { status: 200, body: CATEGORIES },
      "POST /api/bills": { status: 201, body: NUBANK },
      [`PATCH /api/bills/${BILL_ALUGUEL.id}`]: { status: 200, body: NUBANK },
      ...replies,
    });
    renderWithQuery(<EditBillSheet open onOpenChange={vi.fn()} bill={bill} card={!bill} />);
    const form = await screen.findByRole("dialog");
    const save = async () => {
      await userEvent.click(within(form).getByRole("button", { name: /^Salvar/ }));
      const sent = () => requests.find(({ method }) => method === "POST" || method === "PATCH");
      await waitFor(() => expect(sent()).toBeDefined());
      return sent()?.json();
    };
    return { form, requests, save };
  };
  const limitOf = (form: HTMLElement) => within(form).findByLabelText(LIMIT);
  const profileRead = (requests: Request[]) =>
    waitFor(() => expect(requests.some(({ url }) => url.endsWith("/api/auth/me"))).toBe(true));

  it.each([
    ["500000", "5000.00"],
    ["0", null],
    ["", null],
  ])("creates a card with %j typed as %j", async (typed, credit_limit) => {
    const { form, save } = await open();

    const limit = await limitOf(form);
    expect(within(form).getAllByRole("textbox").at(-1)).toBe(limit);
    expect(limit).toHaveAttribute("placeholder", "Ex.: 5.000,00");
    expect(limit).toHaveClass("text-base", "h-12");
    expect(within(form).getByText("Só um lembrete. O Soldi não calcula quanto sobra.")).toBeInTheDocument();
    expect(within(form).queryByText(MOVES)).not.toBeInTheDocument();
    await userEvent.type(within(form).getByLabelText("Nome"), "Nubank");
    await userEvent.type(within(form).getByLabelText("Fecha dia"), "3");
    await userEvent.type(within(form).getByLabelText("Vence dia"), "10");
    if (typed) await userEvent.type(limit, typed);

    expect(await save()).toEqual({ name: "Nubank", closing_day: 3, due_day: 10, credit_limit, network: null });
  });

  it.each([
    ["800000", "8000.00"],
    ["0", null],
    ["", null],
  ])("changes a stored limit to %j as %j", async (typed, credit_limit) => {
    const { form, save } = await open({ ...NUBANK, credit_limit: "5000.00" });

    const limit = await limitOf(form);
    expect(limit).toHaveValue("5.000,00");
    await userEvent.clear(limit);
    if (typed) await userEvent.type(limit, typed);

    expect(await save()).toMatchObject({ closing_day: 3, credit_limit });
  });

  it.each(["5000.00", null])("leaves an untouched limit of %j out of the edit", async (credit_limit) => {
    const { form, save } = await open({ ...NUBANK, credit_limit });
    await limitOf(form);

    expect(await save()).not.toHaveProperty("credit_limit");
  });

  it("leaves a stored limit alone while the feature is off", async () => {
    const { form, requests, save } = await open({ ...NUBANK, credit_limit: "5000.00" }, {});
    await profileRead(requests);

    expect(within(form).queryByLabelText(LIMIT)).not.toBeInTheDocument();
    expect(await save()).not.toHaveProperty("credit_limit");
  });

  it("warns on the edit of a card that its days move purchases already typed", async () => {
    const { form } = await open(NUBANK);
    expect(within(form).getByText(MOVES)).toBeInTheDocument();
  });

  it("has neither the limit nor the warning on a conta fixa", async () => {
    const { form, requests } = await open(BILL_ALUGUEL);
    await profileRead(requests);
    await within(form).findByRole("option", { name: /Aluguel$/ });

    expect(within(form).queryByLabelText(LIMIT)).not.toBeInTheDocument();
    expect(within(form).queryByText(MOVES)).not.toBeInTheDocument();
  });

  const NETWORK = "Bandeira (opcional)";
  const networkOf = (form: HTMLElement) => within(form).findByLabelText(NETWORK);

  it("asks a new card's network right after Nome, none chosen (SOL-311)", async () => {
    const { form, save } = await open();

    const network = await networkOf(form);
    expect(network).toHaveDisplayValue("Nenhuma");
    expect(
      within(network)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toEqual(["Nenhuma", "Mastercard", "Visa", "Elo", "American Express", "Hipercard"]);
    expect(network.closest("[data-slot=native-select-wrapper]")).toHaveClass("[&_select]:h-12", "[&_select]:text-base");
    await userEvent.type(within(form).getByLabelText("Nome"), "Nubank");
    await userEvent.tab();
    expect(network).toHaveFocus();
    await userEvent.type(within(form).getByLabelText("Fecha dia"), "3");
    await userEvent.type(within(form).getByLabelText("Vence dia"), "10");
    await userEvent.selectOptions(network, "American Express");

    expect(await save()).toMatchObject({ name: "Nubank", network: "amex" });
  });

  it("keeps the chosen network when the API refuses the new card", async () => {
    const refused = { status: 422, body: problem(422, "Nome repetido.") };
    const { form, save } = await open(undefined, { ...withCards, "POST /api/bills": refused });
    await userEvent.selectOptions(await networkOf(form), "Visa");
    await userEvent.type(within(form).getByLabelText("Nome"), "Nubank");
    await userEvent.type(within(form).getByLabelText("Fecha dia"), "3");
    await userEvent.type(within(form).getByLabelText("Vence dia"), "10");

    expect(await save()).toMatchObject({ network: "visa" });
    expect(await within(form).findByText("Nome repetido.")).toBeInTheDocument();
    expect(await networkOf(form)).toHaveDisplayValue("Visa");
  });

  it.each([
    [null, "Visa", "visa"],
    ["visa", "Elo", "elo"],
    ["visa", "Nenhuma", null],
  ] as const)("changes a stored network of %j to %s", async (stored, chosen, network) => {
    const { form, save } = await open({ ...NUBANK, network: stored });
    await userEvent.selectOptions(await networkOf(form), chosen);

    expect(await save()).toMatchObject({ closing_day: 3, network });
  });

  it.each(["visa", null] as const)("leaves an untouched network of %j out of the edit", async (network) => {
    const { form, save } = await open({ ...NUBANK, network });
    expect(await networkOf(form)).toHaveDisplayValue(network ? "Visa" : "Nenhuma");

    expect(await save()).not.toHaveProperty("network");
  });

  it("leaves a stored network alone while the feature is off", async () => {
    const card = await open({ ...NUBANK, network: "visa" }, {});
    await profileRead(card.requests);
    expect(within(card.form).queryByLabelText(NETWORK)).not.toBeInTheDocument();
    expect(await card.save()).not.toHaveProperty("network");
  });

  it("asks no network of a conta fixa", async () => {
    const { form, requests } = await open(BILL_ALUGUEL);
    await profileRead(requests);
    await within(form).findByRole("option", { name: /Aluguel$/ });

    expect(within(form).queryByLabelText(NETWORK)).not.toBeInTheDocument();
  });
});
