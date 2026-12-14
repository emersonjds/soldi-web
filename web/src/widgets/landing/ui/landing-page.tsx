import { HowItWorks } from "./how-it-works";
import { LandingHeader } from "./landing-header";
import { LandingHero } from "./landing-hero";

export const LandingPage = () => (
  <>
    <a
      href="#conteudo"
      className="bg-background focus-visible:ring-ring/50 sr-only z-50 rounded-md font-medium focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:inline-flex focus:min-h-11 focus:items-center focus:px-4 focus-visible:ring-3"
    >
      Pular para o conteúdo
    </a>
    <LandingHeader />
    <main id="conteudo">
      <LandingHero />
      <HowItWorks />
    </main>
  </>
);
