"use client";

import type { ReactNode } from "react";

import { CurrencyContext } from "@/shared/lib/currency";

import { useSettings } from "./settings-query";

/** Reais while the settings load. */
export const SettingsCurrency = ({ children }: { children: ReactNode }) => (
  <CurrencyContext value={useSettings().data?.currency ?? "BRL"}>{children}</CurrencyContext>
);
