"use client";

import { Progress } from "@/components/ui/progress";
import { Money } from "@/shared/ui/money";

import { COFRINHO_SAMPLE } from "../../model/sample-data";

export const CofrinhosComposition = () => (
  <div className="bg-card flex flex-col gap-4 rounded-2xl p-5 shadow-sm">
    <p className="sr-only">Exemplo: cofrinho Viagem com R$ 1.800,00 de R$ 3.000,00.</p>
    <div aria-hidden className="flex flex-col gap-4">
      <span className="font-semibold">{COFRINHO_SAMPLE.name}</span>
      <Progress value={COFRINHO_SAMPLE.percent} className="h-3" />
      <span className="text-muted-foreground flex flex-wrap items-baseline gap-1 text-sm">
        <Money amount={COFRINHO_SAMPLE.saved} className="text-foreground font-semibold" />
        de
        <Money amount={COFRINHO_SAMPLE.goal} />
      </span>
    </div>
  </div>
);
