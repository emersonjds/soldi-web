"use client";

import { type ComponentProps, Suspense, useState } from "react";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { isMonth } from "@/shared/lib/date";

type LinkProps = ComponentProps<typeof Link> & { href: string };

/** Prefetches its page on hover, focus or touch, not as soon as it shows (SOL-253). */
const IntentLink = (props: ComponentProps<typeof Link>) => {
  const [wanted, setWanted] = useState(false);
  const want = () => setWanted(true);
  return <Link prefetch={wanted ? null : false} onMouseEnter={want} onFocus={want} onTouchStart={want} {...props} />;
};

const KeptMonthLink = ({ href, ...props }: LinkProps) => {
  const month = useSearchParams().get("m");
  if (!isMonth(month)) return <IntentLink href={href} {...props} />;
  const [rest, hash] = href.split("#");
  const [path, query] = rest.split("?");
  const params = new URLSearchParams(query);
  params.set("m", month);
  return <IntentLink href={`${path}?${params}${hash === undefined ? "" : `#${hash}`}`} {...props} />;
};

/** A link that keeps the viewed month (`?m=`, D21) while moving between pages. */
export const MonthLink = (props: LinkProps) => (
  <Suspense fallback={<IntentLink {...props} />}>
    <KeptMonthLink {...props} />
  </Suspense>
);
