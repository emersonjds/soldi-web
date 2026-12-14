"use client";

import { Money } from "@/shared/ui/money";
import { ThermometerStrip } from "@/shared/ui/thermometer-strip";
import { TierPill } from "@/shared/ui/tier-pill";

import { MONTH_SAMPLE } from "../../model/sample-data";

export const MonthComposition = () => (
  <div className="bg-card flex flex-col gap-5 rounded-2xl p-5 shadow-sm">
    <p className="sr-only">Exemplo: o mês fecha com R$ 312,40, na faixa amarela.</p>
    <div aria-hidden className="flex flex-col items-start gap-2">
      <span className="text-muted-foreground text-sm">Previsto para o fim do mês</span>
      <Money amount={MONTH_SAMPLE.projected} size="figure" />
      <TierPill tier="yellow" forecast />
    </div>
    <ThermometerStrip tier="yellow" marker />
    <div aria-hidden className="text-muted-foreground flex items-center justify-between text-sm">
      <span>Saldo de hoje</span>
      <Money amount={MONTH_SAMPLE.today} className="text-foreground font-semibold" />
    </div>
  </div>
);
