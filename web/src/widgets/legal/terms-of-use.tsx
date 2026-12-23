import Link from "next/link";

import { slashDate } from "@/shared/lib/date";

import { LegalPage, LegalSection } from "./legal-page";
import { type Legal, legalValue } from "./legal-value";

export const TermsOfUse = ({ legal }: { legal: Legal }) => (
  <LegalPage
    title="Termos de Uso"
    effective={`Valem a partir de ${slashDate(legal.policyVersion)}.`}
    draft={!legal.reviewedOn.trim()}
    summary={
      <ul>
        <li>O Soldi ajuda você a anotar e entender seu dinheiro.</li>
        <li>É gratuito e não tem anúncios.</li>
        <li>Não é banco e não mexe no seu dinheiro.</li>
        <li>As previsões dependem do que você anota. Confira antes de decidir.</li>
        <li>Você pode sair e apagar sua conta quando quiser.</li>
      </ul>
    }
  >
    <LegalSection id="o-que-e-o-soldi" title="1. O que é o Soldi">
      <p>
        O Soldi é um site para anotar o que entra e o que sai, ver seu saldo e ter uma ideia de como o mês termina. O
        responsável é {legalValue(legal, "controllerName")}, {legalValue(legal, "controllerDocument")}.
      </p>
    </LegalSection>
    <LegalSection id="o-que-o-soldi-nao-faz" title="2. O que o Soldi não faz">
      <p>
        O Soldi não é banco. Não guarda dinheiro, não faz pagamentos e não empresta. Marcar uma conta como paga no Soldi
        não paga a conta de verdade.
      </p>
      <p>
        As cores e as previsões são uma ajuda. Não são conselho de investimento nem garantia de que vai sobrar dinheiro.
      </p>
    </LegalSection>
    <LegalSection id="sua-conta" title="3. Sua conta">
      <ul>
        <li>Use um e-mail seu. É por ele que você recupera a senha.</li>
        <li>Não passe sua senha para ninguém.</li>
        <li>Se achar que alguém entrou na sua conta, troque a senha.</li>
      </ul>
    </LegalSection>
    <LegalSection id="como-usar-bem" title="4. Como usar bem">
      <p>
        Não use o Soldi para fazer algo ilegal, tentar entrar na conta de outra pessoa ou atrapalhar o funcionamento do
        site.
      </p>
      <p>
        Há limites de uso para proteger todo mundo. Se você fizer muitas ações seguidas, pode precisar esperar um pouco.
      </p>
    </LegalSection>
    <LegalSection id="o-que-voce-anota" title="5. O que você anota">
      <p>
        Você escolhe o que escrever. Pode apagar a maioria dos lançamentos um a um. Os de uma fatura já paga ou de um
        cofrinho apagado só saem quando você apaga vários de uma vez, em Ajustes, Apagar lançamentos.
      </p>
      <p>Contas, cartões, categorias e cofrinhos que você apaga ficam guardados até você excluir sua conta.</p>
      <p>
        Usamos o que você anota como explica a{" "}
        <Link
          href="/privacidade"
          className="text-brand hover:text-brand-hover inline-block py-2.5 font-semibold underline underline-offset-4"
        >
          Política de Privacidade
        </Link>
        .
      </p>
      <p>Participar de pesquisas é opcional. Aceitar estes termos não liga essa opção.</p>
    </LegalSection>
    <LegalSection id="quanto-custa" title="6. Quanto custa">
      <p>O Soldi é gratuito.</p>
    </LegalSection>
    <LegalSection id="falhas-e-mudancas" title="7. Falhas e mudanças">
      <p>
        Cuidamos para o Soldi funcionar bem, mas ele pode sair do ar ou ter erros. Se um número parecer estranho,
        confira no seu banco. Nada aqui tira os direitos que a lei dá a você.
      </p>
      <p>Podemos mudar o Soldi e estes termos. Quando os termos mudarem, a data no começo da página muda também.</p>
    </LegalSection>
    <LegalSection id="como-sair" title="8. Como sair">
      <p>
        Vá em Ajustes, Minha conta, Excluir conta definitivamente. Seus dados são apagados do nosso banco de dados na
        hora e não dá para desfazer.
      </p>
    </LegalSection>
    <LegalSection id="duvidas-e-problemas" title="9. Dúvidas e problemas">
      <p>
        Escreva para {legalValue(legal, "privacyEmail")}. Estes termos seguem as leis do Brasil. Se for preciso ir à
        Justiça, o lugar é {legalValue(legal, "courtVenue")}, sem tirar seu direito de usar a Justiça da sua cidade
        quando a lei permitir.
      </p>
    </LegalSection>
  </LegalPage>
);
