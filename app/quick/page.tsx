import { Suspense } from "react";
import { connection } from "next/server";
import { museumExhibits } from "@/components/museum/content";
import { PortfolioRefresh } from "@/components/museum/portfolio-refresh";
import { QuickPortfolio } from "@/components/museum/quick-portfolio";
import { getPortfolioSnapshot } from "@/lib/portfolio-content";

export const metadata = { title: "Quick Portfolio View | The Mariya Merchant Museum" };

async function PublicPortfolio() {
  await connection();
  const { content, published } = await getPortfolioSnapshot();
  return <><PortfolioRefresh /><QuickPortfolio name={content.profile.display_name} exhibits={museumExhibits(content)} published={published} /></>;
}

export default function QuickPage() {
  return <Suspense fallback={<main><p role="status">Loading the public portfolio…</p></main>}>
    <PublicPortfolio />
  </Suspense>;
}
