import "server-only";
import { portfolioProjects, publicEmail, publicImage, publicUrl, textField, type PortfolioContent } from "@/lib/portfolio-content";
import { isDemoSlug } from "@/lib/project-demos";
import type { Exhibit } from "./layout";

function link(label: string, href?: string) {
  return href ? [{ label, href }] : [];
}

function credentialPreview(value: string) {
  const image = publicImage(value);
  return image && /\.(?:avif|jpe?g|png|webp)$/i.test(new URL(image).pathname) ? image : undefined;
}

export function museumExhibits(content: PortfolioContent): Exhibit[] {
  const { profile } = content;
  const field = textField;
  const projects = portfolioProjects(content);
  const projectReference = (project: (typeof projects)[number]) => ({ id: "project-" + project.slug, title: project.title });
  const writings = { article: "Published articles", published: "Published research", ongoing: "Ongoing research" } as Record<string, string>;

  return [
    { id: "welcome", room: "entrance", title: profile.display_name, group: "Welcome to the collection",
      copy: profile.headline ?? undefined, facts: [profile.tagline ?? ""] },
    { id: "biography", room: "biography", title: profile.display_name, group: "Biography",
      copy: profile.bio ?? profile.headline ?? undefined, links: link("Professional profile", publicUrl(profile.linkedin_url)) },
    ...[...content.education].sort((a, b) =>
      field(a, "started_on").localeCompare(field(b, "started_on")) || a.sort_order - b.sort_order
    ).map((row): Exhibit => ({
      id: "education-" + row.id, room: "biography", title: field(row, "qualification"),
      group: "Education timeline", copy: field(row, "description"),
      facts: [field(row, "institution"), field(row, "date_label") || [field(row, "started_on"), field(row, "ended_on")].filter(Boolean).join(" – ")],
      related: projects.filter((project) => field(row, "related_link") === "/projects/" + project.slug).map(projectReference),
      links: link("Institution or related resource", publicUrl(field(row, "related_link"))),
    })),
    ...content.skills.map((row): Exhibit => ({
      id: "skill-" + row.id, room: "technology", title: field(row, "name"),
      group: field(row, "category") || "Skills & tools", copy: field(row, "description"),
      sections: [{ title: "Tools and libraries used in related projects", items: [...new Set(projects
        .filter((project) => project.skills.includes(row.id)).flatMap((project) => project.tools))] }],
      related: projects.filter((project) => project.skills.includes(row.id)).map(projectReference),
    })),
    ...projects.map((project): Exhibit => ({
      id: "project-" + project.slug, room: "innovation", title: project.title, group: "Project collection",
      projectSearch: { tags: [...project.tools, ...content.skills.filter(skill => project.skills.includes(skill.id))
        .flatMap(skill => [field(skill, "name"), field(skill, "slug")])], text: [project.title, project.summary, project.description ?? ""] },
      summary: project.description && project.summary !== project.description ? project.summary : undefined,
      copy: project.description || project.summary, image: project.thumbnail,
      sections: [{ title: "Technologies", items: project.tools }, { title: "Features", items: project.features ?? [] }],
      links: [...link(project.repository ? "View Source" : "View Demo Source",
        project.repository ?? (isDemoSlug(project.slug) ? "/demos/" + project.slug + "/source" : undefined)), ...link("Live Demo", isDemoSlug(project.slug) ? "/demos/" + project.slug : project.demo),
        ...link("Project walkthrough", project.slug === "talentbridge-recruitment-management-system" && !project.demo ? "/demos/" + project.slug : undefined),
        ...link("Open original demo", isDemoSlug(project.slug) ? project.demo : undefined)],
    })),
    ...content.experience.map((row): Exhibit => ({
      id: "experience-" + row.id, room: "innovation", title: field(row, "role"), group: "Professional Journey",
      summary: field(row, "organization"), copy: field(row, "description"), image: publicImage(field(row, "thumbnail_url")),
      facts: [field(row, "employment_type"), field(row, "started_on") + " \u2013 " + (field(row, "ended_on") || "Present")],
      experience: { startedOn: field(row, "started_on"), endedOn: field(row, "ended_on") || undefined },
      sections: [
        { title: "Responsibilities", items: Array.isArray(row.responsibilities) ? row.responsibilities : [] },
        { title: "Technologies", items: Array.isArray(row.technology_stack) ? row.technology_stack : [] },
      ],
    })),
    ...[...content.certifications].sort((a, b) => field(a, "issuer").localeCompare(field(b, "issuer")) || a.sort_order - b.sort_order).map((row): Exhibit => ({
      id: "certificate-" + row.id, room: "achievement", title: field(row, "title"),
      group: field(row, "issuer"), facts: [field(row, "issued_on")], image: publicImage(field(row, "logo_url")),
      credentialPreview: credentialPreview(field(row, "credential_url")),
      links: [...link("Verify credential", publicUrl(field(row, "credential_url"))), ...link("Credential announcement", publicUrl(field(row, "announcement_url")))],
    })),
    ...[...content.research_entries].sort((a, b) => field(a, "kind").localeCompare(field(b, "kind")) || a.sort_order - b.sort_order).map((row): Exhibit => ({
      id: "reading-" + row.id, room: "literature", title: field(row, "title"),
      group: writings[field(row, "kind")] || "Research & writing", copy: field(row, "description"),
      links: link(field(row, "kind") === "article" ? "Read the article" : "Read the research", publicUrl(field(row, "url"))),
    })),
    { id: "contact", room: "exit", title: "Contact & résumé", group: "Professional profile", facts: [publicEmail(profile.contact_email) ?? ""],
      links: [...link("Email", publicEmail(profile.contact_email) ? "mailto:" + profile.contact_email : undefined),
        ...link("LinkedIn", publicUrl(profile.linkedin_url)), ...link("GitHub", publicUrl(profile.github_url)),
        ...link("Medium", publicUrl(profile.medium_url)), ...link("Résumé", publicUrl(profile.resume_url)),
        ...content.portfolio_links.flatMap((row) => link(field(row, "label"), publicUrl(field(row, "url"))))] },
  ];
}
