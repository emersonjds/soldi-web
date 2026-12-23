import type { ReactNode } from "react";

import Link from "next/link";

import { TriangleAlert } from "lucide-react";

import { DefaultPalette } from "@/features/pick-palette/default-palette";
import { Wordmark } from "@/shared/ui/wordmark";
import { LandingFooter } from "@/widgets/landing";

const TEXT =
  "flex flex-col gap-3 text-base leading-relaxed [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:pl-5";
const HEADING = "font-heading text-xl font-semibold";

export const LegalSection = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section aria-labelledby={id} className={TEXT}>
    <h2 id={id} className={HEADING}>
      {title}
    </h2>
    {children}
  </section>
);

type LegalPageProps = { title: string; effective: string; draft: boolean; summary: ReactNode; children: ReactNode };

export const LegalPage = ({ title, effective, draft, summary, children }: LegalPageProps) => (
  <div className="landing">
    <DefaultPalette />
    <header className="border-border border-b">
      <div className="mx-auto flex min-h-16 max-w-6xl items-center px-4 py-2 sm:px-6">
        <Link href="/" prefetch={false} className="inline-flex min-h-11 items-center rounded-md">
          <Wordmark />
        </Link>
      </div>
    </header>
    <main className="mx-auto flex max-w-prose flex-col gap-8 px-4 py-10 break-words lg:px-16">
      {draft && (
        <p className="border-border bg-muted flex items-start gap-2 rounded-xl border px-4 py-3 text-base font-medium">
          <TriangleAlert aria-hidden className="mt-1 size-4 shrink-0" />
          Rascunho em revisão. Este texto ainda não está valendo.
        </p>
      )}
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl font-bold">{title}</h1>
        <p className="text-muted-foreground text-base">{effective}</p>
      </div>
      <section aria-labelledby="resumo" className={`bg-brand-soft rounded-2xl p-5 ${TEXT}`}>
        <h2 id="resumo" className={HEADING}>
          Resumo
        </h2>
        {summary}
      </section>
      {children}
    </main>
    <LandingFooter onLanding={false} />
  </div>
);
