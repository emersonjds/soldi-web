import { useId } from "react";

import { Check } from "lucide-react";

import { BankMark } from "@/entities/bill/bank-mark";
import { useCards } from "@/entities/bill/bill-queries";
import { cn } from "@/lib/utils";
import { chip } from "@/shared/ui/date-chips";

/** Saldo or a card (D28, D71); `""` is Saldo. */
export const PayWith = ({
  value,
  stored,
  onChange,
  onNewCard,
}: {
  value: string;
  /** The card of the entry being edited; the API lists it no more once archived. */
  stored?: string | null;
  onChange: (cardId: string) => void;
  /** Absent: no link when there is no card. */
  onNewCard?: () => void;
}) => {
  const hintId = useId();
  const cards = useCards({ includeInactive: Boolean(stored) }).data;
  if (!cards) return null;

  const kept = stored ?? value;
  const options = cards.filter(({ id, active }) => active || id === kept).map(({ id, name }) => ({ id, name }));
  if (kept && !options.some(({ id }) => id === kept)) options.push({ id: kept, name: "Cartão" });
  if (options.length === 0)
    return (
      onNewCard && (
        <button
          type="button"
          onClick={onNewCard}
          className="text-primary focus-visible:outline-ring inline-flex min-h-11 items-center self-start text-sm font-semibold underline-offset-4 hover:underline focus-visible:outline-2"
        >
          Pagou no cartão? Cadastrar cartão
        </button>
      )
    );

  return (
    <fieldset className="flex min-w-0 flex-col gap-2" aria-describedby={value ? hintId : undefined}>
      <legend className="mb-2 text-sm font-semibold">Pagar com</legend>
      <div className="flex flex-wrap gap-2">
        {[{ id: "", name: "Saldo" }, ...options].map(({ id, name }) => (
          <button
            key={id}
            type="button"
            className={cn(chip, "max-w-full")}
            aria-pressed={id === value}
            onClick={() => onChange(id)}
          >
            {id === value && <Check className="size-4 shrink-0" aria-hidden />}
            {id && <BankMark name={name} size="chip" />}
            <span className="truncate" title={name}>
              {name}
            </span>
          </button>
        ))}
      </div>
      {value && (
        <p id={hintId} className="text-muted-foreground text-sm">
          Sai do saldo só no dia da fatura.
        </p>
      )}
    </fieldset>
  );
};
