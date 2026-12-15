"use client";

import { Suspense } from "react";

import { useSearchParams } from "next/navigation";

import { replaceUrl } from "@/shared/lib/url";
import { PageLoading } from "@/shared/ui/page-state";
import { CategoryList, kindParam } from "@/widgets/category-list/category-list";
import { SettingsBackLink } from "@/widgets/settings/settings-subpage";

const CategoriasScreen = () => {
  const search = useSearchParams();
  return (
    <CategoryList
      kind={kindParam(search.get("k"))}
      onKindChange={(next) => {
        const params = new URLSearchParams(search.toString());
        params.set("k", next);
        replaceUrl(`/ajustes/categorias?${params}`);
      }}
    />
  );
};

const CategoriasPage = () => (
  <div className="mx-auto flex w-full max-w-4xl flex-col gap-2">
    <SettingsBackLink />
    <Suspense fallback={<PageLoading />}>
      <CategoriasScreen />
    </Suspense>
  </div>
);

export default CategoriasPage;
