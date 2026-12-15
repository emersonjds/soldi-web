# Soldi: monetização, preço de venda ou dados como moeda

Data: 2026-12-15. Autor: agente de mercado. Todas as fontes foram acessadas em 2026-12-15.

Pergunta do dono: qual o preço ideal para vender o Soldi, ou o melhor é ele ser gratuito e os dados dos usuários serem a moeda para conseguir dinheiro (pesquisa, venda de dado não crítico a entidades, com LGPD bem feita).

## 1. Resposta curta

1. Os dados como negócio principal não fecham nos próximos 12 meses. Com a base atual (pequena) não existe comprador, e o custo jurídico e técnico de fazer certo é maior que a receita possível abaixo de algumas centenas de milhares de usuários ativos. Os números por usuário da seção 4 são estimativas minhas, sem fonte pública.
2. Cobrar um plano pago é o caminho com receita previsível, mas pequena em números absolutos, e só funciona se o plano gratuito continuar completo no essencial (a promessa "grátis, sem anúncio" é parte do produto).
3. Recomendação para 12 meses: **híbrido C, com a assinatura como motor e os dados como opção futura**. Soldi continua gratuito no essencial; entra o plano **Soldi Plus a R$ 9,90/mês ou R$ 79,90/ano** com recursos novos; e se constrói desde já a base de consentimento e anonimização para que, depois de ~100 mil usuários ativos, um produto de "insights agregados" seja possível sem retrabalho. Nada de venda de dado em 2027.
4. Maior restrição legal: dado só deixa de ser dado pessoal se a anonimização for de fato irreversível por meios razoáveis (LGPD art. 12). Anonimização malfeita é tratada como dado pessoal, e vender dado pessoal de finanças sem base legal e sem informar o titular é infração com multa de até 2% do faturamento, limitada a R$ 50 milhões por infração.

## 2. Caminho A: cobrar (assinatura)

### O que os concorrentes cobram (as fontes divergem, tratar como faixa)

| Produto | Preço encontrado | Fonte e observação |
|---|---|---|
| Mobills Premium | R$ 99,90/ano (página de planos antiga), R$ 159,90/ano (artigo de cupom), R$ 35/mês ou 12x R$ 19,90 = R$ 199,90 (blog da Mobills, abril/2026) | [mobills.com.br/planos](https://www.mobills.com.br/planos/), [mobills.com.br/pricing](https://www.mobills.com.br/pricing/). Os valores conflitam entre páginas; o mais recente é a faixa de R$ 199,90/ano. |
| Organizze Premium | R$ 14,90 a R$ 16,90/mês (R$ 178,80/ano) | [richify.ai](https://www.richify.ai/br/compare/richify-vs-organizze), site comparador, não oficial. Tem plano grátis limitado a 100 lançamentos/mês. |
| Base de usuários | Mobills: mais de 10 milhões (marketing da empresa); Organizze: mais de 6 milhões de downloads, sustentado só por assinaturas | [Mobiletime 2021](https://www.mobiletime.com.br/noticias/21/01/2021/mobills-aposta-em-expansao-internacional-para-2021/), [Serasa](https://www.serasa.com.br/ajuda/outros-servicos/parceria-organizze-serasa-premium) |

Leitura: o mercado cobra de R$ 100 a R$ 200 por ano por produtos mais maduros em recursos e com milhões de usuários. Soldi é novo e o público (celular, baixa educação financeira) é mais sensível a preço.

### Disposição a pagar no Brasil

- Cerca de 70% dos brasileiros preferem conteúdo grátis com anúncio a pagar, e 60% pagariam no máximo R$ 25 por serviço de assinatura ([Meio & Mensagem, IAB Brasil](https://www.meioemensagem.com.br/midia/brasileiros-preferem-ver-anuncios-a-pagar-por-servicos-online)). É pesquisa sobre serviços digitais em geral, não sobre apps de finanças; não achei pesquisa específica.
- Preços do Brasil ficam cerca de 30% abaixo dos dos EUA em dólar nas lojas de apps ([Adapty Pricing Index](https://uploads.adapty.io/adapty_pricing_index.pdf)).

### Conversão esperada

| Referência | Valor | Fonte |
|---|---|---|
| Download para pago em 35 dias, freemium, global | 2,1% (mediana; 2,0% geral, 10,7% com paywall rígido) | [RevenueCat, State of Subscription Apps 2026](https://www.revenuecat.com/state-of-subscription-apps-2026/) |
| América Latina, download para pago | 1,5% (contra 2,8% na América do Norte) | [appsops.store, resumo secundário dos dados da RevenueCat](https://appsops.store/blog/revenuecat-data-local-pricing); não confirmei no relatório primário |

Premissa do relatório: **1,5% dos usuários ativos** viram pagantes, com faixa de 1% a 2,5%. Como Soldi é novo e a base é pequena, o primeiro ano deve ficar na parte baixa da faixa.

### Preço sugerido

| Plano | Preço | Racional |
|---|---|---|
| Mensal | R$ 9,90 | Abaixo do teto de R$ 25 que 60% aceitam pagar; metade do Organizze mensal. |
| Anual | R$ 79,90 (equivale a R$ 6,66/mês, 33% de desconto) | Abaixo do Mobills e do Organizze anuais. Anual melhora retenção e caixa. |
| Teste | 7 dias grátis no anual | Padrão do mercado (Mobills usa 7 dias). |

Soldi ainda não tem o histórico para cobrar como Mobills; entrar mais barato é coerente. Testar R$ 12,90 contra R$ 9,90 em A/B quando houver ~2 mil usuários ativos. A RevenueCat avisa que baixar preço pouco ajuda se o produto não tem encaixe no mercado ([RevenueCat, localização de preço](https://www.revenuecat.com/blog/growth/price-localization-for-apps.md)).

### Divisão freemium

Regra: o que já é grátis hoje continua grátis. Tirar recurso de quem já usa quebra a promessa do produto e custa confiança.

| Grátis (sempre) | Soldi Plus (recursos novos ou de potência) |
|---|---|
| Lançamentos, contas fixas, cartões, estimativa diária, termômetro de 5 faixas, visão do mês | Cofrinhos além de 3 (hoje ilimitados: manter para quem já tem, limitar novos) |
| Planilha e visão do ano em leitura | Exportação (CSV/PDF), comparativo ano a ano, histórico além de 12 meses |
| Lembretes básicos | Perfil compartilhado (casal/família), anexos de comprovante, lembretes avançados, metas com projeção |

Isto é proposta; a decisão de produto é do dono. O termômetro é o diferencial: deve ficar grátis, porque é ele que gera retenção.

### Receita estimada, caminho A (estimativa)

Premissas: usuários = usuários ativos; 1,5% pagantes; receita média por pagante R$ 80/ano (mix de mensal e anual); valores brutos. Descontar 15% da loja (programa para pequenos desenvolvedores, a confirmar) e impostos.

| Usuários ativos | Pagantes (1,5%) | Receita bruta/ano | Faixa (1% a 2,5%) |
|---|---|---|---|
| 10 mil | 150 | R$ 12 mil | R$ 8 mil a R$ 20 mil |
| 100 mil | 1.500 | R$ 120 mil | R$ 80 mil a R$ 200 mil |
| 1 milhão | 15.000 | R$ 1,2 milhão | R$ 0,8 a R$ 2 milhões |

Ordem de grandeza por usuário ativo: cerca de R$ 1,20 por ano.

## 3. Caminho B: grátis, com dados como moeda

### Quem compraria dado agregado anonimizado de finanças pessoais no Brasil

Não encontrei fonte pública de preço nem de contrato de compra de dados de apps brasileiros de finanças; a busca por Serasa/Experian e Mastercard não confirmou venda desse tipo. O que segue são **hipóteses de comprador**, não fatos verificados.

| Comprador (hipótese) | O que usaria | Barreira |
|---|---|---|
| Bancos e fintechs | Inteligência de produto, sazonalidade de gasto, endividamento por faixa | Já têm dado transacional próprio e Open Finance; dado manual de app é menos limpo |
| Consultorias e institutos de pesquisa | Painel de comportamento do consumidor, estudos por região e renda | Querem amostra representativa e metodologia auditável |
| Universidades e institutos (pesquisa) | Estudos sobre endividamento e educação financeira | Pagam pouco; o ganho é reputacional e de parceria |
| Governo (Banco Central, Ministério da Fazenda, IBGE, Senacon) | Dado de endividamento para política pública | Ciclo longo, licitação, baixa disposição de pagar |
| Varejo e indústria de bens de consumo | Gasto por categoria | Querem escala e categorias padronizadas |

### O que os dados do Soldi são

Lançamentos manuais, contas fixas e metas. Não há conexão bancária, então não há extrato oficial, o que reduz o valor para comprador (menos confiável e menos completo) e **também afasta** o sigilo bancário (LC 105) e as regras de Open Finance, que valem para instituições financeiras e participantes do Open Finance. Inferência minha: como Soldi não recebe dado de instituição financeira, essas normas não se aplicam diretamente; confirmar com advogado.

### Receita por usuário, quantidade mínima e custo (estimativas)

Sem fonte pública. Premissa de trabalho: um produto de insights agregados rende **R$ 0,50 a R$ 3 por usuário ativo por ano**, apenas sobre quem deu consentimento (supondo 30% a 50% de aceite). Para comparação, o Guiabolso, com 6 milhões de usuários e marketplace de crédito, foi vendido ao PicPay por R$ 150 a 200 milhões segundo imprensa, ou R$ 25 a R$ 33 por usuário cadastrado, valor de empresa e não receita anual ([Tecnoblog](https://tecnoblog.net/465840/picpay-compra-guiabolso-para-avancar-em-open-banking-no-brasil/), [Forbes Brasil](https://forbes.com.br/negocios/2021/07/picpay-compra-100-do-guiabolso-em-aposta-no-open-banking/); o preço não foi divulgado oficialmente).

| Usuários ativos | Receita estimada de dados/ano | Custo anual estimado de fazer certo | Resultado |
|---|---|---|---|
| 10 mil | Praticamente zero: não há comprador | R$ 100 mil a R$ 200 mil (jurídico, RIPD, engenharia de dados, segurança) | Negativo |
| 100 mil | R$ 15 mil a R$ 150 mil, se houver um comprador | R$ 150 mil a R$ 300 mil | Negativo ou empate |
| 1 milhão | R$ 150 mil a R$ 1,5 milhão | R$ 300 mil a R$ 600 mil | Positivo |

Base mínima para comprador se interessar: estimativa de 100 a 200 mil usuários ativos com perfil demográfico conhecido, para que células anonimizadas (por região, faixa de renda e categoria) tenham tamanho suficiente. Literatura aponta que o tamanho mínimo de célula em dados agregados varia de 3 a 30 conforme a agência, e 11 é um valor comum em dados abertos ([arXiv 2507.01710](https://arxiv.org/pdf/2507.01710), [arXiv 2307.03682](https://arxiv.org/pdf/2307.03682)); não há consenso. Os custos acima são estimativas minhas.

### Requisitos exatos de LGPD e ANPD

| Tema | O que a lei diz | Aplicação ao Soldi |
|---|---|---|
| Dado anonimizado (art. 12) | Não é dado pessoal, exceto se o processo for revertido por meios próprios ou com esforços razoáveis de terceiros; avalia-se custo, tempo e tecnologia | Anonimização precisa ser real, não apenas retirar nome e e-mail |
| Padrão técnico (art. 12, §3) | A ANPD pode editar padrões. Em 2024 abriu consulta sobre anonimização e pseudonimização (51 contribuições) e há minuta de guia; um relatório de 2025 diz que a orientação final ainda não saiu. Não encontrei publicação final | Sem padrão oficial; usar o estudo preliminar da ANPD e a minuta como referência. [Mattos Filho](https://www.mattosfilho.com.br/unico/anonimizacao-pseudonimizacao-direitos-titulares/), [Estudo preliminar ANPD](https://www.gov.br/anpd/pt-br/assuntos/regulacao/agenda-regulatoria-1/cp-estudo-preliminar_anonimizacao_e_pseudon.pdf/@@display-file/file) |
| Anonimizar é tratamento | A minuta trata a anonimização como atividade de tratamento, que exige base legal e informação ao titular na coleta | A política de privacidade e a coleta devem prever a finalidade "gerar estatísticas agregadas anonimizadas" |
| Pseudonimizado | Continua sendo dado pessoal | Hash de e-mail ou ID não basta |
| Bases legais (art. 7) e consentimento (art. 8) | Consentimento livre, informado, inequívoco e para finalidade determinada; revogável; cláusula destacada | Vender ou ceder dado em nível individual exige consentimento específico, separado do aceite dos termos |
| Informação (art. 9) e finalidade (art. 6) | Finalidade específica e informada; adequação e necessidade | Não usar o dado coletado para o app como insumo de outro negócio sem informar |
| Dado sensível (art. 11) | Origem racial, saúde, convicção religiosa, sindical, etc., exigem regra reforçada | Dado financeiro não é sensível por definição, mas descrições livres de lançamento ("dízimo", "farmácia X", "mensalidade sindicato") podem revelar sensível. Remover texto livre de qualquer dado exportado |
| Crianças e adolescentes (art. 14) | Melhor interesse; consentimento do responsável | Bloquear dado de menor de 18 anos da análise e dos termos |
| Pesquisa (arts. 7, IV e 13) | Órgão de pesquisa pode tratar com anonimização sempre que possível | Parceria com universidade é o caminho de menor risco |
| Encarregado (art. 41) | Obrigatório indicar; Resolução CD/ANPD 2/2022 dispensa agentes de pequeno porte (inclui startups), **exceto tratamento de alto risco**, e exige canal de contato com titular e ANPD ([Resolução 2/2022](https://www.gov.br/palmares/pt-br/midias/arquivos-menu-acesso-a-informacao/legislacao/resolucao-cd-anpd-n2-2022.pdf)) | Vender dado de finanças em escala pode ser enquadrado como alto risco: indicar encarregado por precaução |
| RIPD (art. 38) | A ANPD pode exigir o relatório de impacto; é boa prática prévia para tratamento de risco | Fazer antes de qualquer produto de dados. Não confirmei resolução específica de RIPD nesta pesquisa |
| Sanções (art. 52) | Multa de até 2% do faturamento, limitada a R$ 50 milhões por infração; advertência, bloqueio e eliminação de dados | Primeira multa da ANPD (Telekall, 2023) foi por venda de dados pessoais sem base legal e falta de encarregado ([Tecnoblog](https://tecnoblog.net/noticias/2023/07/07/anpd-estreia-multa-por-violacao-da-lgpd-e-pune-empresa-de-telemarketing/)) |

### O que é proibido ou fora de questão

- Vender ou ceder lançamentos em nível individual, ainda que com ID pseudonimizado, sem consentimento específico e destacado.
- Anonimização "de fachada" (tirar nome e e-mail e chamar de anônimo).
- Segmentos pequenos: células com poucos usuários permitem reidentificação por cruzamento.
- Usar dado de menores.
- Passar a comprador o texto livre das descrições.
- Alterar a política depois de coletado para ampliar uso sem novo consentimento (finalidade, art. 6).
- Oferecer crédito ou produto ao usuário com base em perfil sem informar a lógica (art. 20, decisões automatizadas), e abordagens que tratem o superendividado de forma abusiva (CDC).

### Risco reputacional e casos reais

| Caso | O que houve | Lição |
|---|---|---|
| Avast/Jumpshot (EUA) | Venda de dados de navegação "anonimizados" a mais de 100 terceiros. A FTC decidiu que o algoritmo de anonimização foi insuficiente: multa de US$ 16,5 milhões, proibição de vender esses dados, obrigação de apagar o que foi repassado e avisar os usuários ([FTC](https://www.ftc.gov/news-events/news/press-releases/2024/06/ftc-finalizes-order-avast-banning-it-selling-or-licensing-web-browsing-data-advertising-requiring-it)) | Chamar de anônimo não protege se a técnica falha; o risco recai sobre quem vende |
| Telekall (Brasil) | Primeira multa da ANPD, junho de 2023, por tratar dado pessoal sem base legal e não indicar encarregado ([Tecnoblog](https://tecnoblog.net/noticias/2023/07/07/anpd-estreia-multa-por-violacao-da-lgpd-e-pune-empresa-de-telemarketing/)) | ANPD já sanciona venda de dados; multa foi 2% do faturamento por ser microempresa |
| Mint (EUA) | Intuit encerrou o app em março de 2024 e empurrou usuários ao Credit Karma, que não tem orçamento mensal; usuários ficaram insatisfeitos ([Bloomberg](https://www.bloomberg.com/news/articles/2023-11-01/intuit-winds-down-personal-finance-app-mint-shifts-users-to-credit-karma)) | App grátis financiado por oferta de crédito dependia do interesse do dono; quando a monetização não compensou, o produto morreu. Não achei fonte de que a venda de dados causou o fim |
| Guiabolso (Brasil) | Cresceu com marketplace de crédito (R$ 1 bilhão em crédito concedido por parceiros, mais de 10 parceiros) e foi vendido ao PicPay em 2021 ([Tecnoblog](https://tecnoblog.net/465840/picpay-compra-guiabolso-para-avancar-em-open-banking-no-brasil/)) | Modelo de comissão por crédito é o precedente nacional que funcionou, não venda de dado |
| Cambridge Analytica / Facebook | Uso de dado de usuários para fim distinto do informado, com multa de US$ 5 bilhões da FTC em 2019 | Conhecimento próprio, não verificado nesta pesquisa. Ilustra o risco de finalidade desviada |

Nota sobre o Guiabolso: não encontrei evidência pública de escândalo de privacidade; a relevância do caso é o modelo de negócio.

## 4. Caminho C: híbridos

| Híbrido | Como ganha dinheiro | Estimativa | Risco |
|---|---|---|---|
| C1. Grátis + Soldi Plus | Assinatura (ver seção 2) | R$ 1,20 por usuário ativo/ano | Baixo; exige recursos novos que justifiquem pagar |
| C2. Insights/pesquisa opt-in | Relatórios agregados vendidos a bancos, consultorias e institutos; participação voluntária dos usuários, com devolutiva ao usuário (ex.: "sua faixa de gasto frente à média") | R$ 0,50 a R$ 3 por usuário ativo/ano (estimativa), só com 100 mil ou mais ativos | Médio; exige RIPD, anonimização verificada, jurídico |
| C3. Ofertas de crédito e investimento (afiliação) | Comissão por proposta aprovada ou conta aberta | Premissa: comissão de R$ 30 a R$ 150 por conversão e 0,5% a 1% dos usuários convertendo no ano (estimativa, sem fonte): R$ 0,15 a R$ 1,50 por usuário ativo/ano | Alto para este público: oferecer crédito a quem tem baixa educação financeira e pode estar endividado cria conflito de interesse e risco de CDC; a promessa "sem anúncio" fica em xeque |
| C4. White-label B2B | Licenciar o motor mensal (termômetro, estimativa diária) para banco, cooperativa, empregador ou benefício corporativo | Estimativa: R$ 1 a R$ 3 por usuário final por mês, fechado em contrato; depende de venda direta | Médio; exige produto estável, SLA, e vendas, que o time pequeno não tem hoje |

## 5. Receita comparada por tamanho de base (estimativa, bruto/ano)

| Usuários ativos | A: assinatura | B: dados | C3: afiliação | A + B(opt-in) + C3 teórico |
|---|---|---|---|---|
| 10 mil | R$ 12 mil | ~R$ 0 | R$ 1,5 mil a R$ 15 mil | R$ 14 mil a R$ 27 mil |
| 100 mil | R$ 120 mil | R$ 15 mil a R$ 150 mil | R$ 15 mil a R$ 150 mil | R$ 150 mil a R$ 420 mil |
| 1 milhão | R$ 1,2 milhão | R$ 150 mil a R$ 1,5 milhão | R$ 150 mil a R$ 1,5 milhão | R$ 1,5 a R$ 4,2 milhões |

Conclusão dos números: abaixo de ~100 mil ativos, nada paga uma pessoa em tempo integral. A assinatura é a única linha de receita que existe de forma independente de escala e de comprador. Dado e afiliação só somam depois.

## 6. Recomendação para os próximos 12 meses

**Caminho C1 com fundação para C2.** Soldi grátis no essencial + Soldi Plus (R$ 9,90/mês, R$ 79,90/ano, 7 dias de teste no anual). Venda de dado e afiliação ficam fora de 2027.

Prós: receita previsível, preserva a promessa de produto gratuito e sem anúncio, sem exposição jurídica de venda de dado, mantém a confiança do público de baixa educação financeira. Contras: receita pequena (R$ 12 mil a R$ 120 mil/ano em 10 mil a 100 mil ativos), exige construir recursos Plus que mereçam pagamento, e depende de crescer a base.

### Primeiros três passos

1. **Recursos e paywall.** Definir 3 recursos Plus novos (exportação, perfil compartilhado, comparativo do ano) e configurar a assinatura no web e, quando sair, nas lojas iOS/Android (RevenueCat ou equivalente). Preço R$ 9,90/R$ 79,90.
2. **Fundação de privacidade.** Reescrever a política de privacidade e os termos com finalidade explícita de estatística agregada anonimizada; criar o consentimento opt-in separado para "contribuir com pesquisa" (desligado por padrão); indicar encarregado e canal do titular; fazer o RIPD mesmo sem vender nada. Contratar uma consulta jurídica pontual, estimativa de R$ 3 mil a R$ 10 mil.
3. **Instrumentar métricas.** Medir usuários ativos mensais, conversão para pago, retenção em 30/90 dias, e taxa de aceite do opt-in de pesquisa, para decidir sobre dados com número real.

### Métricas que mudariam a decisão

| Se acontecer | Então |
|---|---|
| Conversão paga abaixo de 0,8% com 5 mil ou mais ativos e retenção em 90 dias abaixo de 20% | O problema é produto, não preço: voltar ao grátis puro e crescer base antes de cobrar |
| Conversão acima de 3% | Testar R$ 12,90 a R$ 14,90 |
| 100 mil ativos e aceite do opt-in acima de 30% | Montar piloto C2 com uma universidade ou consultoria, com RIPD e anonimização revisada por terceiro |
| Um comprador (banco, consultoria) assina carta de intenção pagando acima de R$ 100 mil/ano | Acelerar C2 |
| Banco, cooperativa ou empregador pedir marca branca | Avaliar C4 |
| ANPD publicar o guia final de anonimização | Rever o desenho técnico do C2 conforme o padrão |

## 7. Limites desta análise

- Preços de Mobills e Organizze vêm de páginas conflitantes e de comparador não oficial: confirmar nas páginas oficiais antes de fixar preço.
- Taxa de conversão para a América Latina vem de resumo secundário; não confirmei no relatório primário. Não achei dado específico de conversão no Brasil para apps de finanças.
- Receita por usuário de dados, comissão de afiliação, preço de white-label e custo de conformidade são **estimativas minhas, sem fonte**.
- Compradores de dado agregado são hipóteses; a busca não confirmou contratos reais no Brasil.
- Esta análise não é parecer jurídico. A decisão sobre anonimização, consentimento e enquadramento como "alto risco" precisa de advogado de proteção de dados.
- O que a pesquisa não cobriu: texto do art. 38 e eventual regulamento específico de RIPD; Resolução CD/ANPD nº 18 sobre encarregado; taxa da loja de apps para o Soldi; Cambridge Analytica (citado de memória).
