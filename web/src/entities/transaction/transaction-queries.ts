import {
  type QueryClient,
  queryOptions,
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { api, dataOrThrow, okOrThrow, type Schemas } from "@/shared/api/client";
import { monthRangeQuery, useCoveringSpan } from "@/shared/api/month-range";
import { installmentCents } from "@/shared/lib/installments";
import { cents, fromCents } from "@/shared/lib/tier";

export type Transaction = Schemas["Transaction"];

export type Scope = Schemas["Scope"];

type MonthRange = Schemas["MonthRange"];

/** What the API takes, plus the chosen category so the optimistic row can draw its icon. */
export type NewTransaction = Schemas["CreateTransaction"] & { category: Schemas["Category"] };

export const transactionsQuery = (month: string, categoryId?: string) =>
  queryOptions({
    queryKey: categoryId ? ["transactions", month, categoryId] : ["transactions", month],
    queryFn: async () =>
      dataOrThrow(await api.GET("/api/transactions", { params: { query: { month, category_id: categoryId } } })),
  });

const hiddenQuery = queryOptions<string[]>({ queryKey: ["hidden-transactions"], queryFn: skipToken });

/** SOL-303: the entries whose DELETE waits on Desfazer; every list leaves them out, whatever refetches. */
export const useHiddenTransactions = () => {
  const client = useQueryClient();
  const { data: hidden = [] } = useQuery(hiddenQuery);
  return {
    hide: (id: string) => client.setQueryData(hiddenQuery.queryKey, (ids = []) => [...ids, id]),
    restore: (id: string) =>
      client.setQueryData(hiddenQuery.queryKey, (ids = []) => ids.filter((hiddenId) => hiddenId !== id)),
    visible: (transactions: Transaction[]) => transactions.filter(({ id }) => !hidden.includes(id)),
  };
};

/** A whole month comes from the page's range request when its span covers it (SOL-255), else from its own; a cached copy shows while the range loads. */
export const useTransactions = (month: string, categoryId?: string) => {
  const covering = useCoveringSpan(month);
  const span = categoryId ? null : covering.span;
  const { visible } = useHiddenTransactions();
  const own = useQuery({
    ...transactionsQuery(month, categoryId),
    enabled: !covering.waiting && !span,
    select: visible,
  });
  const ranged = useQuery({
    ...monthRangeQuery(span?.from ?? month, span?.to ?? month),
    enabled: span !== null,
    select: (loaded) => visible(loaded.transactions).filter((transaction) => transaction.date.startsWith(month)),
  });
  return span && !(ranged.status === "pending" && own.data) ? ranged : own;
};

// Balances carry into every later month, so every cached month goes stale; reports and cofrinhos read the same rows.
const refresh = (client: QueryClient) =>
  Promise.all(
    ["month", "transactions", "report", "cofrinhos"].map((key) => client.invalidateQueries({ queryKey: [key] })),
  );

export const useCreateTransaction = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ category: _category, ...body }: NewTransaction) =>
      dataOrThrow(await api.POST("/api/transactions", { body })),
    onMutate: async (input) => {
      const { queryKey } = transactionsQuery(input.date.slice(0, 7));
      await client.cancelQueries({ queryKey });
      const previous = client.getQueryData(queryKey);
      const { category_id: _id, installments, ...row } = input;
      const amount = installments ? fromCents(installmentCents(cents(row.amount), installments)[0]) : row.amount;
      const optimistic = { ...row, amount, id: `optimistic-${Date.now()}` };
      client.setQueryData(queryKey, (list) => list && [optimistic, ...list]);
      client.setQueriesData<MonthRange>(
        { queryKey: ["month", "range"] },
        (range) => range && { ...range, transactions: [optimistic, ...range.transactions] },
      );
      return { queryKey, previous };
    },
    onError: (_error, _input, context) => {
      if (context) client.setQueryData(context.queryKey, context.previous);
    },
    onSettled: () => refresh(client),
  });
};

export const useUpdateTransaction = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, scope, ...body }: Schemas["UpdateTransaction"] & { id: string; scope?: Scope }) =>
      dataOrThrow(await api.PATCH("/api/transactions/{id}", { params: { path: { id }, query: { scope } }, body })),
    onSettled: () => refresh(client),
  });
};

export const useDeleteTransaction = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, scope }: { id: string; scope?: Scope }) =>
      okOrThrow(
        // keepalive: the screen sends a waiting delete as the page closes.
        await api.DELETE("/api/transactions/{id}", { params: { path: { id }, query: { scope } }, keepalive: true }),
      ),
    onMutate: async ({ id }) => {
      await client.cancelQueries({ queryKey: ["transactions"] });
      // ["transactions", "count", period] holds a number, not a list.
      client.setQueriesData<Transaction[]>({ queryKey: ["transactions"] }, (list) =>
        Array.isArray(list) ? list.filter((transaction) => transaction.id !== id) : list,
      );
      client.setQueriesData<MonthRange>(
        { queryKey: ["month", "range"] },
        (range) =>
          range && { ...range, transactions: range.transactions.filter((transaction) => transaction.id !== id) },
      );
    },
    onSettled: () => refresh(client),
  });
};

export const PERIOD = /^((20\d\d|2100)(-(0[1-9]|1[0-2]))?|all)$/;

/** `period` is `YYYY-MM`, `YYYY` (2000 to 2100) or `all`; a half-typed one asks nothing. */
export const useTransactionCount = (period: string) =>
  useQuery({
    queryKey: ["transactions", "count", period],
    queryFn: async () => dataOrThrow(await api.GET("/api/transactions/count", { params: { query: { period } } })).count,
    enabled: PERIOD.test(period),
  });

export const useDeletePeriod = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (period: string) =>
      dataOrThrow(await api.DELETE("/api/transactions", { params: { query: { period } } })),
    onSettled: () => Promise.all([refresh(client), client.invalidateQueries({ queryKey: ["bills"] })]),
  });
};
