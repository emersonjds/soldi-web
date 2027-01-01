"use client";

import { useEffect, useState } from "react";

import { api } from "@/shared/api/client";

import { useCountUp } from "../lib/use-count-up";

const SHOWN_FROM = 1000;

const CountedPeople = ({ people }: { people: number }) => {
  const { ref, value } = useCountUp<HTMLParagraphElement>(people);
  return (
    <p ref={ref} className="text-lg font-semibold tabular-nums">
      <span className="sr-only">{people.toLocaleString("pt-BR")} pessoas usam o Soldi</span>
      <span aria-hidden>{Math.round(value).toLocaleString("pt-BR")} pessoas usam o Soldi</span>
    </p>
  );
};

/** SOL-272: nothing under a thousand accounts, or when the count does not come. */
export const PeopleCount = () => {
  const [people, setPeople] = useState(0);

  useEffect(() => {
    const load = async () => {
      const stats = await api.GET("/api/stats/public").catch(() => undefined);
      if (stats?.data) setPeople(stats.data.people);
    };
    if (document.readyState === "complete") void load();
    else window.addEventListener("load", load, { once: true });
    return () => window.removeEventListener("load", load);
  }, []);

  return people >= SHOWN_FROM ? <CountedPeople people={people} /> : null;
};
