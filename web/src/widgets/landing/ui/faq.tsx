import { Plus } from "lucide-react";

import { FAQ_ITEMS } from "../model/faq-items";

export const Faq = () => (
  <section id="perguntas" aria-labelledby="perguntas-titulo" className="landing-offscreen">
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[1fr_1.6fr] lg:items-start">
      <h2
        id="perguntas-titulo"
        className="font-heading text-3xl font-bold tracking-tight sm:text-4xl lg:sticky lg:top-8"
      >
        Perguntas frequentes
      </h2>
      <div className="divide-border border-border flex flex-col divide-y border-y">
        {FAQ_ITEMS.map((item) => (
          <details key={item.question} className="group">
            <summary className="focus-visible:ring-ring/50 flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-md py-2 outline-none focus-visible:ring-3 [&::-webkit-details-marker]:hidden">
              <h3 className="text-lg font-semibold">{item.question}</h3>
              <span
                aria-hidden
                className="bg-muted flex size-10 shrink-0 items-center justify-center rounded-full group-open:rotate-45 motion-safe:transition-transform"
              >
                <Plus className="size-5" />
              </span>
            </summary>
            <p className="text-muted-foreground pb-5">{item.answer}</p>
          </details>
        ))}
      </div>
    </div>
  </section>
);
