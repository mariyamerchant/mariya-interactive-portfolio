import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { connection } from "next/server";
import { getPublishedPortfolioContent, portfolioProjects } from "@/lib/portfolio-content";
import { isDemoSlug } from "@/lib/project-demos";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const { slug } = await params;
  if (!isDemoSlug(slug)) return new Response(null, { status: 404 });
  const content = await getPublishedPortfolioContent();
  if (!content) return new Response(null, { status: 503 });
  if (!portfolioProjects(content).some(project => project.slug === slug)) return new Response(null, { status: 404 });
  const source = await readFile(join(process.cwd(), "components/demos/demo.tsx"), "utf8");
  return new Response(source, { headers: { "Content-Type": "text/plain; charset=utf-8", "X-Content-Type-Options": "nosniff" } });
}
