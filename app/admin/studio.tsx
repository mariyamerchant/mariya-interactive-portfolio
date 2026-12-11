"use client";

import { useActionState, useState } from "react";
import type { ContentRow, PortfolioContent } from "@/lib/portfolio-content";
import { announcePortfolioUpdate } from "@/lib/portfolio-update";
import { savePortfolio, type StudioResult } from "./actions";
import { fieldLimit, getModule, modules, type ModuleId } from "./modules";

const initial: StudioResult = { status: "idle", message: "" };

async function saveAndNotify(previous: StudioResult, form: FormData) {
  const result = await savePortfolio(previous, form);
  if (result.status === "success") announcePortfolioUpdate();
  return result;
}

type Values = Record<string, string | string[] | number | null | undefined>;

function EntryForm({ module, entry, onCancel }: { module: ModuleId; entry?: Values; onCancel: () => void }) {
  const { fields, collection } = getModule(module);
  const [state, action, pending] = useActionState(saveAndNotify, initial);
  const [publish, setPublish] = useState(!entry || Boolean(entry.published_at));
  const [values, setValues] = useState(() => Object.fromEntries(fields.map(({ name }) => {
    const value = entry?.[name];
    return [name, Array.isArray(value) ? value.join("\n") : String(value ?? "")];
  })));

  if (state.status === "success") {
    return <div className="studio-form"><p role="status">{state.message}</p><button type="button" className="button outline" onClick={onCancel}>Done</button></div>;
  }

  return (
    <form className="studio-form" action={action}>
      <input type="hidden" name="module" value={module} />
      <input type="hidden" name="id" value={String(entry?.id ?? "")} />
      <input type="hidden" name="intent" value="save" />
      <fieldset disabled={pending}>
        {fields.map((field) => {
          const inputProps = {
            name: field.name,
            required: field.required,
            value: values[field.name],
            onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
              setValues({ ...values, [field.name]: event.target.value }),
          };
          return (
            <label key={field.name}>
              {field.label}
              {field.options ? <select {...inputProps}>
                <option value="">{field.required ? "Select an option" : "Default icon"}</option>
                {field.options.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </select> : field.kind === "long" || field.kind === "list" ? <textarea {...inputProps} maxLength={fieldLimit(field)} rows={4} />
                : <input {...inputProps} maxLength={fieldLimit(field)} min={field.kind === "number" ? 0 : undefined}
                    type={field.kind === "image" ? "url" : field.name === "related_link" ? "text" : field.kind ?? "text"} />}
            </label>
          );
        })}
        {collection && <label className="studio-publish"><input type="checkbox" name="publish" checked={publish} onChange={(event) => setPublish(event.target.checked)} /> Visible on the public portfolio</label>}
        <div className="studio-actions">
          <button className="button">{pending ? "Saving…" : "Save changes"}</button>
          <button className="button outline" type="button" onClick={onCancel}>Cancel</button>
        </div>
      </fieldset>
      {state.status === "error" && <p role="alert" className="auth-error">{state.message}</p>}
    </form>
  );
}

function Entry({ module, row, onDelete }: { module: ModuleId; row: ContentRow; onDelete: (message: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [state, action, pending] = useActionState(async (previous: StudioResult, form: FormData) => {
    const result = await saveAndNotify(previous, form);
    if (result.status === "success") onDelete(result.message);
    return result;
  }, initial);
  const { heading } = getModule(module);

  return (
    <li className="studio-entry">
      <header><strong>{String(row[heading ?? "title"])}</strong><span>{row.published_at ? "Public" : "Draft"}</span></header>
      {editing ? <EntryForm module={module} entry={row} onCancel={() => setEditing(false)} />
        : confirming ? <form className="studio-form" action={action}>
          <input type="hidden" name="module" value={module} />
          <input type="hidden" name="id" value={row.id} />
          <input type="hidden" name="intent" value="delete" />
          <p>Delete this entry from Studio and the public portfolio?</p>
          <div className="studio-actions">
            <button className="button" disabled={pending}>{pending ? "Deleting…" : "Confirm delete"}</button>
            <button className="button outline" type="button" disabled={pending} onClick={() => setConfirming(false)}>Cancel</button>
          </div>
          {state.status === "error" && <p role="alert" className="auth-error">{state.message}</p>}
        </form> : <div className="studio-actions">
          <button className="button outline" type="button" onClick={() => setEditing(true)}>Edit</button>
          <button className="studio-delete" type="button" onClick={() => setConfirming(true)}>Delete</button>
        </div>}
    </li>
  );
}

function SectionEditor({ module, content }: { module: ModuleId; content: PortfolioContent }) {
  const { title, collection, fields } = getModule(module);
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const rows = collection ? content[collection] : [];

  return (
    <>
      <div role="status">{notice}</div>
      {collection ? rows.length ? <ul className="studio-entries" aria-label={title}>
        {rows.map((row) => <Entry module={module} key={row.id} row={row} onDelete={setNotice} />)}
      </ul> : <p>No entries yet.</p> : !open && <dl className="studio-values">
        {fields.map(({ name, label }) => <div key={name}><dt>{label}</dt><dd>{String(content.profile[name as keyof typeof content.profile] || "Pending")}</dd></div>)}
      </dl>}
      {open ? <EntryForm module={module} entry={collection ? undefined : content.profile} onCancel={() => setOpen(false)} />
        : <button className="button" type="button" onClick={() => setOpen(true)}>{collection ? "Add entry" : "Edit details"}</button>}
    </>
  );
}

export function Studio({ content }: { content: PortfolioContent }) {
  return (
    <div className="studio-grid">
      {(Object.keys(modules) as (keyof typeof modules)[]).map((id) => {
        const { icon, title, description } = modules[id];
        return (
          <details className="glass studio-card" key={id}>
            <summary><span className="studio-icon" aria-hidden="true">{icon}</span><span><strong>{title}</strong><small>{description}</small></span></summary>
            <div className="studio-content">
              {id === "experience" && !content.experienceAvailable
                ? <p>Experience is unavailable. Check that the Experience migration has been applied in Supabase.</p>
                : <SectionEditor module={id} content={content} />}
              {id === "contact" && <section className="studio-links"><h2>Other professional links</h2><SectionEditor module="links" content={content} /></section>}
              {id === "resume" && <p>Use a publicly accessible document URL.</p>}
            </div>
          </details>
        );
      })}
    </div>
  );
}
