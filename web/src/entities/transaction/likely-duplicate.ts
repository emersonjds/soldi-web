import { cents } from "@/shared/lib/tier";

import type { Transaction } from "./transaction-queries";

type Entry = Pick<Transaction, "id" | "date" | "amount" | "category">;

/** SOL-198: another entry with the created one's category, date and amount. */
export const isLikelyDuplicate = (entries: Entry[], created: Entry) =>
  entries.some(
    (entry) =>
      entry.id !== created.id &&
      entry.category.id === created.category.id &&
      entry.date === created.date &&
      cents(entry.amount) === cents(created.amount),
  );
