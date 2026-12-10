"use server";

import { revalidatePath, updateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { portfolioCacheTag, publicEmail, publicUrl } from "@/lib/portfolio-content";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fieldLimit, getModule, modules, type ModuleId } from "./modules";

export type StudioResult = { status: "idle" | "error" | "success"; message: string };

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const failure = (message: string): StudioResult => ({ status: "error", message });

export async function savePortfolio(_: StudioResult, form: FormData): Promise<StudioResult> {
  await requireAdmin();

  const key = form.get("module");
  if (typeof key !== "string" || (key !== "links" && !Object.hasOwn(modules, key))) return failure("Unknown Studio section.");
  const { collection, fields } = getModule(key as ModuleId);
  const id = form.get("id");
  const intent = form.get("intent");

  if (intent !== "save" && intent !== "delete") return failure("Unknown operation.");
  if (typeof id !== "string" || (id !== "" && !uuid.test(id))) return failure("Invalid entry.");
  if (intent === "delete" && (!collection || !id)) return failure("Choose an entry to delete.");

  const values: Record<string, string | string[] | number | null> = {};
  if (intent === "save") {
    for (const field of fields) {
      const raw = form.get(field.name);
      if (typeof raw !== "string") return failure(`Enter a value for ${field.label}.`);
      const value = raw.trim();
      if (value.length > fieldLimit(field)) return failure(`${field.label} is too long.`);
      if (field.required && !value) return failure(`${field.label} is required.`);
      if (field.options && value && !field.options.some((option) => option.value === value)) return failure(`Choose a valid ${field.label.toLowerCase()}.`);
      let parsed: (typeof values)[string] = value || null;

      if (value && (field.kind === "url" || field.kind === "image")) {
        const url = publicUrl(value);
        const related = field.name === "related_link" && /^\/projects\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
        if (!related && (!url || (field.kind === "image" && !url.startsWith("https://")))) {
          return failure(`Enter a valid ${field.kind === "image" ? "HTTPS" : "HTTP or HTTPS"} URL for ${field.label}.`);
        }
        parsed = related ? value : url!;
      }

      if (value && field.kind === "email" && !publicEmail(value)) return failure("Enter a valid public email address.");
      if (value && field.kind === "date") {
        const date = new Date(value);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000") || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
          return failure(`Enter a valid ${field.label.toLowerCase()}.`);
        }
      }
      if (field.kind === "number") {
        if (value && (!/^\d+$/.test(value) || Number(value) > 2147483647)) return failure("Display order must be a nonnegative whole number.");
        parsed = Number(value);
      }
      if (field.kind === "list") parsed = value ? [...new Set(value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean))] : [];
      values[field.name] = parsed;
    }

    if (typeof values.started_on === "string" && typeof values.ended_on === "string" && values.ended_on < values.started_on) {
      return failure("Completion date must be on or after the start date.");
    }
  }

  const supabase = await createSupabaseServerClient();
  const { data: site, error: siteError } = await supabase.from("portfolio_site").select("profile_id").maybeSingle();
  if (siteError || !site) return failure("The portfolio profile could not be loaded. Check Studio setup.");

  const profileId = site.profile_id;
  const publish = form.get("publish") === "on";
  if (collection && intent === "save") values.published_at = publish ? new Date().toISOString() : null;
  let result;
  if (!collection) {
    result = await supabase.from("profiles").update(values).eq("id", profileId).select("id").maybeSingle();
  } else if (intent === "delete") {
    result = await supabase.from(collection).delete().eq("profile_id", profileId).eq("id", id).select("id").maybeSingle();
  } else if (id) {
    result = await supabase.from(collection).update(values).eq("profile_id", profileId).eq("id", id).select("id").maybeSingle();
  } else {
    if (collection === "projects" || collection === "skills") {
      const title = String(values.title ?? values.name);
      const base = title.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      values.slug = base || `entry-${crypto.randomUUID().slice(0, 8)}`;
    }
    result = await supabase.from(collection).insert({ ...values, profile_id: profileId }).select("id").single();
  }

  if (result.error?.code === "23505") return failure("That name already has an entry. Edit the existing entry or choose a different name.");
  if (result.error || !result.data) return failure("The change could not be saved. The record may have changed. Reload Studio and try again.");

  updateTag(portfolioCacheTag);
  revalidatePath("/");
  revalidatePath("/quick");
  revalidatePath("/admin");
  return { status: "success", message: intent === "delete" ? "Entry deleted." : "Changes saved." };
}
