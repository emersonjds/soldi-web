import { queryOptions, useQuery } from "@tanstack/react-query";

import { api, dataOrThrow } from "@/shared/api/client";
import { monthRangeQuery, useCoveringSpan } from "@/shared/api/month-range";

/** `month` is `YYYY-MM`. */
export const monthQuery = (month: string) =>
  queryOptions({
    queryKey: ["month", month],
    queryFn: async () => dataOrThrow(await api.GET("/api/months/{month}", { params: { path: { month } } })),
  });

/** From the page's range request when its span covers `month` (SOL-255), else its own; a cached copy shows while the range loads. */
export const useMonth = (month: string) => {
  const { span, waiting } = useCoveringSpan(month);
  const own = useQuery({ ...monthQuery(month), enabled: !waiting && !span });
  const ranged = useQuery({
    ...monthRangeQuery(span?.from ?? month, span?.to ?? month),
    enabled: span !== null,
    select: (loaded) => loaded.months.find((each) => each.month === month),
  });
  return span && !(ranged.status === "pending" && own.data) ? ranged : own;
};
