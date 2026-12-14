"use client";

import { Badge } from "@/components/ui/badge";
import { Money } from "@/shared/ui/money";

import { BILLS_SAMPLE } from "../../model/sample-data";

export const BillsComposition = () => (
  <div className="bg-card rounded-2xl p-5 shadow-sm">
    <p className="sr-only">Exemplo: aluguel e internet pagos, fatura do cartão a pagar no dia 20.</p>
    <ul aria-hidden className="divide-border flex flex-col divide-y">
      {BILLS_SAMPLE.map((bill) => (
        <li key={bill.name} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
          <span className="bg-muted flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums">
            {bill.day}
          </span>
          <span className="min-w-0 flex-1 truncate font-medium">{bill.name}</span>
          <span className="flex flex-col items-end gap-1">
            <Money amount={bill.amount} className="font-semibold" />
            <Badge variant={bill.paid ? "secondary" : "outline"}>{bill.paid ? "Pago" : "A pagar"}</Badge>
          </span>
        </li>
      ))}
    </ul>
  </div>
);
