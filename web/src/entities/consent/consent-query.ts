import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import legal from "@/config/legal.json";
import { api, dataOrThrow, hasStatus, problemMessage } from "@/shared/api/client";

export const consentsQuery = queryOptions({
  queryKey: ["consents"],
  queryFn: async () => dataOrThrow(await api.GET("/api/me/consents")),
  networkMode: "always",
  refetchInterval: 30_000,
});

export const useConsents = () => useQuery(consentsQuery);

/** Sends nothing when `isSamePerson` says the account on screen is no longer the signed-in one. */
export const useUpdateResearchConsent = (isSamePerson: () => Promise<boolean>) => {
  const client = useQueryClient();
  return useMutation({
    // The default mode holds an offline change and sends it once the connection returns.
    networkMode: "always",
    mutationFn: async (granted: boolean) => {
      if (!(await isSamePerson())) return null;
      return dataOrThrow(
        await api.PUT("/api/me/consents/research", { body: { granted, policy_version: legal.policyVersion } }),
      );
    },
    onError: (error) => {
      if (hasStatus(error, 401)) return;
      toast.error(problemMessage(error) ?? "Não deu para salvar. Confira a opção e tente de novo.");
      void client.refetchQueries({ queryKey: consentsQuery.queryKey });
    },
    onSuccess: async (consents) => {
      if (!consents) return;
      await client.cancelQueries({ queryKey: consentsQuery.queryKey });
      client.setQueryData(consentsQuery.queryKey, consents);
    },
  });
};
