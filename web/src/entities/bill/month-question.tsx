import { Check } from "lucide-react";

import { isScheduled } from "@/entities/month/schedule";
import { cn } from "@/lib/utils";
import { ApiError, hasProblem } from "@/shared/api/client";
import { nearMonth, slashDate } from "@/shared/lib/date";
import { chip } from "@/shared/ui/date-chips";

import type { BillOfMonth } from "./bill-queries";

export type PaymentKind = "conta" | "fatura";

/** `settled`: why the month cannot be chosen. */
export type MonthOption = { month: string; label: string; settled?: "já paga" | "já marcada" | "fora do saldo" };

const settledOf = (bill: BillOfMonth): MonthOption["settled"] => {
  if (isScheduled(bill)) return "já marcada";
  if (bill.paid) return "já paga";
  return bill.skipped ? "fora do saldo" : undefined;
};

const daysApart = (one: string, other: string) => Math.abs(Date.parse(one) - Date.parse(other));

/**
 * D69: which month a payment settles, or null when there is nothing to ask. `dueDate` belongs to the opened row in
 * Pagar and to the stored month in Editar; `other` is the bill's row in the month of `date`.
 */
export const askMonth = ({
  mode,
  dueDate,
  date,
  other,
  chosen,
}: {
  mode: "pay" | "edit";
  dueDate: string;
  date: string;
  other: BillOfMonth | undefined;
  chosen?: string;
}): { options: MonthOption[]; month: string } | null => {
  const own = dueDate.slice(0, 7);
  const dated = date.slice(0, 7);
  if (!other || dated === own || (mode === "pay" && dated < own)) return null;
  const settled = settledOf(other);
  const nearest = mode === "edit" && daysApart(date, other.due_date) < daysApart(date, dueDate) ? dated : own;
  const wanted = chosen === own || chosen === dated ? chosen : nearest;
  return {
    options: [
      { month: own, label: nearMonth(own, own), settled: undefined },
      { month: dated, label: nearMonth(dated, own), settled },
    ].sort((one, another) => one.month.localeCompare(another.month)),
    month: settled ? own : wanted,
  };
};

export const MonthQuestion = ({
  kind,
  options,
  chosen,
  onChoose,
}: {
  kind: PaymentKind;
  options: MonthOption[];
  chosen: string;
  onChoose: (month: string) => void;
}) => (
  <fieldset className="flex flex-col gap-2">
    <legend className="mb-2 text-sm font-semibold">Esta {kind} é de qual mês?</legend>
    <div className="flex flex-wrap gap-2">
      {options.map(({ month, label, settled }) => (
        <button
          key={month}
          type="button"
          className={cn(chip, "disabled:opacity-60")}
          disabled={settled !== undefined}
          aria-pressed={month === chosen}
          onClick={() => onChoose(month)}
        >
          {month === chosen && <Check className="size-4" aria-hidden />}
          {settled ? `${label} · ${settled}` : label}
        </button>
      ))}
    </div>
  </fieldset>
);

/** The month a payment settles: shown when it is not the month of `date`, otherwise only announced. */
export const PaidMonthNote = ({
  kind,
  month,
  date,
  className,
}: {
  kind: PaymentKind;
  month: string | undefined;
  date: string;
  className?: string;
}) => (
  <p
    role="status"
    className={month && !date.startsWith(month) ? cn("text-muted-foreground text-sm", className) : "sr-only"}
  >
    {month && `Paga a ${kind} de ${nearMonth(month, date)}. O dinheiro sai em ${slashDate(date)}.`}
  </p>
);

/** The server's 422 `bill_month` message when a payment moves to a fatura whose total is zero (SOL-290). */
const NOTHING_TO_PAY = "this fatura has nothing to pay";

/** `month` as the screen names it. */
export const paymentRefusal = (
  error: unknown,
  { kind, month, openingDate }: { kind: PaymentKind; month: string; openingDate: string | undefined },
) => {
  if (hasProblem(error, "bill-already-paid")) return `A ${kind} de ${month} já está paga.`;
  if (hasProblem(error, "bill-ended")) return `Esta ${kind} termina antes de ${month}.`;
  if (hasProblem(error, "before-opening-date") && openingDate)
    return `Escolha uma data a partir de ${slashDate(openingDate)}.`;
  if (error instanceof ApiError && error.errors.some(({ message }) => message === NOTHING_TO_PAY))
    return "Essa fatura não tem nada a pagar.";
  return undefined;
};
