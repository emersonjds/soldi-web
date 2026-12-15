import { DefaultPalette } from "@/features/pick-palette/default-palette";

import { CategoryMarquee } from "./category-marquee";
import { Faq } from "./faq";
import { Features } from "./features";
import { FinalCta } from "./final-cta";
import { HowItWorks } from "./how-it-works";
import { JsonLd } from "./json-ld";
import { LandingFooter } from "./landing-footer";
import { LandingHeader } from "./landing-header";
import { LandingHero } from "./landing-hero";
import { OpenSource } from "./open-source";

export const LandingPage = () => (
  <>
    <DefaultPalette />
    <a
      href="#conteudo"
      className="bg-background focus-visible:ring-ring/50 sr-only z-50 rounded-md font-medium focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:inline-flex focus:min-h-11 focus:items-center focus:px-4 focus-visible:ring-3"
    >
      Pular para o conteúdo
    </a>
    <div aria-hidden className="scroll-progress bg-brand fixed inset-x-0 top-0 z-50 h-0.5" />
    <LandingHeader />
    <main id="conteudo">
      <LandingHero />
      <HowItWorks />
      <CategoryMarquee />
      <Features />
      <OpenSource />
      <FinalCta />
      <Faq />
    </main>
    <LandingFooter />
    <JsonLd />
  </>
);
