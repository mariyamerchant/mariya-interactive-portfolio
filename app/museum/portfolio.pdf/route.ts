import { getPublishedPortfolioContent } from "@/lib/portfolio-content";
import { renderPortfolioPdf } from "@/lib/portfolio-pdf";

import { connection } from "next/server";

export async function GET() {
  await connection();
  const content = await getPublishedPortfolioContent({ fresh: true });
  if (!content) return new Response("The published portfolio is temporarily unavailable. Please try again.", {
    status: 503, headers: { "Cache-Control": "no-store" },
  });
  const pdf = await renderPortfolioPdf(content);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="Mariya-Merchant-Portfolio.pdf"',
      "Cache-Control": "no-store",
    },
  });
}
