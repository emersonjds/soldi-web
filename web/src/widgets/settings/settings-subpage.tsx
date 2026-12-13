"use client";

import type { ReactNode } from "react";

import { ChevronLeft } from "lucide-react";

import { MonthLink } from "@/shared/ui/month-link";

export const SettingsBackLink = () => (
  <MonthLink
    href="/ajustes"
    className="text-primary -ml-1 inline-flex min-h-11 w-fit items-center gap-0.5 pr-2 text-sm font-medium"
  >
    <ChevronLeft aria-hidden className="size-5" />
    Ajustes
  </MonthLink>
);

export const SettingsSubpage = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
    <header className="flex flex-col gap-1">
      <SettingsBackLink />
      <h1 className="text-[22px] leading-7 font-bold lg:text-[28px] lg:leading-9">{title}</h1>
    </header>
    {children}
  </div>
);
