import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, dataOrThrow, type Schemas } from "@/shared/api/client";

import { refreshMe } from "./session";

const featureSwitchesQuery = queryOptions({
  queryKey: ["feature-switches"],
  queryFn: async () => dataOrThrow(await api.GET("/api/admin/features")),
});

export const useFeatureSwitches = () => useQuery(featureSwitchesQuery);

export const useSwitchFeature = (feature: Schemas["Feature"]) => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (state: Schemas["FeatureState"]) =>
      dataOrThrow(await api.PUT("/api/admin/features/{feature}", { params: { path: { feature } }, body: { state } })),
    onSuccess: (saved) => {
      client.setQueryData(featureSwitchesQuery.queryKey, (switches) =>
        switches?.map((each) => (each.feature === saved.feature ? saved : each)),
      );
      return refreshMe(client);
    },
  });
};
