import type { ReactNode } from "react";

import { CalendarClock } from "lucide-react";

import { cn } from "@/lib/utils";

import type { BillOfMonth } from "./bill-queries";

export const statusPill = "inline-flex min-h-8 items-center justify-center rounded-full px-2.5 font-semibold text-xs";

const SCHEDULED_TONE = "gap-1 bg-secondary text-primary";

export const PAID_TONE = "bg-income-soft text-tier-green-foreground";

const PillButton = ({
  label,
  pressed,
  onClick,
  busy,
  tone,
  className,
  children,
}: {
  label: string;
  pressed?: boolean;
  onClick: () => void;
  busy: boolean;
  tone: string;
  className?: string;
  children: ReactNode;
}) => (
  <button
    type="button"
    aria-label={label}
    aria-pressed={pressed}
    onClick={onClick}
    disabled={busy}
    className={cn(
      "focus-visible:outline-ring flex min-h-11 shrink-0 items-center rounded-full focus-visible:outline-2 disabled:opacity-60",
      className,
    )}
  >
    <span className={cn(statusPill, tone)}>{children}</span>
  </button>
);

/**
 * Spec 2026-11-11 §2.6: `Pagar` pays at every width; at 1024 px and up `Pago` is a badge (the round check acts), below
 * it `✓ Pago` undoes. SOL-295: with no `onUnpay` the payment is settled for good, a badge at every width.
 */
export const BillStatus = ({
  bill,
  label,
  onPay,
  onUnpay,
  busy,
  scheduledFor,
}: {
  bill: BillOfMonth;
  label: string;
  onPay: () => void;
  onUnpay?: () => void;
  busy: boolean;
  /** The day of a payment dated after today (D69). */
  scheduledFor?: string;
}) => {
  if (bill.skipped) return null;
  if (scheduledFor && onUnpay) {
    const icon = <CalendarClock className="size-3.5 shrink-0" aria-hidden />;
    return (
      <>
        <span className={cn(statusPill, SCHEDULED_TONE, "hidden lg:inline-flex")}>
          {icon}
          Marcada
        </span>
        <PillButton
          label={`Marcada para ${scheduledFor}, ${label}: desmarcar`}
          pressed
          onClick={onUnpay}
          busy={busy}
          tone={SCHEDULED_TONE}
          className="min-w-11 justify-center lg:hidden"
        >
          {icon}
        </PillButton>
      </>
    );
  }
  if (bill.paid)
    return (
      <>
        <span className={cn(statusPill, PAID_TONE, onUnpay && "hidden lg:inline-flex")}>
          {!onUnpay && (
            <span aria-hidden className="lg:hidden">
              ✓&nbsp;
            </span>
          )}
          Pago
        </span>
        {onUnpay && (
          <PillButton
            label={`Pago, ${label}: desmarcar`}
            pressed
            onClick={onUnpay}
            busy={busy}
            tone={PAID_TONE}
            className="lg:hidden"
          >
            ✓ Pago
          </PillButton>
        )}
      </>
    );
  return (
    <PillButton
      label={`Pagar ${label}`}
      onClick={onPay}
      busy={busy}
      tone="min-w-15 bg-muted px-3 text-primary lg:min-w-0 lg:rounded-lg lg:hover:bg-primary lg:hover:text-primary-foreground"
    >
      Pagar
    </PillButton>
  );
};
