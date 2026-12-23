"use client";

import Link from "next/link";

import { ChevronRight } from "lucide-react";

import { ResearchConsent } from "@/features/research-consent/research-consent";
import { SettingsSubpage } from "@/widgets/settings/settings-subpage";

const LEGAL_TEXTS = [
  { href: "/privacidade", label: "Política de Privacidade" },
  { href: "/termos", label: "Termos de Uso" },
];

const PrivacidadePage = () => (
  <SettingsSubpage title="Privacidade">
    <ResearchConsent />
    <ul className="flex flex-col divide-y overflow-hidden rounded-xl border">
      {LEGAL_TEXTS.map(({ href, label }) => (
        <li key={href}>
          <Link
            href={href}
            prefetch={false}
            className="hover:bg-muted flex min-h-16 items-center justify-between gap-3 px-4 py-2 text-base font-medium transition-colors"
          >
            {label}
            <ChevronRight className="text-muted-foreground size-5 shrink-0" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  </SettingsSubpage>
);

export default PrivacidadePage;
