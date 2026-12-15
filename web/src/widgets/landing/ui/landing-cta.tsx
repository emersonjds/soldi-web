"use client";

import { type ReactNode, useEffect, useState } from "react";

import Link from "next/link";

import type { User } from "@/entities/user/session";
import { fetchMe, hasSignedInMarker } from "@/entities/user/signed-in";
import { cn } from "@/lib/utils";
import { BrandButton } from "@/shared/ui/brand-button";

import { appEntryHref } from "../model/app-entry-href";

/** The prerendered HTML always carries the anonymous `children`; a session swaps them in place after hydration. */
export const LandingCta = ({ children, className }: { children: ReactNode; className?: string }) => {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    if (!hasSignedInMarker()) return;
    let active = true;
    fetchMe().then(
      (me) => {
        if (active) setUser(me);
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, []);

  if (!user) return children;

  return (
    <BrandButton asChild className={cn("h-12", className)}>
      <Link href={appEntryHref(user)} prefetch={false}>
        Abrir o Soldi
      </Link>
    </BrandButton>
  );
};
