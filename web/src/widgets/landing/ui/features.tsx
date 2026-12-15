import { cn } from "@/lib/utils";

import { FEATURE_ITEMS } from "../model/feature-items";
import { BillsComposition } from "./compositions/bills-composition";
import { CofrinhosComposition } from "./compositions/cofrinhos-composition";
import { LaunchComposition } from "./compositions/launch-composition";
import { MonthComposition } from "./compositions/month-composition";
import { SpendingComposition } from "./compositions/spending-composition";
import { YearComposition } from "./compositions/year-composition";

/** In the order of FEATURE_ITEMS. */
const COMPOSITIONS = [
  MonthComposition,
  LaunchComposition,
  BillsComposition,
  CofrinhosComposition,
  YearComposition,
  SpendingComposition,
];

const FEATURES = FEATURE_ITEMS.map((item, index) => ({ ...item, Composition: COMPOSITIONS[index] }));

export const Features = () => (
  <section id="recursos" aria-labelledby="recursos-titulo" className="landing-offscreen">
    <div className="mx-auto flex max-w-6xl flex-col gap-16 px-4 py-16 sm:px-6 sm:py-24">
      <div className="flex flex-col gap-3">
        <p className="landing-eyebrow text-sm font-semibold">Recursos</p>
        <h2 id="recursos-titulo" className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
          Tudo para o seu dinheiro, em um lugar
        </h2>
        <p className="text-muted-foreground text-lg">
          O Soldi é um app de controle financeiro pessoal, grátis e sem anúncios, para quem quer planejar o mês. Seis
          ferramentas simples, feitas para o uso diário no celular.
        </p>
        <p className="text-muted-foreground text-sm">Telas de exemplo, com dados fictícios.</p>
      </div>
      <ul className="flex flex-col gap-16">
        {FEATURES.map(({ title, text, Composition }, index) => (
          <li key={title} className="reveal-up grid items-center gap-6 lg:grid-cols-2 lg:gap-16">
            <div className="flex flex-col gap-3">
              <h3 className="text-2xl font-semibold">{title}</h3>
              <p className="text-muted-foreground text-lg">{text}</p>
            </div>
            <div className={cn("lift bg-brand-soft min-w-0 rounded-2xl p-4", index % 2 === 1 && "lg:order-first")}>
              <Composition />
            </div>
          </li>
        ))}
      </ul>
    </div>
  </section>
);
