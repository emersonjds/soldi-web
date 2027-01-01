import { useQueryClient } from "@tanstack/react-query";

import { type Bill, billsQuery } from "@/entities/bill/bill-queries";
import { faturaDue } from "@/entities/bill/fatura-due";
import { faturaQuery } from "@/entities/bill/fatura-query";
import { monthQuery } from "@/entities/month/month-query";
import { isScheduled } from "@/entities/month/schedule";
import type { Transaction } from "@/entities/transaction/transaction-queries";
import { useCurrency } from "@/shared/lib/currency";
import { nearDay, nearMonth, todayISO } from "@/shared/lib/date";
import { formatMoney } from "@/shared/lib/money";
import { cents } from "@/shared/lib/tier";

type Purchase = Pick<Transaction, "date" | "card_id">;

/** SOL-295: what a card purchase did to its fatura, read after the write; a failed read only leaves the total out. */
export const useFaturaChange = () => {
  const client = useQueryClient();
  const currency = useCurrency();

  const faturaOf = ({ date, card_id }: Purchase) => {
    const card = [false, true]
      .flatMap((includeInactive) => client.getQueryData(billsQuery(includeInactive).queryKey) ?? [])
      .find(({ id }) => id === card_id);
    return card?.closing_day == null ? undefined : { card, due: faturaDue(date, card.closing_day, card.due_day) };
  };

  const read = async ({ card, due }: { card: Bill; due: string }) => {
    const today = todayISO();
    const name = `Fatura de ${nearMonth(due, today)}`;
    const fatura = await client
      .fetchQuery({ ...faturaQuery(due.slice(0, 7), card.id), retry: false })
      .catch(() => undefined);
    if (!fatura) return {};
    const total = formatMoney(fatura.total, currency);
    const paid = cents(fatura.paid);
    const inFull = paid >= cents(fatura.total) && (paid > 0 || due <= today);
    return { total: `${name}: ${total}.`, settled: inFull ? `${name} passou para ${total}` : undefined };
  };

  /** The day a fatura's payment leaves the balance, while that is ahead. */
  const leaving = async ({ card, due }: { card: Bill; due: string }) => {
    const view = await client.fetchQuery({ ...monthQuery(due.slice(0, 7)), retry: false }).catch(() => undefined);
    const row = view?.bills_of_month.find(({ bill_id, due_date }) => bill_id === card.id && due_date === due);
    return row && isScheduled(row) ? row.payment_date : undefined;
  };

  /** D71; undefined off a card. */
  const joined = async (purchase: Purchase) => {
    const target = faturaOf(purchase);
    if (!target) return undefined;
    const { total, settled } = await read(target);
    const today = todayISO();
    if (settled) {
      const day = await leaving(target);
      return day ? `${settled}. Sai do saldo dia ${nearDay(day, today)}.` : settled;
    }
    const saved = `Anotado no ${target.card.name}.`;
    if (target.due <= today) return saved;
    return [saved, total, `Sai do saldo dia ${nearDay(target.due, today)}.`].filter(Boolean).join(" ");
  };

  /** One sentence for each fatura settled in full whose total the edit or, without `after`, the deletion moved. */
  const changed = async (before: Transaction, after?: Transaction) => {
    const [from, to] = [faturaOf(before), after && faturaOf(after)];
    const same = from?.card.id === to?.card.id && from?.due === to?.due;
    if (same && before.amount === after?.amount) return [];
    const touched = [from, same ? undefined : to].filter((target) => target !== undefined);
    const reads = await Promise.all(touched.map(read));
    return reads.flatMap(({ settled }) => settled ?? []);
  };

  return { joined, changed };
};
