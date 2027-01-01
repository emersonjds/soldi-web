import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { setSearch } from "@/test/next-navigation";
import { renderWithQuery } from "@/test/render";
import { ANA, signedIn } from "@/test/stub-api";

import AjustesPage from "./page";

vi.mock("next/navigation", () => import("@/test/next-navigation"));

const ROWS = [
  ["Contas fixas", "Aluguel, luz, internet", "/ajustes/contas"],
  ["Categorias", "Grupos e subcategorias", "/ajustes/categorias"],
  ["Termômetro", "Faixas de cor e diário previsto", "/ajustes/termometro"],
  ["Saldo inicial", "Quanto havia quando você começou", "/ajustes/saldo-inicial"],
  ["Moeda", "Real (R$)", "/ajustes/moeda"],
  ["Aparência", "Claro", "/ajustes/aparencia"],
  ["Minha conta", "E-mail, senha e sair", "/ajustes/conta"],
  ["Como funciona", "Entradas, saídas, projeção e economia", "/tour?replay=1"],
  ["Apagar lançamentos", "Não dá para desfazer", "/ajustes/apagar"],
];

describe("Ajustes", () => {
  it("lists every setting as a row to its own page, Apagar last in a list of its own, and no form", async () => {
    signedIn();
    renderWithQuery(<AjustesPage />);

    expect(screen.getByRole("heading", { level: 1, name: "Ajustes" })).toBeInTheDocument();
    expect(await screen.findByText("Real (R$)")).toBeInTheDocument();
    const links = screen.getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual(
      ROWS.map(([label, hint, href]) => [`${label}${hint}`, href]),
    );
    const lists = screen.getAllByRole("list");
    const lastList = lists[lists.length - 1];
    expect(within(lastList).getAllByRole("listitem")).toHaveLength(1);
    expect(lastList).toHaveClass("mt-8");
    expect(within(lastList).getByText("Apagar lançamentos")).toHaveClass("text-destructive");
    expect(document.querySelector("form")).toBeNull();
    expect(screen.getByText(/^Versão \d+\.\d+\.\d+$/)).toBeInTheDocument();
  });

  it("shows Administração only to the owner, last before Apagar", async () => {
    signedIn({}, { ...ANA, admin: true });
    renderWithQuery(<AjustesPage />);

    const row = await within(await screen.findByRole("region", { name: "Administração" })).findByRole("link");
    expect(row).toHaveTextContent("Menus em testeQuem vê cada menu");
    expect(row).toHaveAttribute("href", "/ajustes/menus");
    expect(screen.getAllByRole("link").at(-2)).toBe(row);
  });

  it("lists Cartões after Contas fixas only with the feature on", async () => {
    signedIn({}, { ...ANA, features: ["cards"] });
    renderWithQuery(<AjustesPage />);

    const row = await screen.findByRole("link", { name: /^Cartões/ });
    expect(row).toHaveAttribute("href", "/cartoes");
    expect(screen.getAllByRole("link").indexOf(row)).toBe(1);
  });

  it("names the stored theme on Aparência", () => {
    localStorage.setItem("soldi:theme", "auto");
    signedIn();
    renderWithQuery(<AjustesPage />);

    expect(screen.getByRole("link", { name: /^Aparência\s*Automático$/ })).toBeInTheDocument();
  });

  it("keeps the viewed month on every row", () => {
    setSearch("m=2026-12");
    signedIn();
    renderWithQuery(<AjustesPage />);

    expect(screen.getByRole("link", { name: /^Termômetro/ })).toHaveAttribute("href", "/ajustes/termometro?m=2026-12");
    expect(screen.getByRole("link", { name: /^Como funciona/ })).toHaveAttribute("href", "/tour?replay=1&m=2026-12");
    setSearch("");
  });
});
