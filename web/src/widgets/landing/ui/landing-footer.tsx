import type { ReactNode } from "react";

import Link from "next/link";

import { Smartphone } from "lucide-react";

import { Wordmark } from "@/shared/ui/wordmark";

import { revealIndex } from "../lib/reveal-index";
import { LandingCta } from "./landing-cta";
import { GITHUB_WEB, REPOS } from "./open-source";

const LINK =
  "text-muted-foreground hover:text-brand-hover decoration-brand/40 inline-flex min-h-11 items-center text-sm font-medium underline-offset-4 hover:underline motion-safe:transition-colors";

const SECTIONS = [
  { label: "Como funciona", href: "#como-funciona" },
  { label: "Recursos", href: "#recursos" },
  { label: "Perguntas", href: "#perguntas" },
];

const NEW_TAB = <span className="sr-only"> (abre em nova aba)</span>;

const FooterColumn = ({ title, index, children }: { title: string; index: number; children: ReactNode }) => (
  <nav aria-label={title} className="reveal-up flex flex-col items-start gap-3" style={revealIndex(index)}>
    <p className="text-foreground text-xs font-semibold tracking-wider uppercase">{title}</p>
    {children}
  </nav>
);

export const LandingFooter = () => (
  <footer className="bg-brand-soft">
    <div className="mx-auto max-w-6xl px-4 pt-16 pb-8 sm:px-6 lg:pt-20">
      <div className="flex flex-col gap-12 lg:flex-row lg:justify-between lg:gap-16">
        <div className="flex max-w-sm flex-col items-start gap-3">
          <Wordmark />
          <p className="font-heading text-foreground text-lg font-semibold">Seu mês no verde.</p>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Gestão financeira pessoal, grátis para sempre e de código aberto.
          </p>
          <span className="bg-background text-brand-hover ring-brand/20 mt-2 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ring-1">
            <Smartphone aria-hidden="true" className="size-3.5" />
            Apps iOS e Android em breve
          </span>
        </div>
        <div className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3 lg:gap-x-16">
          <FooterColumn title="Produto" index={0}>
            <ul>
              {SECTIONS.map((section) => (
                <li key={section.href}>
                  <a href={section.href} className={LINK}>
                    {section.label}
                  </a>
                </li>
              ))}
            </ul>
          </FooterColumn>
          <FooterColumn title="Código aberto" index={1}>
            <ul>
              {REPOS.map((repo) => (
                <li key={repo.name}>
                  <a href={repo.href} target="_blank" rel="noopener noreferrer" className={LINK}>
                    {repo.name}
                    {NEW_TAB}
                  </a>
                </li>
              ))}
            </ul>
          </FooterColumn>
          <FooterColumn title="Conta" index={2}>
            <LandingCta className="w-auto px-5">
              <ul>
                <li>
                  <Link href="/entrar" className={LINK}>
                    Entrar
                  </Link>
                </li>
                <li>
                  <Link href="/criar-conta" className={LINK}>
                    Começar grátis
                  </Link>
                </li>
              </ul>
            </LandingCta>
          </FooterColumn>
        </div>
      </div>
      <div className="border-brand/15 text-muted-foreground mt-14 flex flex-col items-start border-t pt-4 text-sm sm:flex-row sm:items-center sm:gap-3">
        <p className="inline-flex min-h-11 items-center">© {new Date().getFullYear()} Soldi</p>
        <span aria-hidden="true" className="hidden sm:inline">
          ·
        </span>
        <a href={`${GITHUB_WEB}/blob/developer/LICENSE`} target="_blank" rel="noopener noreferrer" className={LINK}>
          Licença AGPL-3.0{NEW_TAB}
        </a>
        <span aria-hidden="true" className="hidden sm:inline">
          ·
        </span>
        <p className="inline-flex min-h-11 items-center">Feito no Brasil</p>
      </div>
    </div>
  </footer>
);
