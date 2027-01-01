import type { CSSProperties } from "react";

import { CategoryIcon } from "@/shared/ui/category-icon";

import { MAP_CHIPS, MAP_SECTION_EYEBROW, MAP_SECTION_SUBTITLE, MAP_SECTION_TITLE } from "../model/map-section";
import { DotMapGate } from "./dot-map/dot-map-gate";
import { PeopleCount } from "./people-count";

const chipPlacement = (left: number, top: number, index: number): CSSProperties =>
  ({
    "--chip-left": `${left}%`,
    "--chip-top": `${top}%`,
    "--float-delay": `${-index * 0.9}s`,
    "--float-duration": `${5 + (index % 4)}s`,
  }) as CSSProperties;

export const MapSection = () => (
  <section
    id="mapa"
    aria-labelledby="mapa-titulo"
    className="map-glow relative isolate overflow-hidden lg:min-h-[760px]"
  >
    <DotMapGate />
    <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-16 sm:px-6 lg:py-14">
      <div
        data-map-copy
        className="map-copy mx-auto flex max-w-2xl flex-col items-center gap-3 text-center lg:max-w-3xl lg:px-10 lg:py-6"
      >
        <p className="landing-eyebrow text-sm font-semibold">{MAP_SECTION_EYEBROW}</p>
        <h2 id="mapa-titulo" className="font-heading text-3xl font-bold tracking-tight text-balance sm:text-4xl">
          {MAP_SECTION_TITLE}
        </h2>
        <PeopleCount />
        <p className="text-muted-foreground text-lg">{MAP_SECTION_SUBTITLE}</p>
      </div>
      <ul
        data-chip-cloud
        aria-hidden="true"
        className="flex flex-wrap justify-center gap-x-3 gap-y-4 lg:absolute lg:inset-0 lg:mx-auto lg:block lg:max-w-6xl"
      >
        {MAP_CHIPS.map(({ icon, color, label, left, top }, index) => (
          <li
            key={label}
            style={chipPlacement(left, top, index)}
            className="map-chip bg-card border-border inline-flex min-h-11 items-center gap-2 rounded-full border py-1.5 pr-4 pl-1.5 text-sm font-medium whitespace-nowrap shadow-sm lg:absolute lg:top-(--chip-top) lg:left-(--chip-left)"
          >
            <CategoryIcon icon={icon} color={color} className="size-8" />
            {label}
          </li>
        ))}
      </ul>
    </div>
  </section>
);
