import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import legal from "@/config/legal.json";
import { api, dataOrThrow } from "@/shared/api/client";

export const consentsQuery = queryOptions({
  queryKey: ["consents"],
  queryFn: async () => dataOrThrow(await api.GET("/api/me/consents")),
  networkMode: "always",
});

export const useConsents = () => useQuery(consentsQuery);

export const useUpdateResearchConsent = () => {
  const client = useQueryClient();
  return useMutation({
    // The default mode holds an offline change and sends it once the connection returns.
    networkMode: "always",
    mutationFn: async (granted: boolean) =>
      dataOrThrow(
        await api.PUT("/api/me/consents/research", { body: { granted, policy_version: legal.policyVersion } }),
      ),
    onSuccess: async (consents) => {
      await client.cancelQueries({ queryKey: consentsQuery.queryKey });
      client.setQueryData(consentsQuery.queryKey, consents);
    },
  });
};
