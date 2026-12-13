import { createContext, use } from "react";

import type { Schemas } from "@/shared/api/client";

export type Currency = Schemas["Currency"];

export const CurrencyContext = createContext<Currency>("BRL");

export const useCurrency = () => use(CurrencyContext);
