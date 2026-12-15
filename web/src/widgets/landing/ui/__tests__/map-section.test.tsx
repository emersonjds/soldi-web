import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithQuery } from "@/test/render";
import { anonymous } from "@/test/stub-api";

import { MAP_SECTION_TITLE } from "../../model/map-section";
import { LandingPage } from "../landing-page";
import { MapSection } from "../map-section";

vi.mock("next/navigation", () => import("@/test/next-navigation"));
vi.mock("../dot-map/dot-map-gate", () => ({ DotMapGate: () => <div data-testid="dot-map" /> }));

const CHIP_LABELS = [
  "Salário",
  "Viagem",
  "Aluguel",
  "Mercado",
  "Veículo",
  "Água",
  "Internet",
  "Luz",
  "Restaurante",
  "Streaming",
  "Farmácia",
  "Educação",
  "Cartão",
  "Academia",
  "Combustível",
  "Pet",
  "Celular",
  "Saúde",
];

describe("MapSection (SOL-268)", () => {
  it("titles the section with the map copy", () => {
    render(<MapSection />);

    const heading = screen.getByRole("heading", { level: 2, name: MAP_SECTION_TITLE });
    expect(heading.closest("section")).toHaveAttribute("aria-labelledby", heading.id);
    expect(MAP_SECTION_TITLE).toBe("Feito para milhões de brasileiros controlarem melhor a vida financeira");
    expect(screen.getByText("De qualquer canto do Brasil")).toBeInTheDocument();
    expect(screen.getByText("Salário, contas, cartão e metas no mesmo lugar, onde você estiver.")).toBeInTheDocument();
  });

  it("floats the eighteen category chips over the map, hidden from assistive tech", () => {
    const { container } = render(<MapSection />);
    const cloud = container.querySelector("[data-chip-cloud]");
    if (!(cloud instanceof HTMLElement)) throw new Error("no chip cloud");

    expect(cloud).toHaveAttribute("aria-hidden", "true");
    expect([...cloud.querySelectorAll("li")].map((chip) => chip.textContent)).toEqual(CHIP_LABELS);
    expect(within(cloud).getByText("Saúde").closest("li")?.querySelector("svg")).not.toBeNull();
    expect(screen.getByTestId("dot-map")).toBeInTheDocument();
  });

  it("is the only place on the landing that mounts the dot map, right after the hero", () => {
    anonymous();
    const { container } = renderWithQuery(<LandingPage />);

    const maps = screen.getAllByTestId("dot-map");
    expect(maps).toHaveLength(1);
    expect(container.querySelector("#topo [data-testid=dot-map]")).toBeNull();
    expect(container.querySelector("#topo + section")).toHaveAttribute("id", "mapa");
    expect(maps[0]?.closest("section")).toHaveAttribute("id", "mapa");
  });
});
