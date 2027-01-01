import type { Schemas } from "@/shared/api/client";
import { type MonthSpan, planilhaSpan } from "@/shared/api/month-range";
import { addMonths, lastDay } from "@/shared/lib/date";
import { minusMoney } from "@/shared/lib/money";
import { cents, fromCents } from "@/shared/lib/tier";

/** SOL-307: the opening month to today's month + 11, as `YYYY-MM`; at least the opening month. */
export const planilhaMonths = (today: string, openingDate: string) => {
  const { to } = planilhaSpan(today, openingDate);
  const months: string[] = [];
  for (let month = openingDate.slice(0, 7); month <= to; month = addMonths(month, 1)) months.push(month);
  return months;
};

/** SOL-307: the years of the planilha, newest first, each with the month it opens at: today's, January or the opening month. */
export const planilhaYears = (today: string, openingDate: string) =>
  planilhaMonths(today, openingDate)
    .filter((month, index) => index === 0 || month.endsWith("-01"))
    .map((first) => {
      const year = first.slice(0, 4);
      return { year, month: today.startsWith(year) ? today.slice(0, 7) : first };
    })
    .reverse();

/** SOL-307: the request that holds `month`: the page's span, or one of the twelve-month blocks before it. */
export const planilhaRange = (month: string, today: string, openingDate: string): MonthSpan => {
  let range = planilhaSpan(today, openingDate);
  while (month < range.from) {
    const [, from] = [addMonths(range.from, -12), openingDate.slice(0, 7)].sort();
    range = { from, to: addMonths(range.from, -1) };
  }
  return range;
};

/** A calendar day of the planilha; `day` is null before the opening date. */
export type PlanilhaRow = {
  date: string;
  day: Schemas["Day"] | null;
  /** Entrada: income, never the money taken back from a cofrinho (D68). */
  income: string;
  /** Saída: bills paid plus the unpaid contas landed on the day, minus `withdrawn`; it can be negative. */
  outflow: string;
  /** Money taken back from a cofrinho. */
  withdrawn: string;
  /** Diário: the cash Diário typed plus the Diário previsto (SOL-164 R8). */
  daily: string;
  landed: Schemas["BillOfMonth"][];
};

export const sum = (amounts: string[]) => fromCents(amounts.reduce((total, amount) => total + cents(amount), 0));

export const planilhaRows = (view: Schemas["MonthView"], openingDate: string): PlanilhaRow[] =>
  Array.from({ length: lastDay(view.month) }, (_, index) => {
    const date = `${view.month}-${String(index + 1).padStart(2, "0")}`;
    const day = date < openingDate ? undefined : view.days.find((each) => each.date === date);
    if (!day)
      return {
        date,
        day: null,
        income: "0.00",
        outflow: "0.00",
        withdrawn: "0.00",
        daily: "0.00",
        landed: [],
      };
    const landed = view.bills_of_month.filter((bill) => bill.lands_on === date);
    return {
      date,
      day,
      income: day.income,
      outflow: minusMoney(sum([day.bills, ...landed.map((bill) => bill.amount)]), day.withdrawn),
      withdrawn: day.withdrawn,
      daily: sum([day.daily, day.previsto]),
      landed,
    };
  });

/** SOL-188: the month's total row, the exact sum of the cells above it; `last` carries the month's closing Saldo. */
export const planilhaTotals = (rows: PlanilhaRow[], estimate: string | null | undefined) => ({
  income: sum(rows.map((row) => row.income)),
  outflow: sum(rows.map((row) => row.outflow)),
  withdrawn: sum(rows.map((row) => row.withdrawn)),
  daily: sum(rows.map((row) => (estimate ? row.daily : (row.day?.daily ?? "0.00")))),
  last: rows.filter((row) => row.day).at(-1)?.day ?? null,
});
