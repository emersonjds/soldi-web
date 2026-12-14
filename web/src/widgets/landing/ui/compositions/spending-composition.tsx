"use client";

import { CategoryIcon } from "@/shared/ui/category-icon";
import { SplitBar } from "@/shared/ui/split-bar";

import { SPENDING_CATEGORIES, SPENDING_SPLIT } from "../../model/sample-data";

export const SpendingComposition = () => (
  <div className="bg-card flex flex-col gap-5 rounded-2xl p-5 shadow-sm">
    <SplitBar label="Exemplo: saídas do mês" segments={SPENDING_SPLIT} className="lg:[&_ul]:grid-cols-3" />
    <ul aria-hidden className="flex flex-col gap-3">
      {SPENDING_CATEGORIES.map((category) => (
        <li key={category.label} className="flex items-center gap-3">
          <CategoryIcon icon={category.icon} color={category.color} />
          <span className="flex-1 font-medium">{category.label}</span>
          <span className="text-muted-foreground tabular-nums">{category.share}</span>
        </li>
      ))}
    </ul>
  </div>
);
