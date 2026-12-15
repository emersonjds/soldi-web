import Link from "next/link";

import { Button } from "@/components/ui/button";
import { BrandButton } from "@/shared/ui/brand-button";

import { LandingCta } from "./landing-cta";

export const FinalCta = () => (
  <section aria-labelledby="comece-titulo" className="landing-offscreen bg-hero text-hero-foreground">
    <div className="reveal-up mx-auto flex max-w-3xl flex-col items-start gap-6 px-4 py-16 sm:items-center sm:px-6 sm:py-24 sm:text-center">
      <h2 id="comece-titulo" className="font-heading text-3xl font-bold tracking-tight sm:text-5xl">
        Comece o mês no verde.
      </h2>
      <p className="text-muted-foreground text-lg">Crie sua conta em menos de um minuto. É de graça.</p>
      <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
        <LandingCta className="sm:w-auto sm:px-8">
          <BrandButton asChild className="h-12 sm:w-auto sm:px-8">
            <Link href="/criar-conta" prefetch={false}>
              Começar grátis
            </Link>
          </BrandButton>
          <Button asChild variant="outline" className="h-12 w-full text-base sm:w-auto sm:px-8">
            <Link href="/entrar" prefetch={false}>
              Entrar
            </Link>
          </Button>
        </LandingCta>
      </div>
      <p className="text-muted-foreground text-sm">iOS e Android em breve.</p>
    </div>
  </section>
);
