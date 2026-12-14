import Link from "next/link";

import { Wordmark } from "@/shared/ui/wordmark";

import { LandingCta } from "./landing-cta";
import { GITHUB_WEB } from "./open-source";

const LINK = "text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center text-sm font-medium";

export const LandingFooter = () => (
  <footer className="border-border border-t">
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-col gap-2">
        <Wordmark />
        <p className="text-muted-foreground text-sm">Seu mês no verde.</p>
      </div>
      <ul className="flex flex-col lg:flex-row lg:items-center lg:gap-6">
        <li className="flex flex-col items-start lg:flex-row lg:items-center lg:gap-6">
          <LandingCta className="w-auto px-5">
            <Link href="/entrar" className={LINK}>
              Entrar
            </Link>
            <Link href="/criar-conta" className={LINK}>
              Começar grátis
            </Link>
          </LandingCta>
        </li>
        <li>
          <a href={GITHUB_WEB} target="_blank" rel="noopener noreferrer" className={LINK}>
            GitHub<span className="sr-only"> (abre em nova aba)</span>
          </a>
        </li>
        <li>
          <a href="#como-funciona" className={LINK}>
            Como funciona
          </a>
        </li>
        <li>
          <a href="#perguntas" className={LINK}>
            Perguntas
          </a>
        </li>
      </ul>
    </div>
    <p className="text-muted-foreground mx-auto max-w-6xl px-4 pb-10 text-sm sm:px-6">
      © {new Date().getFullYear()} Soldi. Código aberto.
    </p>
  </footer>
);
