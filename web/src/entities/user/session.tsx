"use client";

import { type ReactNode, useEffect } from "react";

import { usePathname, useRouter } from "next/navigation";

import { type QueryClient, queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, okOrThrow, type Schemas } from "@/shared/api/client";
import { clearPrivateStorage } from "@/shared/lib/private-storage";
import { QueryProvider } from "@/shared/lib/query-client";
import { PageError, PageLoading } from "@/shared/ui/page-state";

import { fetchMe, forgetPerson } from "./signed-in";

export type User = Schemas["User"];

const ME_KEY = ["me"];

/** The private data leaves this browser; the gate reads no user and opens sign-in. */
const endSession = (queryClient: QueryClient) => {
  forgetPerson();
  queryClient.getMutationCache().clear();
  queryClient.setQueryData(ME_KEY, null);
  // A query removed while its screen is still mounted is created and fetched again.
  setTimeout(() => queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== ME_KEY[0] }));
};

export const SessionProvider = ({ children }: { children: ReactNode }) => (
  <QueryProvider onSessionLost={endSession}>{children}</QueryProvider>
);

export const meQuery = queryOptions({
  queryKey: ME_KEY,
  queryFn: async ({ client }) => {
    const user = await fetchMe();
    if (!user) endSession(client);
    return user;
  },
  staleTime: Number.POSITIVE_INFINITY,
});

export const useMe = () => useQuery(meQuery);

/** Another tab can sign in as someone else while this one still shows the first person. Reads the session again and leaves a page that is no longer theirs. */
export const useIsSamePerson = () => {
  const queryClient = useQueryClient();
  return async () => {
    const user = await fetchMe();
    const isSame = user !== null && user.id === queryClient.getQueryData(meQuery.queryKey)?.id;
    if (!user) endSession(queryClient);
    else if (!isSame) location.reload();
    return isSame;
  };
};

export const redirectFor = (user: User | null, pathname: string) => {
  if (!user) return "/entrar";
  if (!user.onboarded) return pathname === "/onboarding" ? undefined : "/onboarding";
  return pathname === "/" || pathname === "/onboarding" ? "/mes" : undefined;
};

/** `POST /api/me/tour-seen`. The cached user reads `tour_seen` at once, even when the POST fails. */
export const useTourSeen = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => okOrThrow(await api.POST("/api/me/tour-seen")),
    onMutate: () => queryClient.setQueryData(meQuery.queryKey, (user) => (user ? { ...user, tour_seen: true } : user)),
  });
};

export const SessionGate = ({ children }: { children: ReactNode }) => {
  const pathname = usePathname();
  const router = useRouter();
  const me = useMe();
  const target = me.isSuccess ? redirectFor(me.data, pathname) : undefined;

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  if (me.isError) return <PageError message="Não foi possível abrir sua conta." onRetry={() => me.refetch()} />;
  if (!me.isSuccess || target) return <PageLoading />;
  return children;
};

export const useLeave = (leave: () => Promise<void>) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: leave,
    onSettled: clearPrivateStorage,
    onSuccess: () => {
      endSession(queryClient);
      router.replace("/entrar");
    },
  });
};
