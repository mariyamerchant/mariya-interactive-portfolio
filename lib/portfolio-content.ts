import "server-only";


import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseConfig } from "./supabase/config";
import { portfolioDefaults } from "./portfolio-defaults";
import type { Project } from "./portfolio";

type Profile = {
  id?: string;
  display_name: string;
  headline?: string | null;
  tagline?: string | null;
  bio?: string | null;
  contact_email?: string | null;
  linkedin_url?: string | null;
  github_url?: string | null;
  medium_url?: string | null;
  resume_url?: string | null;
};

export type ContentRow = {
  id: string;
  sort_order: number;
  published_at?: string | null;
} & Record<string, string | string[] | number | null | undefined>;

export type Collection = "projects" | "skills" | "education" | "certifications" | "research_entries" | "portfolio_links" | "experience";
type ProjectSkill = { project_id: string; skill_id: string };

export const portfolioCacheTag = "public-portfolio";

type DatabaseDiagnostic = { code: string; message: string };

function logPortfolioReadError(source: "Studio" | "Public portfolio", status: number, error: DatabaseDiagnostic) {
  // Only log the primary error. Details may contain database values or request information.
  const message = error.message.split(/\r?\n/, 1)[0]
    .replace(/https?:\/\/[^\s"'<>]+/gi, "[URL]")
    .replace(/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/gi, "[email]")
    .replace(/\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/gi, "[ID]")
    .replace(/\b(?:sb_(?:publishable|secret)_|eyJ)[\w.-]+/g, "[key]")
    .slice(0, 500);
  if (process.env.NODE_ENV === "development") {
    console.error(`[${source}] Portfolio read failed`, { status, code: error.code || "transport", message });
  }
}

export async function readStudioContent(client: SupabaseClient, source: "Studio" | "Public portfolio" = "Studio") {
  const { data, error, status } = await client.from("portfolio_site").select(`
    profile:profiles (
      id, display_name, headline, tagline, bio, contact_email, linkedin_url, github_url, medium_url, resume_url,
      projects (id, slug, title, summary, description, technology_stack, features, thumbnail_url, repository_url,
        project_url, sort_order, published_at, project_skills (project_id, skill_id)),
      skills (id, slug, name, category, icon, description, sort_order, published_at),
      education (id, qualification, institution, date_label, started_on, ended_on, description, related_link, sort_order, published_at),
      certifications (id, title, issuer, issued_on, credential_url, logo_url, announcement_url, sort_order, published_at),
      research_entries (id, title, kind, description, url, sort_order, published_at),
      portfolio_links (id, label, url, sort_order, published_at)
    )
  `).maybeSingle();
  if (error) {
    logPortfolioReadError(source, status, error);
    return { status: "error", code: /^[A-Z0-9]{5,10}$/.test(error.code) ? error.code : "transport" } as const;
  }
  if (!data) return { status: "unconfigured" } as const;
  if (!data.profile) return { status: "profile-unavailable" } as const;
  const { projects: embeddedProjects, skills, education, certifications, research_entries, portfolio_links, ...profile } =
    data.profile as unknown as Profile & Record<Exclude<Collection, "projects" | "experience">, ContentRow[]> & {
      projects: (ContentRow & { project_skills: ProjectSkill[] })[];
    };
  // Read separately so an unapplied migration cannot hide existing portfolio records.
  const experienceResult = await client.from("experience").select(
    "id, organization, role, employment_type, started_on, ended_on, description, responsibilities, technology_stack, thumbnail_url, sort_order, published_at",
  ).eq("profile_id", profile.id!);
  const experienceAvailable = !experienceResult.error;
  if (experienceResult.error && !["PGRST205", "42P01"].includes(experienceResult.error.code)) {
    logPortfolioReadError(source, experienceResult.status, experienceResult.error);
  }
  const projectSkills: ProjectSkill[] = [];
  const projects = embeddedProjects.map(({ project_skills, ...project }) => {
    projectSkills.push(...project_skills);
    return project;
  });
  const sort = (rows: ContentRow[]) => rows.sort((a, b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id));

  return {
    status: "ready",
    content: { profile, projects: sort(projects), skills: sort(skills), education: sort(education),
      certifications: sort(certifications), research_entries: sort(research_entries), portfolio_links: sort(portfolio_links),
      experience: sort(experienceResult.data ?? []), experienceAvailable, project_skills: projectSkills },
  } as const;
}

export type PortfolioContent = Extract<Awaited<ReturnType<typeof readStudioContent>>, { status: "ready" }>["content"];

export async function getPublishedPortfolioContent({ fresh = false } = {}): Promise<PortfolioContent | null> {
  try {
    const { url, key } = getSupabaseConfig();
    // Use only the publishable key. The Studio client carries a session and stays uncached.
    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => fetch(input, {
          ...init,
          signal: AbortSignal.timeout(5500),
          ...(fresh ? { cache: "no-store" as const } : { next: { revalidate: 60, tags: [portfolioCacheTag] } }),
        }),
      },
    });
    const result = await readStudioContent(client, "Public portfolio");
    if (result.status === "ready") return result.content;
  } catch {
    // Keep the current public portfolio available before Studio is configured.
  }
  return null;
}

export async function getPortfolioSnapshot() {
  const published = await getPublishedPortfolioContent();
  return { content: published ?? portfolioDefaults, published: published !== null };
}

export function textField(row: ContentRow, name: string) {
  const value = row[name];
  return typeof value === "string" ? value : "";
}

export function publicUrl(value: string | null | undefined) {
  if (!value || !/^https?:\/\//i.test(value) || /[\s\\]/.test(value)) return undefined;
  try {
    const url = new URL(value);
    return url.hostname && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export function publicEmail(value: string | null | undefined) {
  return value && /^[a-z0-9.!#$%&'*+/=_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(value) ? value : undefined;
}

export function publicImage(value: string) {
  const url = publicUrl(value);
  return url?.startsWith("https://") ? url : undefined;
}

export function portfolioProjects(content: PortfolioContent): Project[] {
  return content.projects.map((row) => ({
    slug: textField(row, "slug"),
    title: textField(row, "title"),
    summary: textField(row, "summary"),
    description: textField(row, "description"),
    tools: Array.isArray(row.technology_stack) ? row.technology_stack : [],
    features: Array.isArray(row.features) ? row.features : [],
    thumbnail: publicImage(textField(row, "thumbnail_url")),
    repository: publicUrl(textField(row, "repository_url")),
    demo: publicUrl(textField(row, "project_url")),
    skills: content.project_skills.filter((link) => link.project_id === row.id).map((link) => link.skill_id),
  }));
}
