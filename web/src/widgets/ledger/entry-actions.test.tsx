import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { describe, expect, it, vi } from "vitest";

import type { Transaction } from "@/entities/transaction/transaction-queries";
import { renderWithQuery } from "@/test/render";
import { stubApi, TRANSACTIONS, WITH_COFRINHOS } from "@/test/stub-api";

import { useEntryActions } from "./entry-actions";

vi.mock("next/navigation", () => import("@/test/next-navigation"));

const SINGLE = TRANSACTIONS[0];
const MEMBER: Transaction = {
  ...SINGLE,
  series: { id: "s1", position: 3, total: 12, last_date: "2027-09-04", open_ended: false, every: "month" },
};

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

const openEntry = async (transaction: Transaction, onClosed?: () => void) => {
  const requests = stubApi({
    "GET /api/categories": { status: 200, body: WITH_COFRINHOS },
    [`DELETE /api/transactions/${transaction.id}`]: { status: 204 },
    "POST /api/transactions": { status: 201, body: SINGLE },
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
