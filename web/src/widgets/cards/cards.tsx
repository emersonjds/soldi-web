"use client";

import { useId, useState } from "react";

import { useQueries } from "@tanstack/react-query";
import { CreditCard, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { type BillOfMonth, type Card, useCards } from "@/entities/bill/bill-queries";
import { faturaQuery } from "@/entities/bill/fatura-query";
import { monthQuery } from "@/entities/month/month-query";
import { isScheduled } from "@/entities/month/schedule";
import { useSettings } from "@/entities/settings/settings-query";
import { TransactionSheet } from "@/features/add-transaction/transaction-sheet";
import { FaturaSheet } from "@/features/card-fatura/fatura-sheet";
import { EditBillSheet } from "@/features/edit-bill/edit-bill-sheet";
import { useCurrency } from "@/shared/lib/currency";
import { todayISO } from "@/shared/lib/date";
import { formatMoney } from "@/shared/lib/money";
import { CategoryIcon } from "@/shared/ui/category-icon";
import { Money } from "@/shared/ui/money";
import { PageError, SkeletonRows } from "@/shared/ui/page-state";

import { byDateThenName, type CardRow, cardMonths, cardRow, type Fatura } from "./card-row";

type Read = { isPending: boolean; isFetched: boolean; fetchStatus: string };

/** A retry keeps the rows on screen, and an offline read never settles. */
const isFirstLoad = ({ isPending, isFetched, fetchStatus }: Read) =>
  isPending && !isFetched && fetchStatus !== "paused";

const NOTHING: Fatura = { total: "0.00", paid: "0.00", next: "0.00" };

const useCardRows = () => {
  const today = todayISO();
  const currency = useCurrency();
  const cards = useCards();
  const settings = useSettings();
  const openingDate = settings.data?.opening_date ?? "";
  const opening = openingDate.slice(0, 7);
  const needed = isFirstLoad(settings)
    ? []
    : (cards.data ?? []).flatMap((card) =>
        cardMonths(card, today)
          .filter((month) => month >= opening)
          .map((month) => ({ cardId: card.id, month })),
      );
  const thisMonth = today.slice(0, 7);
  const months = [...new Set(needed.flatMap(({ month }) => [thisMonth, month]))];
  const views = useQueries({ queries: months.map((month) => monthQuery(month)) });
  const thisMonthView = views[months.indexOf(thisMonth)];
  const faturas = useQueries({ queries: needed.map(({ cardId, month }) => faturaQuery(month, cardId)) });

  const [shown, setShown] = useState(false);
  const loading = [cards, settings].some(isFirstLoad) || (!shown && [...views, ...faturas].some(isFirstLoad));
  if (!loading && cards.data && !shown) setShown(true);

  const readsOf = (cardId: string, month: string) => ({
    view: views[months.indexOf(month)],
    fatura: faturas[needed.findIndex((each) => each.cardId === cardId && each.month === month)],
  });
  const isLoading = (card: Card) =>
    [thisMonthView, ...cardMonths(card, today).flatMap((month) => Object.values(readsOf(card.id, month)))].some(
      (query) => query && isFirstLoad(query),
    );

  const read = (cardId: string, month: string): Fatura | undefined => {
    if (month < opening) return NOTHING;
    const reads = readsOf(cardId, month);
    const [view, fatura] = [reads.view?.data, reads.fatura?.data];
    if (!view || !fatura) return undefined;
    const row = view.bills_of_month.find((bill) => bill.bill_id === cardId && bill.due_date.startsWith(month));
    return { total: fatura.total, paid: row?.paid ? row.amount : fatura.paid, next: fatura.ahead[0]?.total, row };
  };

  /** SOL-290: only this month's view lists the payments of earlier months still ahead. */
  const earlier = (card: Card) =>
    (thisMonthView?.data?.bills_of_month ?? []).filter(
      (bill) => bill.bill_id === card.id && bill.due_date.slice(0, 7) < cardMonths(card, today)[0] && isScheduled(bill),
    );

  return {
    cards,
    loading,
    rows: (cards.data ?? [])
      .map((card) => {
        const row = cardRow(
          card,
          { read: (month) => read(card.id, month), earlier: earlier(card), opening: openingDate },
          today,
          (amount) => formatMoney(amount, currency),
        );
        const thisMonthFailed = thisMonthView !== undefined && !thisMonthView.data;
        return { ...row, incomplete: row.incomplete || thisMonthFailed, loading: isLoading(card) };
      })
      .sort(byDateThenName),
    retry: () => {
      for (const query of [...views, ...faturas]) if (!query.data) query.refetch();
    },
  };
};

const Row = ({
  row,
  onOpen,
  onLaunch,
  onRetry,
}: {
  row: CardRow & { loading: boolean };
  onOpen: () => void;
  onLaunch: () => void;
  onRetry: () => void;
}) => {
  const detailsId = useId();
  const currency = useCurrency();
  const { name, credit_limit } = row.card;
  return (
    <li className="bg-card flex min-w-0 flex-col justify-between gap-3 rounded-2xl p-4 shadow-sm">
      <button
        type="button"
        aria-label={row.label}
        aria-describedby={detailsId}
        onClick={onOpen}
        className="hover:bg-muted focus-visible:outline-ring -m-2 flex items-start gap-3 rounded-xl p-2 text-left focus-visible:outline-2"
      >
        <CategoryIcon icon="credit-card" color="cat-13" />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex items-baseline justify-between gap-3">
            <span title={name} className="line-clamp-2 min-w-0 text-base font-medium break-words">
              {name}
            </span>
            {row.amount === undefined ? (
              <span className="text-lg font-semibold">—</span>
            ) : (
              <Money amount={row.amount} className="text-lg font-semibold" />
            )}
          </span>
          <span className="text-sm">{row.when}</span>
          {row.gathering && <span className="text-muted-foreground text-sm">{row.gathering}</span>}
          <span id={detailsId} className="text-muted-foreground flex flex-col gap-1 text-sm">
            {[row.until, ...row.notes].map((line) => (
              <span key={line}>{line}</span>
            ))}
            {credit_limit && <span className="text-xs">Limite {formatMoney(credit_limit, currency)}</span>}
          </span>
        </span>
      </button>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="min-h-11" aria-label={`Lançar compra no ${name}`} onClick={onLaunch}>
          Lançar compra
        </Button>
        {row.incomplete && !row.loading && (
          <Button variant="ghost" className="text-primary min-h-11" onClick={onRetry}>
            Tentar de novo
          </Button>
        )}
      </div>
    </li>
  );
};

const NoCard = ({ onAdd }: { onAdd: () => void }) => (
  <div className="bg-card flex flex-col items-center gap-3 rounded-2xl px-4 py-10 text-center shadow-sm">
    <span className="bg-secondary text-primary flex size-12 items-center justify-center rounded-full">
      <CreditCard className="size-6" aria-hidden />
    </span>
    <p className="font-medium">Nenhum cartão ainda</p>
    <p className="text-muted-foreground text-sm">Cadastre seu cartão. Cada compra nele se junta numa fatura só.</p>
    <Button className="bg-brand text-brand-foreground hover:bg-brand-hover min-h-11" onClick={onAdd}>
      Adicionar cartão
    </Button>
  </div>
);

/** SOL-297. */
export const Cards = () => {
  const { cards, loading, rows, retry } = useCardRows();
  const [fatura, setFatura] = useState<BillOfMonth>();
  const [faturaOpen, setFaturaOpen] = useState(false);
  const [buyingOn, setBuyingOn] = useState<Card>();
  const [launching, setLaunching] = useState(false);
  const [adding, setAdding] = useState(false);

  const body = () => {
    if (loading) return <SkeletonRows count={2} />;
    if (!cards.data) return <PageError message="Não foi possível carregar." onRetry={() => cards.refetch()} />;
    if (rows.length === 0) return <NoCard onAdd={() => setAdding(true)} />;
    return (
      <ul aria-label="Cartões" className="grid gap-4 lg:grid-cols-2">
        {rows.map((row) => (
          <Row
            key={row.card.id}
            row={row}
            onOpen={() => {
              setFatura(row.bill);
              setFaturaOpen(true);
            }}
            onLaunch={() => {
              setBuyingOn(row.card);
              setLaunching(true);
            }}
            onRetry={retry}
          />
        ))}
      </ul>
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h1 className="text-[22px] leading-7 font-bold lg:text-[28px] lg:leading-9">Cartões</h1>
        {cards.data?.length !== 0 && (
          <Button variant="outline" className="min-h-11" onClick={() => setAdding(true)}>
            <Plus className="size-5" aria-hidden />
            Novo cartão
          </Button>
        )}
      </div>
      {body()}
      <FaturaSheet
        bill={fatura}
        open={faturaOpen}
        onOpenChange={setFaturaOpen}
        entrySheet={(props) => <TransactionSheet {...props} />}
        cardSheet={(props) => <EditBillSheet {...props} />}
      />
      <TransactionSheet
        open={launching}
        onOpenChange={setLaunching}
        initialCardId={buyingOn?.id}
        billSheet={(props) => <EditBillSheet open {...props} />}
      />
      <EditBillSheet card open={adding} onOpenChange={setAdding} />
    </div>
  );
};
