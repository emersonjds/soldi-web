"use client";

import { useEffect, useId, useRef, useState } from "react";

import Link from "next/link";

import { useQueries } from "@tanstack/react-query";
import { CalendarClock, Check, ChevronDown, ChevronRight, Clock } from "lucide-react";
import { toast } from "sonner";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { BankMark } from "@/entities/bill/bank-mark";
import {
  type Bill,
  type BillOfMonth,
  billTitle,
  payDateFor,
  useBills,
  usePayBill,
  useUnpayBill,
} from "@/entities/bill/bill-queries";
import { BillStatus } from "@/entities/bill/bill-status";
import { paymentRefusal } from "@/entities/bill/month-question";
import { billKey } from "@/entities/month/forecast-alert";
import { ALL_BILLS_PAID, countedBills, dueDays, isScheduled, isSettled, nextDue } from "@/entities/month/schedule";
import { type Transaction, transactionsQuery, useTransactions } from "@/entities/transaction/transaction-queries";
import { useFeature } from "@/entities/user/session";
import { TransactionSheet } from "@/features/add-transaction/transaction-sheet";
import { FaturaSheet } from "@/features/card-fatura/fatura-sheet";
import { EditBillSheet, useArchiveLater } from "@/features/edit-bill/edit-bill-sheet";
import { PayBillSheet } from "@/features/pay-bill/pay-bill-sheet";
import { useRemovePayment } from "@/features/pay-bill/use-remove-payment";
import { cn } from "@/lib/utils";
import type { Schemas } from "@/shared/api/client";
import { type Currency, useCurrency } from "@/shared/lib/currency";
import { addMonths, dayMonth, dayMonthSeen, monthAbbrev, monthName, todayISO } from "@/shared/lib/date";
import { formatMoney } from "@/shared/lib/money";
import { cents, fromCents } from "@/shared/lib/tier";
import { useStoredOpen } from "@/shared/lib/use-stored-open";
import { CategoryIcon } from "@/shared/ui/category-icon";
import { DashCard } from "@/shared/ui/dash-card";
import { Money } from "@/shared/ui/money";
import { SectionToggle } from "@/shared/ui/section-toggle";

/** `05` in the viewed month, `10/10` for a bill carried from an earlier one (D17). */
const chipDay = (date: string, month: string) => (date.startsWith(month) ? date.slice(8) : dayMonth(date));

const paidOf = (bills: BillOfMonth[]) =>
  `${bills.filter(isSettled).length} de ${bills.length} ${bills.length === 1 ? "paga" : "pagas"}`;

type Kind = "fixed" | "variable" | "card";

const GROUPS: { kind: Kind; name: string }[] = [
  { kind: "fixed", name: "Valor fixo" },
  { kind: "variable", name: "Valor variável" },
  { kind: "card", name: "Faturas de cartão" },
];

const CardsLink = ({ className }: { className?: string }) => (
  <Link
    href="/cartoes"
    className={cn(
      "text-primary focus-visible:outline-ring inline-flex min-h-11 items-center rounded-lg text-sm font-medium whitespace-nowrap hover:underline focus-visible:outline-2",
      className,
    )}
  >
    Ver cartões
  </Link>
);

const kindOf = (bill: BillOfMonth): Kind => {
  if (bill.is_card) return "card";
  return bill.variable ? "variable" : "fixed";
};

/** D56: a month's own amount is no estimate. */
const estimatedOf = (bill: BillOfMonth) => bill.variable && !bill.paid && !bill.adjusted && !bill.skipped;

const Summary = ({ bills, currency }: { bills: BillOfMonth[]; currency: Currency }) => {
  const unpaid = bills.filter((bill) => !isSettled(bill));
  // A group of only skipped months has nothing to count.
  if (bills.length === 0) return null;
  if (unpaid.length === 0)
    return (
      <span className="text-income-text flex items-center gap-1">
        <Check className="size-3.5 shrink-0" aria-hidden />
        {paidOf(bills)}
      </span>
    );
  const left = fromCents(unpaid.reduce((sum, bill) => sum + cents(bill.amount), 0));
  return (
    <span className="text-muted-foreground flex flex-wrap items-center gap-x-1">
      <span className="whitespace-nowrap">{paidOf(bills)}</span>{" "}
      <span className="whitespace-nowrap">
        · falta {unpaid.some(estimatedOf) && "≈ "}
        {formatMoney(left, currency)}
      </span>
    </span>
  );
};

const unpaidLabel = (count: number) => {
  if (count === 0) return "nenhuma conta a pagar";
  return count === 1 ? "1 conta a pagar" : `${count} contas a pagar`;
};

/** The earlier month a carried row is scheduled from (SOL-290), or null for the viewed month's own row. */
const carriedFrom = (bill: BillOfMonth, month: string) =>
  bill.due_date.startsWith(month) ? null : monthName(bill.due_date, month);

/** SOL-295: every conta enters the balance on its due day by itself, so a row says when it does or when it did. */
const captionText = (bill: BillOfMonth, month: string) => {
  if (bill.skipped) return bill.installments ? null : `Fora do saldo de ${monthName(bill.due_date, bill.due_date)}`;
  if (!bill.paid) return `Dia ${Number(bill.due_date.slice(8))} · entra sozinha`;
  const paidOn = bill.payment_date ?? bill.due_date;
  if (!paidOn.startsWith(bill.due_date.slice(0, 7))) return `Paga em ${dayMonthSeen(paidOn, month)}`;
  return `Pago dia ${Number(paidOn.slice(8))}`;
};

const Caption = ({ bill, month }: { bill: BillOfMonth; month: string }) => {
  if (bill.payment_date && isScheduled(bill)) {
    const carried = carriedFrom(bill, month);
    return (
      <span className="text-primary flex items-center gap-1 text-xs">
        <CalendarClock className="size-3.5 shrink-0" aria-hidden />
        {carried && `${bill.is_card ? "Fatura" : "Conta"} de ${carried} · `}Marcada para{" "}
        {dayMonthSeen(bill.payment_date, month)}
      </span>
    );
  }
  const text = captionText(bill, month);
  return text && <span className="text-muted-foreground text-xs">{text}</span>;
};

/** SOL-295: once its due day comes a payment stays; a scheduled one can still be taken back. */
const canUndo = (bill: BillOfMonth) => isScheduled(bill) || bill.due_date > todayISO();

/** A card or a variable bill opens Pagar instead of booking its amount (D44). */
const payLabel = (bill: BillOfMonth, label: string) =>
  bill.is_card || bill.variable ? `Pagar ${label}` : `Marcar ${label} como paga`;

/** Spec §4.7; with no `onToggle` it only shows the ✓. */
const RoundCheck = ({
  bill,
  label,
  onToggle,
  busy,
}: {
  bill: BillOfMonth;
  label: string;
  onToggle?: () => void;
  busy: boolean;
}) => {
  const circle = (
    <span
      className={cn(
        "flex size-6 items-center justify-center rounded-full border-2 motion-safe:transition-[background-color,border-color,scale] motion-safe:duration-150",
        isSettled(bill) && "border-income bg-income text-primary-foreground",
        isScheduled(bill) && "border-primary text-primary",
        !bill.paid && "group-hover/check:border-income border-muted-foreground/50 scale-90",
      )}
    >
      {isScheduled(bill) ? (
        <Clock className="size-3.5" strokeWidth={3} aria-hidden />
      ) : (
        <Check
          className={cn("size-4 motion-safe:transition-[scale] motion-safe:duration-150", !bill.paid && "scale-0")}
          strokeWidth={3}
          aria-hidden
        />
      )}
    </span>
  );
  if (!onToggle)
    return <span className="-ml-2 hidden size-11 shrink-0 items-center justify-center lg:flex">{circle}</span>;
  return (
    <button
      type="button"
      aria-pressed={bill.paid}
      aria-label={bill.paid ? `Desmarcar ${label}` : payLabel(bill, label)}
      onClick={onToggle}
      disabled={busy}
      className="group/check focus-visible:outline-ring -ml-2 hidden size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 disabled:opacity-60 lg:flex"
    >
      {circle}
    </button>
  );
};

const Row = ({
  bill,
  month,
  onPay,
  onUnpay,
  onAdjust,
  onFixPayment,
  onOpenName,
  busy,
}: {
  bill: BillOfMonth;
  month: string;
  onPay: () => void;
  /** Unset once the payment can no longer be undone. */
  onUnpay?: () => void;
  onAdjust: () => void;
  /** SOL-186: a paid row's amount opens its payment; unset until the payment loads. */
  onFixPayment?: () => void;
  /** SOL-119: a card's name area opens its fatura; SOL-300: any other bill's opens what its amount does, disabled while unset. */
  onOpenName?: () => void;
  busy: boolean;
}) => {
  const currency = useCurrency();
  const captionId = useId();
  const carried = carriedFrom(bill, month);
  const title = billTitle(bill);
  const label = carried ? `${title} de ${carried}` : title;
  const estimated = estimatedOf(bill);
  const settled = isSettled(bill);
  let parcel =
    bill.installments &&
    (bill.installment === bill.installments
      ? "Última parcela"
      : `Parcela ${bill.installment}/${bill.installments} · termina em ${monthAbbrev(addMonths(bill.due_date.slice(0, 7), bill.installments - Number(bill.installment)))}`);
  if (parcel && bill.skipped) parcel = `Parcela ${bill.installment}/${bill.installments} · fora do saldo`;
  const amount = (
    <span className="whitespace-nowrap">
      {estimated && <span aria-hidden>≈ </span>}
      <Money
        amount={bill.amount}
        className={cn(
          "text-sm sm:text-base lg:text-lg",
          settled || bill.skipped ? "text-muted-foreground" : "font-bold",
          bill.skipped && "line-through",
        )}
      />
    </span>
  );
  let amountLabel = `${estimated ? "valor estimado " : ""}${formatMoney(bill.amount, currency)}: ajustar pagamento de ${label}`;
  if (bill.paid) amountLabel = `${formatMoney(bill.amount, currency)}: ajustar valor pago de ${label}`;
  if (bill.skipped) amountLabel = `Abrir ${label} de ${monthName(bill.due_date, bill.due_date)}`;
  const name = (
    <>
      {bill.is_card ? (
        <BankMark name={bill.name} />
      ) : (
        <CategoryIcon icon={bill.icon} color={bill.color} tintedOnDesktop />
      )}
      <span id={captionId} className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <span className="flex max-w-full flex-wrap items-baseline gap-x-1">
          <span
            title={title}
            className={cn(
              "line-clamp-2 max-w-full text-base font-medium break-words",
              settled && "lg:text-muted-foreground",
              bill.skipped && "text-muted-foreground line-through",
            )}
          >
            {title}
          </span>
          {parcel && (
            <>
              {" "}
              <span className="text-muted-foreground basis-full text-sm lg:basis-auto">
                <span className="hidden lg:inline">·</span> {parcel}
              </span>
            </>
          )}
          {bill.variable && (bill.paid || estimated) && (
            <span className="text-muted-foreground basis-full text-sm whitespace-nowrap lg:basis-auto">
              <span className="hidden lg:inline"> ·</span> valor variável
            </span>
          )}
          {bill.adjusted && !bill.paid && !bill.skipped && (
            <span className="text-muted-foreground basis-full text-sm whitespace-nowrap lg:basis-auto">
              <span className="hidden lg:inline"> ·</span> valor ajustado
            </span>
          )}
        </span>
        <Caption bill={bill} month={month} />
      </span>
    </>
  );
  return (
    <li aria-label={label} className="-mx-2 flex min-h-16 items-center gap-2 rounded-xl px-2 py-2 sm:gap-3">
      {bill.skipped ? (
        <span aria-hidden className="-ml-2 hidden size-11 shrink-0 lg:block" />
      ) : (
        <RoundCheck bill={bill} label={label} onToggle={bill.paid ? onUnpay : onPay} busy={busy} />
      )}
      <button
        type="button"
        aria-label={`${bill.is_card ? "Ver" : "Abrir"} ${label}`}
        aria-describedby={captionId}
        onClick={onOpenName}
        disabled={!onOpenName}
        className="focus-visible:outline-ring flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg text-left focus-visible:outline-2 sm:gap-3"
      >
        {name}
        {onOpenName && <ChevronRight className="text-muted-foreground size-4 shrink-0" aria-hidden />}
      </button>
      <button
        type="button"
        aria-label={amountLabel}
        onClick={bill.paid ? onFixPayment : onAdjust}
        disabled={bill.paid && (!onFixPayment || busy)}
        className="hover:bg-muted focus-visible:outline-ring min-h-11 shrink-0 rounded-lg px-1 transition-colors focus-visible:outline-2"
      >
        {amount}
      </button>
      <BillStatus
        bill={bill}
        label={label}
        onPay={onPay}
        onUnpay={onUnpay}
        busy={busy}
        scheduledFor={isScheduled(bill) && bill.payment_date ? dayMonthSeen(bill.payment_date, month) : undefined}
      />
    </li>
  );
};

/** C3 `Contas a pagar` (spec 2026-11-10 §3.4, 2026-11-11, SOL-153): a second tap on a day chip clears the filter. */
export const BillsOfMonth = ({ view, className }: { view: Schemas["MonthView"]; className?: string }) => {
  const [chosen, setChosen] = useState<{ month: string; date: string } | null>(null);
  const [closed, setClosed] = useState<Kind[]>([]);
  const expanded = useStoredOpen("bills");
  const [adjusting, setAdjusting] = useState<BillOfMonth>();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [fatura, setFatura] = useState<BillOfMonth>();
  const [faturaOpen, setFaturaOpen] = useState(false);
  const [editing, setEditing] = useState<Bill>();
  const [editOpen, setEditOpen] = useState(false);
  const [hidden, setHidden] = useState<string[]>([]);
  const [opened, setOpened] = useState<{ month: string; bill: BillOfMonth } | undefined>(undefined);
  const title = useRef<HTMLSpanElement>(null);
  const saved = useBills({ includeInactive: true });
  const archiveLater = useArchiveLater(
    (id) => setHidden((ids) => [...ids, id]),
    (id) => setHidden((ids) => ids.filter((each) => each !== id)),
  );
  const pay = usePayBill();
  const unpay = useUnpayBill();
  const currency = useCurrency();
  const transactions = useTransactions(view.month);
  const otherMonths = new Set(view.bills_of_month.flatMap(({ payment_date }) => payment_date?.slice(0, 7) ?? []));
  otherMonths.delete(view.month);
  const elsewhere = useQueries({ queries: [...otherMonths].map((month) => transactionsQuery(month)) });
  const payments = new Map(
    [transactions, ...elsewhere].flatMap(({ data }) => data ?? []).map((transaction) => [transaction.id, transaction]),
  );
  const [payment, setPayment] = useState<Transaction>();
  const [paymentOpen, setPaymentOpen] = useState(false);
  const removal = useRemovePayment(payment);
  const kept = view.bills_of_month.filter((bill) => !hidden.includes(bill.bill_id));
  const bills = countedBills(kept);
  const removed = kept.filter((bill) => bill.skipped);
  const day = chosen?.month === view.month && bills.some((bill) => bill.due_date === chosen.date) ? chosen.date : null;
  const shown = bills.filter((bill) => day === null || bill.due_date === day);
  const next = nextDue(bills, todayISO());
  let upcoming =
    next &&
    `Próxima: dia ${next.due_date.slice(8)} · ${estimatedOf(next) ? "≈ " : ""}${formatMoney(next.amount, currency)}`;
  if (bills.every(isSettled)) upcoming = bills.length > 0 ? ALL_BILLS_PAID : "Nada a pagar neste mês";
  const cardsPage = useFeature("cards");
  const grouped = new Set(bills.map(kindOf)).size > 1;
  /** The row whose sheet was opened last went into the closed line, out of it or away. */
  const rowLeft =
    opened?.month === view.month &&
    kept.find((bill) => billKey(bill) === billKey(opened.bill))?.skipped !== opened.bill.skipped;

  // A paid row leaves only on the refetch, after its sheet has given the focus back.
  useEffect(() => {
    if (rowLeft && document.activeElement === document.body) title.current?.focus();
  }, [rowLeft]);

  const adjust = (bill: BillOfMonth) => {
    setOpened({ month: view.month, bill });
    setAdjusting(bill);
    setSheetOpen(true);
  };

  const payFailed = (bill: BillOfMonth) => (error: unknown) =>
    toast.error(
      paymentRefusal(error, {
        kind: bill.is_card ? "fatura" : "conta",
        month: monthName(bill.due_date, bill.due_date),
        openingDate: undefined,
      }) ?? "Não foi possível marcar como paga.",
    );

  // A fatura and a variable bill are paid only through the sheet (D28, D44).
  const payNow = (bill: BillOfMonth) => {
    if (bill.is_card || bill.variable) return adjust(bill);
    const month = bill.due_date.slice(0, 7);
    pay.mutate({ billId: bill.bill_id, month, date: payDateFor(month, bill.due_date) }, { onError: payFailed(bill) });
  };

  /** SOL-186: Desfazer books the payment again on its own date and amount; a fatura's has none. */
  const undo = (bill: BillOfMonth) => {
    const month = bill.due_date.slice(0, 7);
    const again = () =>
      pay.mutate(
        { billId: bill.bill_id, month, date: bill.payment_date ?? bill.due_date, amount: bill.amount },
        { onError: payFailed(bill) },
      );
    unpay.mutate(
      { billId: bill.bill_id, month },
      {
        onSuccess: (asBefore) => {
          toast(
            "Pagamento desfeito",
            bill.is_card ? undefined : { duration: 5000, action: { label: "Desfazer", onClick: again } },
          );
          if (!asBefore) toast.error("Não foi possível excluir deste mês. Tente de novo.");
        },
        onError: () => toast.error("Não foi possível desfazer o pagamento."),
      },
    );
  };

  const fixPayment = (bill: BillOfMonth) => {
    const found = payments.get(bill.transaction_id ?? "");
    if (!found) return undefined;
    return () => {
      setOpened({ month: view.month, bill });
      setPayment(found);
      setPaymentOpen(true);
    };
  };

  const choose = (date: string) => {
    setChosen(date ? { month: view.month, date } : null);
    if (date) setClosed([]);
  };

  const openName = (bill: BillOfMonth) => {
    if (bill.is_card)
      return () => {
        setFatura(bill);
        setFaturaOpen(true);
      };
    return bill.paid ? fixPayment(bill) : () => adjust(bill);
  };

  const editBill = (bill: BillOfMonth) => {
    const found = saved.data?.find((each) => each.id === bill.bill_id);
    if (!found) return undefined;
    return () => {
      setEditing(found);
      setEditOpen(true);
    };
  };

  /** Once its row is hidden or left the list, a closing sheet has nowhere to return the focus to. */
  const focusTitle = (billId: string | null | undefined) => (event: Event) => {
    if (!rowLeft && !(billId && hidden.includes(billId))) return;
    event.preventDefault();
    title.current?.focus();
  };

  if (kept.length === 0) return null;

  const list = (rows: BillOfMonth[], label?: string) => (
    <ul aria-label={label} className="flex flex-col gap-1">
      {rows.map((bill) => (
        <Row
          key={billKey(bill)}
          bill={bill}
          month={view.month}
          onPay={() => payNow(bill)}
          onUnpay={canUndo(bill) ? () => undo(bill) : undefined}
          onAdjust={() => adjust(bill)}
          onFixPayment={fixPayment(bill)}
          onOpenName={openName(bill)}
          busy={pay.isPending || unpay.isPending}
        />
      ))}
    </ul>
  );

  return (
    <DashCard
      title={
        <span
          ref={title}
          tabIndex={-1}
          className="focus-visible:outline-ring flex flex-wrap items-center gap-x-2 gap-y-1 rounded-sm focus-visible:outline-2"
        >
          <span aria-hidden className="bg-primary h-4 w-1 rounded-full lg:hidden" />
          Contas a pagar
          {bills.length > 0 && (
            <span className="bg-muted text-muted-foreground inline-flex rounded-full px-2 text-xs leading-5 font-medium">
              {paidOf(bills)}
            </span>
          )}
        </span>
      }
      label="Contas a pagar"
      trailing={
        <span className="flex items-center gap-3">
          {cardsPage && !grouped && bills.some(({ is_card }) => is_card) && <CardsLink className="-my-2.5" />}
          <SectionToggle open={expanded.open} onOpenChange={expanded.choose} label="Contas a pagar" />
        </span>
      }
      className={className}
    >
      <div className="flex flex-col gap-4">
        <p className="text-muted-foreground -mt-2 flex flex-wrap gap-x-2 text-sm">
          {upcoming && <span className="whitespace-nowrap">{upcoming}</span>}
        </p>
        {expanded.open && (
          <>
            <ToggleGroup
              type="single"
              value={day ?? ""}
              onValueChange={choose}
              aria-label="Filtrar por dia"
              className="hidden min-w-0 overflow-x-auto py-0.5 lg:flex"
            >
              {dueDays(bills).map(({ date, unpaid }) => (
                <ToggleGroupItem
                  key={date}
                  value={date}
                  aria-label={`dia ${chipDay(date, view.month)}, ${unpaidLabel(unpaid)}`}
                  className="border-border data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground h-11 gap-1.5 rounded-full! border px-4 text-base font-medium"
                >
                  dia {chipDay(date, view.month)}
                  {unpaid > 0 && (
                    <span aria-hidden className="flex gap-0.5">
                      {Array.from({ length: unpaid }, (_, index) => (
                        <span
                          // biome-ignore lint/suspicious/noArrayIndexKey: identical dots, never reordered.
                          key={index}
                          data-testid="unpaid-dot"
                          className="size-1.5 rounded-full bg-current"
                        />
                      ))}
                    </span>
                  )}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            {grouped
              ? GROUPS.map(({ kind, name }) => {
                  const rows = shown.filter((bill) => kindOf(bill) === kind);
                  if (rows.length === 0) return null;
                  return (
                    <Collapsible
                      key={kind}
                      open={!closed.includes(kind)}
                      onOpenChange={(open) =>
                        setClosed((kinds) => (open ? kinds.filter((each) => each !== kind) : [...kinds, kind]))
                      }
                      className="flex flex-col gap-1"
                    >
                      <div className="flex items-start gap-2">
                        <h3 className="min-w-0 flex-1">
                          <CollapsibleTrigger className="group/trigger focus-visible:outline-ring flex min-h-11 w-full flex-col items-start gap-0.5 rounded-lg py-1 text-left text-sm focus-visible:outline-2">
                            <span className="flex w-full items-center justify-between gap-2 text-base font-medium">
                              {name}
                              <ChevronDown
                                className="text-muted-foreground size-4 shrink-0 group-data-[state=open]/trigger:rotate-180 motion-safe:transition-transform motion-safe:duration-150"
                                aria-hidden
                              />
                            </span>
                            <Summary bills={bills.filter((bill) => kindOf(bill) === kind)} currency={currency} />
                          </CollapsibleTrigger>
                        </h3>
                        {kind === "card" && cardsPage && <CardsLink />}
                      </div>
                      <CollapsibleContent>{list(rows, name)}</CollapsibleContent>
                    </Collapsible>
                  );
                })
              : shown.length > 0 && list(shown)}
            {removed.length > 0 && (
              <Collapsible>
                <CollapsibleTrigger className="group/trigger text-muted-foreground focus-visible:outline-ring flex min-h-11 w-full items-center justify-between gap-2 rounded-lg text-left text-sm focus-visible:outline-2">
                  <span>
                    Fora do saldo de {monthName(view.month, view.month)} ({removed.length})
                  </span>
                  <ChevronDown
                    className="size-4 shrink-0 group-data-[state=open]/trigger:rotate-180 motion-safe:transition-transform motion-safe:duration-150"
                    aria-hidden
                  />
                </CollapsibleTrigger>
                <CollapsibleContent>{list(removed)}</CollapsibleContent>
              </Collapsible>
            )}
            <Link
              href="/ajustes/contas"
              className="text-primary focus-visible:outline-ring inline-flex min-h-11 items-center self-start rounded-lg text-sm font-medium hover:underline focus-visible:outline-2"
            >
              Gerenciar contas fixas
            </Link>
          </>
        )}
      </div>

      <PayBillSheet
        month={adjusting?.due_date.slice(0, 7) ?? view.month}
        bill={adjusting}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        onEditBill={adjusting && editBill(adjusting)}
        onCloseAutoFocus={focusTitle(adjusting?.bill_id)}
      />
      <EditBillSheet
        open={editOpen}
        onOpenChange={setEditOpen}
        bill={editing}
        onArchive={archiveLater}
        onCloseAutoFocus={focusTitle(editing?.id)}
      />
      <FaturaSheet
        bill={fatura}
        open={faturaOpen}
        onOpenChange={setFaturaOpen}
        entrySheet={(props) => <TransactionSheet {...props} />}
        cardSheet={(props) => <EditBillSheet {...props} />}
      />
      {payment && (
        <TransactionSheet
          open={paymentOpen}
          onOpenChange={setPaymentOpen}
          transaction={payment}
          billSheet={(props) => (
            <EditBillSheet
              open
              {...props}
              onArchive={(bill) => {
                setPaymentOpen(false);
                archiveLater(bill);
              }}
            />
          )}
          onCloseAutoFocus={focusTitle(payment.recurring_bill_id)}
          onDelete={removal?.remove}
          deleteLabel={removal?.label}
        />
      )}
    </DashCard>
  );
};
