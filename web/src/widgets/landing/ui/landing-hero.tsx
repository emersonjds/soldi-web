import { type CSSProperties, Fragment } from "react";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { BrandButton } from "@/shared/ui/brand-button";

import { DotMapGate } from "./dot-map/dot-map-gate";
import { HeroMonthCard } from "./hero-month-card";
import { LandingCta } from "./landing-cta";

const STORES = ["App Store", "Google Play"];
const HEADLINE = ["Seu", "mês", "no", "verde."];

const lift = (step: number): CSSProperties => ({ animationDelay: `${step * 80}ms` });

export const LandingHero = () => (
  <section
    id="topo"
    aria-labelledby="topo-titulo"
    className="bg-hero text-hero-foreground relative isolate overflow-hidden"
  >
    <div aria-hidden className="hero-ambient pointer-events-none absolute inset-0 -z-10">
      <span />
      <span />
      <span />
    </div>
    <DotMapGate />
    <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-10 pb-16 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:py-24">
      <div className="flex flex-col items-start gap-6">
        <p className="animate-lift landing-eyebrow text-sm font-semibold" style={lift(0)}>
          Finanças pessoais, de graça pra sempre
        </p>
        <h1
          id="topo-titulo"
          className="font-heading text-[clamp(2.5rem,9vw,4.5rem)] leading-[1.02] font-extrabold tracking-tight lg:text-6xl"
        >
          {HEADLINE.map((word, index) => (
            <Fragment key={word}>
              <span className="word-mask">
                <span className="word-up" style={{ animationDelay: `${80 + index * 90}ms` }}>
                  {word}
                </span>
              </span>
              {index < HEADLINE.length - 1 && " "}
            </Fragment>
          ))}
        </h1>
        <p className="animate-lift text-muted-foreground max-w-xl text-lg" style={lift(5)}>
          Veja com antecedência o que entra e o que sai, e saiba se o mês fecha no verde, no amarelo ou no vermelho
          antes de ele acabar. Sem planilha e sem custo.
        </p>
        <div className="animate-lift flex w-full flex-col gap-3" style={lift(6)}>
          <div className="flex w-full flex-col gap-3 sm:flex-row">
            <LandingCta className="sm:w-auto sm:px-8">
              <BrandButton asChild className="pulse-ring h-12 sm:w-auto sm:px-8">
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
          <p className="text-muted-foreground text-sm">Sem cartão de crédito.</p>
        </div>
        <div className="animate-lift flex flex-col gap-3" style={lift(7)}>
          <div className="flex flex-wrap gap-2">
            {STORES.map((store) => (
              <span
                key={store}
                role="img"
                aria-label={`${store}, em breve`}
                aria-disabled="true"
                className="bg-hero-chip text-muted-foreground inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm"
              >
                <span className="text-foreground font-semibold">{store}</span>
                <span>em breve</span>
              </span>
            ))}
          </div>
          <p className="text-muted-foreground text-sm">
            Aplicativos para iOS e Android em breve. Use no navegador agora.
          </p>
        </div>
      </div>
      <div className="animate-lift" style={lift(5)}>
        <HeroMonthCard />
      </div>
    </div>
  </section>
);
