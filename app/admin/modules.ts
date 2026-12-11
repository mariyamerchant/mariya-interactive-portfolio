import type { Collection } from "@/lib/portfolio-content";
import { skills } from "@/lib/portfolio";

type Field = {
  name: string;
  label: string;
  kind?: "long" | "url" | "image" | "email" | "date" | "list" | "number";
  required?: boolean;
  options?: { value: string; label: string }[];
};

type Module = {
  title: string;
  icon: string;
  description: string;
  heading?: string;
  collection?: Collection;
  fields: Field[];
};

const order: Field = { name: "sort_order", label: "Display order (lower appears first)", kind: "number" };

export const modules = {
  profile: { title: "Personal Profile", icon: "♙", description: "Edit your homepage and About Me introduction.", fields: [
    { name: "display_name", label: "Name", required: true },
    { name: "headline", label: "Professional introduction", kind: "long" },
    { name: "tagline", label: "Tagline" },
    { name: "bio", label: "About Me", kind: "long" },
  ] },
  education: { title: "Education", icon: "🎓", description: "Manage academic qualifications and dates.", heading: "qualification", collection: "education", fields: [
    { name: "qualification", label: "Degree or qualification", required: true },
    { name: "institution", label: "Institution", required: true },
    { name: "started_on", label: "Start date", kind: "date" },
    { name: "ended_on", label: "Completion date", kind: "date" },
    { name: "date_label", label: "Date label override (e.g. 2026 – Present)" },
    { name: "description", label: "Description", kind: "long" },
    { name: "related_link", label: "Related link", kind: "url" },
    order,
  ] },
  skills: { title: "Skills & Tools", icon: "⚙", description: "Organize skills, categories and icons.", heading: "name", collection: "skills", fields: [
    { name: "name", label: "Skill name", required: true },
    { name: "category", label: "Category" },
    { name: "description", label: "Description", kind: "long" },
    { name: "icon", label: "Icon", options: skills.map(({ id, label }) => ({ value: id, label })) },
    order,
  ] },
  projects: { title: "Projects", icon: "▣", description: "Manage case studies, technology and project links.", heading: "title", collection: "projects", fields: [
    { name: "title", label: "Project title", required: true },
    { name: "summary", label: "Card summary", kind: "long", required: true },
    { name: "description", label: "Full description", kind: "long" },
    { name: "technology_stack", label: "Technology stack (one per line)", kind: "list" },
    { name: "features", label: "Features (one per line)", kind: "list" },
    { name: "thumbnail_url", label: "Thumbnail HTTPS URL", kind: "image" },
    { name: "repository_url", label: "GitHub or repository URL", kind: "url" },
    { name: "project_url", label: "Live demonstration URL", kind: "url" },
    order,
  ] },
  experience: { title: "Experience", icon: "\u25a4", description: "Manage the Professional Journey exhibits.", heading: "role", collection: "experience", fields: [
    { name: "organization", label: "Organization", required: true },
    { name: "role", label: "Role or designation", required: true },
    { name: "employment_type", label: "Employment or internship type", required: true },
    { name: "started_on", label: "Start date", kind: "date", required: true },
    { name: "ended_on", label: "End date (leave blank for a current role)", kind: "date" },
    { name: "description", label: "Description", kind: "long" },
    { name: "responsibilities", label: "Responsibilities (one per line)", kind: "list" },
    { name: "technology_stack", label: "Technologies and skills (one per line)", kind: "list" },
    { name: "thumbnail_url", label: "Company thumbnail HTTPS URL", kind: "image" },
    order,
  ] },
  certifications: { title: "Certifications", icon: "🏅", description: "Manage coursework and verified credentials.", heading: "title", collection: "certifications", fields: [
    { name: "title", label: "Credential name", required: true },
    { name: "issuer", label: "Issuing organization", required: true },
    { name: "issued_on", label: "Completion date", kind: "date" },
    { name: "logo_url", label: "Organization logo HTTPS URL", kind: "image" },
    { name: "credential_url", label: "Verification URL", kind: "url" },
    { name: "announcement_url", label: "Coursework announcement URL", kind: "url" },
    order,
  ] },
  research: { title: "Research & Writing", icon: "✎", description: "Manage articles and ongoing or published research.", heading: "title", collection: "research_entries", fields: [
    { name: "title", label: "Title", required: true },
    { name: "kind", label: "Type", required: true, options: [
      { value: "article", label: "Blog post or article" },
      { value: "ongoing", label: "Ongoing research" },
      { value: "published", label: "Published research" },
    ] },
    { name: "description", label: "Description", kind: "long" },
    { name: "url", label: "Article or research URL", kind: "url" },
    order,
  ] },
  contact: { title: "Contact & Socials", icon: "✉", description: "Edit public contact details and social profiles.", fields: [
    { name: "contact_email", label: "Public email", kind: "email" },
    { name: "linkedin_url", label: "LinkedIn URL", kind: "url" },
    { name: "github_url", label: "GitHub URL", kind: "url" },
    { name: "medium_url", label: "Medium profile URL", kind: "url" },
  ] },
  resume: { title: "Résumé", icon: "▤", description: "Set the public link to your résumé.", fields: [
    { name: "resume_url", label: "Public résumé URL", kind: "url" },
  ] },
} satisfies Record<string, Module>;

export const extraLinks: Module = {
  title: "Other professional links", icon: "↗", description: "Add professional sites and profiles.",
  heading: "label", collection: "portfolio_links", fields: [
    { name: "label", label: "Link label", required: true },
    { name: "url", label: "Destination URL", kind: "url", required: true },
    order,
  ],
};

export type ModuleId = keyof typeof modules | "links";

export function getModule(id: ModuleId): Module {
  return id === "links" ? extraLinks : modules[id];
}

export function fieldLimit(field: Field) {
  if (field.kind === "long") return 6000;
  if (field.kind === "list" || field.kind === "url" || field.kind === "image") return 2000;
  if (field.kind === "email") return 254;
  return 220;
}
