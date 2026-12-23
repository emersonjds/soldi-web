import { APP_CONFIG } from "@/config/app-config";

import { FAQ_ITEMS } from "./faq-items";
import { FEATURE_ITEMS } from "./feature-items";

const SUMMARY =
  "> Soldi é um app de gestão financeira pessoal, gratuito e sem anúncios. Mostra com antecedência o que entra e o que sai e projeta, com o termômetro, se o mês fecha no verde, no amarelo ou no vermelho.";

const FACTS = [
  "Preço: gratuito hoje, sem anúncios.",
  "Plataformas: no navegador do celular ou do computador, em getsoldi.app. Apps iOS e Android em breve.",
  "Não conecta ao banco: você lança os valores e o Soldi projeta o mês.",
  "Feito no Brasil.",
];

const link = (path: string, title: string, note: string) => `- [${title}](${APP_CONFIG.url}${path}): ${note}`;

const INTRODUCTION = [
  "# Soldi",
  "",
  SUMMARY,
  "",
  "## Sobre",
  "",
  ...FACTS.map((fact) => `- ${fact}`),
  "",
  "## Recursos",
  "",
  ...FEATURE_ITEMS.map(({ title, text }) => `- ${title}. ${text}`),
  "",
  "## Links",
  "",
  link("/", "Soldi", "página inicial com recursos e perguntas frequentes"),
  link("/criar-conta", "Criar conta", "cadastro grátis"),
  link("/entrar", "Entrar", "acesso para quem já tem conta"),
  link("/privacidade", "Política de Privacidade", "o que o Soldi guarda e para que usa"),
  link("/termos", "Termos de Uso", "o que o Soldi faz e o que não faz"),
  "",
  "## Perguntas frequentes",
  "",
];

export const llmsText = () =>
  [
    ...INTRODUCTION,
    ...FAQ_ITEMS.map(({ question }) => `- [${question}](${APP_CONFIG.url}/#perguntas)`),
    "",
    "## Optional",
    "",
    link("/llms-full.txt", "Texto completo", "recursos e respostas das perguntas frequentes na íntegra"),
    "",
  ].join("\n");

export const llmsFullText = () =>
  [...INTRODUCTION, ...FAQ_ITEMS.flatMap(({ question, answer }) => [`### ${question}`, "", answer, ""])].join("\n");
