# Znak Autora — implementation and agent handoff

A creator should be able to publish a declaration without signing up or paying, receive a stable public link and download a personalized QR mark. A reader should be able to scan the mark or look up the declaration in the registry. The creator is responsible for the statement. Show this alongside each record.

Use the [visual reference](https://authored-work-registry.lovable.app/), its [form](https://authored-work-registry.lovable.app/deklaracja) and [registry](https://authored-work-registry.lovable.app/rejestr) for structure and interaction. Keep the supplied ZA artwork and Polish user experience. The existing Cloudflare Worker serves [znakautora.pl](https://znakautora.pl/).

## Release baseline for the next agent

The 25 December 2026 release runs on Worker version `f47de51e-58f7-4846-81ca-87c5e2e2f683` with Supabase migration `20261224120000`. The previous Worker version was `50dfab3c-22fd-4f7b-949e-711799f6bc76`. Check the live deployment history before any later rollback.

Type checking, Stylelint, three database tests and six Playwright tests passed. Production checks confirmed that the previous Worker links redirect to the matching pages on `https://znakautora.pl`, preserving query parameters. For both existing declarations, the copied link, canonical URL, Open Graph URL and decoded SVG and PNG downloads matched the new address. These checks used public reads only. Physical print scanning remains untested.

All seven work packages below are implemented for this release. Use their acceptance checks when extending the corresponding files.

## Work sequence

| Owner | Inputs | Deliverable | Acceptance check |
| --- | --- | --- | --- |
| 1. Integration lead | Existing Nuxt workspace and brief | Route map, shared model, build configuration, Polish copy | Form, API, database and registry agree on seven categories and three methods |
| 2. UI agent | Route map, logo and editorial reference | Global navigation, landing page, project page and responsive styles | Keyboard navigation, mobile menu and FAQ work at 320–1440 px |
| 3. Database agent | Shared model and confirmed Supabase project | Additive migration and two restricted functions | An anonymous visitor can search, while the table and write operation stay private |
| 4. Publication agent | UI shell, schema and RPC signatures | Validated form, idempotent API and confirmation | An identical retry returns the same code, a conflicting retry fails |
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
| `/o-projekcie#pytania` | `app/pages/about.vue` | Values, disclosure principles, usage and FAQ |
| `/deklaracja` | `app/pages/declare.vue` | One form, three sections and explicit consent |
| `/rejestr` | `app/pages/registry.vue` | Public list, search and URL-backed filters |
| `/d/{code}` | `app/pages/d/[code].vue` | Shareable record, downloads and a copy-link action |
| `POST /api/registry` | `server/api/registry/index.post.ts` | Validate input, enforce limits and return the code |
| `GET /api/registry` | `server/api/registry/index.get.ts` | Return the total and one page of records |
| `GET /api/registry/{code}` | `server/api/registry/[code].get.ts` | Exact public lookup |
| `GET /api/marks/{code}` | `server/api/marks/[code].get.ts` | Verify publication and return an individualized SVG |

## 2. Build the public experience

- In `app/app.vue`, use the green mark in the header, its white counterpart in the footer and a named navigation landmark. Support Escape and focus return in the mobile menu. Keep the skip link and visible focus rings.
- In `app/assets/site.css`, use warm paper, dark pine-green text and restrained ochre details. Set headings in Cormorant Garamond with italics and body text in Manrope. Local font packages cover Polish characters.
- Set the hero in two columns with the illustration on the right. Stack the calls to action and illustration for small screens. Preserve the sequence of introduction, how it works, disclosure choices, audience and final action.
- Reuse `public/images/author-mark-green.svg` and `public/images/author-mark-qr.svg`. Label the static mark as an example. Its encoded target differs from a published declaration.
- Explain that publication is free, AI assistance can be disclosed, the contact address is private, and authors remain responsible for their statements.
- Check alternate text, heading order, metadata, form labels and navigation. Verify layouts at 320, 390, 768, 1024 and 1440 px and with browser zoom enabled.

## 3. Provision Supabase and enforce privacy

The confirmed project is `akthmadsoxlajpzrzgeo` (Znak Autora). Verify the name and reference before making changes. Consult the [Supabase CLI](https://supabase.com/docs/reference/cli/supabase-db-push) and [API key reference](https://supabase.com/docs/guides/getting-started/api-keys).

1. Inspect remote migrations, tables and function signatures with read-only queries. Production has three older migrations, including an applied schema reset. Run `npx supabase migration fetch --remote=akthmadsoxlajpzrzgeo --workdir <temporary-directory>` in an isolated Supabase working directory with a copy of `supabase/config.toml`. Preserve remote history.
2. The current baseline is `supabase/migrations/20261224120000_author_registry.sql`. For future changes create a new timestamped file, copy the pending file to the temporary migration folder and run `npx supabase db push --remote=akthmadsoxlajpzrzgeo --workdir <temporary-directory> --skip-vault --dry-run`. Verify that the list contains only intended additions before applying the same command without the dry-run flag.
3. Store the author, private email, title, category, optional description, optional link, method, consent, request UUID, public code and timestamp in `author_registry.declarations`. Enforce constraints, enable RLS and restrict raw schema access.
4. Only the server role can execute `public.za_publish`. Bind input parameters, serialize retries by UUID and enforce a limit of 10 publications per email in five minutes. Return the original code on identical retries and HTTP 409 for conflicting content.
5. The public RPC `public.za_search` selects explicit fields. Exclude email, consent and request UUID from search, detail, HTML, page metadata, public responses, QR payloads and download filenames. Test denied anonymous table reads and writes.
6. Connect the Worker through `NUXT_PUBLIC_SUPABASE_URL`, `NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and the private `NUXT_SUPABASE_SECRET_KEY`. Keep local values in the ignored `.env`. Use Worker secrets for production. The CLI account token belongs only to the operator.

## 4. Implement publication

- Collect an author name or pseudonym (1–120 characters) and private email (up to 254). Require a title (1–180) and one discipline. Allow an optional description (up to 1,000) and HTTP(S) link (up to 2,048).
- Support literature, photography, graphics and illustration, visual arts, music, film and video, and other work. Store `human`, `assisted` or `collaboration` for the process. Present all three descriptions without a preselected option.
- Require explicit truthfulness and publication consent. Repeat validation in Nitro. Reject malformed or credential-bearing URLs and unauthorized fields. Keep submitted values visible on failure.
- Publish through the same-origin JSON endpoint. Disable repeat clicks while pending and reuse the UUID after an uncertain network response. Apply the Worker publication limit and display a retry message for HTTP 429 or service failure.
- Redirect to the stored record only after receiving its code. Display confirmation on arrival. Ensure refresh and sharing show the public view.

## 5. Implement discovery and access

- Keep title, author or partial code search in `q`, category in `kategoria` and the one-based page in `strona`. Changing a filter resets the page. Return 12 rows, newest first, with code as a deterministic ordering key.
- Treat punctuation such as `%` and `_` literally. Exercise clear filters, empty database, empty filtered result, page beyond the available range, network failure, retries and browser history.
- Display the author, title, discipline, Warsaw publication date, code, method and any supplied details. Open external links safely. Provide a copy action with a manual fallback.
- Return HTTP 404 for an unknown code and 503 for a database outage. Preserve the distinction in the UI and in direct requests.

## 6. Produce scannable marks

- Package the original SVG as a Nitro server asset. Decode the byte array that the production Worker returns. Preserve the SVG view box, central white disc, ZA paths, caption outlines, quiet zone, rounded finder corners and black-on-white palette.
- In `server/utils/mark.ts`, use `qrcode-generator` with high error correction. Encode the canonical HTTPS origin plus `/d/{code}`. The production origin defaults to `https://znakautora.pl`. Override it with `NUXT_PUBLIC_SITE_URL` for isolated tests. Keep the previous Worker hostname active so printed links can redirect to the matching declaration.
- Replace the variable QR matrix within the original drawing area. Longer URLs need more modules. Keep the original label proportions and artwork. Test against the decoded URL for each record.
- Offer SVG and a 1776 × 1906 PNG rendered in the browser. Check both downloads with jsQR and pngjs, including the production-length hostname. Check the visible mark at phone width. Use a physical test print before committing to a print run.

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

Vitest exercises PostgreSQL permissions, validation, retries and pagination in PGlite. Playwright runs the built Worker at port 3985 with an isolated PostgREST test adapter on port 3976. Desktop Chromium and Pixel 7 emulation cover publication, search, navigation, downloads, scanning and missing entries. Rebuild before browser tests after source changes.

1. Check `wrangler whoami`, the target Worker name `znak-autora`, the previous deployment version, asset directory and `PUBLISH_LIMIT` binding. Inspect the built client for accidental server key exposure.
2. Provision the three Supabase bindings from a trusted source. Supply only those keys to Wrangler. Use `corepack pnpm deploy:worker` for releases with existing bindings. Keep the prior version ID for recovery.
3. Check all public pages and the API on the [production URL](https://znakautora.pl/). Publish one identifiable synthetic entry, query it by exact code in a fresh browser, confirm the absence of private data, decode both downloads and open the URL. Remove only the synthetic row, matching both its code and unique test identity. Confirm that the row is gone.
4. Record the deployment ID, migration version, test counts and any unverified acceptance checks in the handoff. If a release breaks production, use the previous Worker version for rollback. Preserve published declarations and use a forward migration for database corrections.

## Illustration source

The built-in ImageGen tool generated the transparent hero. The production asset is `public/images/author-at-work.webp`. The final generation prompt follows.

> Create a single standalone editorial illustration for the hero of a Polish initiative for human authorship. Almost square, wider than tall, isolated on transparent background. Draw a striking original vintage copperplate etching in deep pine green ink #064738 with hand-applied accents of muted golden ochre, ivory paper highlights. An artist's right hand with an off-white linen cuff reaching in from the right, holding a beautiful long green fountain pen with a little gold nib above an open cream sketchbook in the foreground. In the book an airy ink sketch of a flying swallow being completed, with one continuous flowing ink stroke. Behind the open book, towards the left, a beautifully engraved vintage analog still camera with a prominent round lens, resting on a closed dark green clothbound book with fine gilded spine lines. Two airy sprigs of small golden wildflowers and leaves arc upward behind the objects and a single fine paintbrush rests near the bottom edge. An intimate, cohesive still life, finely detailed expressive cross-hatching and stippling like a 19th-century Polish fine press book plate, elegant irregular silhouette, generous white space between details. Rich but restrained, tactile, high contrast, accurate natural hand and finger anatomy. No writing or readable text, no typography, logos, border, vignette, frame, rectangle, ground plane, room, colored background or drop shadow. Keep every object within the canvas including the curved end of the sleeve, very little extra margin. Artwork only, transparent background.
