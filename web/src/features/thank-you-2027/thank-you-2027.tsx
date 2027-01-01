"use client";

import { useState } from "react";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { todayISO } from "@/shared/lib/date";
import { storeSeen, useStoredSeen } from "@/shared/lib/seen-once";
import { ResponsiveSheet } from "@/shared/ui/responsive-sheet";

const SEEN_KEY = "soldi-thank-you-2027";
const LINES = [
  "Conte com ele todos os dias de 2027 para cuidar do seu dinheiro.",
  "Novidade: o modo escuro chegou para todo mundo.",
  "Para ligar, abra Ajustes, toque em Aparência e escolha Escuro.",
];

/** SOL-308: opens by itself once per device during 2027, when `ready`. */
export const ThankYou2027 = ({ ready }: { ready: boolean }) => {
  const seen = useStoredSeen(SEEN_KEY);
  const [dismissed, setDismissed] = useState(false);
  const dismiss = () => {
    storeSeen(SEEN_KEY);
    setDismissed(true);
  };
  return (
    <ResponsiveSheet
      open={ready && !seen && !dismissed && todayISO().startsWith("2027")}
      onOpenChange={(next) => !next && dismiss()}
      title="Obrigado por usar o Soldi!"
      description={LINES.join(" ")}
    >
      <div aria-hidden className="text-muted-foreground -mt-2 flex flex-col gap-2">
        {LINES.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <Button asChild className="h-11 text-base">
          <Link href="/ajustes/aparencia" onClick={dismiss}>
            Abrir Aparência
          </Link>
        </Button>
        <Button variant="ghost" className="h-11 text-base" onClick={dismiss}>
          Entendi
        </Button>
      </div>
    </ResponsiveSheet>
  );
};
