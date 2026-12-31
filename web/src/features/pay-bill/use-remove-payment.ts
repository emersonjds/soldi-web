import { useRef } from "react";

import { toast } from "sonner";

import { useBills, usePayBill } from "@/entities/bill/bill-queries";
import {
  type Transaction,
  useDeleteTransaction,
  useUpdateTransaction,
} from "@/entities/transaction/transaction-queries";
import { problemMessage } from "@/shared/api/client";
import { monthName } from "@/shared/lib/date";

/** SOL-300: takes a conta's payment out of the one month it settles; undefined for an entry of no known conta or of a series. */
export const useRemovePayment = (payment: Transaction | undefined) => {
  const bills = useBills({ includeInactive: true });
  const deletion = useDeleteTransaction();
  const pay = usePayBill();
  const update = useUpdateTransaction();
  const removedId = useRef<string>(undefined);
  const bill = bills.data?.find(({ id }) => id === payment?.recurring_bill_id);
  if (!payment || !bill || payment.series) return undefined;

  const month = (payment.bill_month ?? payment.date).slice(0, 7);
  const monthLabel = monthName(month, month);
  const isCard = bill.closing_day != null;

  // The toast outlives this screen, where mutate's own callbacks would not run.
  const payAgain = async () => {
    const { date, amount, note } = payment;
    const paid = await pay.mutateAsync({ billId: bill.id, month, date, amount }).catch(() => undefined);
    if (!paid) return toast.error("Não foi possível desfazer. Tente de novo.");
    if (!note) return;
    await update
      .mutateAsync({ id: paid.id, note })
      .catch(() => toast.error("O pagamento voltou, mas sem a observação."));
  };

  const remove = () => {
    if (removedId.current === payment.id) return;
    removedId.current = payment.id;
    let undone = false;
    deletion.mutate(
      { id: payment.id },
      {
        onSuccess: () =>
          toast(isCard ? "Lançamento excluído" : `${bill.name} saiu de ${monthLabel}`, {
            duration: 5000,
            action: {
              label: "Desfazer",
              onClick: () => {
                if (undone) return;
                undone = true;
                void payAgain();
              },
            },
          }),
        onError: (error) => {
          removedId.current = undefined;
          toast.error(
            isCard
              ? (problemMessage(error) ?? "Não foi possível excluir o lançamento.")
              : "Não foi possível excluir deste mês. Tente de novo.",
          );
        },
      },
    );
  };

  return { label: isCard ? "Excluir lançamento" : `Excluir só de ${monthLabel}`, remove };
};
