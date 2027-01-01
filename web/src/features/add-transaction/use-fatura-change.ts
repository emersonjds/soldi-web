import { useQueryClient } from "@tanstack/react-query";

import { type Bill, billsQuery } from "@/entities/bill/bill-queries";
import { faturaDue } from "@/entities/bill/fatura-due";
import { faturaQuery } from "@/entities/bill/fatura-query";
import { monthQuery } from "@/entities/month/month-query";
import type { Transaction } from "@/entities/transaction/transaction-queries";
import { useCurrency } from "@/shared/lib/currency";
import { nearDay, nearMonth, todayISO } from "@/shared/lib/date";
import { formatMoney } from "@/shared/lib/money";
import { cents } from "@/shared/lib/tier";

const DAY_WAIT_MS = 2000;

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

  /** A read already in flight may predate the save, and `fetchQuery` would join it. */
  const readFatura = async (month: string, cardId: string) => {
    const query = faturaQuery(month, cardId);
    await client.cancelQueries({ queryKey: query.queryKey });
    return client.fetchQuery({ ...query, retry: false });
  };

  const readMonth = async (month: string) => {
    const query = monthQuery(month);
    await client.cancelQueries({ queryKey: query.queryKey, exact: true });
    return client.fetchQuery({ ...query, retry: false });
  };

  const read = async ({ card, due }: { card: Bill; due: string }) => {
    const today = todayISO();
    const name = `Fatura de ${nearMonth(due, today)}`;
    const fatura = await readFatura(due.slice(0, 7), card.id).catch(() => undefined);
    if (!fatura) return {};
    const total = formatMoney(fatura.total, currency);
    const paid = cents(fatura.paid);
    const inFull = paid >= cents(fatura.total) && (paid > 0 || due <= today);
    return { total: `${name}: ${total}.`, settled: inFull ? `${name} passou para ${total}` : undefined };
  };

  /** The day after today the whole fatura leaves the balance on, when its row agrees on `inFull`. */
  const leaving = async ({ card, due }: { card: Bill; due: string }, inFull: boolean) => {
    const view = await Promise.race([
      readMonth(due.slice(0, 7)).catch(() => undefined),
      new Promise<undefined>((resolve) => setTimeout(resolve, DAY_WAIT_MS)),
    ]);
    const row = view?.bills_of_month.find(({ bill_id, due_date }) => bill_id === card.id && due_date === due);
    if (!row || row.skipped || row.paid !== inFull) return undefined;
    const day = inFull ? row.payment_date : row.due_date;
    return day && day > todayISO() ? `Sai do saldo dia ${nearDay(day, todayISO())}.` : undefined;
  };

  /** D71; undefined off a card. */
  const joined = async (purchase: Purchase) => {
    const target = faturaOf(purchase);
    if (!target) return undefined;
    const { total, settled } = await read(target);
    if (settled) {
      const day = await leaving(target, true);
      return day ? `${settled}. ${day}` : settled;
    }
    const saved = `Anotado no ${target.card.name}.`;
    if (target.due <= todayISO()) return saved;
    return [saved, total, await leaving(target, false)].filter(Boolean).join(" ");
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
