"use client";

import { cn } from "@/lib/utils";
import { CategoryIcon } from "@/shared/ui/category-icon";
import { Money } from "@/shared/ui/money";

import { LAUNCH_SAMPLE } from "../../model/sample-data";

export const LaunchComposition = () => (
  <div className="bg-card flex flex-col gap-5 rounded-2xl p-5 shadow-sm">
    <p className="sr-only">Exemplo: um gasto do Diário de R$ 42,90 no mercado.</p>
    <div aria-hidden className="bg-muted grid grid-cols-3 gap-1 rounded-xl p-1 text-sm font-medium">
      {LAUNCH_SAMPLE.kinds.map((kind) => (
        <span
          key={kind}
          className={cn(
            "flex h-10 items-center justify-center rounded-lg",
            kind === LAUNCH_SAMPLE.selected ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
          )}
        >
          {kind}
        </span>
      ))}
    </div>
    <div aria-hidden className="flex flex-col items-start gap-1">
      <span className="text-muted-foreground text-sm">Valor</span>
      <Money amount={LAUNCH_SAMPLE.amount} size="display" />
    </div>
    <ul aria-hidden className="flex flex-wrap gap-3">
      {LAUNCH_SAMPLE.categories.map((category) => (
        <li key={category.label} className="flex flex-col items-center gap-1 text-xs">
          <CategoryIcon icon={category.icon} color={category.color} />
          {category.label}
        </li>
      ))}
    </ul>
  </div>
);
