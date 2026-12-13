import type { ReactNode } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, renderHook } from "@testing-library/react";

import { type MonthSpan, MonthSpanProvider } from "@/shared/api/month-range";

const testClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

export const renderWithQuery = (ui: ReactNode) => {
  const client = testClient();
  return { client, ...render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>) };
};

/** `span` is the months the page reads from one range request (SOL-255). */
export const renderHookWithQuery = <Result,>(
  hook: () => Result,
  client = testClient(),
  span: MonthSpan | "pending" | null = null,
) => ({
  client,
  ...renderHook(hook, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>
        <MonthSpanProvider value={span}>{children}</MonthSpanProvider>
      </QueryClientProvider>
    ),
  }),
});
