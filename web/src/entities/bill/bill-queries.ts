import {
  type QueryClient,
  type QueryFilters,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { api, dataOrThrow, okOrThrow, type Schemas } from "@/shared/api/client";
import { todayISO } from "@/shared/lib/date";
import { announceSaved } from "@/shared/lib/saved-item";

export type Bill = Schemas["Bill"];
export type BillOfMonth = Schemas["BillOfMonth"];
export type BillPrefill = Schemas["CreateBill"];

/** D28. */
export const billTitle = (bill: BillOfMonth) => (bill.is_card ? `Fatura ${bill.name}` : bill.name);

export const billsQuery = (includeInactive = false) =>
  queryOptions({
    queryKey: ["bills", includeInactive],
    queryFn: async () =>
      dataOrThrow(await api.GET("/api/bills", { params: { query: { include_inactive: includeInactive } } })),
  });

export const useBills = ({ includeInactive = false } = {}) => useQuery(billsQuery(includeInactive));

export type Card = Bill & { closing_day: number };

/** D28: a card is a bill with a closing day; archived ones only with `includeInactive`. */
export const useCards = ({ includeInactive = false } = {}) =>
  useQuery({
    ...billsQuery(includeInactive),
    select: (bills) => bills.filter((bill): bill is Card => bill.closing_day != null),
  });

// A bill changes the projection of every month it falls in.
const refresh = (client: QueryClient) =>
  Promise.all([
    client.invalidateQueries({ queryKey: ["bills"] }),
    client.invalidateQueries({ queryKey: ["month"] }),
    client.invalidateQueries({ queryKey: ["transactions"] }),
  ]);

const announceConta = (bill: Bill, previousGroupId?: string) => {
  if (bill.closing_day != null) return;
  announceSaved({ name: bill.name, groupId: bill.category_id, previousGroupId, hasAmount: bill.amount != null });
};

export const useCreateBill = () => {
  const client = useQueryClient();
  return useMutation({
    /** `transactionId`: a standalone Saída entry that becomes this bill's payment. */
    mutationFn: async ({ transactionId, ...body }: Schemas["CreateBill"] & { transactionId?: string }) =>
      dataOrThrow(await api.POST("/api/bills", { params: { query: { transaction_id: transactionId } }, body })),
    onSuccess: (created) => announceConta(created),
    // The linked entry becomes a bill payment; reports and cofrinhos read it.
    onSettled: (_bill, _error, { transactionId }) =>
      Promise.all([
        refresh(client),
        ...(transactionId ? ["report", "cofrinhos"] : []).map((key) => client.invalidateQueries({ queryKey: [key] })),
      ]),
  });
};

export const useUpdateBill = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }: Schemas["UpdateBill"] & { id: string }) =>
      dataOrThrow(await api.PATCH("/api/bills/{id}", { params: { path: { id } }, body })),
    onMutate: ({ id }) =>
      client
        .getQueriesData<Bill[]>({ queryKey: ["bills"] })
        .flatMap(([, bills]) => bills ?? [])
        .find((bill) => bill.id === id),
    onSuccess: (updated, _body, previous) => {
      if (previous) announceConta(updated, previous.category_id);
    },
    onSettled: () => refresh(client),
  });
};

export const useArchiveBill = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => okOrThrow(await api.DELETE("/api/bills/{id}", { params: { path: { id } } })),
    onSettled: () => refresh(client),
  });
};

/** `month`: the one the payment settles, whatever its date (D69). */
type Payment = { billId: string; month: string };

/** A carried row sits in the next month too. */
const patchRow = async (
  client: QueryClient,
  { billId, month }: Payment,
  patch: (row: BillOfMonth) => Partial<BillOfMonth>,
) => {
  // Only `["month", month]` holds a MonthView; the forecast and a card's fatura share the prefix.
  const filters: QueryFilters = {
    queryKey: ["month"],
    predicate: ({ queryKey }) => queryKey.length === 2 && queryKey[1] !== "forecast",
  };
  await client.cancelQueries(filters);
  const previous = client.getQueriesData<Schemas["MonthView"]>(filters);
  client.setQueriesData<Schemas["MonthView"]>(
    filters,
    (view) =>
      view && {
        ...view,
        bills_of_month: view.bills_of_month.map((row) =>
          row.bill_id === billId && row.due_date.startsWith(month) ? { ...row, ...patch(row) } : row,
        ),
      },
  );
  return () => {
    for (const [queryKey, view] of previous) client.setQueryData(queryKey, view);
  };
};

// The API sends a paid row's payment, not its fatura's total nor that its month was deleted; what was seen when paying puts them back on Desfazer, until a reload.
const beforePaying = new Map<string, BillOfMonth>();
const paymentKey = ({ billId, month }: Payment) => `${billId}:${month}`;

export const usePayBill = () => {
  const client = useQueryClient();
  return useMutation({
    /** `undo`: books a removed payment again, so what was seen before it still holds. */
    mutationFn: async ({ billId, month, undo: _undo, ...body }: Payment & Schemas["PayBill"] & { undo?: boolean }) =>
      dataOrThrow(await api.POST("/api/bills/{id}/pay", { params: { path: { id: billId }, query: { month } }, body })),
    onMutate: (payment) =>
      patchRow(client, payment, (row) => {
        if (!payment.undo || row.is_card) beforePaying.set(paymentKey(payment), row);
        return {
          paid: true,
          skipped: false,
          payment_date: payment.date,
          lands_on: null,
          amount: payment.amount ?? row.amount,
        };
      }),
    onError: (_error, _payment, rollback) => rollback?.(),
    onSettled: () => refresh(client),
  });
};

export const useUnpayBill = () => {
  const client = useQueryClient();
  return useMutation({
    /** False when the payment is undone but its month, deleted before it, did not leave again. */
    mutationFn: async ({ billId, month }: Payment) => {
      okOrThrow(await api.DELETE("/api/bills/{id}/pay", { params: { path: { id: billId }, query: { month } } }));
      const before = beforePaying.get(paymentKey({ billId, month }));
      // A deleted fatura is out again by itself, and the API takes no month of a card.
      if (!before?.skipped || before.is_card) return true;
      return api
        .PUT("/api/bills/{id}/months/{month}", { params: { path: { id: billId, month } }, body: monthStateOf(before) })
        .then(
          ({ response }) => response.ok,
          () => false,
        );
    },
    onMutate: (payment) =>
      patchRow(client, payment, (row) => {
        const before = beforePaying.get(paymentKey(payment));
        const skipped = before?.skipped || row.due_date <= todayISO();
        return {
          paid: false,
          payment_date: null,
          transaction_id: null,
          skipped,
          adjusted: skipped && before?.adjusted,
          amount: before && (row.is_card || skipped) ? before.amount : row.amount,
        };
      }),
    onError: (_error, _payment, rollback) => rollback?.(),
    onSettled: () => refresh(client),
  });
};

/** D56: what one month of a conta holds of its own; `{ amount: null, skipped: false }` is the bill's normal month. */
export type MonthState = { amount: string | null; skipped: boolean };

export const monthStateOf = (bill: BillOfMonth): MonthState => ({
  amount: bill.adjusted ? bill.amount : null,
  skipped: bill.skipped,
});

/** `normal`: the bill's amount, shown at once when the month goes back to it. */
export type MonthChange = Payment & MonthState & { normal?: string };

export const useSetBillMonth = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ billId, month, amount, skipped }: MonthChange) => {
      const params = { path: { id: billId, month } };
      if (amount === null && !skipped) return okOrThrow(await api.DELETE("/api/bills/{id}/months/{month}", { params }));
      return okOrThrow(await api.PUT("/api/bills/{id}/months/{month}", { params, body: { amount, skipped } }));
    },
    onMutate: (change) => {
      beforePaying.delete(paymentKey(change));
      return patchRow(client, change, (row) => ({
        amount: change.amount ?? change.normal ?? row.amount,
        adjusted: change.amount !== null,
        skipped: change.skipped,
        ...(change.skipped && { lands_on: null }),
      }));
    },
    onError: (_error, _change, rollback) => rollback?.(),
    onSettled: () => refresh(client),
  });
};

/** Today when paying the current month, the due date otherwise. */
export const payDateFor = (month: string, dueDate: string) => {
  const today = todayISO();
  return today.startsWith(month) ? today : dueDate;
};
