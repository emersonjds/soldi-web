"use client";

import { type ReactNode, useState } from "react";

import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useCards } from "@/entities/bill/bill-queries";
import { useWithdraw } from "@/entities/cofrinho/cofrinho-queries";
import { ScopeRadio } from "@/entities/transaction/scope-radio";
import { SeriesAllDialog } from "@/entities/transaction/series-all-dialog";
import {
  type Scope,
  type Transaction,
  useCreateTransaction,
  useDeleteTransaction,
  useHiddenTransactions,
} from "@/entities/transaction/transaction-queries";
import { TransactionSheet } from "@/features/add-transaction/transaction-sheet";
import { useFaturaChange } from "@/features/add-transaction/use-fatura-change";
import { EditBillSheet } from "@/features/edit-bill/edit-bill-sheet";
import { useRemovePayment } from "@/features/pay-bill/use-remove-payment";
import { problemMessage } from "@/shared/api/client";
import { usePendingDeletes } from "@/shared/lib/use-pending-deletes";

/** `card`: the name of the card the entry went on (D28). */
export type Entry = { label: string; caption: string; card?: string; fatura?: string };

export const titleOf = (transaction: Transaction, entry: Entry) => transaction.note || entry.label;

/** `onClosed` runs once the last of its sheets closes, in place of the focus going back to where it was. */
export const useEntryActions = (
  onClosed?: () => void,
): {
  open: (transaction: Transaction, entry: Entry) => void;
  actions: ReactNode;
} => {
  const [selected, setSelected] = useState<{ transaction: Transaction; entry: Entry } | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [asking, setAsking] = useState(false);
  const [scope, setScope] = useState<Scope>("this");
  const create = useCreateTransaction();
  const withdraw = useWithdraw();
  const remove = useDeleteTransaction();
  const pending = usePendingDeletes();
  const { hide, restore } = useHiddenTransactions();
  const fatura = useFaturaChange();
  const cards = useCards({ includeInactive: true });
  const transaction = selected?.transaction;
  const payment = useRemovePayment(transaction);

  const open = (transaction: Transaction, entry: Entry) => {
    setSelected({ transaction, entry });
    setConfirming(false);
    setScope("this");
    setEditing(true);
  };

  const recreate = ({ date, amount, kind, category, cofrinho_id: categoryId, note = null }: Transaction) => {
    const outcome = { onError: () => toast.error("Não foi possível desfazer. Lance de novo.") };
    // The API takes a resgate only through its cofrinho.
    if (categoryId) return withdraw.mutate({ categoryId, date, amount, note }, outcome);
    create.mutate({ date, amount, kind, category_id: category.id, note, category }, outcome);
  };

  const refused = (error: unknown) => toast.error(problemMessage(error) ?? "Não foi possível excluir o lançamento.");

  // A new POST would not bring back what the DELETE takes from the fatura's payment (SOL-303).
  const destroyLater = (purchase: Transaction) => {
    hide(purchase.id);
    const commit = async () => {
      if (!pending.current.delete(purchase.id)) return;
      toast.dismiss(toastId);
      try {
        // mutate's own callbacks do not run once this screen is gone or another delete starts.
        await remove.mutateAsync({ id: purchase.id });
      } catch (error) {
        restore(purchase.id);
        return refused(error);
      }
      const [message] = await fatura.changed(purchase);
      if (message) toast(message);
    };
    pending.current.set(purchase.id, commit);
    const toastId = toast("Lançamento excluído", {
      duration: 5000,
      action: {
        label: "Desfazer",
        onClick: () => {
          if (pending.current.delete(purchase.id)) restore(purchase.id);
        },
      },
      onAutoClose: commit,
      onDismiss: commit,
    });
  };

  // Desfazer would re-create a member outside its series.
  const destroy = (transaction: Transaction) => {
    setConfirming(false);
    // The API never lists an archived card.
    const archivedCard = cards.data && !cards.data.some(({ id }) => id === transaction.card_id);
    if (transaction.card_id && !transaction.series && !archivedCard) return destroyLater(transaction);
    remove.mutate(
      { id: transaction.id, scope: transaction.series ? scope : undefined },
      {
        onSuccess: async () => {
          if (transaction.series && scope !== "this") return toast("Série excluída");
          const [message = "Lançamento excluído"] = await fatura.changed(transaction);
          if (transaction.series || transaction.card_id) return toast(message);
          toast(message, {
            duration: 5000,
            action: {
              label: "Desfazer",
              onClick: () => recreate(transaction),
            },
          });
        },
        onError: refused,
      },
    );
  };

  const closed = (event: Event) => {
    if (!onClosed || confirming || editing) return;
    event.preventDefault();
    onClosed();
  };

  const actions = (
    <>
      <Sheet open={confirming} onOpenChange={setConfirming}>
        <SheetContent
          side="bottom"
          onCloseAutoFocus={closed}
          className="mx-auto max-w-lg gap-2 rounded-t-3xl px-4 pt-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
        >
          <SheetTitle className="pr-12 text-lg font-bold">
            {selected && titleOf(selected.transaction, selected.entry)}
          </SheetTitle>
          <SheetDescription>{selected && `${selected.entry.caption} · ${selected.entry.label}`}</SheetDescription>
          {transaction?.series && (
            <>
              <ScopeRadio
                legend="Excluir quais?"
                mode="delete"
                series={transaction.series}
                date={transaction.date}
                value={scope}
                onChange={setScope}
              />
              <Button
                variant="destructive"
                className="mt-2 min-h-12 text-base"
                onClick={() => (scope === "all" ? setAsking(true) : destroy(transaction))}
              >
                Excluir
              </Button>
              <SeriesAllDialog
                mode="delete"
                position={transaction.series.position}
                total={transaction.series.total}
                open={asking}
                onOpenChange={setAsking}
                onConfirm={() => destroy(transaction)}
              />
              <Button variant="ghost" className="min-h-12 text-base" onClick={() => setConfirming(false)}>
                Cancelar
              </Button>
            </>
          )}
        </SheetContent>
      </Sheet>
      <TransactionSheet
        open={editing}
        onOpenChange={setEditing}
        transaction={transaction}
        billSheet={(props) => <EditBillSheet open {...props} />}
        onDelete={
          payment?.remove ?? (() => (transaction?.series ? setConfirming(true) : transaction && destroy(transaction)))
        }
        deleteLabel={payment?.label}
        onCloseAutoFocus={closed}
      />
    </>
  );

  return { open, actions };
};
