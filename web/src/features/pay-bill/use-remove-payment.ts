import { useRef } from "react";

import { toast } from "sonner";

import { useBills, usePayBill } from "@/entities/bill/bill-queries";
import {
  type Transaction,
  useCreateTransaction,
  useDeleteTransaction,
  useUpdateTransaction,
} from "@/entities/transaction/transaction-queries";
import { hasStatus, problemMessage } from "@/shared/api/client";
import { monthName } from "@/shared/lib/date";

/** SOL-300: takes a conta's payment out of the one month it settles; undefined for an entry of no conta, of an archived one or of a series. While the contas are not loaded it reads as a plain entry, still linked on Desfazer. */
export const useRemovePayment = (payment: Transaction | undefined) => {
  const bills = useBills({ includeInactive: true });
  const deletion = useDeleteTransaction();
  const pay = usePayBill();
  const update = useUpdateTransaction();
  const create = useCreateTransaction();
  const removedId = useRef<string>(undefined);
  const billId = payment?.recurring_bill_id;
  const bill = bills.data?.find(({ id }) => id === billId);
  if (!payment || !billId || payment.series || (bills.data && !bill)) return undefined;

  const month = (payment.bill_month ?? payment.date).slice(0, 7);
  const monthLabel = monthName(month, month);
  const conta = bill?.closing_day == null ? bill : undefined;

  // mutate's own callbacks do not run once this screen is gone or another delete starts.
  const payAgain = async () => {
    const { date, amount, kind, note, category } = payment;
    try {
      const paid = await pay.mutateAsync({ billId, month, date, amount, undo: true });
      const moved = category.id !== paid.category.id;
      if (!note && !moved) return;
      const lost = [note && "a observação", moved && "a categoria que tinha"].filter(Boolean).join(" e ");
      await update
        .mutateAsync({ id: paid.id, ...(note && { note }), ...(moved && { category_id: category.id }) })
        .catch(() => toast.error(`O pagamento voltou, mas sem ${lost}.`));
    } catch (error) {
      // The API pays no archived conta.
      if (!hasStatus(error, 404)) return toast.error("Não foi possível desfazer. Tente de novo.");
      await create
        .mutateAsync({ date, amount, kind, category_id: category.id, note, category })
        .catch(() => toast.error("Não foi possível desfazer. Lance de novo."));
    }
  };

  const remove = async () => {
    if (removedId.current === payment.id) return;
    removedId.current = payment.id;
    let undone = false;
    try {
      await deletion.mutateAsync({ id: payment.id });
    } catch (error) {
      if (removedId.current === payment.id) removedId.current = undefined;
      return toast.error(
        conta
          ? "Não foi possível excluir deste mês. Tente de novo."
          : (problemMessage(error) ?? "Não foi possível excluir o lançamento."),
      );
    }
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
    });
  };

  return { label: conta ? `Excluir só de ${monthLabel}` : "Excluir lançamento", remove };
};
