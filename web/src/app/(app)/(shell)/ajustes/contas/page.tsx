"use client";

import { useSearchParams } from "next/navigation";

import { monthParam } from "@/shared/lib/date";
import { BillList } from "@/widgets/bill-list/bill-list";
import { SettingsBackLink } from "@/widgets/settings/settings-subpage";

const ContasPage = () => (
  <div className="mx-auto flex w-full max-w-4xl flex-col gap-2 xl:max-w-7xl">
    <SettingsBackLink />
    <BillList month={monthParam(useSearchParams().get("m"))} />
  </div>
);

export default ContasPage;
