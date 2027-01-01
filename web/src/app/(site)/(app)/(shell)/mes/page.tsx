"use client";

import { Suspense, useEffect, useRef, useState } from "react";

import { useSearchParams } from "next/navigation";

import { useQueryClient } from "@tanstack/react-query";
import { flushSync } from "react-dom";

import { Button } from "@/components/ui/button";
import { causeOf, forecastAlert, topOutflows } from "@/entities/month/forecast-alert";
import { monthQuery, useMonth } from "@/entities/month/month-query";
import { activeEstimate, includesEstimate } from "@/entities/settings/daily-estimate";
import { useSettings } from "@/entities/settings/settings-query";
import { transactionsQuery, useTransactions } from "@/entities/transaction/transaction-queries";
import { useMe, useTourSeen } from "@/entities/user/session";
import { TransactionSheet } from "@/features/add-transaction/transaction-sheet";
import { EditBillSheet } from "@/features/edit-bill/edit-bill-sheet";
import { LedgerViewsIntro, useViewsIntro } from "@/features/ledger-views-intro/ledger-views-intro";
import { ThankYou2027 } from "@/features/thank-you-2027/thank-you-2027";
import { cn } from "@/lib/utils";
import { PLANILHA_OPEN } from "@/shared/api/month-range";
import { monthParam, todayISO } from "@/shared/lib/date";
import { replaceUrl } from "@/shared/lib/url";
import { useStoredOpen } from "@/shared/lib/use-stored-open";
import { PageError } from "@/shared/ui/page-state";
import { ShellMonthSwitcher } from "@/widgets/app-shell/app-shell";
import { BillsOfMonth } from "@/widgets/bills-of-month/bills-of-month";
import { CofrinhosGlance } from "@/widgets/cofrinhos-glance/cofrinhos-glance";
import { Ledger, type LedgerFilter } from "@/widgets/ledger/ledger";
import { PlanilhaView } from "@/widgets/ledger/planilha";
import { planilhaYears } from "@/widgets/ledger/planilha-rows";
import { HeroSkeleton, MonthHero, ThermometerCard } from "@/widgets/month-overview/month-overview";
import { MonthsAhead } from "@/widgets/months-ahead/months-ahead";
import { RedDayAlert } from "@/widgets/red-day-alert/red-day-alert";
import { SpendingGlance } from "@/widgets/spending-glance/spending-glance";

const FIRST_STEPS = [
  "Entrada: o dinheiro que chega, como salário.",
  "Conta e Diário: o que sai, fixo ou do dia a dia.",
  "A projeção mostra como seu mês vai fechar.",
];

const FirstSteps = ({ onLaunch }: { onLaunch: () => void }) => {
  const me = useMe();
  const seen = useTourSeen();
  if (me.data?.tour_seen !== false) return null;

  return (
    <section
      aria-labelledby="primeiros-passos"
      className="bg-card animate-in fade-in flex flex-col gap-3 rounded-2xl p-4 shadow-sm duration-200"
    >
      <h2 id="primeiros-passos" className="text-lg font-semibold">
        Primeiros passos
      </h2>
      <ul className="text-muted-foreground flex flex-col gap-1">
        {FIRST_STEPS.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button
          className="h-11 px-4 text-base"
          onClick={() => {
            seen.mutate();
            onLaunch();
          }}
        >
          Lançar primeiro gasto
        </Button>
        <Button variant="ghost" className="h-11 px-4 text-base" onClick={() => seen.mutate()}>
          Entendi
        </Button>
      </div>
    </section>
  );
};

const MonthScreen = () => {
  const search = useSearchParams();
  const month = monthParam(search.get("m"));
  const fromTour = search.get("lancar") === "1";
  const view = useMonth(month);
  const transactions = useTransactions(month);
  const settings = useSettings();
  const [launching, setLaunching] = useState<"income" | "bill" | "daily" | null>(fromTour ? "income" : null);
  const [hint, setHint] = useState(fromTour);
  const [highlight, setHighlight] = useState<{ date: string } | null>(null);
  const [filter, setFilter] = useState<LedgerFilter>("all");
  const ledgerOpen = useStoredOpen("ledger");
  const planilha = useStoredOpen(PLANILHA_OPEN, false);
  const [tableYear, setTableYear] = useState(month.slice(0, 4));
  const [yearJump, setYearJump] = useState<{ month: string } | null>(null);
  const [filterMonth, setFilterMonth] = useState(month);
  if (filterMonth !== month) {
    setFilterMonth(month);
    setFilter("all");
  }
  const launch = (kind: "income" | "bill" | "daily") => setLaunching(kind);
  const queryClient = useQueryClient();
  const lastPick = useRef<string>(null);
  /** Loads the month first: Lançamentos leaves the page while its month is missing, and the scroll with it. */
  const pickYear = async (next: string) => {
    lastPick.current = next;
    const shown = window.location.href;
    await Promise.all([
      queryClient.prefetchQuery({ ...monthQuery(next), staleTime: Number.POSITIVE_INFINITY }),
      queryClient.prefetchQuery({ ...transactionsQuery(next), staleTime: Number.POSITIVE_INFINITY }),
    ]);
    if (lastPick.current !== next || window.location.href !== shown) return;
    replaceUrl(`/mes?m=${next}`);
    setYearJump({ month: next });
  };
  const viewsIntro = useViewsIntro(Boolean(view.data) && launching === null);

  useEffect(() => {
    if (fromTour) window.history.replaceState(null, "", "/mes");
  }, [fromTour]);

  useEffect(() => {
    if (!highlight) return;
    const timer = setTimeout(() => setHighlight(null), 2000);
    return () => clearTimeout(timer);
  }, [highlight]);

  const entries = transactions.data;
  const estimate =
    settings.data && view.data && includesEstimate(settings.data, view.data) ? activeEstimate(settings.data) : null;
  const days = view.data?.days ?? [];
  const bills = view.data?.bills_of_month ?? [];
  const alert = forecastAlert(days);
  const causes = new Set(
    (alert && entries
      ? [alert.firstRed.date, alert.lowest.date].map((date) => causeOf(date, days, entries, bills))
      : []
    ).filter((id): id is string => id !== null),
  );
  const monthFailed = view.isError && !view.data;
  const entriesFailed = transactions.isError && !entries;
  const jump = (date: string) => {
    flushSync(() => {
      setFilter("all");
      ledgerOpen.reveal();
    });
    const group = document.getElementById(`dia-${date}`);
    group?.scrollIntoView({ block: "start" });
    group?.focus({ preventScroll: true });
    setHighlight({ date });
  };

  return (
    <div className="flex flex-col gap-4 xl:gap-6">
      <h1 className="sr-only">Mês</h1>
      <p role="status" className="sr-only">
        {((!view.data && !monthFailed) || (!entries && !entriesFailed)) && "Carregando"}
      </p>
      {alert && (
        <RedDayAlert
          alert={alert}
          outflows={topOutflows(
            alert.firstRed.date,
            entries ?? [],
            bills,
            days.find((day) => day.date === alert.firstRed.date)?.previsto,
          )}
          estimate={estimate}
          onJump={jump}
        />
      )}
      <div
        className={cn(
          "flex flex-col gap-4 lg:grid lg:gap-6",
          !planilha.open && "xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:items-start",
        )}
      >
        <div className="contents lg:flex lg:flex-col lg:gap-6">
          {monthFailed && (
            <section aria-label="Saldo hoje" className="bg-card rounded-3xl shadow-sm">
              <PageError message="Não foi possível carregar o mês." onRetry={() => view.refetch()} />
            </section>
          )}
          {!monthFailed && !view.data && <HeroSkeleton />}
          {view.data && (
            <>
              <MonthHero
                view={view.data}
                onLaunch={launch}
                estimate={estimate}
                switcher={<ShellMonthSwitcher pathname="/mes" tone="hero" />}
              />
              <FirstSteps onLaunch={() => launch("daily")} />
              {entries?.length === 0 && (
                <div className="flex flex-col items-center gap-3 px-2 py-4 text-center">
                  <p className="text-muted-foreground">Lance seu primeiro gasto para ver a projeção do mês.</p>
                  <Button className="h-11 px-6 text-base" onClick={() => launch("daily")}>
                    Lançar
                  </Button>
                </div>
              )}
              <BillsOfMonth view={view.data} className="max-lg:order-1" />
            </>
          )}
          {entriesFailed && !monthFailed && !planilha.open && (
            <section aria-label="Lançamentos" className="bg-card rounded-2xl shadow-sm max-lg:order-3">
              <PageError message="Não foi possível carregar os lançamentos." onRetry={() => transactions.refetch()} />
            </section>
          )}
          {view.data && (entries || planilha.open) && (
            <Ledger
              view={view.data}
              transactions={entries ?? []}
              highlight={highlight?.date ?? null}
              causes={causes}
              filter={filter}
              onFilterChange={setFilter}
              open={ledgerOpen.open}
              onOpenChange={ledgerOpen.choose}
              planilha={
                planilha.open ? (
                  <PlanilhaView
                    month={month}
                    highlight={highlight?.date ?? null}
                    yearJump={yearJump}
                    onYear={setTableYear}
                  />
                ) : undefined
              }
              onPlanilhaChange={planilha.choose}
              onExplainViews={viewsIntro.show}
              years={settings.data && planilhaYears(todayISO(), settings.data.opening_date)}
              year={planilha.open ? tableYear : month.slice(0, 4)}
              onYearPick={pickYear}
              estimate={estimate}
              className="max-lg:order-3"
            />
          )}
        </div>
        {!planilha.open && (
          <div className="contents lg:grid lg:grid-cols-2 lg:items-start lg:gap-6 xl:flex xl:flex-col xl:items-stretch lg:[&>:last-child:nth-child(odd)]:col-span-2">
            {view.data && <ThermometerCard view={view.data} estimate={estimate} className="max-lg:order-2" />}
            <MonthsAhead
              viewing={month}
              onOpen={(next) => {
                replaceUrl(`/mes?m=${next}`);
                window.scrollTo({ top: 0 });
              }}
              className="max-lg:order-4"
            />
            <CofrinhosGlance className="max-lg:order-4" />
            <SpendingGlance month={month} className="max-lg:order-4" />
          </div>
        )}
      </div>
      <TransactionSheet
        open={launching !== null}
        onOpenChange={() => {
          setLaunching(null);
          setHint(false);
        }}
        initialKind={launching ?? "daily"}
        hint={hint ? "Comece pela sua primeira entrada do mês" : undefined}
        billSheet={(props) => <EditBillSheet open {...props} />}
      />
      <LedgerViewsIntro
        open={viewsIntro.open}
        onDismiss={viewsIntro.dismiss}
        onChoose={planilha.choose}
        onCloseAutoFocus={viewsIntro.returnFocus}
      />
      <ThankYou2027 ready={Boolean(view.data) && launching === null && viewsIntro.settled} />
    </div>
  );
};

const MesPage = () => (
  <Suspense fallback={<HeroSkeleton />}>
    <MonthScreen />
  </Suspense>
);

export default MesPage;
