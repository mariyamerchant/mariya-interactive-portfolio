import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getPublishedPortfolioContent, portfolioProjects } from "@/lib/portfolio-content";
import { isDemoSlug, projectDemos } from "@/lib/project-demos";
import { Demo } from "@/components/demos/demo";
import data from "@/components/demos/project-data.json";
import styles from "@/components/demos/demo.module.css";

type DemoPageProps = { params: Promise<{ slug: string }> };

async function PublishedDemo({ params }: DemoPageProps) {
  await connection();
  const { slug } = await params;
  if (!isDemoSlug(slug)) notFound();
  const content = await getPublishedPortfolioContent();
  if (!content) return <main className={styles.page}>
    <Link href="/quick#gallery-innovation">Back to projects</Link>
    <p role="status">Published projects are temporarily unavailable. Please try again.</p>
  </main>;
  const project = portfolioProjects(content).find(item => item.slug === slug);
  if (!project) notFound();
  const selected = slug === "outfitdiaries" ? { kind: "outfits" as const, records: data.outfits }
    : slug === "netflix-eda" ? { kind: "netflix" as const, records: data.netflix }
    : slug === "obesity-dashboard" ? { kind: "obesity" as const, records: data.obesity }
    : { kind: "sap" as const, records: data.sap as [string, string[]][] };
  return <main className={styles.page}>
    <nav className={styles.links} aria-label="Project navigation">
      <Link href={"/quick#quick-project-" + project.slug}>Back to portfolio</Link>
      <Link prefetch={false} href={"/?view=3d&gallery=innovation&exhibit=project-" + project.slug}>View museum exhibit</Link>
      <a href={"/demos/" + slug + "/source"}>View Demo Source</a>
      {project.repository && <a href={project.repository}>View Source</a>}
      {project.demo && <a href={project.demo}>Open original demo</a>}
    </nav>
    <p className={styles.eyebrow}>{project.title}</p>
    <h1>{projectDemos[slug]}</h1>
    <Demo {...selected} />
  </main>;
}

export default function DemoPage({ params }: DemoPageProps) {
  return <Suspense fallback={<p role="status">Loading project demo…</p>}><PublishedDemo params={params} /></Suspense>;
}
