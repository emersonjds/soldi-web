import { useState } from "react";

import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
const MOVED: Transaction = { ...PAYMENT, category: { ...PAYMENT.category, id: "c-moved" } };
const CARD = { ...BILL_ALUGUEL, amount: null, closing_day: 3 };

const DELETE = `DELETE /api/transactions/${PAYMENT.id}`;
const PAY = `POST /api/bills/${BILL_ALUGUEL.id}/pay`;
const NOTE = "PATCH /api/transactions/t-again";
const ENTRY = "POST /api/transactions";
const NOT_FOUND = { status: 404, body: problem(404, "Not found.") };
const FAILED = { status: 500, body: problem(500, "Falhou.") };

const RemoveButton = ({ payment }: { payment: Transaction }) => {
  const removal = useRemovePayment(payment);
  if (!removal) return <p>sem conta</p>;
  return (
    <button type="button" onClick={removal.remove}>
      {removal.label}
    </button>
  );
};

const Harness = ({ payment, next }: { payment: Transaction; next?: Transaction }) => {
  const [shown, setShown] = useState<Transaction | undefined>(payment);
  return (
    <>
      {shown && <RemoveButton payment={shown} />}
      <button type="button" onClick={() => setShown(next)}>
        Seguir
      </button>
      <Toaster />
    </>
  );
};

const show = (payment: Transaction, replies: Parameters<typeof stubApi>[0] = {}, next?: Transaction) => {
  const requests = stubApi({
    "GET /api/bills": { status: 200, body: BILLS },
    [DELETE]: { status: 204 },
    [PAY]: { status: 201, body: PAID_AGAIN },
    [NOTE]: { status: 200, body: { ...PAID_AGAIN, note: PAYMENT.note } },
    ...replies,
  });
  renderWithQuery(<Harness payment={payment} next={next} />);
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

  it.each([
    ["with its note", MOVED, { note: "Com multa", category_id: "c-moved" }],
    ["alone", { ...MOVED, note: null }, { category_id: "c-moved" }],
  ])("brings back the category the person had chosen, %s, in one change", async (_name, payment, body) => {
    const requests = show(payment);

    await userEvent.click(await screen.findByRole("button", { name: "Excluir só de novembro" }));
    await undo();

    await waitFor(() => expect(sent(requests, "PATCH")).toHaveLength(1));
    expect(await sent(requests, "PATCH")[0].json()).toEqual(body);
  });

  it("gives each delete its own toast and Desfazer when a second one starts before the first ends", async () => {
    const december = { ...PAYMENT, id: "t-december", bill_month: "2026-12-01" };
    const requests = show(PAYMENT, { "DELETE /api/transactions/t-december": { status: 204 } }, december);

    fireEvent.click(await screen.findByRole("button", { name: "Excluir só de novembro" }));
    fireEvent.click(screen.getByRole("button", { name: "Seguir" }));
    fireEvent.click(screen.getByRole("button", { name: "Excluir só de dezembro" }));

    expect(await screen.findByText("Aluguel Residencial saiu de novembro")).toBeInTheDocument();
    expect(await screen.findByText("Aluguel Residencial saiu de dezembro")).toBeInTheDocument();
    for (const button of screen.getAllByRole("button", { name: "Desfazer" })) fireEvent.click(button);
    await waitFor(() => expect(sent(requests, "POST")).toHaveLength(2));
    const months = sent(requests, "POST").map(({ url }) => new URL(url).searchParams.get("month"));
    expect(months.sort()).toEqual(["2026-11", "2026-12"]);
  });

  it("still tells and undoes once the screen is gone", async () => {
    const requests = show(PAYMENT);

    fireEvent.click(await screen.findByRole("button", { name: "Excluir só de novembro" }));
    fireEvent.click(screen.getByRole("button", { name: "Seguir" }));

    expect(await screen.findByText("Aluguel Residencial saiu de novembro")).toBeInTheDocument();
    await undo();
    await waitFor(() => expect(sent(requests, "PATCH")).toHaveLength(1));
  });

  describe("a conta that turns out archived, the contas not loaded", () => {
    const ARCHIVED = { "GET /api/bills": FAILED, [PAY]: NOT_FOUND };
    const removeAndUndo = async () => {
      await userEvent.click(await screen.findByRole("button", { name: "Excluir lançamento" }));
      await undo();
    };

    it("brings the entry back on its own on Desfazer", async () => {
      const requests = show(MOVED, { ...ARCHIVED, [ENTRY]: { status: 201, body: MOVED } });

      await removeAndUndo();

      await waitFor(() => expect(sent(requests, "POST")).toHaveLength(2));
      const created = sent(requests, "POST")[1];
      expect(new URL(created.url).pathname).toBe("/api/transactions");
      expect(await created.json()).toEqual({
        date: "2026-12-02",
        amount: "2300.00",
        kind: "bill",
        category_id: "c-moved",
        note: "Com multa",
      });
      expect(sent(requests, "PATCH")).toHaveLength(0);
      expect(screen.queryByText(/^Não foi possível desfazer/)).not.toBeInTheDocument();
    });

    it("says so when the entry cannot come back either", async () => {
      show(PAYMENT, { ...ARCHIVED, [ENTRY]: FAILED });

      await removeAndUndo();

      expect(await screen.findByText("Não foi possível desfazer. Lance de novo.")).toBeInTheDocument();
      expect(screen.queryByText("Não foi possível desfazer. Tente de novo.")).not.toBeInTheDocument();
    });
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

  it("pays the fatura of an archived card again on Desfazer, though the contas never list it (SOL-295)", async () => {
    const requests = show(
      { ...PAYMENT, recurring_bill_id: "b-archived" },
      { "POST /api/bills/b-archived/pay": { status: 201, body: PAID_AGAIN } },
    );
    await waitFor(() => expect(sent(requests, "GET")).toHaveLength(1));
    await userEvent.click(screen.getByRole("button", { name: "Excluir lançamento" }));
    await undo();

    await waitFor(() => expect(sent(requests, "POST")).toHaveLength(1));
    expect(sent(requests, "POST")[0].url).toContain("/api/bills/b-archived/pay?month=2026-11");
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

  describe("a fatura's payment", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it.each([
      ["the day before it is due", "2026-11-29", "2026-11-01", 31, "Pagamento desfeito"],
      [
        "on its due day, the month's last",
        "2026-11-30",
        "2026-11-01",
        31,
        "R$ 2.300,00 passou para a fatura de dezembro",
      ],
      ["into the next year", "2027-01-01", "2026-12-01", 10, "R$ 2.300,00 passou para a fatura de janeiro de 2027"],
      ["on 29 February", "2028-02-29", "2028-02-01", 30, "R$ 2.300,00 passou para a fatura de março"],
    ])(
      "says where the money went %s, and links it again on Desfazer",
      async (_case, today, month, due_day, message) => {
        vi.setSystemTime(new Date(`${today}T12:00:00`));
        const requests = show(
          { ...PAYMENT, bill_month: month },
          { "GET /api/bills": { status: 200, body: [{ ...CARD, due_day }] } },
        );
        await userEvent.click(await screen.findByRole("button", { name: "Excluir lançamento" }));

        expect(await screen.findByText(message)).toBeInTheDocument();
        await undo();
        await waitFor(() => expect(sent(requests, "POST")).toHaveLength(1));
        expect(new URL(sent(requests, "POST")[0].url).pathname).toBe(`/api/bills/${BILL_ALUGUEL.id}/pay`);
      },
    );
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
    expect(sent(requests, "POST")).toHaveLength(1);
  });

  it.each([
    ["the note", PAYMENT, "O pagamento voltou, mas sem a observação."],
    ["the category", { ...MOVED, note: null }, "O pagamento voltou, mas sem a categoria que tinha."],
    ["the note and the category", MOVED, "O pagamento voltou, mas sem a observação e a categoria que tinha."],
  ])("says only %s is missing when the payment came back without it", async (_name, payment, message) => {
    show(payment, { [NOTE]: FAILED });

    await userEvent.click(await screen.findByRole("button", { name: "Excluir só de novembro" }));
    await undo();

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.queryByText("Não foi possível desfazer. Tente de novo.")).not.toBeInTheDocument();
  });
});
