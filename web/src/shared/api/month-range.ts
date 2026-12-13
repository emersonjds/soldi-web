import { createContext, useContext } from "react";

import { queryOptions } from "@tanstack/react-query";

import { api, dataOrThrow } from "@/shared/api/client";
import { addMonths } from "@/shared/lib/date";

/** First and last months, `YYYY-MM`. */
export type MonthSpan = { from: string; to: string };

/** The stored choice of the planilha over the list in Mês's Lançamentos (SOL-163). */
export const PLANILHA_OPEN = "ledger-planilha";

/** SOL-163: twelve months before today's, never before the opening, through eleven after. */
export const planilhaSpan = (today: string, openingDate: string): MonthSpan => {
  const current = today.slice(0, 7);
  const [, from] = [addMonths(current, -12), openingDate.slice(0, 7)].sort();
  const [, to] = [from, addMonths(current, 11)].sort();
  return { from, to };
};

/** SOL-253, under `["month", …]` so every mutation that refreshes the months refreshes it: the months from `from` to `to` (`YYYY-MM`, at most 24) and their entries, in one request. */
export const monthRangeQuery = (from: string, to: string) =>
  queryOptions({
    queryKey: ["month", "range", from, to],
    queryFn: async () => dataOrThrow(await api.GET("/api/months", { params: { query: { from, to } } })),
    // Mutations invalidate it; a minute keeps the planilha's blocks, mounted as they scroll near, from fetching it again.
    staleTime: 60_000,
  });

/** SOL-255: the months the page reads from one range request; `"pending"` until that span is known. */
const SpanContext = createContext<MonthSpan | "pending" | null>(null);

export const MonthSpanProvider = SpanContext.Provider;

/** The page's span when it covers `month`, else null; `waiting` while the span is pending. */
export const useCoveringSpan = (month: string) => {
  const span = useContext(SpanContext);
  if (span === "pending") return { span: null, waiting: true };
  return { span: span && span.from <= month && month <= span.to ? span : null, waiting: false };
};
