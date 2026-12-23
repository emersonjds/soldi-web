"use client";

import { type ReactNode, useState } from "react";

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { hasStatus } from "@/shared/api/client";

import { initSentry, reportFailure } from "./sentry";

type OnSessionLost = (client: QueryClient) => void;

/** The `meta` of a mutation whose 401 refuses the credentials it sent, not the session. */
export const CREDENTIALS_META = { sendsCredentials: true };

const createClient = (onSessionLost?: OnSessionLost) => {
  initSentry(process.env.NEXT_PUBLIC_SENTRY_DSN);
  const handleFailure = (error: Error, meta?: Record<string, unknown>) => {
    reportFailure(error);
    if (hasStatus(error, 401) && !meta?.sendsCredentials) onSessionLost?.(client);
  };
  const client = new QueryClient({
    queryCache: new QueryCache({ onError: (error) => handleFailure(error) }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _onMutateResult, mutation) => handleFailure(error, mutation.meta),
    }),
    defaultOptions: { queries: { retry: (failures, error) => failures < 1 && !hasStatus(error, 401) } },
  });
  return client;
};

export const QueryProvider = ({ children, onSessionLost }: { children: ReactNode; onSessionLost?: OnSessionLost }) => {
  const [client] = useState(() => createClient(onSessionLost));
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
};
