import { llmsText } from "@/widgets/landing";

export const dynamic = "force-static";

export const GET = () => new Response(llmsText(), { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
