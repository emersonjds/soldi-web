"use client";

import { Money } from "@/shared/ui/money";

import { YEAR_SAMPLE } from "../../model/sample-data";

export const YearComposition = () => (
  <div className="bg-card flex flex-col gap-5 rounded-2xl p-5 shadow-sm">
    <p className="sr-only">Exemplo: R$ 4.830,00 economizados no ano.</p>
    <div aria-hidden className="flex flex-col items-start gap-1">
      <span className="text-muted-foreground text-sm">Economia no ano</span>
      <Money amount={YEAR_SAMPLE.total} size="figure" />
    </div>
    <ol aria-hidden className="grid h-32 grid-cols-12 items-end gap-1">
      {YEAR_SAMPLE.months.map((month) => (
        <li key={month.month} className="flex h-full flex-col items-center justify-end gap-1">
          <span className="bg-brand w-full rounded-t-sm" style={{ height: `${month.height}%` }} />
          <span className="text-muted-foreground text-[10px]">{month.month[0].toUpperCase()}</span>
        </li>
      ))}
    </ol>
  </div>
);
