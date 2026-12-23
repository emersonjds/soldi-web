import { slashDate } from "@/shared/lib/date";

import { LegalPage, LegalSection } from "./legal-page";
import { type Legal, legalValue } from "./legal-value";

export const PrivacyPolicy = ({ legal }: { legal: Legal }) => (
  <LegalPage
    title="Política de Privacidade"
    effective={`Vale a partir de ${slashDate(legal.policyVersion)}.`}
    draft={!legal.reviewedOn.trim()}
    summary={
      <ul>
        <li>Guardamos seu e-mail e o que você anota no Soldi.</li>
        <li>Usamos isso para o app funcionar.</li>
        <li>Não pedimos CPF, telefone nem senha de banco.</li>
        <li>Não mostramos anúncios e não seguimos você em outros sites.</li>
        <li>Pesquisas são opcionais. Só entra quem liga essa opção, e só em estatísticas de grupos.</li>
        <li>Você pode apagar sua conta quando quiser, dentro do app.</li>
      </ul>
    }
  >
    <LegalSection id="quem-cuida-dos-seus-dados" title="1. Quem cuida dos seus dados">
      <p>
        O responsável pelo Soldi é {legalValue(legal, "controllerName")}, {legalValue(legal, "controllerDocument")}.
      </p>
      <p>Para falar sobre privacidade, escreva para {legalValue(legal, "privacyEmail")}.</p>
      <p>Quem responde pela proteção de dados: {legalValue(legal, "dataProtectionContact")}.</p>
    </LegalSection>
    <LegalSection id="o-que-guardamos" title="2. O que guardamos">
      <ul>
        <li>
          <strong>Sua conta:</strong> e-mail, nome e senha. No começo, o nome é a parte do e-mail antes do @. Você pode
          mudar em Ajustes. A senha fica guardada em código, e nós não conseguimos ler.
        </li>
        <li>
          <strong>Seu dinheiro:</strong> o que você anota. Lançamentos, valores, datas, contas fixas, cartões,
          cofrinhos, categorias, saldo inicial e observações. No cartão, guardamos só o que você escreve, como nome,
          valor e dias. Não pedimos o número.
        </li>
        <li>
          <strong>Suas escolhas:</strong> por exemplo, as faixas do termômetro, a meta de economia e a opção de
          pesquisas, com a data em que você ligou ou desligou.
        </li>
        <li>
          <strong>Seus acessos:</strong> quando você entrou e se um aparelho já foi usado para entrar na sua conta. Não
          guardamos qual é o aparelho.
        </li>
        <li>
          <strong>Endereço de internet (IP):</strong> usamos para barrar quem tenta invadir contas. Nosso sistema de
          proteção guarda esse número por cerca de um dia, no máximo, e ele não vai para o banco de dados.
        </li>
      </ul>
      <p>
        Não pedimos CPF, telefone, endereço, data de nascimento nem senha do banco. O Soldi não se conecta ao seu banco.
      </p>
      <p>Um cuidado: nas observações, evite escrever sobre saúde, religião ou a vida de outras pessoas.</p>
    </LegalSection>
    <LegalSection id="para-que-usamos" title="3. Para que usamos">
      <ul>
        <li>Para o Soldi funcionar: somar, mostrar seu mês e prever o saldo.</li>
        <li>Para proteger sua conta.</li>
        <li>
          Para mandar e-mails da conta: boas-vindas, confirmar o e-mail e trocar a senha. Não mandamos propaganda.
        </li>
        <li>Para achar e corrigir erros do site.</li>
        <li>Para contar quantas contas existem no Soldi. É só o total, sem nomes.</li>
        <li>Para pesquisas, somente se você ligar essa opção.</li>
      </ul>
      <p>
        A lei pede um motivo para cada uso. Os dados do app e os e-mails são necessários para prestar o serviço que você
        pediu. A proteção, a correção de erros e a contagem de contas são de interesse legítimo do Soldi. As pesquisas
        dependem do seu consentimento.
      </p>
    </LegalSection>
    <LegalSection id="pesquisas" title="4. Pesquisas (opcional)">
      <p>Essa opção começa desligada. Ela fica em Ajustes, Privacidade.</p>
      <p>
        Se você ligar, seus lançamentos podem entrar em estatísticas sobre como as pessoas gastam e guardam dinheiro.
        Essas estatísticas podem ser vendidas ou entregues a empresas e pesquisadores.
      </p>
      <p>Nossas regras:</p>
      <ul>
        <li>Só saem números de grupos. Seus lançamentos não são entregues um a um.</li>
        <li>Cada grupo tem pelo menos 50 pessoas. Se quem recebe já tem clientes próprios, são pelo menos 1.000.</li>
        <li>
          O lugar mais detalhado é o estado. A data mais detalhada é o mês. Hoje não perguntamos em que estado você
          mora.
        </li>
        <li>Os valores aparecem em faixas largas, não exatos.</li>
        <li>Podem entrar valores, meses e as categorias que já vêm prontas no Soldi.</li>
        <li>
          Seu nome, seu e-mail e os textos que você escreve nunca entram. Isso vale para as observações e para os nomes
          que você deu a categorias, contas, cartões e cofrinhos.
        </li>
      </ul>
      <p>
        Você pode desligar quando quiser, com um toque. A partir daí, seus dados não entram em novas estatísticas. As
        que já foram entregues não têm como voltar.
      </p>
      <p>Ligado ou desligado, o Soldi funciona igual.</p>
    </LegalSection>
    <LegalSection id="quem-nos-ajuda" title="5. Quem nos ajuda">
      <p>Usamos empresas para manter o Soldi no ar. Elas recebem só o necessário:</p>
      <ul>
        <li>
          <strong>Railway:</strong> hospeda o Soldi. O site roda nos Estados Unidos, então seus dados passam por lá.
        </li>
        <li>
          <strong>Resend:</strong> envia nossos e-mails. Recebe seu endereço de e-mail e a mensagem.
        </li>
        <li>
          <strong>Sentry:</strong> avisa quando o site dá erro. Tiramos do aviso seu nome, e-mail, valores e
          observações. O aviso sai direto do seu navegador, então a Sentry pode ver seu endereço de internet (IP).
        </li>
      </ul>
      <p>Não vendemos seus dados pessoais. O que pode ser vendido são as estatísticas da parte 4.</p>
    </LegalSection>
    <LegalSection id="o-que-fica-no-seu-aparelho" title="6. O que fica no seu aparelho">
      <p>Usamos cookies e a memória do navegador só para o Soldi funcionar:</p>
      <ul>
        <li>Um cookie mantém você conectado. Vale 30 dias.</li>
        <li>Um cookie lembra que o aparelho é conhecido. Vale 180 dias.</li>
        <li>Um cookie pode lembrar se o menu lateral está aberto. Vale 7 dias.</li>
        <li>
          O navegador lembra suas cores, partes abertas da tela, a última categoria usada e suas 10 últimas simulações
          de compra.
        </li>
        <li>O navegador também lembra que você entrou e que já viu a apresentação de Lançamentos.</li>
      </ul>
      <p>
        As simulações, a última categoria e a marca de que você entrou são apagadas quando você sai. Não usamos cookies
        de propaganda nem de medição de visitas. Por isso, não mostramos aviso de cookies.
      </p>
    </LegalSection>
    <LegalSection id="por-quanto-tempo-guardamos" title="7. Por quanto tempo guardamos">
      <p>Guardamos seus dados enquanto sua conta existir. Você pode apagar a maioria dos lançamentos um a um.</p>
      <p>
        Alguns não podem ser apagados sozinhos: os de uma fatura já paga, os que sobraram de um cofrinho apagado e o
        dinheiro guardado que você já resgatou. Para esses, use Ajustes, Apagar lançamentos, que apaga de uma vez um
        mês, um ano ou tudo.
      </p>
      <p>
        Contas, cartões, categorias e cofrinhos que você apaga saem das suas listas, mas ficam guardados até você
        excluir sua conta.
      </p>
      <p>
        Para apagar tudo, vá em Ajustes, Minha conta, Excluir conta definitivamente. Sua conta e o que você anotou são
        apagados do nosso banco de dados na hora. Não dá para desfazer.
      </p>
      <p>
        O cookie de aparelho conhecido, o cookie do menu, suas cores, as partes abertas da tela e a marca de que você já
        viu a apresentação de Lançamentos podem continuar no navegador. Eles não abrem mais nenhuma conta. Você pode
        limpar nas configurações do navegador.
      </p>
    </LegalSection>
    <LegalSection id="seus-direitos" title="8. Seus direitos">
      <p>Você pode pedir para:</p>
      <ul>
        <li>saber se temos dados seus e receber uma cópia;</li>
        <li>corrigir o que está errado;</li>
        <li>apagar seus dados;</li>
        <li>levar seus dados para outro serviço;</li>
        <li>saber com quem compartilhamos;</li>
        <li>desligar as pesquisas;</li>
        <li>reclamar de um uso com que não concorda.</li>
      </ul>
      <p>
        Escreva para {legalValue(legal, "privacyEmail")}. É de graça. Você também pode reclamar na ANPD, o órgão do
        governo que cuida da proteção de dados.
      </p>
    </LegalSection>
    <LegalSection id="mudancas-neste-texto" title="9. Mudanças neste texto">
      <p>Se mudarmos algo, a data no começo da página muda também.</p>
    </LegalSection>
  </LegalPage>
);
