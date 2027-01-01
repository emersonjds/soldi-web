import { plain } from "@/shared/lib/text";

export type Bank = {
  key: string;
  /** Accepted names, already plain: lowercase, no accents, words split by one space. */
  names: string[];
  initial?: string;
  face: string;
  inverse: string;
  /** Where the face's gradient ends. */
  depth: string;
};

const DARKER = "to-black/25";
const LIGHTER = "to-white/20";

const NEUTRAL: Bank = {
  key: "neutral",
  names: [],
  face: "bg-bank-neutral text-bank-neutral-foreground",
  inverse: "bg-bank-neutral-foreground text-bank-neutral",
  depth: DARKER,
};

const NAMED: Bank[] = [
  {
    key: "nubank",
    names: ["nubank", "nu"],
    initial: "N",
    face: "bg-bank-nubank text-bank-nubank-foreground",
    inverse: "bg-bank-nubank-foreground text-bank-nubank",
    depth: DARKER,
  },
  {
    key: "inter",
    names: ["inter", "banco inter"],
    initial: "I",
    face: "bg-bank-inter text-bank-inter-foreground",
    inverse: "bg-bank-inter-foreground text-bank-inter",
    depth: LIGHTER,
  },
  {
    key: "itau",
    names: ["itau", "itaucard"],
    initial: "I",
    face: "bg-bank-itau text-bank-itau-foreground",
    inverse: "bg-bank-itau-foreground text-bank-itau",
    depth: LIGHTER,
  },
  {
    key: "bradesco",
    names: ["bradesco", "bradescard"],
    initial: "B",
    face: "bg-bank-bradesco text-bank-bradesco-foreground",
    inverse: "bg-bank-bradesco-foreground text-bank-bradesco",
    depth: DARKER,
  },
  {
    key: "santander",
    names: ["santander"],
    initial: "S",
    face: "bg-bank-santander text-bank-santander-foreground",
    inverse: "bg-bank-santander-foreground text-bank-santander",
    depth: DARKER,
  },
  {
    key: "bb",
    names: ["banco do brasil", "bb", "ourocard"],
    initial: "B",
    face: "bg-bank-bb text-bank-bb-foreground",
    inverse: "bg-bank-bb-foreground text-bank-bb",
    depth: LIGHTER,
  },
  {
    key: "caixa",
    names: ["caixa"],
    initial: "C",
    face: "bg-bank-caixa text-bank-caixa-foreground",
    inverse: "bg-bank-caixa-foreground text-bank-caixa",
    depth: DARKER,
  },
  {
    key: "porto",
    names: ["porto", "porto seguro", "porto bank"],
    initial: "P",
    face: "bg-bank-porto text-bank-porto-foreground",
    inverse: "bg-bank-porto-foreground text-bank-porto",
    depth: DARKER,
  },
  {
    key: "c6",
    names: ["c6"],
    initial: "C",
    face: "bg-bank-c6 text-bank-c6-foreground",
    inverse: "bg-bank-c6-foreground text-bank-c6",
    depth: LIGHTER,
  },
  {
    key: "btg",
    names: ["btg"],
    initial: "B",
    face: "bg-bank-btg text-bank-btg-foreground",
    inverse: "bg-bank-btg-foreground text-bank-btg",
    depth: LIGHTER,
  },
  {
    key: "xp",
    names: ["xp"],
    initial: "X",
    face: "bg-bank-xp text-bank-xp-foreground",
    inverse: "bg-bank-xp-foreground text-bank-xp",
    depth: LIGHTER,
  },
  {
    key: "picpay",
    names: ["picpay", "pic pay"],
    initial: "P",
    face: "bg-bank-picpay text-bank-picpay-foreground",
    inverse: "bg-bank-picpay-foreground text-bank-picpay",
    depth: LIGHTER,
  },
  {
    key: "mercado-pago",
    names: ["mercado pago", "mercadopago"],
    initial: "M",
    face: "bg-bank-mercado-pago text-bank-mercado-pago-foreground",
    inverse: "bg-bank-mercado-pago-foreground text-bank-mercado-pago",
    depth: LIGHTER,
  },
  {
    key: "neon",
    names: ["neon"],
    initial: "N",
    face: "bg-bank-neon text-bank-neon-foreground",
    inverse: "bg-bank-neon-foreground text-bank-neon",
    depth: LIGHTER,
  },
  {
    key: "will",
    names: ["will", "will bank"],
    initial: "W",
    face: "bg-bank-will text-bank-will-foreground",
    inverse: "bg-bank-will-foreground text-bank-will",
    depth: LIGHTER,
  },
  {
    key: "pagbank",
    names: ["pagbank", "pag bank", "pagseguro"],
    initial: "P",
    face: "bg-bank-pagbank text-bank-pagbank-foreground",
    inverse: "bg-bank-pagbank-foreground text-bank-pagbank",
    depth: DARKER,
  },
  {
    key: "sicredi",
    names: ["sicredi"],
    initial: "S",
    face: "bg-bank-sicredi text-bank-sicredi-foreground",
    inverse: "bg-bank-sicredi-foreground text-bank-sicredi",
    depth: DARKER,
  },
  {
    key: "sicoob",
    names: ["sicoob"],
    initial: "S",
    face: "bg-bank-sicoob text-bank-sicoob-foreground",
    inverse: "bg-bank-sicoob-foreground text-bank-sicoob",
    depth: DARKER,
  },
  {
    key: "pan",
    names: ["pan", "banco pan"],
    initial: "P",
    face: "bg-bank-pan text-bank-pan-foreground",
    inverse: "bg-bank-pan-foreground text-bank-pan",
    depth: DARKER,
  },
  {
    key: "digio",
    names: ["digio"],
    initial: "D",
    face: "bg-bank-digio text-bank-digio-foreground",
    inverse: "bg-bank-digio-foreground text-bank-digio",
    depth: DARKER,
  },
];

/** SOL-311 §2. The colors are the `--bank-*` tokens of the preset. */
export const BANKS = [...NAMED, NEUTRAL];

/** The bank a card's stored name mentions first, by whole words, or the neutral one. */
export const bankOf = (name: string): Bank => {
  const words = ` ${plain(name)
    .split(/[^\p{L}\p{N}]+/u)
    .join(" ")} `;
  const positionOf = ({ names }: Bank) =>
    Math.min(...names.map((accepted) => words.indexOf(` ${accepted} `)).filter((position) => position >= 0));
  const [first] = NAMED.map((bank) => ({ bank, position: positionOf(bank) }))
    .filter(({ position }) => Number.isFinite(position))
    .sort((one, other) => one.position - other.position);
  return first?.bank ?? NEUTRAL;
};
