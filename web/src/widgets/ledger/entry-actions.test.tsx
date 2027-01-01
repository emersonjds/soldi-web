import { useState } from "react";

import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { type Transaction, useTransactions } from "@/entities/transaction/transaction-queries";
import { renderWithQuery } from "@/test/render";
import { BILL_ALUGUEL, BILLS, stubApi, TRANSACTIONS, WITH_COFRINHOS } from "@/test/stub-api";

import { useEntryActions } from "./entry-actions";

vi.mock("next/navigation", () => import("@/test/next-navigation"));

const SINGLE = TRANSACTIONS[0];
const MEMBER: Transaction = {
  ...SINGLE,
  series: { id: "s1", position: 3, total: 12, last_date: "2027-09-04", open_ended: false, every: "month" },
};

const COFRINHO_ID = "c1000000-0000-4000-8000-0000000000f1";
const RESGATE: Transaction = { ...SINGLE, kind: "income", cofrinho_id: COFRINHO_ID };
const WITHDRAW = `POST /api/cofrinhos/${COFRINHO_ID}/withdraw`;
const REFUSED = { status: 422, body: { title: "Unprocessable Entity", status: 422, errors: [] } };

const Harness = ({ transaction, onClosed }: { transaction: Transaction; onClosed?: () => void }) => {
  const { open, actions } = useEntryActions(onClosed);
  return (
    <>
      <button type="button" onClick={() => open(transaction, { label: "Mercado", caption: "Diário" })}>
        Abrir
      </button>
      {actions}
      <Toaster />
    </>
  );
};

const openEntry = async (
  transaction: Transaction,
  onClosed?: () => void,
  replies: Parameters<typeof stubApi>[0] = {},
) => {
  const requests = stubApi({
    "GET /api/categories": { status: 200, body: WITH_COFRINHOS },
    [`DELETE /api/transactions/${transaction.id}`]: { status: 204 },
    "POST /api/transactions": { status: 201, body: SINGLE },
    [WITHDRAW]: { status: 201, body: RESGATE },
    ...replies,
  });
  renderWithQuery(<Harness transaction={transaction} onClosed={onClosed} />);
  await userEvent.click(screen.getByRole("button", { name: "Abrir" }));
  return requests;
};

const sent = (requests: Request[], method: string) => requests.filter((request) => request.method === method);

describe("useEntryActions", () => {
  it("opens Editar lançamento in one tap, with no Editar / Excluir menu, and reports when it closes", async () => {
    const onClosed = vi.fn();
    await openEntry(SINGLE, onClosed);

    expect(await screen.findByText("Editar lançamento")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Editar" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Excluir" })).not.toBeInTheDocument();
    await userEvent.keyboard("{Escape}");

    await waitFor(() => expect(onClosed).toHaveBeenCalledOnce());
  });

  it("deletes a single entry from the form and Desfazer re-creates it", async () => {
    const requests = await openEntry(SINGLE);

    await userEvent.click(await screen.findByRole("button", { name: "Excluir lançamento" }));

    expect(await screen.findByText("Lançamento excluído")).toBeInTheDocument();
    expect(sent(requests, "DELETE")).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Desfazer" }));
    await waitFor(() => expect(sent(requests, "POST")).toHaveLength(1));
    expect(await sent(requests, "POST")[0].json()).toMatchObject({ amount: SINGLE.amount, note: SINGLE.note });
  });

  describe("a card purchase (SOL-295)", () => {
    const CARD = { ...BILL_ALUGUEL, name: "Porto", amount: null, closing_day: 3, due_day: 10 };
    const PURCHASE: Transaction = { ...SINGLE, card_id: CARD.id, date: "2026-11-02" };
    const FATURA = `GET /api/months/2026-11/faturas/${CARD.id}`;
    const settled = (total: string, paid = total) => ({
      [FATURA]: { status: 200, body: { month: "2026-11", total, paid } },
    });
    const removeOn = async (today: string, transaction: Transaction, replies: Parameters<typeof stubApi>[0]) => {
      vi.setSystemTime(new Date(`${today}T12:00:00`));
      const requests = await openEntry(transaction, undefined, {
        "GET /api/bills": { status: 200, body: [CARD] },
        ...replies,
      });
      await screen.findByRole("button", { name: "Porto" });
      return requests;
    };
    const remove = async () => userEvent.click(await screen.findByRole("button", { name: "Excluir lançamento" }));

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("offers no Desfazer on a purchase of an archived card, which takes no new entry", async () => {
      const requests = await openEntry({ ...PURCHASE, card_id: "card-archived" }, undefined, {
        "GET /api/bills": { status: 200, body: [CARD] },
      });
      await waitFor(() => expect(requests.some(({ url }) => url.includes("/api/bills"))).toBe(true));
      await remove();

      expect(await screen.findByText("Lançamento excluído")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Desfazer" })).not.toBeInTheDocument();
    });

    it("says it for one member of a series, with no Desfazer", async () => {
      await removeOn("2026-11-20", { ...PURCHASE, series: MEMBER.series }, settled("480.00"));
      await userEvent.click(await screen.findByRole("button", { name: "Excluir da Série..." }));
      await userEvent.click(await screen.findByRole("button", { name: "Excluir" }));

      expect(await screen.findByText("Fatura de novembro passou para R$ 480,00")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Desfazer" })).not.toBeInTheDocument();
    });
  });

  describe("a card purchase waits for its toast (SOL-303)", () => {
    const CARD = { ...BILL_ALUGUEL, name: "Porto", amount: null, closing_day: 3, due_day: 10 };
    const PADARIA: Transaction = { ...SINGLE, card_id: CARD.id, date: "2026-11-02", note: "Padaria" };
    const FARMACIA: Transaction = { ...PADARIA, id: "t-farmacia", note: "Farmácia" };
    const FATURA = `/api/months/2026-11/faturas/${CARD.id}`;
    const settled = (total: string, paid = total) => ({
      [`GET ${FATURA}`]: { status: 200, body: { month: "2026-11", total, paid } },
    });

    const List = () => {
      const { open, actions } = useEntryActions();
      const purchases = useTransactions("2026-11");
      return (
        <>
          {purchases.data?.map((purchase) => (
            <button
              key={purchase.id}
              type="button"
              onClick={() => open(purchase, { label: "Mercado", caption: "Diário" })}
            >
              {purchase.note}
            </button>
          ))}
          {actions}
        </>
      );
    };
    const Screen = () => {
      const [away, setAway] = useState(false);
      return (
        <>
          {!away && <List />}
          <button type="button" onClick={() => setAway(true)}>
            Sair
          </button>
          <Toaster />
        </>
      );
    };

    const show = async (replies: Parameters<typeof stubApi>[0] = {}, today = "2026-11-20") => {
      vi.setSystemTime(new Date(`${today}T12:00:00`));
      const requests = stubApi({
        "GET /api/categories": { status: 200, body: WITH_COFRINHOS },
        "GET /api/bills": { status: 200, body: [CARD] },
        "GET /api/transactions": { status: 200, body: [PADARIA, FARMACIA] },
        [`DELETE /api/transactions/${PADARIA.id}`]: { status: 204 },
        [`DELETE /api/transactions/${FARMACIA.id}`]: { status: 204 },
        ...replies,
      });
      const { client } = renderWithQuery(<Screen />);
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const remove = async (note: string) => {
        await user.click(await screen.findByRole("button", { name: note }));
        await screen.findByRole("button", { name: "Porto" });
        await user.click(screen.getByRole("button", { name: "Excluir lançamento" }));
        await waitFor(() => expect(row(note)).not.toBeInTheDocument());
      };
      return { requests, client, user, remove };
    };
    const row = (note: string) => screen.queryByRole("button", { name: note });
    const wait = (milliseconds: number) => act(() => vi.advanceTimersByTimeAsync(milliseconds));
    const deleted = (requests: Request[]) => sent(requests, "DELETE").map(({ url }) => url.split("/").at(-1));

    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("hides the row at once, sends one DELETE when the toast closes, then says what the fatura fell to", async () => {
      const { requests, remove } = await show(settled("0.00"));
      await remove("Padaria");

      expect(screen.getByText("Lançamento excluído")).toBeInTheDocument();
      await wait(3000);
      expect(deleted(requests)).toEqual([]);
      await wait(2500);

      expect(await screen.findByText("Fatura de novembro passou para R$ 0,00")).toBeInTheDocument();
      expect(deleted(requests)).toEqual([PADARIA.id]);
      expect(row("Padaria")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Desfazer" })).not.toBeInTheDocument();
    });

    it.each([
      ["part paid", "2026-11-20", settled("520.00", "300.00")],
      ["unread", "2026-11-20", {}],
      ["still ahead", "2026-11-09", settled("520.00", "0.00")],
    ])("adds no sentence when the fatura is %s", async (_case, today, replies) => {
      const { requests, remove } = await show(replies, today);
      await remove("Padaria");
      await wait(5500);

      await waitFor(() => expect(requests.filter(({ url }) => url.endsWith(FATURA))).toHaveLength(1));
      await wait(500);
      expect(screen.queryByText(/passou para/)).not.toBeInTheDocument();
    });

    it("says it for a fatura paid in full before its day", async () => {
      const { remove } = await show(settled("480.00"), "2026-11-09");
      await remove("Padaria");
      await wait(5500);

      expect(await screen.findByText("Fatura de novembro passou para R$ 480,00")).toBeInTheDocument();
    });

    it("brings the row back on Desfazer with no DELETE and no POST", async () => {
      const { requests, user, remove } = await show();
      await remove("Padaria");
      await user.click(screen.getByRole("button", { name: "Desfazer" }));

      expect(row("Padaria")).toBeInTheDocument();
      await wait(6000);
      expect(requests.filter(({ method }) => method !== "GET")).toEqual([]);
    });

    it("keeps the row away through a refetch", async () => {
      const { requests, client, remove } = await show();
      await remove("Padaria");
      const reads = () => requests.filter(({ url }) => url.includes("/api/transactions?")).length;
      const before = reads();
      await act(() => client.invalidateQueries({ queryKey: ["transactions"] }));

      expect(reads()).toBe(before + 1);
      expect(row("Farmácia")).toBeInTheDocument();
      expect(row("Padaria")).not.toBeInTheDocument();
    });

    it("counts each of two purchases on its own", async () => {
      const { requests, user, remove } = await show();
      await remove("Padaria");
      await wait(3000);
      await remove("Farmácia");
      await wait(2000);

      await waitFor(() => expect(deleted(requests)).toEqual([PADARIA.id]));
      await waitFor(() => expect(screen.getAllByRole("button", { name: "Desfazer" })).toHaveLength(1));
      await user.click(screen.getByRole("button", { name: "Desfazer" }));
      expect(row("Farmácia")).toBeInTheDocument();
      await wait(6000);
      expect(deleted(requests)).toEqual([PADARIA.id]);
    });

    it.each([
      ["the page goes away", () => window.dispatchEvent(new Event("pagehide"))],
      [
        "the tab hides",
        () => {
          vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
          document.dispatchEvent(new Event("visibilitychange"));
        },
      ],
      ["the route changes", () => screen.getByRole("button", { name: "Sair" }).click()],
    ])("sends the waiting DELETE with keepalive and closes the toast when %s", async (_case, leave) => {
      const { requests, remove } = await show();
      await remove("Padaria");
      act(() => void leave());

      await waitFor(() => expect(deleted(requests)).toEqual([PADARIA.id]));
      expect(sent(requests, "DELETE")[0].keepalive).toBe(true);
      await wait(500);
      expect(screen.queryByRole("button", { name: "Desfazer" })).not.toBeInTheDocument();
      await wait(6000);
      expect(deleted(requests)).toHaveLength(1);
    });

    it("brings the row back with the error when the DELETE fails", async () => {
      const { remove } = await show({ [`DELETE /api/transactions/${PADARIA.id}`]: { status: 500 } });
      await remove("Padaria");
      await wait(5500);

      expect(await screen.findByText("Não foi possível excluir o lançamento.")).toBeInTheDocument();
      await waitFor(() => expect(row("Padaria")).toBeInTheDocument());
    });
  });

  it("takes the money back again when Desfazer follows the deletion of a resgate (SOL-286)", async () => {
    const requests = await openEntry(RESGATE);

    await userEvent.click(await screen.findByRole("button", { name: "Excluir lançamento" }));
    await userEvent.click(await screen.findByRole("button", { name: "Desfazer" }));

    await waitFor(() => expect(sent(requests, "POST")).toHaveLength(1));
    const [again] = sent(requests, "POST");
    expect(new URL(again.url).pathname).toBe(`/api/cofrinhos/${COFRINHO_ID}/withdraw`);
    expect(await again.json()).toEqual({ date: RESGATE.date, amount: RESGATE.amount, note: RESGATE.note ?? null });
  });

  it.each([
    ["an entry", SINGLE],
    ["a resgate", RESGATE],
  ])("says so when Desfazer cannot bring %s back", async (_name, transaction) => {
    await openEntry(transaction, undefined, { "POST /api/transactions": REFUSED, [WITHDRAW]: REFUSED });

    await userEvent.click(await screen.findByRole("button", { name: "Excluir lançamento" }));
    await userEvent.click(await screen.findByRole("button", { name: "Desfazer" }));

    expect(await screen.findByText("Não foi possível desfazer. Lance de novo.")).toBeInTheDocument();
  });

  it("takes a conta's payment out of its month alone, and Desfazer pays the conta again (SOL-300)", async () => {
    const payment: Transaction = {
      ...TRANSACTIONS[1],
      recurring_bill_id: BILL_ALUGUEL.id,
      bill_month: "2026-11-01",
    };
    const requests = await openEntry(payment, undefined, {
      "GET /api/bills": { status: 200, body: BILLS },
      [`POST /api/bills/${BILL_ALUGUEL.id}/pay`]: { status: 201, body: payment },
    });

    const remove = await screen.findByRole("button", { name: "Excluir só de novembro" });
    expect(screen.queryByRole("button", { name: "Excluir lançamento" })).not.toBeInTheDocument();
    await userEvent.click(remove);
    expect(await screen.findByText("Aluguel Residencial saiu de novembro")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Desfazer" }));

    await waitFor(() => expect(sent(requests, "POST")).toHaveLength(1));
    expect(new URL(sent(requests, "POST")[0].url).pathname).toBe(`/api/bills/${BILL_ALUGUEL.id}/pay`);
  });

  it("makes no loose entry when a payment is deleted and undone with the contas out of reach (SOL-300)", async () => {
    const payment: Transaction = { ...TRANSACTIONS[1], recurring_bill_id: BILL_ALUGUEL.id, bill_month: "2026-11-01" };
    const requests = await openEntry(payment, undefined, {
      "GET /api/bills": { status: 500, body: { title: "Erro", status: 500, errors: [] } },
      [`POST /api/bills/${BILL_ALUGUEL.id}/pay`]: { status: 201, body: payment },
    });

    await userEvent.click(await screen.findByRole("button", { name: "Excluir lançamento" }));
    await userEvent.click(await screen.findByRole("button", { name: "Desfazer" }));

    await waitFor(() => expect(sent(requests, "POST")).toHaveLength(1));
    expect(new URL(sent(requests, "POST")[0].url).pathname).toBe(`/api/bills/${BILL_ALUGUEL.id}/pay`);
  });

  it("keeps Excluir lançamento on a fatura's payment (SOL-300)", async () => {
    const card = { ...BILL_ALUGUEL, name: "Porto", amount: null, closing_day: 3 };
    await openEntry({ ...TRANSACTIONS[1], recurring_bill_id: card.id, bill_month: "2026-11-01" }, undefined, {
      "GET /api/bills": { status: 200, body: [card] },
    });

    await waitFor(() => expect(screen.getByRole("button", { name: "Editar cartão" })).toBeEnabled());
    expect(screen.getByRole("button", { name: "Excluir lançamento" })).toBeInTheDocument();
  });

  it("asks Excluir quais? for a series member and confirms Toda a série", async () => {
    const requests = await openEntry(MEMBER);

    await userEvent.click(await screen.findByRole("button", { name: "Excluir da Série..." }));
    expect(await screen.findByText("Excluir quais?")).toBeVisible();
    await userEvent.click(screen.getByRole("radio", { name: /^Toda a série/ }));
    await userEvent.click(screen.getByRole("button", { name: "Excluir" }));
    await userEvent.click(await screen.findByRole("button", { name: "Excluir toda a série" }));

    await waitFor(() => expect(sent(requests, "DELETE")).toHaveLength(1));
    expect(new URL(sent(requests, "DELETE")[0].url).searchParams.get("scope")).toBe("all");
  });
});
