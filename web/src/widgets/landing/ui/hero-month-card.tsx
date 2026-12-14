"use client";

import { Money } from "@/shared/ui/money";
import { ThermometerStrip } from "@/shared/ui/thermometer-strip";
import { TierPill } from "@/shared/ui/tier-pill";

import { useCountUp } from "../lib/use-count-up";

const PROJECTED = 1248.9;

export const HeroMonthCard = () => {
  const { ref, value, settled } = useCountUp<HTMLDivElement>(PROJECTED, 1600, 600);
  return (
    <figure className="flex w-full flex-col gap-3">
      <div ref={ref} className="bg-card flex flex-col gap-6 rounded-2xl p-5 shadow-sm sm:p-6">
        <p className="sr-only">Exemplo: o mês fecha com R$ 1.248,90 no verde.</p>
        <div aria-hidden className="flex flex-col items-start gap-2">
          <span className="text-muted-foreground text-sm">Previsto para o fim do mês</span>
          <Money amount={value.toFixed(2)} size="hero" />
          <TierPill
            key={String(settled)}
            tier={settled ? "green" : "yellow"}
            forecast
            className={settled ? "animate-lift" : undefined}
          />
        </div>
        <ThermometerStrip tier="green" marker staggered={!settled} />
        <dl aria-hidden className="grid grid-cols-2 gap-3 text-sm">
          <div className="bg-muted flex flex-col gap-1 rounded-xl p-3">
            <dt className="text-muted-foreground">Entradas</dt>
            <dd className="font-semibold">
              <Money amount="6200.00" income />
            </dd>
          </div>
          <div className="bg-muted flex flex-col gap-1 rounded-xl p-3">
            <dt className="text-muted-foreground">Saídas</dt>
            <dd className="font-semibold">
              <Money amount="4951.10" outflow />
            </dd>
          </div>
        </dl>
      </div>
      <figcaption className="text-muted-foreground text-xs">Exemplo com dados fictícios</figcaption>
    </figure>
  );
};
