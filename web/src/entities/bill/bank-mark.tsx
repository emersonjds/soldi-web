import { CreditCard } from "lucide-react";

import { cn } from "@/lib/utils";

import { bankOf } from "./bank";

const SIZES = {
  row: { slot: "size-10", card: "h-7 w-10 rounded-[6px] text-base", icon: "size-5" },
  chip: { slot: "h-4 w-6", card: "h-4 w-6 rounded-[3px] text-[0.625rem]", icon: "size-3" },
};

/** SOL-311 §3: a card in its bank's color. Decoration: it always sits beside the card's name. */
export const BankMark = ({
  name,
  size = "row",
  className,
}: {
  name: string;
  size?: keyof typeof SIZES;
  className?: string;
}) => {
  const { initial, face } = bankOf(name);
  const { slot, card, icon } = SIZES[size];
  return (
    <span aria-hidden="true" className={cn("flex shrink-0 items-center justify-center", slot, className)}>
      <span
        className={cn(
          "inset-ring-foreground/20 flex items-center justify-center leading-none font-bold inset-ring",
          card,
          face,
        )}
      >
        {initial ?? <CreditCard className={icon} />}
      </span>
    </span>
  );
};
