@AGENTS.md

# Scholte Estates — project instructions

Website for **Scholte Estates**, an independent real estate agency in
Ciudad Quesada serving the Costa Blanca and international buyers.

## Project skills (`.claude/skills/`, 2026-11-27)

- **release**: branch → checks → PR → deploy-preview test → merge → live check.
- **area-places**: research, verify, import and approve places for town maps.
- **listing-story**: provider feed → reviewed property story (on hold until
  the user's agent registration and provider terms).
Follow them for those tasks. When the user corrects something or a step goes
wrong, add a dated line to that skill's "Lessons log" in the same PR.

## Separation from AIVENA (strict)

- This project is fully separate from AIVENA.
- Work only inside this folder and the repository below.
- Never read, modify, start, stop or reuse AIVENA files, services,
  credentials, databases, deployment settings or running processes.
- AIVENA integration is a later stage and must not be implemented now.
- The local dev server uses port **3210** so it does not collide with
  other projects. Never kill processes you did not start.

## Repository

- Remote: https://github.com/Scholteestates/Scholte-Estates.git (public; keep it public).
  Owned by the separate `Scholteestates` GitHub organisation (moved from
  AIVENA-spain on 2026-11-26)
- Never commit: credentials, API keys, `.env*` files (except `.env.example`
  with placeholders), customer data, `node_modules`, `.next` or build output.
- Review `git status` / staged files before every commit; verify the remote
  before pushing.

## Confirmed business details (single source: `src/config/site.ts`)

| Field | Value |
|---|---|
| Company | Scholte Estates |
| Brand line | Integrity first. Always. |
| Contact | Christian Scholte — Founder & Real Estate Agent |
| Location | Ciudad Quesada, Costa Blanca, Spain |
| Domain | scholteestates.com (exists — do not buy or change settings) |
| Email | christian@scholteestates.com (exists — do not change settings) |
| Phone | +34 611 159 859 |
| WhatsApp | https://wa.me/34611159859 |

## Content rules

- Do not invent properties, testimonials, qualifications, sales figures,
  company history, years of experience, languages spoken or legal identifiers.
  **Exception — authorised demo listings (2026-11-25):** the user explicitly
  authorised ten fictional demo properties (supplied in
  `Scholte_Estates_Demo_Properties.pdf`). On 2026-11-26 the user extended this
  to the **public demo site** on scholteestates.com, provided they stay clearly
  labelled as fictional and not for sale.
  Rules for them:
  - They live only in `src/data/demo-properties.json` and
    `public/images/demo/` (AI-generated images), loaded via
    `src/lib/properties/index.ts`. Do not add more invented properties.
  - Every record keeps `isDemo: true`, `available: false`, `status: "demo"`.
  - Expanded pack (2026-11-25, `Scholte_Estates_Demo_Properties (2).pdf`,
    replaces the first): five fictional views per home (original, kitchen,
    bedroom, bathroom, outdoor) plus one illustrative neighbourhood scene each
    (60 images, SHA-256 verified). References, names, prices and
    specifications are unchanged. Neighbourhood scenes are atmosphere only:
    always labelled "Illustrative scene", never presented as a real
    restaurant, school, street or proximity.
  - Always label them: "Demo" badge on cards and detail pages, the bilingual
    demo notice near every listing group, "Example price" under prices, and
    "AI-generated demo image" captions. Detail pages are `noindex`.
  - Contact copy stays generic ("Find a similar home"); never imply they are
    for sale.
  - One switch removes all of them: `demoListings.enabled` in
    `src/config/features.ts`. **Switched off on 2026-12-11** with the first
    real homes (owner: "replace the fake listings"); keep it off. Demo pages
    stay `noindex`, out of any sitemap and without real-estate structured data.
- No form that pretends to submit. Contact is via WhatsApp, email and phone.
- The floating WhatsApp button sits at `bottom-5` / `md:bottom-6`. The
  "Powered by Netlify" badge was switched off on 2026-11-26 (paid plan); if it
  ever returns, raise the button to `bottom-20` again.
- Area and buying-process text stays general; legal/tax specifics are
  deferred to the buyer's independent lawyer.
- Do not purchase services or paid upgrades without explicit approval.

## Legal pages, privacy and SEO files (2026-11-26)

- Operator details (user-confirmed) live only in `site.legal`
  (`src/config/site.ts`): Christian Scholte, trading as Scholte Estates,
  autónomo, NIF Y1377545C, Calle Galicia 114, Ciudad Quesada, 03170 Rojales
  (Alicante), described as "Legal and correspondence address. No client
  reception." Never use the Nexus address (AIVENA) for Scholte Estates.
- The estate-agent registration is being handled by the user's asesor: do not
  ask again, do not invent a number or membership, do not say it is complete.
  Add the number to the legal notice when the user supplies it.
- Texts: `src/content/legal.ts` (EN/ES), pages `/[lang]/legal-notice` and
  `/[lang]/privacy`, linked in the footer. The privacy/cookie claims rest on an
  audit of the live site (only first-party requests; cookie `NEXT_LOCALE`
  only; no local storage since the Netlify badge was switched off on
  2026-11-26). **Re-audit
  and update the policy before adding any form, analytics, embed, map, chat
  widget or new provider.** Transfers: Netlify, Google LLC and Meta are active
  EU-U.S. DPF participants (checked 2026-11-26).
- **Real homes (2026-12-11):** the legal notice has a "homes" section (real
  homes, shown as an intermediary; the buyer's right to the legally required
  information) and "Queries and complaints". Never add "not a contractual
  offer" wording (advertised details bind) or an EU ODR link (platform
  closed). Property-advert rules and their open points are in the private
  `.private/legal/advertising-rules.md`: read it before changing listing
  pages, prices or legal texts.
- Enquiry retention: proposed 24 months after last contact
  (`site.legal.enquiryRetentionMonths`), awaiting the user's confirmation.
- `src/app/robots.ts` allows everything (demo pages must stay crawlable so
  their `noindex` is read); `src/app/sitemap.ts` lists genuine pages only,
  never demo property pages.
- Favicon (`src/app/favicon.ico`, `icon.png`, `apple-icon.png`): a crop of the
  capital S from the approved dark logo on its own background tone (approved
  by the user 2026-11-26). Regenerate from the logo, never redraw.

## Hosting and domain (approved 2026-11-26)

- **Netlify**, in a separate Scholte Estates Netlify account, connected
  only to this repository (`netlify.toml`). Never use AIVENA's Vercel or any
  AIVENA hosting. Started on Free; on 2026-11-26 the user upgraded to a paid
  plan themself to switch off the "Powered by Netlify" badge (now off). Ask
  before any further upgrade or paid add-on.
- The plan runs on a monthly credit allowance (production deploys and
  traffic use credits): refine on deploy previews (branches / pull requests)
  and merge to `main` only for real releases.
- **DNS stays at GoDaddy** (nameservers `ns25/ns26.domaincontrol.com`; never
  move nameservers). Change only the website records (apex `A`, `www`
  `CNAME`). Keep every email record exactly as is: `MX 1 smtp.google.com`,
  the SPF `TXT` (`v=spf1 include:dc-bdaca08905._spfm.scholteestates.com ~all`),
  `_dmarc` and the `google-site-verification` `TXT`.
- **Live records (set 2026-11-26):** apex `A @` → `75.2.60.5` (Netlify load
  balancer; GoDaddy has no ALIAS) and `CNAME www` → `scholte-estates.netlify.app`.
  Previous values, to restore if ever needed: `A @` "Parked" (GoDaddy parking,
  3.33.130.190 / 15.197.148.33) and `CNAME www` → `scholteestates.com.`.
  GoDaddy asks for an identity code on every DNS save (the user enters it).
- **Releases (authorised by the user 2026-11-26):** for changes the user
  requests, Claude may merge tested pull requests itself (`gh pr merge`, allowed
  only in this project's `.claude/settings.local.json`) and verify the live
  deploy. Process: branch → PR → Netlify deploy preview tested → merge → check
  scholteestates.com. Never push directly to `main`, never use bypass mode,
  never touch AIVENA permissions or repositories.
- Netlify team `crisscholte` (Personal plan, paid since 2026-11-26: key scopes can't be narrowed), project `scholte-estates`; production
  visibility Public, deploy previews Private. `main` deploys to production;
  pull requests get previews.

## Website direction and property stories (lasting requirement)

Read **`docs/website-direction.md`** before any design or listing work. It
records the user's confirmed requirements (2026-11-25), the recommended
landing-page storyboard and motion principles, and the **property-story
standard**: every real listing should eventually tell the story of the home
through ordered images with specific captions, plus the surrounding area,
restaurants, schools and other useful places, with images and verified
details. Generated images stay labelled illustrative; never assemble images
of different houses into one home's tour. The content model is recorded there;
no database/admin work is authorised by it.

**Owner's copy and image direction (2026-12-10, every listing):** §7 of that
file. The page sells the home and leads to contact with us: no show-home,
example-plan, developer or provisional wording on the page (caveats stay in the
private review panel); a collage of the best interior photos first, exteriors
and the cropped plan last; m² only; positive, true words; plain titles.
Same-type show-home photos of the same development are shown unlabelled,
photos showing something the home lacks are left out, renders keep a
"Visualisation" badge.

**Floor areas and "Why we chose this home" (owner, 2026-12-10, every listing).**
Floor areas must add up at a glance: a villa's built area carries "over N
floors" (overlay `floors`), and a built or useful figure that does not fit the
plans is withheld (`withheldFacts`: `built` / `useful`) with the reason in
`privateChecks`. Every listing ends its story with a signed forest section,
"Why we chose this home" (overlay `why.reasons`, three, EN/ES), placed after the
area chapter and before the facts: true, checkable reasons only (supplied facts,
verified places, our dated value comparison), never a withheld figure or an
omitted feature, no new repeats of the intro cards. A value reason adds a
private check to re-check it when the price changes.

## Design

- **Approved logos are in the project** (2026-11-25): read **`docs/brand.md`**
  before any branding work. Dark (gold on forest) and light (forest on beige)
  originals plus cropped web copies live in `public/brand/`; use the `Logo`
  component on its matching background (`bg-brand-forest` / `bg-brand-beige`).
  Never alter, recolour or replace the logo. Business card still pending.
- Premium, understated, welcoming European style: forest green, ivory,
  subtle gold (tokens in `src/app/globals.css`), Cormorant Garamond headings
  + Manrope body, generous spacing, clear navigation, mobile-first care.
- Photography slots live in `src/config/media.ts`; until real photos are
  supplied, a decorative illustration is shown.

## Languages

- English (`/en`) and Spanish (`/es`) with a working switch. German later:
  add `de` to `src/i18n/config.ts` and a `de.ts` dictionary typed as `Dictionary`.
- `src/proxy.ts` redirects un-prefixed paths using the `NEXT_LOCALE`
  cookie, then `Accept-Language`, defaulting to English.

## Property data

- `src/lib/properties/types.ts` defines the `Property` shape; real inventory
  must implement the same shape.
- `src/lib/properties/index.ts` is the single data entry point (today: demo
  fixtures). Replace its source when a CRM / property feed is connected.
- `src/lib/properties/helpers.ts` holds pure filter/format helpers that are
  safe for client components (no data imports).
- Search/filter runs locally in the browser (town, type, max price,
  bedrooms, sort) and keeps state in the URL query string.

## External services

- **Supabase:** a separate project named `scholte-estates` exists under the
  **Scholte Estates** Supabase organisation (created by the user,
  2026-11-25). It is reserved for the later database stage and is **not
  connected yet**: no client, schema, migrations or keys in this repo. When
  integrating, use only this project — never an AIVENA Supabase project or
  organisation — and keep keys in `.env.local` (placeholders only in
  `.env.example`).

## Real listings (2026-11-26; publishing built 2026-12-10)

Read **`docs/real-listings-plan.md`** before any listings work: RedSP and MLS
Costa facts, publication-rights check (provider agreement first), the full
property story as the target for every listing (unsupported chapters omitted
and listed in a gap report), supplied vs verified labelling, phases, blockers
and costs. Provider sample feeds (e.g. the RedSP trial feed) are for private
compatibility tests only: never commit them or publish their properties.
Stay on the current Netlify plan; no further purchases or upgrades.
Enquiry retention is done by hand: **`docs/retention-procedure.md`**.

**Live RedSP feed (2026-12-07):** RedSP (Zone 1) and paid MLS Costa access are
issued. The feed link is a credential: only in git-ignored `.env.local`
(`REDSP_FEED_URL`), never in Git, logs or chat. Daily private sync:
`node scripts/listings/sync.mts run|status|select|approve|revoke|confirm-sold`
(data in `.private/listings/redsp/`). Invalid or failed feeds change nothing;
missing references become "withdrawn", never "sold" without a person.
The sync reads the **REDSP v4 General Zone 1** feed (N references only, no SP;
switched 2026-12-07). Publication gates: see "Publishing real homes" below.
v4 coordinates mark the **development**, not the home: pin "Development (approx.)".
Floor plans never identify the available unit until the developer confirms it.
MLS instructions and set-up guide: `docs/mls-costa-feed-setup.md`; the MLS
Costa feed link is in `.env.local` (`MLSCOSTA_FEED_URL`), same rules as RedSP.

**Publishing real homes (built 2026-12-10).** Read **`docs/listings-publishing.md`**
(runbook) before publishing. Set-up done 2026-12-10, with renewals (Netlify token
expires 2027-12-10): `docs/listings-setup.md`.
- **Permissions confirmed by Christian on 2026-12-09** ("I have all permissions
  I need"): `realListings.publish` is on and the MLS "own CRM" question is
  closed. Do not ask again. Per-home blockers (developer website restriction or
  contract, missing energy rating, review flags) are resolved with the
  developer or listing agency, and their written answer is recorded in the
  overlay `clearances`. Never edit supplied facts.
- Flow: refs from Christian → `sync.mts run` → `publish.mts check REF…` (gate
  report, who to contact) → story + preview → his review → `sync.mts approve
  --by` → `publish.mts publish REF… --to live --yes` (one production build) →
  check the live page.
- Records and our re-encoded photos live in the private Netlify Blobs stores
  `listings` (live) and `listings-preview`, never in Git.
  `netlify/plugins/published-listings` copies them before each build into the
  git-ignored `.published/` and `public/listing-media/`. Pages:
  `/[lang]/properties/<type>-<town>-<ref>` (indexable, in the sitemap), built by
  `src/lib/listings/view.ts`, the same builder as the private preview.
- Daily check (05:00 UTC, `netlify/functions/listings-check*`): rules in
  `scripts/listings/lib/daily.mts`; tests `npm run test:listings`; e-mail
  alerts. Secrets live only in Netlify Keys and secrets (secret, production
  values only; the Google app password is there and nowhere else) and
  `.env.local` (`NETLIFY_AUTH_TOKEN`, `NETLIFY_SITE_ID`, `LISTINGS_BUILD_HOOK`):
  never print them. Christian pastes secrets into websites; Claude only
  prepares the clipboard from `.env.local`.
- Demo listings are off since the first real publication (2026-12-11). The
  home page leads with the real homes through each overlay's public `showcase`
  (rank, hero photo, intro pair, one-home story, area photo; owner: "the most
  expensive and good looking properties and images"): see
  `docs/listings-publishing.md`. Real photographs only in hero, intro and story.
- **Options (2026-12-11, owner):** the same type of home in one development
  with the same photos is one listing: the lead's `options` scene, the others
  `optionOf` (no page of their own; publish together). `areaProfile` in an
  overlay picks its area map by id. Runbook: `docs/listings-publishing.md`.
- **Approvals are Christian's own words.** `sync.mts approve --by "Christian
  Scholte"` and an area's `approval.approvedBy` are recorded only after he
  plainly approves those homes or maps in chat; a general "get it on the
  website" is not enough (the auto-mode check blocked it on 2026-12-11).

**Private listing previews (Phase 1, 2026-11-26):** provider data, downloaded
photos and our overlays live only in the git-ignored `/.private/listings/`
(never commit, never move into `public/`). Pipeline:
`node scripts/listings/preview.mts import|build --dir .private/listings/<set>`
(writes `stories.json` and an internal `gap-report.md`). Preview routes use the
`.preview.tsx` / `.preview.ts` extensions, which `next.config.ts` enables only
on the local dev server, so they never exist in a production build
(`/[lang]/preview/<slug>`, photos via `/preview-media/…`). Real listings are
built by `src/lib/listings/view.ts` (preview and public alike) into
`ImmersiveStory` or `PropertyStory`; types in `src/lib/listings/types.ts`.

## Area maps and verified places (2026-11-26)

- Every property story can show an area chapter: a square, self-hosted map
  (`src/components/area/area-explorer.tsx`, MapLibre + Protomaps style) with
  tappable points; the text beside the map shows the selected place.
- **No third-party map service.** Tiles (OpenStreetMap data from a Protomaps
  build) live in `public/map/tiles`, label fonts in `public/map/fonts`, the
  MapLibre worker is copied to `public/map` before dev/build. Rebuild tiles
  with `node scripts/map/extract-tiles.mts` (coverage: `scripts/map/regions.json`).
- **Relief (2026-12-10, owner: "terrain wise, like Google Maps"):** zoom-12
  elevation tiles in `public/map/terrain` (Mapzen terrarium tiles from AWS Open
  Data; SRTM courtesy of the U.S. Geological Survey, sea flattened to 0 m),
  drawn by MapLibre's hillshade layer under the water, roads and labels and
  over-zoomed to 17. Re-run `node scripts/map/extract-terrain.mts` whenever
  `regions.json` changes (after `import-places` / `extract-tiles`); credit sits
  in the map's (i) control. About 1 MB; keep street + relief tiles under ~50 MB.
- **Schools (2026-12-10, owner: "add schools to the maps too"):** every area
  lists its nearest state schools, and the Norwegian school in Rojales (Den
  norske skolen i Rojales, primary to VG3) is on the Ciudad Quesada, San
  Fulgencio, Algorfa and Almoradí maps (the last two with a widened research
  radius). Den norske skole Costa Blanca (El Oasis, l'Alfàs del Pi, primary to
  VG3) is on the l'Albir and Polop maps. Foreign-curriculum schools with no OSM
  element are left off until mapped (Skandinaviska Skolan and El Limonar near
  Cabo Roig, Willow in Quesada, Den Norske Skolen Albir in l'Albir, which
  N9059's "why" names from the Norwegian school register instead).
- Places: `src/data/areas/<id>.json` (one profile per town, reused by every
  property there). Each place: OSM coordinates, a current source link,
  verification date, bilingual factual note. Import researched files with
  `node scripts/map/import-places.mts <dir>` (validates, resets approval when
  places change).
- **User approval gate:** an area renders on the public site only when
  `approval.approvedBy` is set; until then it shows on the local dev server
  only, with an "awaiting approval" notice.
- **Approved 2026-11-27** (user: "get it correct and get it live") after a
  re-check that dropped every place relying only on a reviews directory
  (83 places in 11 areas remain). New or changed places need approval again.
- Real listings: exact home pin (user decision 2026-11-26) and straight-line
  distances, labelled as such. Demo homes: town map only, no home pin, no
  distances ("About {town}").
- Demo homes also show an "Example location" pin at the town centre (user
  request 2026-11-27), labelled and explained as not a real address.
- **Google Maps (2026-11-27):** a "Checked places / Google Maps" switch above
  the map. The Google embed loads only after the visitor presses "Load Google
  Maps" (two-click consent, described in the privacy policy); nothing is
  requested from Google before that. "Open in Google Maps" links out. Real
  listings point at the home, demo homes at the town. Since 2026-12-10 the embed
  opens on the satellite photo with labels (`t=h`); its own corner thumbnail
  switches to the street map. The free embed ignores terrain (`t=p`).
- **Visitor analytics (user chose Google Analytics 4, 2026-11-27):** set the
  public measurement ID in `site.analytics.ga4MeasurementId`
  (`src/config/site.ts`). Empty = no banner, no script, no analytics text in
  the policy. With an ID: bilingual cookie banner (Accept/Reject, equal
  weight), GA loads only after Accept, "Cookie settings" in the footer reopens
  it, withdrawing clears the `_ga` cookies. Events: whatsapp_click,
  email_click, phone_click, google_maps_load. Policy text switches on with the
  ID (`src/content/legal.ts`, `ga` flag).

## Later stages (do not implement yet)

Enquiry handling, database, admin dashboard, AIVENA integration, German.
(Real listings from the provider feeds are built: see "Publishing real homes".)

## Confirmed decisions

- Landing page approved (2026-11-25): the second-pass design recorded in
  `docs/website-direction.md` §3 (six sections, fitted sticky property story,
  motion plan).
- Property detail pages are full stories (2026-11-26): arrival, four room
  chapters, a separate illustrative setting chapter, facts with the contact
  action, and an accessible gallery of all six images, for all 10 homes in
  English and Spanish. Template: `src/app/[lang]/properties/[slug]/page.tsx`;
  see `docs/website-direction.md` §5.

- Next.js 16 App Router + TypeScript + Tailwind CSS v4, no i18n library.
- Locale-prefixed routes; same English slugs for both languages.
- Static prerendering of all pages.
- Design direction (2026-11-25): InterNest-style polish adapted to our
  palette — full-screen hero image with centred headline and search, header
  over the hero with a thin phone/email bar, restrained gold accents, gentle
  reveal animations (respecting reduced motion), featured and new-build
  carousels. Inspiration only; never copy another site's assets or text.
