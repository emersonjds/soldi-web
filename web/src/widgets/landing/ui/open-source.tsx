import { ArrowUpRight } from "lucide-react";

import { revealIndex } from "../lib/reveal-index";

export const GITHUB_WEB = "https://github.com/emersonjds/soldi-web";

export const REPOS = [
  { label: "Site e painel", name: "soldi-web", href: GITHUB_WEB, license: "Licença AGPL-3.0" },
  { label: "API", name: "soldi-api", href: "https://github.com/emersonjds/soldi-api", license: "Código aberto" },
  { label: "Aplicativo", name: "soldi-app", href: "https://github.com/emersonjds/soldi-app", license: "Código aberto" },
];

export const OpenSource = () => (
  <section id="codigo-aberto" aria-labelledby="codigo-aberto-titulo" className="landing-offscreen bg-brand-soft">
    <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-16 sm:px-6 sm:py-24">
      <div className="flex max-w-3xl flex-col gap-3">
        <p className="text-brand-hover text-sm font-semibold">Gratuito e aberto</p>
        <h2 id="codigo-aberto-titulo" className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
          De graça pra sempre. Código aberto de verdade.
        </h2>
        <p className="text-muted-foreground text-lg">
          O Soldi não tem plano pago, anúncios nem pegadinha. O código é público: você pode ler, auditar, sugerir
          melhorias ou rodar a sua própria cópia.
        </p>
      </div>
      <ul className="grid gap-4 lg:grid-cols-3">
        {REPOS.map((repo, index) => (
          <li key={repo.name} className="reveal-up" style={revealIndex(index)}>
            <a
              href={repo.href}
              target="_blank"
              rel="noopener noreferrer"
              className="lift bg-card hover:border-brand focus-visible:ring-ring/50 border-border flex min-h-16 items-center justify-between gap-4 rounded-2xl border p-5 outline-none focus-visible:ring-3"
            >
              <span className="flex flex-col gap-1">
                <span className="text-muted-foreground text-sm">{repo.label}</span>
                <span className="font-mono text-lg font-semibold">{repo.name}</span>
                <span className="text-muted-foreground text-sm">{repo.license}</span>
                <span className="sr-only">(abre em nova aba)</span>
              </span>
              <ArrowUpRight aria-hidden className="text-brand-hover size-5 shrink-0" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  </section>
);
