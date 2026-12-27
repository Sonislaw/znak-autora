# Znak Autora — implementation and agent handoff

A creator should be able to publish a declaration without signing up or paying, receive a stable public link and download a personalized QR mark. A reader can scan the mark, type the address printed under the slogan or look up the public code in the registry. The creator is responsible for the statement. Show this alongside each record.

Use the [visual reference](https://authored-work-registry.lovable.app/), its [form](https://authored-work-registry.lovable.app/deklaracja) and [registry](https://authored-work-registry.lovable.app/rejestr) for structure and interaction. Keep the supplied ZA artwork and Polish user experience. The existing Cloudflare Worker serves [znakautora.pl](https://znakautora.pl/).

## Release baseline for the next agent

The 27 December 2026 release runs on Worker version `3943de92-dab0-4330-935c-6e8d4a3ba5c3`, Edge Function `registry-mail` v2 and migrations through `20261226100000`. The previous Worker version `2e45e360-c637-4c46-b8da-f99acaf394c3` predates the address printed under the QR. Previously printed QR codes retain the same public targets. The current declaration form keeps the scheme visible and saves full URLs in drafts and submissions. Explicit HTTP links retain their scheme. Preserve the shared contact address for all support and reporting options during a rollback. The last pre-SEO version was `5cad9b3a-3118-495c-91c7-8921a2b3c953`. Preserve all fifteen categories in a rollback if records use any of the new values.

Type checking, Stylelint, seventeen Vitest checks and thirty-six Playwright tests passed. Both production downloads for the project declaration decoded to its canonical URL. Tests cover the printed address in the SVG and PNG exports, the work URL field on desktop and mobile, the contact links, report notification destination, server-rendered metadata without JavaScript, the sitemap throughout the publication lifecycle, canonical redirects and indexing exclusions. Desktop and mobile tests verify the exact category order across forms, filters and examples. They also cover carousel navigation and touch gestures, the media page, its social metadata, clipboard access, manual selection and all six downloads. A rolled-back transaction on the production database verified editing and filtering all fifteen categories, plus rejection of an unknown category. Keep editorial changes to individual records separate from schema migrations.

The operator supplied the contact address and described the initiative as private, non-commercial and independent. The terms and privacy notice reflect [GDPR Articles 6 and 13–22](https://eur-lex.europa.eu/eli/reg/2016/679/oj?locale=PL) and the [Polish law on electronically supplied services, Articles 2, 5 and 8](https://eli.gov.pl/api/acts/DU/2024/1513/text/U/D20241513Lj.pdf). Review the legal text for new processing purposes, changes in provider retention, commercial activity or other changes in legal status. Confirm data processing terms with service providers.

All seven work packages below are implemented for this release. Use their acceptance checks when extending the corresponding files.

## Work sequence

| Owner | Inputs | Deliverable | Acceptance check |
| --- | --- | --- | --- |
| 1. Integration lead | Existing Nuxt workspace and brief | Route map, shared model, build configuration, Polish copy | Form, API, database and registry agree on fifteen categories and three methods |
| 2. UI agent | Route map, logo and editorial reference | Global navigation, landing page, project page and responsive styles | Keyboard navigation, mobile menu and FAQ work at 320–1440 px |
| 3. Database agent | Shared model and confirmed Supabase project | Versioned migrations and restricted RPCs | An anonymous visitor can search, while the table and write operation stay private |
| 4. Publication agent | UI shell, schema and RPC signatures | Validated form, idempotent API and confirmation | Identical retries avoid duplicate mail, conflicting retries fail |
| 5. Registry agent | Public fields and UI shell | Search, filters, pagination, public detail and share action | Filters survive navigation and missing records return HTTP 404 |
| 6. Mark agent | Canonical URL, confirmed record and original SVG | SVG renderer, preview and PNG download | Both files decode to the exact public URL |
| 7. Release agent | Integrated changes and test evidence | Production migration, Worker deployment and smoke test | A fresh browser can discover a stored record and open its scanned URL |

Start the UI and database work once the shared contract is agreed. The publication and registry agents can use the same fixtures. The mark agent can work with a synthetic code while the record route is in progress. One release owner applies migrations and deploys. Record the previous Worker version before replacing it.

## 1. Establish the project contract

- Work in the `znak-autora` repository. Read `AGENTS.md` and review the current diff. Preserve the existing configuration and the supplied artwork.
- Use Node.js 24 and the pnpm version pinned in `package.json`. Run `corepack pnpm install --frozen-lockfile` on a fresh checkout. Start development with `corepack pnpm dev`.
- Use Nuxt 4, Vue 3, TypeScript, Nitro on Workers, local Fontsource assets, Nuxt Icon with Lucide, Zod, Supabase PostgreSQL and PostgREST. Keep secrets in server runtime configuration.
- Keep shared types and identifiers in `shared/registry.ts`. Preserve the Polish public paths when renaming components. Display strings live in `polishContent()` in `nuxt.config.ts`.
- PostgreSQL issues public codes matching `ZA-[A-F0-9]{12}`. A separate UUID identifies a submission attempt. Only the public code belongs in links and QR payloads.

| Route | Implementation | Responsibility |
| --- | --- | --- |
| `/` | `app/pages/index.vue` | Explain the initiative and lead to publication or search |
| `/robots.txt`, `/sitemap.xml` | `server/routes/` | Advertise canonical public pages and published declaration URLs |
| `/o-projekcie#pytania` | `app/pages/about.vue` | Values, disclosure principles, usage and FAQ |
| `/dla-mediow` | `app/pages/media.vue` | Copy the project description, download press materials and reach the media contact |
| `/deklaracja` | `app/pages/declare.vue` | Shared form with separate truthfulness and terms checks |
| `/potwierdz` | `app/pages/confirm.vue` | Confirm publication once within 24 hours via a private URL fragment |
| `/edycja` | `app/pages/manage.vue` | Use the same private link to edit or delete a published declaration |
| `/regulamin`, `/polityka-prywatnosci` | `app/pages/terms.vue`, `app/pages/privacy.vue` | Printable terms, reporting instructions and privacy notice |
| `POST /api/ownership` | `server/api/ownership.post.ts` | Confirm, open, save or delete |
| `/rejestr` | `app/pages/registry.vue` | Public list, search and URL-backed filters |
| `/d/{code}` | `app/pages/d/[code].vue` | Shareable record, downloads and a copy-link action |
| `POST /api/registry` | `server/api/registry/index.post.ts` | Validate input, stage the submission and send both links |
| `POST /api/registry/resend` | `server/api/registry/resend.post.ts` | Send the original links to the original address while the record is pending |
| `/zglos-naruszenie?kod={code}` | `app/pages/report.vue` | File a private report with a prefilled public code |
| `POST /api/reports` | `server/api/reports.post.ts` | Validate a live code, record the complaint and return its receipt |
| `GET /api/registry` | `server/api/registry/index.get.ts` | Return the total and one page of records |
| `GET /api/registry/{code}` | `server/api/registry/[code].get.ts` | Exact public lookup |
| `GET /api/marks/{code}` | `server/api/marks/[code].get.ts` | Verify publication and return an individualized SVG |

## 2. Build the public experience

- In `app/app.vue`, use the green mark in the header, its white counterpart in the footer and a named navigation landmark. Support Escape and focus return in the mobile menu. Keep the skip link and visible focus rings.
- In `app/assets/site.css`, use warm paper, dark pine-green text and restrained ochre details. Set headings in Cormorant Garamond with italics and body text in Manrope. Local font packages cover Polish characters.
- Set the hero in two columns with the illustration on the right. Stack the calls to action and illustration for small screens. Preserve the sequence of introduction, how it works, disclosure choices, audience and final action.
- The footer links to `/dla-mediow`. Use the shared `pl.contactEmail` for press, legal, privacy and support contacts, the footer and operator notifications. The PNG exports, public screenshots, small WebP previews and 1200 × 630 social card live in `public/media/`. The screenshots show the homepage and the public record `ZA-7B2D65193456`. Refresh both the PNG and its preview when changing a screenshot.
- Reuse `public/images/author-mark-green.svg` and `public/images/author-mark-qr.svg`. Label the static mark as an example. Its QR and printed URL point to the public declaration about Znak Autora, `ZA-7B2D65193456`. The fictional registry cards have no public codes.
- Explain that publication is free, AI assistance can be disclosed, the contact address is private, and authors remain responsible for their statements.
- Check alternate text, heading order, metadata, form labels and navigation. Verify layouts at 320, 390, 768, 1024 and 1440 px and with browser zoom enabled.

## 3. Provision Supabase and enforce privacy

The confirmed project is `akthmadsoxlajpzrzgeo` (Znak Autora). Verify the name and reference before making changes. Consult the [Supabase CLI](https://supabase.com/docs/reference/cli/supabase-db-push) and [API key reference](https://supabase.com/docs/guides/getting-started/api-keys).

1. Inspect remote migrations, tables and function signatures with read-only queries. Production has three older migrations, including an applied schema reset. Run `npx supabase migration fetch --remote=akthmadsoxlajpzrzgeo --workdir <temporary-directory>` in an isolated Supabase working directory with a copy of `supabase/config.toml`. Preserve remote history.
2. The database starts at `supabase/migrations/20261224120000_author_registry.sql` and includes all later files in order. For future changes create a new timestamped file, copy the pending file to the temporary migration folder and run `npx supabase db push --remote=akthmadsoxlajpzrzgeo --workdir <temporary-directory> --skip-vault --dry-run`. Verify that the list contains only intended additions before applying the same command without the dry-run flag.
3. Store the author, private email, title, category, optional description, optional link, method, consent, request UUID, public code and timestamp in `author_registry.declarations`. Enforce constraints, enable RLS and restrict raw schema access.
4. Only the server role can invoke ownership RPCs. The old `za_publish` was removed. `za_submit` reserves a UUID and a code with a null publication date. `za_confirm` locks and consumes the verification ticket. `za_search` filters out unpublished rows even for exact matches. `author_registry.cleanup()` runs every ten minutes in pg_cron. Verify the schedule after recovery or migration.
5. The public RPC `public.za_search` selects explicit fields. Exclude email, consent and request UUID from search, detail, HTML, page metadata, public responses, QR payloads and download filenames. Test denied anonymous table reads and writes.
6. Connect the Worker through `NUXT_PUBLIC_SUPABASE_URL`, `NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and the private `NUXT_SUPABASE_SECRET_KEY`. Provision a separate random 32-byte secret encoded in base64 or hex as `NUXT_REGISTRY_LINK_SECRET`. Keep local values in the ignored `.env`. Use a different secret for each environment. Use Worker secrets for production. The CLI account token belongs only to the operator.
7. Deploy `supabase/functions/registry-mail` with the Supabase CLI and the committed function config. The function uses `withSupabase({ auth: 'secret' })` to require the server-only API key. Provision only `RESEND_API_KEY` as a Supabase Edge Function secret. Use `no-reply@znakautora.pl` as the sender. Keep email tracking disabled and test the continuity of private URL fragments. Never log email bodies, private URLs or tokens.

## 4. Implement publication

- Collect an author name or pseudonym (1–120 characters) and private email (up to 254). Require a title (1–180) and one discipline. Allow an optional description (up to 3,000) and HTTP(S) link (up to 2,048).
- Support literature, photography, graphics and illustration, visual arts, music, film and video, and other work. Store `human`, `assisted` or `collaboration` for the process. Present all three descriptions without a preselected option.
- Require explicit truthfulness, a publication request and separate acceptance of the current terms. Keep the terms version in the shared model and the database validation in sync. Repeat validation in Nitro. Reject malformed or credential-bearing URLs and unauthorized fields. Keep submitted values visible on failure.
- Save the new declaration draft in tab-scoped sessionStorage, including the private email and the two checkboxes. Restore checkboxes only for the same terms version. Clear on successful submission or explicit user reset. Never store private access tokens in the draft or mix it with the editor for an existing declaration.
- Publish through the same-origin JSON endpoint. Disable repeat clicks while pending and reuse the UUID after an uncertain network response. Apply the Worker publication limit and display a retry message for HTTP 429 or service failure.
- Return HTTP 202 after the provider accepts the confirmation and edit links. Confirmation expires in 24 hours. Derive distinct activation and edit tokens by HMAC-SHA-256 from the private Worker key, a fresh random 256-bit delivery seed and separate purpose strings. Store the token digests and the pending seed in the private schema. Remove the seed upon activation. Keep the Worker key stable across deployments so pending links can be reproduced. A rotation affects resends until existing requests expire. Already delivered links remain valid. Keep tokens out of query strings, page metadata, persistent browser storage and logs. A GET request must never consume a ticket.
- Let the original submission screen resend by its random request UUID only. The server verifies both token digests and uses the address in the pending row. Enforce a one-minute interval between resends and the existing five-message mailbox quota per hour. Preserve the initial expiry, and leave the first links usable on a failed resend.
- Send a separate private edit link in the publication email. It works repeatedly from activation until deletion, including after a save, with no timer. The database enforces one link per declaration and an infinite expiry for edit links. Keep the public page free of reissue forms. The API rejects attempts to request a fresh link with a code and email. Limit submissions by IP and mailbox.
- Remove the secret fragment from the address bar before opening the editor. Keep the token in component memory and submit it for each protected operation. Users can return through the original email. Exclude the verified address from the editor response and reject email fields in both the API and database save functions. Saving preserves the code and publication date. Hard deletion requires the private link and the exact public code. Foreign keys remove the link and related quota rows.
- Review reports in the Supabase table editor under `author_registry.reports`. Use the receipt UUID for correspondence. The authenticated server stores a report before sending a minimal notice to `info@andrzejsobczyk.pl` from `pl.contactEmail`. Reporter details and allegations stay private. Handle and remove correspondence in accordance with the published retention notice.
- Keep the report link on the public record. The editor directs users with missing or invalid links to the operator. They should provide their public code and keep private links confidential.

## 5. Implement discovery and access

- Keep title, author or partial code search in `q`, category in `kategoria` and the one-based page in `strona`. Changing a filter resets the page. Return 12 rows, newest first, with code as a deterministic ordering key.
- Treat punctuation such as `%` and `_` literally. Exercise clear filters, empty database, empty filtered result, page beyond the available range, network failure, retries and browser history.
- Define category keys, Polish labels and display order in `categoryLabels` in `shared/registry.ts`. Preserve existing URL keys. Keep the database constraint and browser acceptance checks in sync. The form, editor, public record, desktop filters, mobile selector and examples use the same mapping.
- Format the real filtered count with Polish plural rules. Show one labeled fictional example per category on the first page, or the matching example for the selected category. Hide examples during text search. Keep examples separate from stored entries, counts, search, QR generation and official declarations. `RegistryExamples.vue` shows groups of three on desktop. At widths up to 53rem it shows one full card and a quarter of the next. A single filtered example has no carousel controls.
- Display the author, title, discipline, Warsaw publication date, code, method and any supplied details. Open external links safely. Provide a copy action with a manual fallback.
- Return HTTP 404 for an unknown code and 503 for a database outage. Preserve the distinction in the UI and in direct requests.

### Search indexing

- The public URL is https://znakautora.pl/. Keep the same HTTPS origin for internal links, metadata and the sitemap. The previous Worker hostname redirects to it.
- Use `usePublicPage` on public routes and list new public destinations in `server/routes/sitemap.xml.ts`. The homepage declares the site name. Registry pagination uses one canonical URL per page. Search results, filters, errors, API responses, confirmation, editing and reporting stay out of search results. Keep those directives visible to crawlers.
- The server-only `za_sitemap` function returns a count and published codes. The XML switches to an index above 10,000 declarations. Omit lastmod until accurate edit times are available. Never expose drafts, examples, tokens or private identifiers in sitemap responses or structured data.
- Keep the responsive WebP files in `public/images` aligned with `AuthorIllustration.vue`. The press page has a separate social card. Include intrinsic dimensions and alternative text on images.
- After releases, validate GET and HEAD for both crawler files, then check every sitemap URL for HTTP 200, a self-referencing canonical and visible server-rendered content. Submit https://znakautora.pl/sitemap.xml in the verified domain property in Search Console. No Google account credentials are needed in the app.

## 6. Produce scannable marks

- Package `server/templates/author-mark.svg` as a Nitro server asset. Preserve the central white disc, ZA paths, caption outlines, quiet zone, rounded finder corners and black-on-white palette. The 37 × 44.75 view box extends below the original artwork to fit the address.
- In `server/utils/mark.ts`, use `qrcode-generator` with high error correction. Encode the canonical HTTPS origin plus `/d/{code}`. The production origin defaults to `https://znakautora.pl`. Override it with `NUXT_PUBLIC_SITE_URL` for isolated tests. Keep the previous Worker hostname active so printed links can redirect to the matching declaration.
- Replace the variable QR matrix within the original drawing area. Longer URLs need more modules. Use the same URL for the QR and the single line under the slogan. Print the host and `/d/` in Manrope 530 and the full public code in Manrope 760. Omit the scheme from the visible caption only. The outlined address is also a link in standalone SVG viewers that support navigation.
- Run `corepack pnpm generate:marks` after artwork, typeface or example changes. The script extracts the letter shapes from the installed Manrope font (SIL OFL 1.1), writes `server/templates/address-glyphs.json`, then renders `public/images/author-mark-qr.svg` and `public/media/author-mark-qr.png` with the same renderer as the live entry. Commit all three outputs. The generator needs Playwright Chromium installed.
- Offer SVG and a 1776 × 2148 PNG rendered in the browser. Check both downloads with jsQR and pngjs, including the production-length hostname. Check the visible mark at phone width. Use a physical test print before committing to a print run.

## 7. Verify and release

Run these checks from the repository root in order.

```sh
corepack pnpm typecheck
corepack pnpm lint:styles
corepack pnpm test
corepack pnpm build
corepack pnpm test:e2e --workers=2
corepack pnpm exec wrangler deploy --config .output/server/wrangler.json --keep-vars --dry-run
```

Vitest exercises PostgreSQL permissions, validation, retries and pagination in PGlite. Playwright runs the built Worker at port 3985 with an isolated PostgREST and email test adapter on port 3976. Desktop Chromium and Pixel 7 emulation cover draft restoration, reporting, pending resends, example labeling, publication, repeated edits, a simulated hour in the editor, rejected email changes, deletion, mail failure, legal notices, search, navigation, downloads, scanning and missing entries. Rebuild before browser tests after source changes.

1. Check `wrangler whoami`, the target Worker name `znak-autora`, the previous deployment version, asset directory and `PUBLISH_LIMIT` binding. Inspect the built client for accidental server key exposure.
2. Provision the three Supabase bindings and the separate server-only link signing key. Keep the Resend credential in the Edge Function environment. Use `corepack pnpm deploy:worker` for releases with existing bindings. Keep the prior version ID for recovery.
3. Check all public pages and the API on the [production URL](https://znakautora.pl/). Use the isolated email adapter and database to test publication, lookup, editing, QR downloads and deletion. For production database checks, exercise the RPCs in a single rolled-back transaction. Verify no test data remains and keep synthetic entries out of the public registry.
4. Record the deployment ID, migration version, test counts and any unverified acceptance checks in the handoff. Before a rollback check the selected Worker against the current database RPCs. Preserve published declarations and use a forward migration for database corrections.

## Illustration source

The built-in ImageGen tool generated the transparent hero. The production asset is `public/images/author-at-work.webp`. The final generation prompt follows.

> Create a single standalone editorial illustration for the hero of a Polish initiative for human authorship. Almost square, wider than tall, isolated on transparent background. Draw a striking original vintage copperplate etching in deep pine green ink #064738 with hand-applied accents of muted golden ochre, ivory paper highlights. An artist's right hand with an off-white linen cuff reaching in from the right, holding a beautiful long green fountain pen with a little gold nib above an open cream sketchbook in the foreground. In the book an airy ink sketch of a flying swallow being completed, with one continuous flowing ink stroke. Behind the open book, towards the left, a beautifully engraved vintage analog still camera with a prominent round lens, resting on a closed dark green clothbound book with fine gilded spine lines. Two airy sprigs of small golden wildflowers and leaves arc upward behind the objects and a single fine paintbrush rests near the bottom edge. An intimate, cohesive still life, finely detailed expressive cross-hatching and stippling like a 19th-century Polish fine press book plate, elegant irregular silhouette, generous white space between details. Rich but restrained, tactile, high contrast, accurate natural hand and finger anatomy. No writing or readable text, no typography, logos, border, vignette, frame, rectangle, ground plane, room, colored background or drop shadow. Keep every object within the canvas including the curved end of the sleeve, very little extra margin. Artwork only, transparent background.
