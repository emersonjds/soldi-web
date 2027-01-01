import { CreditCard } from "lucide-react";

import { bankOf } from "@/entities/bill/bank";
import { networkLabel } from "@/entities/bill/card-network";
import { cn } from "@/lib/utils";
import { Money } from "@/shared/ui/money";

import type { CardRow } from "./card-row";

const Chip = ({ className }: { className: string }) => (
  <span aria-hidden="true" className={cn("h-7 w-9 rounded-[6px] opacity-85", className)}>
    <svg viewBox="0 0 36 28" fill="none" stroke="currentColor" strokeWidth="1.25" className="size-full" aria-hidden>
      <path d="M0 9.5h11.5M0 18.5h11.5M24.5 9.5H36M24.5 18.5H36M18 0v7M18 21v7" />
      <rect x="11.5" y="7" width="13" height="14" rx="3.5" />
    </svg>
  </span>
);

/** SOL-311 §1: the ratio is a minimum, the face grows with its text. */
export const CardFace = ({
  row: { card, amount, when, label },
  detailsId,
  onOpen,
}: {
  row: CardRow;
  detailsId: string;
  onOpen: () => void;
}) => {
  const { initial, face, inverse, depth } = bankOf(card.name);
  const network = networkLabel(card.network);
  const figure = "text-2xl font-semibold tabular-nums";
  return (
    <button
      type="button"
      aria-label={label}
      aria-describedby={detailsId}
      onClick={onOpen}
      className={cn(
        "inset-ring-foreground/20 focus-visible:outline-ring flex aspect-[1.586] w-full flex-col justify-between gap-3 rounded-[16px] bg-linear-to-br from-transparent from-25% p-4 text-left shadow-(--shadow-sm) inset-ring hover:shadow-(--shadow-lg) focus-visible:outline-2 focus-visible:outline-offset-2",
        face,
        depth,
      )}
    >
      <span className="flex w-full items-start gap-2.5">
        <span
          aria-hidden="true"
          className={cn("flex size-8 shrink-0 items-center justify-center rounded-full text-base font-bold", inverse)}
        >
          {initial ?? <CreditCard className="size-4.5" />}
        </span>
        <span className="min-w-0 pt-1 text-base leading-6 font-semibold wrap-anywhere">{card.name}</span>
      </span>
      <Chip className={inverse} />
      <span className="flex w-full flex-col gap-1">
        {amount === undefined ? (
          <span className={figure}>—</span>
        ) : (
          <Money amount={amount} className={cn(figure, "wrap-anywhere whitespace-normal")} />
        )}
        <span className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1 text-sm">
          <span className="min-w-0 flex-[1_1_8rem] wrap-anywhere">{when}</span>
          {network && <span className="font-bold">{network}</span>}
        </span>
      </span>
    </button>
  );
};
