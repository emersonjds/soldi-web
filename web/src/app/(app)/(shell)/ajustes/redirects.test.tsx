import { beforeEach, describe, expect, it, vi } from "vitest";

import { router } from "@/test/next-navigation";
import { renderWithQuery } from "@/test/render";
import { signedIn } from "@/test/stub-api";

import AjustesPage from "./page";

vi.mock("next/navigation", () => import("@/test/next-navigation"));

const OLD_ANCHORS = [
  ["dados", "/ajustes/apagar"],
  ["moeda", "/ajustes/moeda"],
  ["termometro", "/ajustes/termometro"],
  ["diario-previsto", "/ajustes/termometro#diario-previsto"],
  ["conta", "/ajustes/conta"],
  ["cores", "/ajustes/cores"],
  ["organizacao", "/ajustes/contas"],
];

const visit = (address: string) => {
  window.history.replaceState(null, "", address);
  signedIn();
  renderWithQuery(<AjustesPage />);
};

describe("Old Ajustes anchors", () => {
  beforeEach(() => router.replace.mockClear());

  it.each(OLD_ANCHORS)("/ajustes#%s lands on %s", (anchor, page) => {
    visit(`/ajustes#${anchor}`);

    expect(router.replace).toHaveBeenCalledWith(page);
  });

  it("keeps the viewed month", () => {
    visit("/ajustes?m=2026-12#dados");

    expect(router.replace).toHaveBeenCalledWith("/ajustes/apagar?m=2026-12");
  });

  it("keeps the month before the section anchor", () => {
    visit("/ajustes?m=2026-12#diario-previsto");

    expect(router.replace).toHaveBeenCalledWith("/ajustes/termometro?m=2026-12#diario-previsto");
  });

  it("stays on the list without an anchor or with an unknown one", () => {
    visit("/ajustes#constructor");
    visit("/ajustes");

    expect(router.replace).not.toHaveBeenCalled();
  });
});
