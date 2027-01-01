import { describe, expect, it } from "vitest";

import { bankOf } from "./bank";

describe("bankOf", () => {
  it.each([
    ["Porto", "porto", "P"],
    ["Porto Seguro", "porto", "P"],
    ["Cartão Nubank Ultravioleta", "nubank", "N"],
    ["nu", "nubank", "N"],
    ["ITAÚ", "itau", "I"],
    ["Itaucard Click", "itau", "I"],
    ["Ourocard", "bb", "B"],
    ["Cartão do Banco do Brasil", "bb", "B"],
    ["C6-Carbon", "c6", "C"],
    ["Pic Pay", "picpay", "P"],
    ["Mercado  Pago", "mercado-pago", "M"],
    ["Will Bank", "will", "W"],
    ["banco pan", "pan", "P"],
  ])("reads %j as %s", (name, key, initial) => {
    expect(bankOf(name)).toMatchObject({ key, initial });
  });

  it.each(["Interior", "Padaria", "Panorama", "Nuvem", "Banco", "Mercado do Pago", "Cartão", "", "💳"])(
    "leaves %j neutral, without an initial",
    (name) => {
      expect(bankOf(name).key).toBe("neutral");
      expect(bankOf(name).initial).toBeUndefined();
    },
  );

  it("takes the bank named first when there are two", () => {
    expect(bankOf("Inter e Nubank").key).toBe("inter");
    expect(bankOf("Nubank e Inter").key).toBe("nubank");
  });
});
