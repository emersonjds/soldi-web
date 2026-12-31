import { Check } from "lucide-react";

import { cn } from "@/lib/utils";
import { nearMonth } from "@/shared/lib/date";
import { chip } from "@/shared/ui/date-chips";

import type { BillOfMonth } from "./bill-queries";

/** `settled`: why the month cannot be chosen. */
export type MonthOption = { month: string; label: string; settled?: "já paga" | "pulada" };

const settledOf = ({ paid, skipped }: BillOfMonth): MonthOption["settled"] => {
  if (paid) return "já paga";
  return skipped ? "pulada" : undefined;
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
  kind: "conta" | "fatura";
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
