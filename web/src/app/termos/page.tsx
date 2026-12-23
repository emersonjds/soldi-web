import legal from "@/config/legal.json";
import { legalMetadata, TermsOfUse } from "@/widgets/legal";

export const metadata = legalMetadata(
  "Termos de Uso",
  "O Soldi ajuda você a anotar e entender seu dinheiro. É gratuito e não tem anúncios.",
  "/termos",
);

const TermosPage = () => <TermsOfUse legal={legal} />;

export default TermosPage;
