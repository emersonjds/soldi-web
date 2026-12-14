"use client";

import type { ReactNode } from "react";

import Link from "next/link";

import { useMe } from "@/entities/user/session";
import { cn } from "@/lib/utils";
import { BrandButton } from "@/shared/ui/brand-button";

import { appEntryHref } from "../model/app-entry-href";

/** The prerendered HTML always carries the anonymous `children`; a session swaps them in place after hydration. */
export const LandingCta = ({ children, className }: { children: ReactNode; className?: string }) => {
  const { data: user } = useMe();
  if (!user) return children;

  return (
    <BrandButton asChild className={cn("h-12", className)}>
      <Link href={appEntryHref(user)}>Abrir o Soldi</Link>
    </BrandButton>
  );
};
