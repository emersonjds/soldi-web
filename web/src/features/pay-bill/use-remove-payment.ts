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

/** SOL-300: takes a conta's payment out of the one month it settles; undefined for an entry of no conta, of an archived one or of a series. While the contas are not loaded it reads as a plain entry, still linked on Desfazer. */
export const useRemovePayment = (payment: Transaction | undefined) => {
  const bills = useBills({ includeInactive: true });
  const deletion = useDeleteTransaction();
  const pay = usePayBill();
  const update = useUpdateTransaction();
  const removedId = useRef<string>(undefined);
  const billId = payment?.recurring_bill_id;
  const bill = bills.data?.find(({ id }) => id === billId);
  if (!payment || !billId || payment.series || (bills.data && !bill)) return undefined;

  const month = (payment.bill_month ?? payment.date).slice(0, 7);
  const monthLabel = monthName(month, month);
  const conta = bill?.closing_day == null ? bill : undefined;

  // The toast outlives this screen, where mutate's own callbacks would not run.
  const payAgain = async () => {
    const { date, amount, note } = payment;
    const paid = await pay.mutateAsync({ billId, month, date, amount }).catch(() => undefined);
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
          toast(conta ? `${conta.name} saiu de ${monthLabel}` : "Lançamento excluído", {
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
            conta
              ? "Não foi possível excluir deste mês. Tente de novo."
              : (problemMessage(error) ?? "Não foi possível excluir o lançamento."),
          );
        },
      },
    );
  };

  return { label: conta ? `Excluir só de ${monthLabel}` : "Excluir lançamento", remove };
};
