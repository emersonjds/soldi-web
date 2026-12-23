import type { ReactNode } from "react";

import Link from "next/link";

import { Smartphone } from "lucide-react";

import { Wordmark } from "@/shared/ui/wordmark";

import { revealIndex } from "../lib/reveal-index";
import { LandingCta } from "./landing-cta";

const LINK =
  "text-muted-foreground hover:text-brand-hover decoration-brand/40 inline-flex min-h-11 items-center text-sm font-medium underline-offset-4 hover:underline motion-safe:transition-colors";

const SECTIONS = [
  { label: "Como funciona", href: "#como-funciona" },
  { label: "Recursos", href: "#recursos" },
  { label: "Perguntas", href: "#perguntas" },
];

const FooterColumn = ({ title, index, children }: { title: string; index: number; children: ReactNode }) => (
  <nav aria-label={title} className="reveal-up flex flex-col items-start gap-3" style={revealIndex(index)}>
    <p className="text-foreground text-xs font-semibold tracking-wider uppercase">{title}</p>
    {children}
  </nav>
);

const ACCOUNT_LINKS = (
  <ul>
    <li>
      <Link href="/entrar" prefetch={false} className={LINK}>
        Entrar
      </Link>
    </li>
    <li>
      <Link href="/criar-conta" prefetch={false} className={LINK}>
        Começar grátis
      </Link>
    </li>
  </ul>
);

/** Section anchors exist only on the landing, and `LandingCta` asks the API for the session. */
export const LandingFooter = ({ onLanding = true }: { onLanding?: boolean }) => (
  <footer className="border-border bg-muted/40 border-t">
    <div className="mx-auto max-w-6xl px-4 pt-16 pb-8 sm:px-6 lg:pt-20">
      <div className="flex flex-col gap-12 lg:flex-row lg:justify-between lg:gap-16">
        <div className="flex max-w-sm flex-col items-start gap-3">
          <Wordmark />
          <p className="font-heading text-foreground text-lg font-semibold">Seu mês no verde.</p>
          <p className="text-muted-foreground text-sm leading-relaxed">Gestão financeira pessoal para o dia a dia.</p>
          <span className="bg-background text-muted-foreground ring-border mt-2 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ring-1">
            <Smartphone aria-hidden="true" className="size-3.5" />
            Apps iOS e Android em breve
          </span>
        </div>
        <div className="grid grid-cols-2 gap-x-8 gap-y-10 lg:gap-x-16">
          <FooterColumn title="Produto" index={0}>
            <ul>
              {SECTIONS.map((section) => (
                <li key={section.href}>
                  <a href={onLanding ? section.href : `/${section.href}`} className={LINK}>
                    {section.label}
                  </a>
                </li>
              ))}
            </ul>
          </FooterColumn>
          <FooterColumn title="Conta" index={1}>
            {onLanding ? (
              <LandingCta className="text-foreground border-border hover:bg-muted w-auto border bg-transparent px-5">
                {ACCOUNT_LINKS}
              </LandingCta>
            ) : (
              ACCOUNT_LINKS
            )}
          </FooterColumn>
        </div>
      </div>
      <div className="border-border text-muted-foreground mt-14 border-t pt-4 text-sm">
        <ul className="flex gap-6">
          <li>
            <Link href="/privacidade" prefetch={false} className={LINK}>
              Privacidade
            </Link>
          </li>
          <li>
            <Link href="/termos" prefetch={false} className={LINK}>
              Termos
            </Link>
          </li>
        </ul>
        <p className="inline-flex min-h-11 items-center">© {new Date().getFullYear()} Soldi · Feito no Brasil</p>
      </div>
    </div>
  </footer>
);
