import type legal from "@/config/legal.json";

export type Legal = typeof legal;

const PENDING = {
  controllerName: "nome do responsável",
  controllerDocument: "CPF ou CNPJ",
  privacyEmail: "e-mail de privacidade",
  dataProtectionContact: "contato de proteção de dados",
  courtVenue: "foro",
};

export const legalValue = (legal: Legal, key: keyof typeof PENDING) =>
  legal[key].trim() || `[pendente: ${PENDING[key]}]`;
