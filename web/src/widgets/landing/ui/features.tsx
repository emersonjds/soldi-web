import { cn } from "@/lib/utils";

import { BillsComposition } from "./compositions/bills-composition";
import { CofrinhosComposition } from "./compositions/cofrinhos-composition";
import { LaunchComposition } from "./compositions/launch-composition";
import { MonthComposition } from "./compositions/month-composition";
import { SpendingComposition } from "./compositions/spending-composition";
import { YearComposition } from "./compositions/year-composition";

const FEATURES = [
  {
    title: "Mês: o termômetro da projeção",
    text: "Um painel com o saldo de hoje, as entradas, as saídas e a projeção do fim do mês, com um termômetro de cinco faixas.",
    Composition: MonthComposition,
  },
  {
    title: "Lançar: entrada, conta ou diário",
    text: "Três tipos de lançamento: Entrada para o que chega, Conta para o que vence e Diário para os gastos do dia, com categoria, data e repetição.",
    Composition: LaunchComposition,
  },
  {
    title: "Contas fixas e cartões",
    text: "Cadastre o que vence todo mês e acompanhe a fatura de cada cartão. O Soldi lembra do que falta pagar e conta isso na projeção.",
    Composition: BillsComposition,
  },
  {
    title: "Cofrinhos: metas que você enxerga",
    text: "Separe dinheiro para uma viagem, uma reserva ou qualquer meta e veja quanto falta.",
    Composition: CofrinhosComposition,
  },
  {
    title: "Meu ano: quanto você economizou",
    text: "Compare mês a mês e veja a economia do ano inteiro de uma vez.",
    Composition: YearComposition,
  },
  {
    title: "Para onde vai: gastos por categoria",
    text: "Descubra em que categorias seu dinheiro realmente vai e onde dá para cortar.",
    Composition: SpendingComposition,
  },
];

export const Features = () => (
  <section id="recursos" aria-labelledby="recursos-titulo" className="landing-offscreen">
    <div className="mx-auto flex max-w-6xl flex-col gap-16 px-4 py-16 sm:px-6 sm:py-24">
      <div className="flex flex-col gap-3">
        <p className="text-brand text-sm font-semibold">Recursos</p>
        <h2 id="recursos-titulo" className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
          Tudo para o seu dinheiro, em um lugar
        </h2>
        <p className="text-muted-foreground text-lg">Seis ferramentas simples, feitas para o uso diário no celular.</p>
        <p className="text-muted-foreground text-sm">Telas de exemplo, com dados fictícios.</p>
      </div>
      <ul className="flex flex-col gap-16">
        {FEATURES.map(({ title, text, Composition }, index) => (
          <li key={title} className="reveal-up grid items-center gap-6 lg:grid-cols-2 lg:gap-16">
            <div className="flex flex-col gap-3">
              <h3 className="text-2xl font-semibold">{title}</h3>
              <p className="text-muted-foreground text-lg">{text}</p>
            </div>
            <div className={cn("lift bg-brand-soft min-w-0 rounded-2xl p-4", index % 2 === 1 && "lg:order-first")}>
              <Composition />
            </div>
          </li>
        ))}
      </ul>
    </div>
  </section>
);
