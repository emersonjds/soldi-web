import Link from "next/link";

import { Button } from "@/components/ui/button";
import { BrandButton } from "@/shared/ui/brand-button";
import { Wordmark } from "@/shared/ui/wordmark";

import { LandingCta } from "./landing-cta";

const SECTIONS = [
  { href: "#como-funciona", label: "Como funciona" },
  { href: "#recursos", label: "Recursos" },
  { href: "#codigo-aberto", label: "Código aberto" },
  { href: "#perguntas", label: "Perguntas" },
];

export const LandingHeader = () => (
  <header className="border-border border-b">
    <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
      <Link
        href="/"
        className="focus-visible:ring-ring/50 inline-flex min-h-11 items-center rounded-md outline-none focus-visible:ring-3"
      >
        <Wordmark />
      </Link>
      <nav aria-label="Principal" className="hidden lg:ml-auto lg:block">
        <ul className="flex items-center gap-6">
          {SECTIONS.map((section) => (
            <li key={section.href}>
              <a
                href={section.href}
                className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center text-sm font-medium"
              >
                {section.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex items-center gap-3">
        <LandingCta className="w-auto px-5">
          <Button asChild variant="outline" className="h-12 px-5 text-base">
            <Link href="/entrar">Entrar</Link>
          </Button>
          <BrandButton asChild className="hidden h-12 w-auto px-5 lg:inline-flex">
            <Link href="/criar-conta">Começar grátis</Link>
          </BrandButton>
        </LandingCta>
      </div>
    </div>
  </header>
);
