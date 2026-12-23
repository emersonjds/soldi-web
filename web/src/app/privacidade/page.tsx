import legal from "@/config/legal.json";
import { legalMetadata, PrivacyPolicy } from "@/widgets/legal";

export const metadata = legalMetadata(
  "Política de Privacidade",
  "Guardamos seu e-mail e o que você anota no Soldi. Usamos isso para o app funcionar.",
  "/privacidade",
);

const PrivacidadePage = () => <PrivacyPolicy legal={legal} />;

export default PrivacidadePage;
