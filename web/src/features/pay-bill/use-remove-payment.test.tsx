import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { describe, expect, it } from "vitest";

import type { Transaction } from "@/entities/transaction/transaction-queries";
import { renderWithQuery } from "@/test/render";
import { BILL_ALUGUEL, BILLS, problem, stubApi, TRANSACTIONS } from "@/test/stub-api";

import { useRemovePayment } from "./use-remove-payment";

const PAYMENT: Transaction = {
  ...TRANSACTIONS[1],
  date: "2026-12-02",
  amount: "2300.00",
  note: "Com multa",
  recurring_bill_id: BILL_ALUGUEL.id,
  bill_month: "2026-11-01",
};
const PAID_AGAIN: Transaction = { ...PAYMENT, id: "t-again", note: null };
const CARD = { ...BILL_ALUGUEL, amount: null, closing_day: 3 };

const DELETE = `DELETE /api/transactions/${PAYMENT.id}`;
const PAY = `POST /api/bills/${BILL_ALUGUEL.id}/pay`;
const NOTE = "PATCH /api/transactions/t-again";
const FAILED = { status: 500, body: problem(500, "Falhou.") };

const Harness = ({ payment }: { payment: Transaction }) => {
  const removal = useRemovePayment(payment);
  return (
    <>
      {removal ? (
        <button type="button" onClick={removal.remove}>
          {removal.label}
        </button>
      ) : (
        <p>sem conta</p>
      )}
      <Toaster />
    </>
  );
};

const show = (payment: Transaction, replies: Parameters<typeof stubApi>[0] = {}) => {
  const requests = stubApi({
    "GET /api/bills": { status: 200, body: BILLS },
    [DELETE]: { status: 204 },
    [PAY]: { status: 201, body: PAID_AGAIN },
    [NOTE]: { status: 200, body: { ...PAID_AGAIN, note: PAYMENT.note } },
    ...replies,
  });
  renderWithQuery(<Harness payment={payment} />);
  return requests;
};

const sent = (requests: Request[], method: string) => requests.filter((request) => request.method === method);
const undo = async () => userEvent.click(await screen.findByRole("button", { name: "Desfazer" }));

describe("useRemovePayment (SOL-300)", () => {
  it("takes the conta out of the month it settles, and Desfazer pays that month again with its date, amount and note", async () => {
    const requests = show(PAYMENT);

    await userEvent.click(await screen.findByRole("button", { name: "Excluir só de novembro" }));
    expect(await screen.findByText("Aluguel Residencial saiu de novembro")).toBeInTheDocument();
    expect(sent(requests, "DELETE")).toHaveLength(1);
    await undo();

    await waitFor(() => expect(sent(requests, "PATCH")).toHaveLength(1));
    const [paid] = sent(requests, "POST");
    expect(sent(requests, "POST")).toHaveLength(1);
    expect(new URL(paid.url).pathname).toBe(`/api/bills/${BILL_ALUGUEL.id}/pay`);
    expect(new URL(paid.url).searchParams.get("month")).toBe("2026-11");
    expect(await paid.json()).toEqual({ date: "2026-12-02", amount: "2300.00" });
    const [noted] = sent(requests, "PATCH");
    expect(new URL(noted.url).pathname).toBe("/api/transactions/t-again");
    expect(await noted.json()).toEqual({ note: "Com multa" });
  });

  it("reads the month from the date when the payment has no month of its own, and sends no empty note", async () => {
    const requests = show({ ...PAYMENT, bill_month: null, note: null });

    await userEvent.click(await screen.findByRole("button", { name: "Excluir só de dezembro" }));
    await undo();

    await waitFor(() => expect(sent(requests, "POST")).toHaveLength(1));
    expect(new URL(sent(requests, "POST")[0].url).searchParams.get("month")).toBe("2026-12");
    await waitFor(() => expect(sent(requests, "GET").length).toBeGreaterThan(1));
    expect(sent(requests, "PATCH")).toHaveLength(0);
  });

  it("deletes and pays once on a double tap", async () => {
    const requests = show({ ...PAYMENT, note: null });

    const remove = await screen.findByRole("button", { name: "Excluir só de novembro" });
    await userEvent.dblClick(remove);
    const again = await screen.findByRole("button", { name: "Desfazer" });
    fireEvent.click(again);
    fireEvent.click(again);

    await waitFor(() => expect(sent(requests, "POST")).toHaveLength(1));
    expect(await screen.findByText("Aluguel Residencial saiu de novembro")).toBeInTheDocument();
    expect(sent(requests, "DELETE")).toHaveLength(1);
    expect(sent(requests, "POST")).toHaveLength(1);
  });

  it.each([
    ["an archived conta", { ...PAYMENT, recurring_bill_id: "b-archived" }],
    ["an entry of no conta", { ...PAYMENT, recurring_bill_id: null }],
    [
      "a series member",
      {
        ...PAYMENT,
        series: {
          id: "s1",
          position: 1,
          total: 2,
          last_date: "2027-01-02",
          open_ended: false,
          every: "month" as const,
        },
      },
    ],
  ])("leaves %s to its own path", async (_name, payment) => {
    show(payment);

    expect(await screen.findByText("sem conta")).toBeInTheDocument();
  });

  it.each([
    ["have not loaded", undefined],
    ["failed to load", FAILED],
  ])("still links the payment on Desfazer when the contas %s", async (_name, failure) => {
    const requests = show(PAYMENT, failure && { "GET /api/bills": failure });
    if (failure) await waitFor(() => expect(sent(requests, "GET")).toHaveLength(1));

    fireEvent.click(screen.getByRole("button", { name: "Excluir lançamento" }));
    expect(await screen.findByText("Lançamento excluído")).toBeInTheDocument();
    await undo();

    await waitFor(() => expect(sent(requests, "POST")).toHaveLength(1));
    const [paid] = sent(requests, "POST");
    expect(new URL(paid.url).pathname).toBe(`/api/bills/${BILL_ALUGUEL.id}/pay`);
    expect(new URL(paid.url).searchParams.get("month")).toBe("2026-11");
  });

  it("keeps a fatura's words and links its payment again", async () => {
    const requests = show(PAYMENT, { "GET /api/bills": { status: 200, body: [CARD] } });

    await userEvent.click(await screen.findByRole("button", { name: "Excluir lançamento" }));
    expect(await screen.findByText("Lançamento excluído")).toBeInTheDocument();
    await undo();

    await waitFor(() => expect(sent(requests, "POST")).toHaveLength(1));
    expect(new URL(sent(requests, "POST")[0].url).pathname).toBe(`/api/bills/${BILL_ALUGUEL.id}/pay`);
  });

  it.each([
    ["a conta", BILL_ALUGUEL, "Excluir só de novembro", "Não foi possível excluir deste mês. Tente de novo."],
    ["a fatura", CARD, "Excluir lançamento", "Não foi possível excluir o lançamento."],
  ])("says so when %s cannot be deleted", async (_name, bill, label, message) => {
    show(PAYMENT, { "GET /api/bills": { status: 200, body: [bill] }, [DELETE]: FAILED });

    await userEvent.click(await screen.findByRole("button", { name: label }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Desfazer" })).not.toBeInTheDocument();
  });

  it("says so when the payment cannot come back", async () => {
    const requests = show(PAYMENT, { [PAY]: FAILED });

    await userEvent.click(await screen.findByRole("button", { name: "Excluir só de novembro" }));
    await undo();

    expect(await screen.findByText("Não foi possível desfazer. Tente de novo.")).toBeInTheDocument();
    expect(sent(requests, "PATCH")).toHaveLength(0);
  });

  it("says only the note is missing when the payment came back without it", async () => {
    show(PAYMENT, { [NOTE]: FAILED });

    await userEvent.click(await screen.findByRole("button", { name: "Excluir só de novembro" }));
    await undo();

    expect(await screen.findByText("O pagamento voltou, mas sem a observação.")).toBeInTheDocument();
    expect(screen.queryByText("Não foi possível desfazer. Tente de novo.")).not.toBeInTheDocument();
  });
});
