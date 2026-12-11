import { queryOptions, useQuery } from "@tanstack/react-query";

import { api, dataOrThrow } from "@/shared/api/client";

/** `month` is `YYYY-MM`. */
export const monthQuery = (month: string) =>
  queryOptions({
    queryKey: ["month", month],
    queryFn: async () => dataOrThrow(await api.GET("/api/months/{month}", { params: { path: { month } } })),
  });

export const useMonth = (month: string) => useQuery(monthQuery(month));

/** SOL-253, under `["month", …]` so every mutation that refreshes the months refreshes it: the months from `from` to `to` (`YYYY-MM`, at most 24) and their entries, in one request. */
export const monthRangeQuery = (from: string, to: string) =>
  queryOptions({
    queryKey: ["month", "range", from, to],
    queryFn: async () => dataOrThrow(await api.GET("/api/months", { params: { query: { from, to } } })),
  });
