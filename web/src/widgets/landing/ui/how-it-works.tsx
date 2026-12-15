"use client";

import { IncomeIllustration, LedgerIllustration, ProjectionIllustration } from "@/shared/ui/illustrations";

import { revealIndex } from "../lib/reveal-index";

const STEPS = [
  {
    title: "Lance o que entra e o que sai",
    text: "Registre uma entrada, uma conta ou um gasto do dia a dia em poucos toques. Contas fixas e cartões entram uma vez só e se repetem sozinhos.",
    Illustration: LedgerIllustration,
  },
  {
    title: "Veja o mês inteiro, não só hoje",
    text: "O Soldi soma o que já aconteceu com o que ainda vai acontecer e projeta o saldo do fim do mês.",
    Illustration: ProjectionIllustration,
  },
  {
    title: "Ajuste antes de apertar",
    text: "O termômetro mostra se o mês fecha no verde, no amarelo ou no vermelho. Dá tempo de mudar o rumo.",
    Illustration: IncomeIllustration,
  },
];

export const HowItWorks = () => (
  <section id="como-funciona" aria-labelledby="como-funciona-titulo" className="landing-offscreen">
    <div className="mx-auto flex max-w-6xl flex-col gap-12 px-4 py-16 sm:px-6 sm:py-24">
      <div className="flex flex-col gap-3">
        <p className="landing-eyebrow text-sm font-semibold">Como funciona</p>
        <h2 id="como-funciona-titulo" className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
          Três passos para saber como o mês termina
        </h2>
      </div>
      <ol className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-3 lg:gap-8">
        {STEPS.map(({ title, text, Illustration }, index) => (
          <li
            key={title}
            style={revealIndex(index)}
            className="reveal-up border-brand-soft flex flex-col gap-4 border-l-2 pl-6 lg:border-t-2 lg:border-l-0 lg:pt-6 lg:pl-0"
          >
            <span
              aria-hidden
              className="bg-brand text-brand-foreground flex size-9 items-center justify-center rounded-full text-sm font-bold"
            >
              {index + 1}
            </span>
            <h3 className="text-xl font-semibold">{title}</h3>
            <p className="text-muted-foreground">{text}</p>
            <div aria-hidden className="mt-2 max-w-full overflow-hidden">
              <Illustration />
            </div>
          </li>
        ))}
      </ol>
    </div>
  </section>
);
