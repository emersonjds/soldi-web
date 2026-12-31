import type { ComponentType } from "react";

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { setSearch } from "@/test/next-navigation";
import { renderWithQuery } from "@/test/render";
import { MONTH, problem, signedIn } from "@/test/stub-api";

import ApagarPage from "./apagar/page";
import AparenciaPage from "./aparencia/page";
import ContaPage from "./conta/page";
import MoedaPage from "./moeda/page";
import SaldoInicialPage from "./saldo-inicial/page";
import TermometroPage from "./termometro/page";

vi.mock("next/navigation", () => import("@/test/next-navigation"));

type Reply = { status: number; body?: unknown };

const open = (Page: ComponentType, replies: Record<string, Reply> = {}) => {
  const requests = signedIn({ "GET /api/months/2026-11": { status: 200, body: MONTH }, ...replies });
  renderWithQuery(<Page />);
  return requests;
};

const SUBPAGES: [string, ComponentType, () => Promise<HTMLElement>][] = [
  ["Termômetro", TermometroPage, () => screen.findByLabelText("Crítico / Atenção")],
  ["Saldo inicial", SaldoInicialPage, () => screen.findByLabelText("Saldo Inicial da Conta Corrente")],
  ["Moeda", MoedaPage, () => screen.findByRole("group", { name: "Moeda Base do App" })],
  ["Aparência", AparenciaPage, () => screen.findByRole("radiogroup", { name: "Tema do app" })],
  ["Minha conta", ContaPage, () => screen.findByText("NOME COMPLETO")],
  ["Apagar lançamentos", ApagarPage, () => screen.findByRole("button", { name: "Excluir Lançamentos" })],
];

describe("Ajustes subpages", () => {
  it.each(SUBPAGES)("%s shows its form under a back link to Ajustes", async (title, Page, form) => {
    open(Page);

    expect(await form()).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: title })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ajustes" })).toHaveAttribute("href", "/ajustes");
  });

  it("puts Calibragem and Diário previsto together on Termômetro", async () => {
    open(TermometroPage);

    expect(await screen.findByRole("heading", { level: 2, name: "Diário previsto" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Calibragem do Termômetro Financeiro" })).toBeInTheDocument();
    expect(screen.getByText("Projeção em tempo real")).toBeInTheDocument();
  });

  it("scrolls to Diário previsto once the settings arrive when the address names it", async () => {
    window.history.replaceState(null, "", "/ajustes/termometro#diario-previsto");
    const scrolled: string[] = [];
    const scroll = vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(function (this: Element) {
      scrolled.push(this.id);
    });
    open(TermometroPage);

    await waitFor(() => expect(scrolled).toEqual(["diario-previsto"]));
    scroll.mockRestore();
    window.history.replaceState(null, "", "/");
  });

  it("hands the viewed month to the delete form and back to Ajustes", async () => {
    setSearch("m=2025-03");
    open(ApagarPage, { "GET /api/transactions/count?period=2025-03": { status: 200, body: { count: 4 } } });

    expect(await screen.findByText("Março 2025 (4 registros)")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ajustes" })).toHaveAttribute("href", "/ajustes?m=2025-03");
    setSearch("");
  });

  it("offers a retry when the settings do not load", async () => {
    const requests = open(SaldoInicialPage, { "GET /api/settings": { status: 500, body: problem(500, "Falhou.") } });

    await userEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));

    await waitFor(() => expect(requests.filter((request) => request.url.endsWith("/api/settings"))).toHaveLength(2));
  });
});
