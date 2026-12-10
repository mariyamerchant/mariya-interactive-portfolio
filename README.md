# Mariya Merchant portfolio

Run `npm ci` to install the dependencies, `npm run dev` to open the local site, `npm run lint` to check code quality, and `npm run build` to check the production build.

## Portfolio walkthrough

The museum at `/` is the public portfolio. Use **Floor map** to reach a gallery and **Collection** to inspect its exhibits by keyboard or touch. The museum directory is also available in lightweight mode and when WebGL is unavailable.

| Previous URL | Museum destination |
| --- | --- |
| `/portfolio` | Entrance Hall |
| `/about` | Biography Gallery |
| `/skills` | Technology Gallery |
| `/projects`, `/projects/[slug]` | Innovation Gallery or the matching project exhibit |
| `/lab` | Curatorâ€™s Mind |
| `/certifications` | Achievement Hall |
| `/research` | Literature Gallery |
| `/contact` | Contact and rÃ©sumÃ© exhibit in the Exit Lounge |

The retired frontend source is in `recovery/legacy-portfolio-frontend.tar.gz`. For recovery, extract the archive into a separate checkout, review the archived shared files before copying them over current versions, and remove the legacy URL redirects in that checkout. The archive is outside the public assets directory.

`app/page.tsx` loads published content via `lib/portfolio-content.ts`. `components/museum/` maps that content to exhibits, renders the galleries, and provides the inspection interface. Portfolio Studio and the private workspace remain accessible at `/admin` and `/workspace` through the existing sign-in flow.


### Private workspace data flow

1. The server verifies the Supabase user from the session cookie. It reads `admin_memberships` separately when determining access to the admin dashboard.
2. `workspace/page.tsx` routes the signed-in user to tasks, history or reports and uses an India Standard Time calendar date. `task-forms.tsx` submits add, edit, complete, reopen and archive operations to `actions.ts`. The server validates the session, task and input. PostgreSQL row-level security enforces account ownership.
3. Completion writes a history row. Reopening marks the current completion reopened and keeps the original attempt. `activity.tsx` reads the history with date filters.
4. `report-data.ts` loads the selected dayâ€™s tasks and saved report. `report-editor.tsx` offers editable report sections, and `report-actions.ts` saves one report per account and day while checking its version. `report.ts` handles the stored representation, including earlier plain-text reports.

### Pending content and integration

- Issuer verification URLs for credentials, direct Medium and GitHub destinations, a public email address and a rÃ©sumÃ© file or URL.
- Original project screenshots for replacing the labelled illustrations and confirmed information for any ongoing research entries.
- Assistant backend and approved retrieval content.
- Optional future blockchain work and external service integrations described below.

## Future integration

- **Supabase Auth** supplies a stable user ID through `readSession()`. Call `requireSession()` for signed-in workspace features and `requireAdmin()` at each admin page, Server Action, or Route Handler before touching private data. For new admin tables exposed through the Supabase Data API, also enforce admin membership in each operation's row-level security policy with an `exists` check for `auth.uid()` in `public.admin_memberships`.
- **FastAPI and PostgreSQL** can host the portfolio content and assistant services. Keep secrets server-side. Use SQL migrations for content, permissions, and feedback records.
- **RAG and vector search** can retrieve passages from approved portfolio material. The assistant can return citations to those passages. Store retrieval and response evaluations alongside separately attributed human feedback.
- **Ethereum** wallet sign-in can be added as an identity provider that resolves to the same Supabase user ID. Link a wallet only after server verification of a signed, single-use challenge. Key future daily to-do records by the authenticated user ID and enforce ownership with row-level security. Keep any future blockchain writes in a separate integration.

## Supabase authentication setup

1. Open your project's **Connect** dialog and copy its **Project URL** and **Publishable key** into `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. Both values must come from the same project. Use the publishable key for this app's individual user sessions. Restart the Next.js development server after editing the file. Git ignores `.env*`.
2. In Supabase **Authentication â†’ Sign In / Providers â†’ Email**, enable the Email provider, allow new users to sign up, and enable **Confirm email**. Set the minimum password length to 8 or higher.
3. In **Authentication â†’ URL Configuration**, set **Site URL** to the origin running this app, for example `http://localhost:3000` during local testing. This origin is used in the confirmation link.
4. In **Authentication â†’ Email â†’ Confirm signup**, set the confirmation link's `href` to the following value.

   ```text
   {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email
   ```

   Supabase's default email service sends only to addresses authorized on the project. Configure custom SMTP in Supabase to send signup emails to other addresses. [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates) Â· [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

## Grant admin access

1. Open the Supabase project used by this app. Go to **SQL Editor â†’ New query**, paste the contents of [the admin membership migration](supabase/migrations/20261204000000_admin_memberships.sql), and click **Run** once. This creates the table and its permissions.
2. Open **Authentication â†’ Users**, find your confirmed account, and copy its **User UID**.
3. In **SQL Editor â†’ New query**, run the following, replacing `REPLACE_WITH_USER_UUID` with your copied UUID.

   ```sql
   insert into public.admin_memberships (user_id)
   values ('REPLACE_WITH_USER_UUID'::uuid)
   on conflict (user_id) do nothing;
   ```

4. Reload `/workspace`. Your account should see **Portfolio Studio**. Admin access comes from this table, so any account set up under the previous metadata-based instructions needs its own row.

To revoke admin access, run this in **SQL Editor** with the same UUID.

```sql
delete from public.admin_memberships
where user_id = 'REPLACE_WITH_USER_UUID'::uuid;
```

The server checks the current membership on each request. A signed-in account can read only its own membership, and neither signed-out visitors nor signed-in accounts can add, change, or remove rows through the app's database connection. Only a privileged database operator can manage memberships.

## Local verification

Use `npm run dev` and open **Workspace** from the public homepage. Signed-out visitors should see login, and successful login should open `/workspace`. While logged in as a regular member, visit `/admin` and check that the workspace shows an access message. After granting the admin role to your intended account, revisit `/admin` and check that the dashboard opens. Revoke access to check that the next request is denied. Log out and check that both protected pages send you to login and the homepage remains public.

Run `npm run lint`, `npx tsc --noEmit`, and `npm run build` to verify the project.

## Portfolio and workspace database schema

Before applying the migrations to a project with existing data, run the read-only [migration preflight](supabase/checks/migration_preflight.sql) in the SQL Editor. It lists conflicting object names and shows the permissions, policies, and constraints on any existing tables. Compare any matches against the corresponding migration before proceeding.

In your Supabase project, open **SQL Editor â†’ New query**. Paste each whole migration below, including `begin;` and `commit;`, and click **Run**. Use one query per file and wait for it to succeed before continuing. Skip an existing migration only after confirming its full definition with the preflight.

1. [20261204000000_admin_memberships.sql](supabase/migrations/20261204000000_admin_memberships.sql) sets up the existing administrator list. Use the **Grant admin access** steps above to add your confirmed account if needed.
2. [20261204000100_portfolio_content.sql](supabase/migrations/20261204000100_portfolio_content.sql) creates the portfolio tables, grants, and publication policies.
3. [20261204000200_daily_workspace.sql](supabase/migrations/20261204000200_daily_workspace.sql) creates the private tasks, completion history, retained proofs, reports, and task status view.
4. [20261206000000_portfolio_studio.sql](supabase/migrations/20261206000000_portfolio_studio.sql) adds the extra fields, research, professional links, and public profile selection used by Studio.

Run each pending migration once. A failure rolls back that file. Keep `portfolio_internal` out of the Data API's exposed schemas.

### Set up Portfolio Studio

1. Confirm the intended portfolio account is in `admin_memberships`. Copy its UUID from Supabase **Authentication â†’ Users**.
2. Open [seed_portfolio_studio.sql](supabase/seed_portfolio_studio.sql), replace the all-zero UUID assigned to `owner_id`, review the portfolio copy, and run the entire script in your project's SQL Editor. If this account already has a draft profile, review it and publish it before running the import. The import keeps existing records and adds the missing entries. An existing entry keeps its existing fields and publication status.
3. Open **Workspace â†’ Portfolio Studio** as an administrator. Open a card to add or edit content. **Visible on the public portfolio** controls publication for list entries. **View Public Portfolio** opens the visitor view. If you already had a profile, check the profile details and contact fields in Studio and fill any gaps you want to publish.
4. Add the Medium profile URL under **Contact & Socials** when available. Individual article URLs go under **Research & Writing**. **RÃ©sumÃ©** accepts a public document URL.

Before setup, visitors see the built-in portfolio copy. Once configured, entries come from Supabase and deliberate deletions stay deleted. Saving in Studio invalidates the public cache. The normal refresh interval for changes made directly in Supabase is one minute. Reload after setup if a browser tab still shows its cached route.

### How the tables fit together

| Tables | What they store |
| --- | --- |
| `profiles` â†’ `projects`, `skills`, `education`, `certifications` | A profile is linked to a Supabase account and holds portfolio-facing fields. Its content is visible to visitors when both the profile and the item have reached their `published_at` dates. A null date keeps a record in draft. |
| `project_skills` | Links each project to several skills from the same profile. A public visitor sees the link only when both records are public. |
| `portfolio_site` â†’ `profiles` | A single row selects the public portfolio profile. The initialization script sets it. |
| `research_entries`, `portfolio_links` â†’ `profiles` | Articles, ongoing and published research, and extra professional links. Each entry has its own publication status. |
| `daily_tasks` â†’ `task_completions` | A task belongs to one account and has a planned date, priority, and optional deadline. Adding a completion row marks the task completed. Updating that row's `reopened_at` reopens the task and keeps its history. The database assigns the reopen time and permits only one current completion per task. |
| `task_completions` â†’ `blockchain_proofs` | Each proof references a specific completion attempt and stays attached when the task is reopened or archived. The verifier must submit lowercase Ethereum-format addresses and hashes. Only one verified record can claim a particular chain, transaction, and log index. |
| `daily_reports` | Saves one private summary per account per calendar date. The future workspace supplies the date in the user's intended time zone. |

Set a task's `archived_at` to archive it. Query `daily_task_status` with `archived_at IS NULL` for the active list. When a task has any recorded proof, PostgreSQL blocks hard deletion of that task, including deletion through its account's foreign-key cascade. Use task archiving for ordinary removal. Account removal for an account with proofs needs a separate retention procedure. Tasks without proofs can still be hard-deleted along with their completion history.

### Who can access the data

- **Visitors** can read published portfolio content.
- **Signed-in users** can manage their own tasks and reports, archive tasks, and mark their own tasks complete or open. PostgreSQL takes the owner ID from the signed-in session. Users can read their own proofs.
- **Verified administrators** can manage portfolio content and see its drafts. PostgreSQL checks the existing `admin_memberships` table. Signing in or editing a profile grants no admin privileges. Admin membership does not confer access to someone else's private workspace.
- **A future trusted verification service** can insert proofs and update only their verification fields using the server-only Supabase service role. Once verified, a database trigger blocks updates and deletes, including attempts by the verifier. A separate verifier will need to check the blockchain before setting a proof to `verified`.

## Virtual museum

The Grand Gallery is a single exhibition hall. Projects face the entrance, certifications line the east wall, research and writing fill the west shelves, and the profile, skills and contact displays share the south wall. The existing gallery identifiers select areas inside this hall. The Collection menu includes every published entry, including entries beyond the available physical wall and shelf positions.

Use WASD or arrow keys, drag the view to orbit, and press E or click a nearby exhibit. Touch visitors can use the joystick. Escape closes an inspection and returns to the same tour position. The collection also works in the museum's non-WebGL view.

### Quick portfolio and accessibility

Open `/quick` for a scrollable, server-rendered view of the published collection, grouped by hall and gallery. Phone-sized and touch-first visitors see this view by default and can enter 3D explicitly. Museum navigation and the WebGL fallback link to it. The PDF download is a dated snapshot of the public collection, separate from the continuously updated Quick Portfolio.

In 3D, use **Floor map** for direct gallery entry. **Controls** offers adaptive rendering and a sharper detail setting that prioritizes resolution. The antique-gold icon above the avatar opens Curatorâ€™s Mind. The Collection menu provides access to exhibits and tools through the directory.

The verified Phase 1 recovery archive is `recovery/pre-phase-1-museum.tar.gz`.

### Asset credits

| Asset | Source and license |
| --- | --- |
| Marble, wood and indoor reflection maps | [Marble 01](https://polyhaven.com/a/marble_01), [Wood Table 001](https://polyhaven.com/a/wood_table_001), [PAV Studio 03](https://polyhaven.com/a/pav_studio_03), Poly Haven, CC0 |
| Chandelier and gilded frame | [Chandelier 03](https://polyhaven.com/a/Chandelier_03) and [Fancy Picture Frame 01](https://polyhaven.com/a/fancy_picture_frame_01), Poly Haven, CC0. The stock painting was removed and the frame uses the exhibit's own label or supplied preview. |
| Console desks, bookshelf, seat and statue | [Classic Console 01](https://polyhaven.com/a/ClassicConsole_01), [Wooden Bookshelf Worn](https://polyhaven.com/a/wooden_bookshelf_worn), [Ottoman 01](https://polyhaven.com/a/Ottoman_01) and [Gothic Statue](https://polyhaven.com/a/gothic_statue), Poly Haven, CC0 |
| Library volumes | Textured book meshes extracted from [Library Bookstack Range](https://www.innerscene.com/tools/library/3d-parts/library-bookstack-range-single-sided-3-bays-2-2-m-high-with--88bf2d0a), Innerscene, CC0. The volumes share instanced rows across the existing mahogany shelves. |
| Scientific display and camera | [Chemistry Set](https://polyhaven.com/a/chemistry_set) and [Camera 01](https://polyhaven.com/a/Camera_01), Poly Haven, CC0 |
| Column and passage | [Roman Bathhouse and Palaestra](https://3dassets.dev/packs/roman-bathhouse-and-palaestra), 3DAssets.dev, CC0. The source marks these two GLBs as generated models. The column mesh uses site-applied stone and gold materials. |
| Gathered drapery and dress form | [Wall Drape Panel](https://www.innerscene.com/tools/library/3d-parts/wall-drape-panel-3-m-gathered-on-a-rod-6ca1a665) and [Female Dress Form](https://www.innerscene.com/tools/library/3d-parts/female-dress-form-mannequin-365616e7), Innerscene, CC0 |
| Rug surface | [Carpet, probably Kashan](https://www.metmuseum.org/art/collection/search/448586), The Metropolitan Museum of Art, public domain. Applied to a mesh that sits on the marble floor. |
| Visitor and mocap | [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), MIT. Female Adult 07, with the original neutral idle and walk retargeted into in-place quaternion clips. [GLB conversion credit and MIT notice](public/museum/imported/ROCKETBOX-SOURCE.md). |

The Rocketbox visitor remains active until an approved personalized model is available. Create the replacement locally in Blender using the private reference to sculpt the face and fit the clothing. Keep photographs and editable working files outside the repository.

1. Model the face and adult proportions, dark layered hair with curtain bangs, dark brown eyes, rectangular glasses, nose ring and hoops.
2. Model the fitted black blazer and skirt, white button-down, sheer tights and pointed heels. Use original or explicitly web-redistributable meshes and textures. Keep each asset license. Omit the handbag.
3. Skin the clothing and hair with the humanoid rig, attach glasses and jewelry to the head, and author in-place Idle and Walk clips. Check hair, skirt and heels throughout the walk and at full turn.
4. Export a self-contained skinned GLB with embedded PBR textures, a floor-level origin between the feet and the same forward orientation as the bundled visitor. Put the approved export at public/museum/personalized/mariya.glb. MUSEUM_PERSONALIZED_AVATAR=1 enables the candidate. The loader validates the rig and both clips, normalizes its height, and falls back to Rocketbox if validation or loading fails.
5. With the candidate enabled locally, check keyboard and mobile controls, guided walking, later-page exhibit selection, and rendering measurements against Rocketbox before using it on the portfolio.

The missing asset is a custom head and body with redistributable skin, eye and hair materials, plus the exact office outfit and accessories from the approved reference. Blender with its built-in glTF exporter is sufficient once those meshes are authored. The bundled Rocketbox clothes and hair are baked into its existing mesh and materials. A recolor cannot produce the requested silhouette or likeness.

Export the two looped, in-place actions using Blender's glTF animation export, with armature deformation, skin weights and embedded textures. Use alpha masking for hair cards, bake the tights appearance into the leg material where practical, and minimize materials, transparent overlap, and shadow casters. Run `node scripts/check-museum-avatar.mjs path/to/avatar.glb` before copying the candidate into the app. It checks the container, skinning, joint animation and embedded resources and reports size, triangles and draw primitives. Then inspect the face close up, check the skirt, heel contact, and hair in a full walking loop and turns, and compare `?profile=1` results at the same viewport and route. Keep private reference images outside the repository and include licenses only for the assets distributed with the final GLB.

The dedicated brass balance and vintage cinema projector are still needed. The current cinema exhibit uses Camera 01.

### Rendering diagnostics

Append `&profile` to a gallery URL or open `/?profile`. The canvas's `data-render` attribute shows last-frame draw calls and triangles, Three.js live texture and geometry counts, active pixel ratio, shadow-map status and player readiness. Render resolution adapts while the visitor walks or orbits. Contact shadows use blended textures. Resting inspection panels leave the canvas idle so text scroll stays on the browser's normal path.

#### Measured checkpoint

Chrome reported ANGLE SwiftShader in both 1024 Ã— 640 samples. Each sample counted rendered frames over roughly nine seconds while holding forward from the certification entry point. The layout and resulting camera view differ between the two builds.

| Metric | Previous build | Two-hall build |
| --- | ---: | ---: |
| Rendered frames per second | 0.44 | 2.77 |
| Draw calls per sampled frame | 352â€“362 | 35â€“130 |
| Submitted triangles per sampled frame | 884,142â€“897,246 | 15,604â€“71,184 |
| Base-level texture storage estimate | 85.2 MiB | 55.4 MiB |

The texture estimate comes from observed WebGL storage allocations. It excludes mipmaps, driver overhead and geometry buffers. The profile ended at a render pixel ratio of 0.62 with runtime shadow maps disabled. Hardware-accelerated 60 FPS remains to be verified.

### Curatorâ€™s Mind

Open the antique-gold icon above the avatar to start a conversation. The browser calls `POST /api/assistant` and the Next.js route posts to the OpenAI Responses API. Set `OPENAI_API_KEY` in the ignored `.env.local` file. The default model is `gpt-4.1-mini`. Set `OPENAI_MODEL` to a lightweight Responses API model enabled for your project if needed. Restart the local server after editing credentials.

The route ranks published Supabase exhibits and sends short excerpts plus recent conversation context. Venue actions are restricted to the museum section and exhibit IDs the server validates. Each request makes at most two OpenAI calls, capped at 240 generated tokens per call. The JSON response includes combined input and output usage. With an Accept header of application/x-ndjson, the same route sends application-stage events followed by the result. Simple technology filters use the validated tool result directly, and ordinary factual turns omit the tool definitions. Each server instance accepts up to 24 requests per minute and two concurrent requests.


The conversation stays open during guided movement. Knowledge-map nodes reflect retrieved exhibits and the current guide destination. The recruiter, developer and researcher tours use local waypoints without assistant requests. Click supporting evidence to walk to its exhibit, or move manually to stop the current route. Exhibits outside the 3D display open in the collection. The public retrieval path uses the same cache tags as the museum and Portfolio Studio.

The certificate wall packs issuer groups into balanced rows. Wall paging uses the physical slots available for each section. Curator guidance reveals the page for a target exhibit before walking to it. Studio saves notify other museum tabs in the same browser, and returning to a museum tab refreshes its published catalogue.

## Premium speech and project demonstrations

Premium speech defaults to Onyx and remembers an explicit Nova selection. Leave `MUSEUM_PREMIUM_TTS` unset until paid speech is approved. The optional server-side `OPENAI_TTS_MODEL` defaults to `gpt-4o-mini-tts` and also accepts the `2025-03-20` and `2025-12-15` snapshots. Other settings fail closed. The endpoint keeps its signed-answer or fixed-preview requirement, 1,600-character input limit, cache, and per-process generation limits. Read-only model metadata confirms visibility only. Verifying the Speech endpoint permission requires a synthesis request after approval.

All three instruction-capable REST options are scheduled to retire on January 6, 2027, when the premium gate closes. For migration, keep the same public app endpoint and replace its upstream transport with a server-to-server Realtime WebSocket using `gpt-realtime-2.1-mini`. Send the existing answer as text only on explicit playback, disable turn detection, and request audio with the curator's delivery instructions. Collect `response.output_audio.delta` bytes, package the returned format for the existing player, and preserve cancellation, limits, caching, and disclosure. The Realtime model cannot be configured in the REST endpoint, and its documented voices omit Onyx and Nova. Audition and approve a replacement voice before enabling migration. Browser dictation and playback are independent. [OpenAI retirement schedule](https://developers.openai.com/api/docs/deprecations) · [Realtime WebSocket guide](https://developers.openai.com/api/docs/guides/realtime-websocket) · [Realtime voice options](https://developers.openai.com/api/docs/guides/realtime-conversations#voice-options)

Project demos use original OutfitDiaries recommendation captions and filter tags, original Netflix and obesity-analysis aggregate counts, and visual definitions from the original SAP Procurement Analytics PBIX. They ship no desktop login database, photos, or individual analysis rows. Numeric SAP interactions require a shareable data export. View Source requires a published CMS source URL.

## Deployment handoff

The portfolio is a single-room Next.js museum with a lightweight Quick Portfolio, Studio-managed exhibits, a server-generated PDF, and optional AI guidance. Use Node 22 and run npm ci, npm run lint, npx tsc --noEmit, and npm run build. Run npm start to smoke-test the production server locally.

Import the private GitHub repository into Vercel as a Next.js project and select Node 22. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for Preview and Production using the existing Supabase project. Use its publishable key.

Hosted Curator chat and model-assisted project search require a signed-in Portfolio Studio administrator. Vercel activates this restriction automatically. Set `MUSEUM_HOSTED_AI_ADMIN_ONLY=1` explicitly in Production and Preview as well. Visitors can still use guided tours, direct navigation, the JD Matcher, and local project search. Keep `MUSEUM_PREMIUM_TTS` and `MUSEUM_PERSONALIZED_AVATAR` unset unless separately approved. Set `OPENAI_API_KEY` only as a sensitive server-side environment variable when hosted usage is authorized. To rotate it, replace the value and redeploy. `OPENAI_MODEL` optionally overrides the text model.

Use the existing Supabase project and policies. Configure the production Site URL and authorize the exact preview and production callback destinations in Supabase Auth. Verify a regular account cannot access Studio and an authorized Studio account can sign in. Run a preview deployment before promoting to production. Review HTTPS, public catalogue, PDF, login, AI navigation, and mobile layout on that preview.

Keep .env.local, keys, backups, and private Blender files out of Git. Retain the license and source notices for shipped museum assets. Review git status and staged files before pushing. Leave MUSEUM_PERSONALIZED_AVATAR disabled until the candidate passes visual approval and private browser testing. See the avatar export and fallback requirements above. Premium rate limits are per process, so configure a project-level spend limit before enabling public paid audio.
