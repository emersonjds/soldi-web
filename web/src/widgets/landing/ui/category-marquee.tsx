"use client";

import { useEffect } from "react";

import { CategoryIcon } from "@/shared/ui/category-icon";

import { CATEGORY_CHIPS } from "../model/sample-data";

const Track = ({ duplicate }: { duplicate: boolean }) => (
  <ul aria-hidden={duplicate ? "true" : undefined} inert={duplicate} className="marquee-track">
    {CATEGORY_CHIPS.map(({ icon, color, label }) => (
      <li key={label}>
        <span className="bg-card border-border inline-flex min-h-11 items-center gap-2 rounded-full border py-1.5 pr-4 pl-1.5 text-sm font-medium whitespace-nowrap">
          <CategoryIcon icon={icon} color={color} className="size-8" />
          {label}
        </span>
      </li>
    ))}
  </ul>
);

/** A track is ~1,300 px wide and the loop shifts one track, so four copies keep a 3,900 px screen filled. */
const TRACK_COPIES = [0, 1, 2, 3];

/** Loops on the landing pause while the tab is hidden: CSS reads `data-tab-hidden` on the root. */
const usePauseWhenHidden = () =>
  useEffect(() => {
    const sync = () => {
      document.documentElement.toggleAttribute("data-tab-hidden", document.hidden);
    };
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

export const CategoryMarquee = () => {
  usePauseWhenHidden();
  return (
    <section
      aria-label="Categorias do Soldi"
      className="marquee flex overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_8%,#000_92%,transparent)] py-4"
    >
      {TRACK_COPIES.map((copy) => (
        <Track key={copy} duplicate={copy > 0} />
      ))}
    </section>
  );
};
