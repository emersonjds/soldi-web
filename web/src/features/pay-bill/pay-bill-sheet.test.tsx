import { useState } from "react";

import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";

import type { Schemas } from "@/shared/api/client";
import { renderWithQuery } from "@/test/render";
import { BILL_ALUGUEL, BILLS, BILLS_OF_MONTH, MONTH, problem, signedIn } from "@/test/stub-api";

import { PayBillSheet } from "./pay-bill-sheet";

type Row = Schemas["BillOfMonth"];
type Reply = { status: number; body?: unknown };

const ALUGUEL = BILLS_OF_MONTH[1];
const LUZ = BILLS_OF_MONTH[0];
const MONTHS = `/api/bills/${BILL_ALUGUEL.id}/months/2026-11`;
const Harness = ({ bill, onEditBill }: { bill: Row; onEditBill?: () => void }) => {
  const [open, setOpen] = useState(true);
  return (
    <>
      <PayBillSheet
        month={bill.due_date.slice(0, 7)}
        bill={bill}
        open={open}
        onOpenChange={setOpen}
        onEditBill={onEditBill}
      />
      <Toaster />
    </>
  );
};

const show = (bill: Partial<Row> = {}, replies: Record<string, Reply> = {}, onEditBill?: () => void) => {
  const row = { ...ALUGUEL, ...bill };
  const requests = signedIn({
    "GET /api/bills": { status: 200, body: BILLS },
    [`PUT ${MONTHS}`]: { status: 204 },
    [`DELETE ${MONTHS}`]: { status: 204 },
    ...replies,
  });
  renderWithQuery(<Harness bill={row} onEditBill={onEditBill} />);
  return requests;
};

const sheet = (name = "Aluguel Residencial · novembro") => screen.findByRole("dialog", { name });
const visible = (dialog: HTMLElement, text: string) => within(dialog).getByText(text, { ignore: ".sr-only" });
const sent = (requests: Request[], method: string) =>
  requests.filter((request) => request.method === method && request.url.includes("/months/"));
const closed = () => waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

const typeAmount = async (dialog: HTMLElement, typed: string) => {
  const input = within(dialog).getByLabelText("Valor de novembro");
  await userEvent.clear(input);
  await userEvent.type(input, typed);
};

describe("PayBillSheet", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 5, 12));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("titles the occurrence and offers Pagar, Excluir and Editar conta, Salvar only once the amount changes", async () => {
    show({}, {}, () => undefined);
    const dialog = await sheet();
    expect(dialog).toHaveAccessibleDescription("Conta fixa · dia 10/11");
    expect(visible(dialog, "Conta fixa · dia 10/11")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Valor de novembro")).toHaveValue("2.259,56");
    for (const name of ["Pagar", "Excluir só de novembro", "Editar conta"])
      expect(within(dialog).getByRole("button", { name })).toBeEnabled();
    expect(within(dialog).queryByRole("button", { name: "Salvar valor de novembro" })).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/Os outros meses seguem/)).not.toBeInTheDocument();
  });

  it("saves only this month's amount and Desfazer goes back to the normal one", async () => {
    const requests = show();
    const dialog = await sheet();
    await typeAmount(dialog, "2.300,00");
    expect(
      await within(dialog).findByText("Só novembro muda. Os outros meses seguem R$ 2.259,56."),
    ).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole("button", { name: "Salvar valor de novembro" }));
    await closed();
    expect(await screen.findByText("Valor de novembro ajustado")).toBeInTheDocument();
    const [put] = sent(requests, "PUT");
    expect(await put.json()).toEqual({ amount: "2300.00", skipped: false });

    await userEvent.click(screen.getByRole("button", { name: "Desfazer" }));
    await waitFor(() => expect(sent(requests, "DELETE")).toHaveLength(1));
  });

  it("reads an adjusted month and Voltar ao valor normal drops the override, Desfazer puts it back", async () => {
    const requests = show({ adjusted: true, amount: "2300.00" });
    const dialog = await sheet();
    expect(await within(dialog).findByText("Valor ajustado · o normal é R$ 2.259,56")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Valor de novembro")).toHaveValue("2.300,00");

    await userEvent.click(within(dialog).getByRole("button", { name: "Voltar ao valor normal" }));
    await closed();
    expect(await screen.findByText("Valor normal de volta")).toBeInTheDocument();
    expect(sent(requests, "DELETE")).toHaveLength(1);

    await userEvent.click(screen.getByRole("button", { name: "Desfazer" }));
    await waitFor(() => expect(sent(requests, "PUT")).toHaveLength(1));
    expect(await sent(requests, "PUT")[0].json()).toEqual({ amount: "2300.00", skipped: false });
  });

  it("skips the month keeping an adjusted amount, and Desfazer restores the previous state", async () => {
    const requests = show({ adjusted: true, amount: "2300.00" });
    await userEvent.click(within(await sheet()).getByRole("button", { name: "Excluir só de novembro" }));
    await closed();
    expect(await screen.findByText("Aluguel Residencial saiu de novembro")).toBeInTheDocument();
    expect(await sent(requests, "PUT")[0].json()).toEqual({ amount: "2300.00", skipped: true });

    await userEvent.click(screen.getByRole("button", { name: "Desfazer" }));
    await waitFor(() => expect(sent(requests, "PUT")).toHaveLength(2));
    expect(await sent(requests, "PUT")[1].json()).toEqual({ amount: "2300.00", skipped: false });
  });

  it("skips a plain month with no amount", async () => {
    const requests = show();
    await userEvent.click(within(await sheet()).getByRole("button", { name: "Excluir só de novembro" }));
    await waitFor(() => expect(sent(requests, "PUT")).toHaveLength(1));
    expect(await sent(requests, "PUT")[0].json()).toEqual({ amount: null, skipped: true });
  });

  it("names the parcela that left the month", async () => {
    show({ installment: 3, installments: 10 });
    await userEvent.click(within(await sheet()).getByRole("button", { name: "Excluir só de novembro" }));
    expect(await screen.findByText("Parcela 3 saiu de novembro")).toBeInTheDocument();
  });

  it("offers Pagar and Colocar de volta on a skipped month whose day is ahead", async () => {
    const requests = show({ skipped: true, lands_on: null }, {}, () => undefined);
    const dialog = await sheet();
    expect(visible(dialog, "Fora do saldo de novembro.")).toBeInTheDocument();
    for (const name of ["Pagar", "Colocar de volta", "Editar conta"])
      expect(within(dialog).getByRole("button", { name })).toBeEnabled();

    await userEvent.click(within(dialog).getByRole("button", { name: "Colocar de volta" }));
    await closed();
    expect(await screen.findByText("Aluguel Residencial voltou para novembro")).toBeInTheDocument();
    expect(sent(requests, "DELETE")).toHaveLength(1);

    await userEvent.click(screen.getByRole("button", { name: "Desfazer" }));
    await waitFor(() => expect(sent(requests, "PUT")).toHaveLength(1));
    expect(await sent(requests, "PUT")[0].json()).toEqual({ amount: null, skipped: true });
  });

  it("offers no Desfazer when the conta put back is due today, since it settles at once", async () => {
    show({ skipped: true, lands_on: null, due_date: "2026-11-05" });
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Colocar de volta" }));
    expect(await screen.findByText(/^Aluguel Residencial voltou para/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Desfazer" })).not.toBeInTheDocument();
  });

  it("brings back a skipped adjusted month with its amount", async () => {
    const requests = show({ skipped: true, adjusted: true, amount: "2300.00" });
    await userEvent.click(within(await sheet()).getByRole("button", { name: "Colocar de volta" }));
    await waitFor(() => expect(sent(requests, "PUT")).toHaveLength(1));
    expect(await sent(requests, "PUT")[0].json()).toEqual({ amount: "2300.00", skipped: false });
  });

  describe("paying a skipped month (SOL-300)", () => {
    const PAY = `/api/bills/${BILL_ALUGUEL.id}/pay`;
    const paying = (bill: Partial<Row> = {}) =>
      show({ skipped: true, lands_on: null, ...bill }, { [`POST ${PAY}`]: { status: 201, body: {} } });
    const posts = (requests: Request[]) => requests.filter((request) => request.method === "POST");
    const paidWith = async (requests: Request[]) => {
      await waitFor(() => expect(posts(requests)).toHaveLength(1));
      const [post] = posts(requests);
      const { pathname, searchParams } = new URL(post.url);
      return { pathname, month: searchParams.get("month"), body: await post.json() };
    };

    it("pays a past month today, in that month, asking for no other and with no way to put it back", async () => {
      vi.setSystemTime(new Date(2027, 0, 4, 12));
      const requests = paying({ due_date: "2026-12-28", installment: 3, installments: 10 });
      const dialog = await sheet("Aluguel Residencial · dezembro");
      expect(dialog).toHaveAccessibleDescription("Fora do saldo de dezembro.");
      const when = within(dialog).getByRole("group", { name: "Quando pagou?" });
      expect(within(when).getByRole("button", { name: /^Hoje/ })).toHaveAttribute("aria-pressed", "true");
      expect(within(dialog).getByText("Paga a conta de dezembro. O dinheiro sai em 04/01/2027.")).toBeInTheDocument();
      expect(within(dialog).queryByRole("group", { name: "Esta conta é de qual mês?" })).not.toBeInTheDocument();
      for (const name of ["Colocar de volta", /^Excluir/])
        expect(within(dialog).queryByRole("button", { name })).not.toBeInTheDocument();

      await userEvent.click(within(dialog).getByRole("button", { name: "Pagar" }));

      expect(await paidWith(requests)).toEqual({
        pathname: PAY,
        month: "2026-12",
        body: { date: "2027-01-04", amount: "2259.56" },
      });
      expect(requests.some((request) => request.url.includes("/api/months/"))).toBe(false);
      await closed();
    });

    it("pays a month still ahead today, not on its due day", async () => {
      const requests = paying({ due_date: "2026-12-10" });
      await userEvent.click(
        within(await sheet("Aluguel Residencial · dezembro")).getByRole("button", { name: "Pagar" }),
      );
      expect(await paidWith(requests)).toMatchObject({ month: "2026-12", body: { date: "2026-11-05" } });
    });

    it.each([
      ["on its day", "2026-11-05", 1],
      ["the day after", "2026-11-04", 0],
    ])("offers Colocar de volta %s: %s", async (_name, due_date, buttons) => {
      paying({ due_date });
      const dialog = await sheet();
      expect(within(dialog).queryAllByRole("button", { name: "Colocar de volta" })).toHaveLength(buttons);
    });

    it("has nothing that changes the month's amount alone", async () => {
      const requests = paying({ adjusted: true, amount: "2300.00" });
      const dialog = await sheet();
      await waitFor(() => expect(requests.some((request) => request.url.includes("/api/bills"))).toBe(true));
      await typeAmount(dialog, "2.400,00");
      for (const name of [/^Salvar valor/, "Voltar ao valor normal"])
        expect(within(dialog).queryByRole("button", { name })).not.toBeInTheDocument();
      expect(within(dialog).queryByText(/Os outros meses seguem/)).not.toBeInTheDocument();

      await userEvent.click(within(dialog).getByRole("button", { name: "Pagar" }));
      expect((await paidWith(requests)).body).toEqual({ date: "2026-11-05", amount: "2400.00" });
    });

    it("asks a variable conta with no amount for one", async () => {
      const requests = paying({ variable: true, amount: "0.00" });
      const dialog = await sheet();
      await userEvent.click(within(dialog).getByRole("button", { name: "Pagar" }));
      expect(within(dialog).getByRole("alert")).toHaveTextContent("Informe um valor");
      expect(posts(requests)).toHaveLength(0);
    });

    it("pays once on a double tap, the second on the sheet still sliding out", async () => {
      const sliding = document.createElement("style");
      sliding.textContent =
        '[data-state="open"] { animation-name: slide-in } [data-state="closed"] { animation-name: slide-out }';
      document.head.append(sliding);
      onTestFinished(() => sliding.remove());
      const requests = paying();
      const form = within(await sheet())
        .getByRole("button", { name: "Pagar" })
        .closest("form");
      if (!form) throw new Error("Pagar sits in no form");
      fireEvent.submit(form);
      expect(form).toBeInTheDocument();
      fireEvent.submit(form);
      await paidWith(requests);
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(posts(requests)).toHaveLength(1);
    });
  });

  const failing = { status: 500, body: problem(500, "Erro interno do servidor") };
  it.each([
    ["Salvar valor de novembro", {}, `PUT ${MONTHS}`, "Não foi possível ajustar o valor. Tente de novo."],
    [
      "Voltar ao valor normal",
      { adjusted: true, amount: "2300.00" },
      `DELETE ${MONTHS}`,
      "Não foi possível voltar ao valor normal. Tente de novo.",
    ],
    ["Excluir só de novembro", {}, `PUT ${MONTHS}`, "Não foi possível excluir deste mês. Tente de novo."],
    ["Colocar de volta", { skipped: true }, `DELETE ${MONTHS}`, "Não foi possível colocar de volta. Tente de novo."],
  ] as const)("%s shows its fixed error, never the server's", async (button, bill, route, message) => {
    show(bill, { [route]: failing });
    const dialog = await sheet();
    if (button === "Salvar valor de novembro") await typeAmount(dialog, "2.300,00");
    await userEvent.click(await within(dialog).findByRole("button", { name: button }));
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.queryByText("Erro interno do servidor")).not.toBeInTheDocument();
  });

  it("fails an undo with its own fixed error", async () => {
    const requests = show({}, { [`DELETE ${MONTHS}`]: failing });
    await userEvent.click(within(await sheet()).getByRole("button", { name: "Excluir só de novembro" }));
    await userEvent.click(await screen.findByRole("button", { name: "Desfazer" }));
    expect(await screen.findByText("Não foi possível desfazer. Tente de novo.")).toBeInTheDocument();
    expect(screen.queryByText("Não foi possível excluir deste mês. Tente de novo.")).not.toBeInTheDocument();
    expect(sent(requests, "DELETE")).toHaveLength(1);
  });

  it("says the month has no such conta on a month-outside-bill refusal", async () => {
    const outside = { ...problem(422, "Fora da conta"), type: "urn:soldi:error:month-outside-bill" };
    show({}, { [`PUT ${MONTHS}`]: { status: 422, body: outside } });
    await userEvent.click(within(await sheet()).getByRole("button", { name: "Excluir só de novembro" }));
    expect(await screen.findByText("Este mês não tem esta conta.")).toBeInTheDocument();
    expect(screen.queryByText("Não foi possível excluir deste mês. Tente de novo.")).not.toBeInTheDocument();
  });

  it("pays with the typed amount and shows a fixed error on a refusal", async () => {
    const requests = show(
      {},
      { [`POST /api/bills/${BILL_ALUGUEL.id}/pay`]: { status: 409, body: problem(409, "Já paga") } },
    );
    await userEvent.click(within(await sheet()).getByRole("button", { name: "Pagar" }));
    expect(await screen.findByText("Não foi possível marcar como paga.")).toBeInTheDocument();
    expect(screen.queryByText("Já paga")).not.toBeInTheDocument();
    const post = requests.find((request) => request.method === "POST");
    expect(await post?.json()).toEqual({ date: "2026-11-05", amount: "2259.56" });
  });

  it.each(["", "0"])("sends nothing for the amount %j", async (typed) => {
    const requests = show();
    const dialog = await sheet();
    const input = within(dialog).getByLabelText("Valor de novembro");
    await userEvent.clear(input);
    if (typed) await userEvent.type(input, typed);
    expect(within(dialog).queryByRole("button", { name: "Salvar valor de novembro" })).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Pagar" }));
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(requests.some((request) => request.method !== "GET")).toBe(false);
  });

  it("numbers a parcela", async () => {
    show({ installment: 3, installments: 10 });
    expect(visible(await sheet(), "Parcela 3/10 · dia 10/11")).toBeInTheDocument();
  });

  it("states a past day with no late wording and still offers Excluir", async () => {
    show({ ...LUZ, variable: false });
    const dialog = await sheet("Luz (Enel) · novembro");
    expect(visible(dialog, "Conta fixa · dia 02/11")).not.toHaveClass("text-expense");
    expect(dialog).not.toHaveTextContent("Venceu");
    expect(within(dialog).getByRole("button", { name: "Excluir só de novembro" })).toBeEnabled();
  });

  it("asks to check the boleto of a variable amount", async () => {
    show({ variable: true });
    expect(visible(await sheet(), "Valor variável · confira o boleto")).toBeInTheDocument();
  });

  it("marks a future month's conta for its due day", async () => {
    show({ due_date: "2026-12-10" });
    const dialog = await sheet("Aluguel Residencial · dezembro");
    expect(dialog).toHaveAccessibleDescription("Conta fixa · dia 10/12");
    expect(within(dialog).getByRole("group", { name: "Quando vai pagar?" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Marcar para 10/12" })).toBeEnabled();
  });

  it("keeps a card's sheet as Pagar only", async () => {
    show({ bill_id: "card-porto", name: "Porto", amount: "450.00", is_card: true });
    const dialog = await sheet("Pagar Fatura Porto");
    expect(within(dialog).getByText("Confira com a fatura do banco.")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Valor")).toHaveValue("450,00");
    expect(within(dialog).getByRole("button", { name: "Pagar" })).toBeInTheDocument();
    for (const name of [/Excluir/, /Salvar/, "Editar conta"])
      expect(within(dialog).queryByRole("button", { name })).not.toBeInTheDocument();
  });

  it("opens Editar conta, disabled until the bill is known", async () => {
    const onEditBill = vi.fn();
    show({}, {}, onEditBill);
    await userEvent.click(within(await sheet()).getByRole("button", { name: "Editar conta" }));
    expect(onEditBill).toHaveBeenCalledOnce();
    await closed();
  });

  it("disables Editar conta without a handler", async () => {
    show();
    expect(within(await sheet()).getByRole("button", { name: "Editar conta" })).toBeDisabled();
  });

  describe("on any date (SOL-290)", () => {
    const POST = `POST /api/bills/${BILL_ALUGUEL.id}/pay`;
    const JANUARY = { ...ALUGUEL, amount: "2400.00", due_date: "2027-01-28" };
    const january = (row: Partial<Row> | null = {}): Record<string, Reply> => ({
      "GET /api/months/2027-01": {
        status: 200,
        body: { ...MONTH, month: "2027-01", bills_of_month: row ? [{ ...JANUARY, ...row }] : [] },
      },
      [POST]: { status: 201, body: {} },
    });
    const december = (replies: Record<string, Reply>, bill: Partial<Row> = {}) =>
      show({ due_date: "2026-12-28", overdue: true, ...bill }, replies);
    const pick = async (dialog: HTMLElement, date: string) => {
      const [year, month, day] = date.split("-").map(Number);
      await userEvent.click(within(dialog).getByRole("button", { name: /^Outra data/ }));
      await userEvent.selectOptions(await screen.findByRole("combobox", { name: "Escolha o ano" }), String(year));
      await userEvent.selectOptions(screen.getByRole("combobox", { name: "Escolha o mês" }), String(month - 1));
      const name = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long" }).format(new Date(year, month - 1, day));
      await userEvent.click(screen.getByRole("button", { name: new RegExp(`, ${name}`) }));
    };
    const question = { name: "Esta conta é de qual mês?" };
    const asked = (dialog: HTMLElement) => within(dialog).findByRole("group", question);
    const posted = async (requests: Request[]) => {
      await waitFor(() => expect(requests.some((request) => request.method === "POST")).toBe(true));
      const post = requests.find((request) => request.method === "POST");
      return { month: new URL(post?.url ?? "").searchParams.get("month"), body: await post?.json() };
    };
    const helper = "Paga a conta de dezembro. O dinheiro sai em 04/01/2027.";

    beforeEach(() => {
      vi.setSystemTime(new Date(2026, 11, 30, 12));
    });

    it("asks nothing inside the month and loads no other month", async () => {
      const requests = december(january());
      const dialog = await sheet("Aluguel Residencial · dezembro");
      expect(within(dialog).getByRole("button", { name: /^Hoje/ })).toHaveAttribute("aria-pressed", "true");
      expect(within(dialog).queryByRole("group", question)).not.toBeInTheDocument();
      await userEvent.click(within(dialog).getByRole("button", { name: "Pagar" }));
      expect(await posted(requests)).toEqual({ month: "2026-12", body: { date: "2026-12-30", amount: "2259.56" } });
      expect(requests.some((request) => request.url.includes("/api/months/"))).toBe(false);
      expect(screen.queryByText(/marcada para/)).not.toBeInTheDocument();
    });

    it("keeps December for a payment on 04/01, says when the money leaves and marks it", async () => {
      const requests = december(january());
      const dialog = await sheet("Aluguel Residencial · dezembro");
      await pick(dialog, "2027-01-04");
      const group = await asked(dialog);
      expect(within(group).getByRole("button", { name: "dezembro" })).toHaveAttribute("aria-pressed", "true");
      expect(within(dialog).getByText(helper)).toBeInTheDocument();
      expect(within(dialog).getByRole("group", { name: "Quando vai pagar?" })).toBeInTheDocument();
      await userEvent.click(within(dialog).getByRole("button", { name: "Marcar para 04/01" }));
      expect(await posted(requests)).toEqual({ month: "2026-12", body: { date: "2027-01-04", amount: "2259.56" } });
      expect(await screen.findByText("Aluguel Residencial de dezembro marcada para 04/01")).toBeInTheDocument();
    });

    it("pays January with January's amount once chosen, and drops December's own actions on the amount", async () => {
      const requests = december(january(), { adjusted: true });
      const dialog = await sheet("Aluguel Residencial · dezembro");
      expect(await within(dialog).findByText(/^Valor ajustado/)).toBeInTheDocument();
      await pick(dialog, "2027-01-04");
      await userEvent.click(within(await asked(dialog)).getByRole("button", { name: "janeiro" }));
      expect(within(dialog).getByLabelText("Valor de janeiro")).toHaveValue("2.400,00");
      expect(within(dialog).queryByText(/^Valor ajustado/)).not.toBeInTheDocument();
      expect(within(dialog).queryByRole("button", { name: /^Salvar valor/ })).not.toBeInTheDocument();
      expect(within(dialog).getByText(/^Paga a conta de janeiro/)).toHaveClass("sr-only");
      await userEvent.click(within(dialog).getByRole("button", { name: "Marcar para 04/01" }));
      expect(await posted(requests)).toEqual({ month: "2027-01", body: { date: "2027-01-04", amount: "2400.00" } });
      expect(await screen.findByText("Aluguel Residencial de janeiro marcada para 04/01")).toBeInTheDocument();
    });

    it("keeps a typed amount when the month changes", async () => {
      december(january());
      const dialog = await sheet("Aluguel Residencial · dezembro");
      const input = within(dialog).getByLabelText("Valor de dezembro");
      await userEvent.clear(input);
      await userEvent.type(input, "2.300,00");
      await pick(dialog, "2027-01-04");
      await userEvent.click(within(await asked(dialog)).getByRole("button", { name: "janeiro" }));
      expect(within(dialog).getByLabelText("Valor de janeiro")).toHaveValue("2.300,00");
    });

    it("pays January early, in December, with no question", async () => {
      const requests = show({ due_date: "2027-01-28" }, { [POST]: { status: 201, body: {} } });
      const dialog = await sheet("Aluguel Residencial · janeiro");
      await userEvent.click(within(dialog).getByRole("button", { name: /^Hoje/ }));
      expect(within(dialog).queryByRole("group", question)).not.toBeInTheDocument();
      expect(within(dialog).getByText("Paga a conta de janeiro. O dinheiro sai em 30/12/2026.")).toBeInTheDocument();
      await userEvent.click(within(dialog).getByRole("button", { name: "Pagar" }));
      expect(await posted(requests)).toMatchObject({ month: "2027-01", body: { date: "2026-12-30" } });
    });

    it.each([
      [{ paid: true }, "janeiro · já paga"],
      [{ skipped: true }, "janeiro · fora do saldo"],
    ])("disables a settled January %j", async (row, name) => {
      december(january(row));
      const dialog = await sheet("Aluguel Residencial · dezembro");
      await pick(dialog, "2027-01-04");
      expect(within(await asked(dialog)).getByRole("button", { name })).toBeDisabled();
      expect(within(dialog).getByText(helper)).toBeInTheDocument();
    });

    it("asks nothing when January does not owe it", async () => {
      december(january(null));
      const dialog = await sheet("Aluguel Residencial · dezembro");
      await pick(dialog, "2027-01-04");
      expect(await within(dialog).findByText(helper)).toBeInTheDocument();
      expect(within(dialog).queryByRole("group", question)).not.toBeInTheDocument();
    });

    it("holds the button while January loads, then pays December when it fails", async () => {
      const requests = december({ ...january(), "GET /api/months/2027-01": failing });
      const stubbed = globalThis.fetch;
      let release: () => void = () => undefined;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      vi.stubGlobal("fetch", async (request: Request) => {
        if (request.url.includes("/api/months/")) await gate;
        return stubbed(request);
      });
      const dialog = await sheet("Aluguel Residencial · dezembro");
      await pick(dialog, "2027-01-04");
      const button = within(dialog).getByRole("button", { name: "Marcar para 04/01" });
      expect(button).toBeDisabled();
      expect(within(dialog).queryByText(helper)).not.toBeInTheDocument();
      release();
      expect(await within(dialog).findByText(helper)).toBeInTheDocument();
      expect(within(dialog).queryByRole("group", question)).not.toBeInTheDocument();
      await userEvent.click(button);
      expect((await posted(requests)).month).toBe("2026-12");
    });

    it("asks the month of a fatura and loads its amount", async () => {
      const card = { bill_id: "card-porto", name: "Porto", is_card: true };
      const requests = december(
        { ...january(card), "POST /api/bills/card-porto/pay": { status: 201, body: {} } },
        { ...card, amount: "500.00" },
      );
      const dialog = await sheet("Pagar Fatura Porto");
      await pick(dialog, "2027-01-04");
      const group = await within(dialog).findByRole("group", { name: "Esta fatura é de qual mês?" });
      expect(within(dialog).getByText("Paga a fatura de dezembro. O dinheiro sai em 04/01/2027.")).toBeInTheDocument();
      await userEvent.click(within(group).getByRole("button", { name: "janeiro" }));
      expect(within(dialog).getByLabelText("Valor")).toHaveValue("2.400,00");
      await userEvent.click(within(dialog).getByRole("button", { name: "Marcar para 04/01" }));
      expect((await posted(requests)).month).toBe("2027-01");
      expect(await screen.findByText("Fatura Porto de janeiro marcada para 04/01")).toBeInTheDocument();
    });

    it("offers dates from the opening date to 2100", async () => {
      december(january());
      const dialog = await sheet("Aluguel Residencial · dezembro");
      await waitFor(async () => {
        await userEvent.click(within(dialog).getByRole("button", { name: /^Outra data/ }));
        const years = within(await screen.findByRole("combobox", { name: "Escolha o ano" })).getAllByRole("option");
        await userEvent.keyboard("{Escape}");
        expect([years[0].textContent, years.at(-1)?.textContent]).toEqual(["2026", "2100"]);
      });
    });

    it.each([
      [409, "bill-already-paid", "A conta de janeiro já está paga."],
      [422, "bill-ended", "Esta conta termina antes de janeiro."],
      [422, "before-opening-date", "Escolha uma data a partir de 01/11/2026."],
    ])("words the refusal %i %s", async (status, slug, message) => {
      const refusal = { ...problem(status, "Refused"), type: `urn:soldi:error:${slug}` };
      show({ due_date: "2027-01-28" }, { [POST]: { status, body: refusal } });
      const dialog = await sheet("Aluguel Residencial · janeiro");
      await userEvent.click(within(dialog).getByRole("button", { name: /^Hoje/ }));
      await userEvent.click(within(dialog).getByRole("button", { name: "Pagar" }));
      expect(await screen.findByText(message)).toBeInTheDocument();
    });
  });
});
