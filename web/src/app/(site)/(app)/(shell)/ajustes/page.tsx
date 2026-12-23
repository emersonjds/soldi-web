"use client";

import { useEffect } from "react";

import { useRouter } from "next/navigation";

import {
  ChevronRight,
  CircleHelp,
  Coins,
  type LucideIcon,
  Palette,
  PiggyBank,
  ReceiptText,
  ShieldCheck,
  Tags,
  Thermometer,
  Trash2,
  UserRoundCog,
} from "lucide-react";

import { APP_CONFIG } from "@/config/app-config";
import { useCachedSettings } from "@/entities/settings/settings-query";
import { cn } from "@/lib/utils";
import type { Currency } from "@/shared/lib/currency";
import { MonthLink } from "@/shared/ui/month-link";

type Item = { href: string; label: string; hint: string; icon: LucideIcon; danger?: boolean };

const Row = ({ href, label, hint, icon: Icon, danger }: Item) => (
  <li>
    <MonthLink href={href} className="hover:bg-muted flex min-h-16 items-center gap-3 px-4 py-2 transition-colors">
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-full",
          danger ? "bg-destructive/10 text-destructive" : "bg-secondary text-primary",
        )}
      >
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn("text-base font-medium", danger && "text-destructive")}>{label}</span>
        <span className="text-muted-foreground text-xs">{hint}</span>
      </span>
      <ChevronRight className="text-muted-foreground size-5" aria-hidden />
    </MonthLink>
  </li>
);

const Rows = ({ items, className }: { items: Item[]; className?: string }) => (
  <ul className={cn("flex flex-col divide-y overflow-hidden rounded-xl border", className)}>
    {items.map((item) => (
      <Row key={item.href} {...item} />
    ))}
  </ul>
);

const CURRENCY_NAME: Record<Currency, string> = {
  BRL: "Real (R$)",
  USD: "Dólar ($)",
  EUR: "Euro (€)",
  GBP: "Libra (£)",
};

const groups = (currency: Currency | undefined): [string, Item[]][] => [
  [
    "Organização",
    [
      { href: "/ajustes/contas", label: "Contas fixas", hint: "Aluguel, luz, internet", icon: ReceiptText },
      { href: "/ajustes/categorias", label: "Categorias", hint: "Grupos e subcategorias", icon: Tags },
    ],
  ],
  [
    "Termômetro",
    [
      { href: "/ajustes/termometro", label: "Termômetro", hint: "Faixas de cor e diário previsto", icon: Thermometer },
      {
        href: "/ajustes/saldo-inicial",
        label: "Saldo inicial",
        hint: "Quanto havia quando você começou",
        icon: PiggyBank,
      },
    ],
  ],
  [
    "Preferências",
    [
      { href: "/ajustes/moeda", label: "Moeda", hint: currency ? CURRENCY_NAME[currency] : "", icon: Coins },
      { href: "/ajustes/cores", label: "Cores do app", hint: "Vale só neste aparelho", icon: Palette },
    ],
  ],
  [
    "Conta",
    [
      { href: "/ajustes/conta", label: "Minha conta", hint: "E-mail, senha e sair", icon: UserRoundCog },
      { href: "/ajustes/privacidade", label: "Privacidade", hint: "Pesquisas, política e termos", icon: ShieldCheck },
    ],
  ],
  [
    "Ajuda",
    [
      {
        href: "/tour?replay=1",
        label: "Como funciona",
        hint: "Entradas, saídas, projeção e economia",
        icon: CircleHelp,
      },
    ],
  ],
];

const DELETE: Item = {
  href: "/ajustes/apagar",
  label: "Apagar lançamentos",
  hint: "Não dá para desfazer",
  icon: Trash2,
  danger: true,
};

/** The sections of the one long page this list replaced, kept for bookmarks and old links. */
const OLD_ANCHORS = new Map([
  ["cores", "/ajustes/cores"],
  ["termometro", "/ajustes/termometro"],
  ["diario-previsto", "/ajustes/termometro#diario-previsto"],
  ["moeda", "/ajustes/moeda"],
  ["organizacao", "/ajustes/contas"],
  ["dados", "/ajustes/apagar"],
  ["conta", "/ajustes/conta"],
]);

const AjustesPage = () => {
  const router = useRouter();
  const currency = useCachedSettings().data?.currency;

  useEffect(() => {
    const target = OLD_ANCHORS.get(window.location.hash.slice(1));
    if (!target) return;
    const [path, section] = target.split("#");
    router.replace(`${path}${window.location.search}${section ? `#${section}` : ""}`);
  }, [router]);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <h1 className="text-[22px] leading-7 font-bold lg:text-[28px] lg:leading-9">Ajustes</h1>
      {groups(currency).map(([title, items]) => (
        <section key={title} aria-label={title} className="flex flex-col gap-2">
          <h2 className="text-muted-foreground px-1 text-sm font-medium">{title}</h2>
          <Rows items={items} />
        </section>
      ))}
      <Rows items={[DELETE]} className="mt-8" />
      <p className="text-muted-foreground text-xs">Versão {APP_CONFIG.version}</p>
    </div>
  );
};

export default AjustesPage;
