---
name: listing-story
description: Turn a provider listing (RedSP or MLS Costa Kyero XML feed, or an owner's own home) into a Scholte Estates property story — import, photo classification, renders/show-home labels, chapters, gap report, area map with exact pin. Use for any real-listing or property-feed work in the Scholte Estates project.
---

# Listing story: feed → reviewed property story

Read `docs/real-listings-plan.md` first (§0: live RedSP subscription,
7 Dec 2026), and `docs/listings-publishing.md` for publication. Christian
confirmed all permissions on 2026-12-09; a home is published only when every
gate in `scripts/listings/lib/review.mts` passes (developer restrictions or
contract, energy rating, review flags, his approval). Start a batch of
references with `node scripts/listings/publish.mts check REF...`.

Daily data: `node scripts/listings/sync.mts run` (feed link from `.env.local`,
never logged or committed); add a listing to the preview with
`sync.mts select --ref <REF>` then `sync.mts run`, then write its overlay and
`preview.mts build --dir .private/listings/redsp`.

## Privacy rules

- Provider feeds, downloaded photos, overlays and review captures live only in
  the git-ignored `/.private/listings/<dataset>/`. Never commit them, never
  move them into `public/`.
- Preview routes (`src/app/[lang]/preview/[slug]/page.preview.tsx`,
  `src/app/preview-media/[...path]/route.preview.ts`) exist only on the local
  dev server (`next.config.ts` page extensions). They must 404 in production.
- A listing's exact coordinates come from the provider: use them for its own
  page only, never in shared area profiles or committed files.

## 1. Import and build

```bash
node scripts/listings/preview.mts import --feed <xml> --dir .private/listings/<set> --ref <REF>
node scripts/listings/preview.mts build --dir .private/listings/<set>
```

Import writes `supplied/<ref>.json` and downloads photos; build merges the
overlay and writes `stories.json` plus an internal `gap-report.md`.

## 2. Overlay (`overlays/<ref>.json`, types in `src/lib/listings/types.ts`)

- **Classify every photo**: room, origin `photo | render | drawing | unclear`,
  `otherUnit` for show homes / other units, `example` for a floor plan the
  feed does not tie to this unit. `reviewedBy` stays `null` until the user
  checks the photos; the page then marks every label "provisional".
- **Chapters**: living, kitchen, bedroom, bathroom, outdoor, each only with a
  photo that supports it. Text from supplied facts only; say when a photo is a
  show home or a render.
- **Floor plans**: a plan marked with a unit number is an *example* unless the
  feed links it to this listing. Its sizes are provisional ("about 10 m²").
- **Contradictions** (e.g. airport 23 km in features vs 30 km in text):
  withhold the figure (`withheldDistances`) and note it.
- Never invent: VAT, completion date, availability, garden, appliances stay
  "to be confirmed" and go in the gap report.

## 3. Area chapter

The listing uses its town's profile (`src/data/areas/`, see the
**area-places** skill) with an exact "This home" pin and straight-line
distances, labelled as such. Missing or thin town → research it first.

## 4. Review with the user

Run the dev server, open `/en/preview/<slug>` and `/es/preview/<slug>`, and
send desktop + mobile screenshots and a short scroll recording (Playwright
script pattern in the scratchpad history: screenshots per viewport, video of
scrolling chapters → facts → gallery). List the gap report's main items.

## 5. Publishing

After Christian's review: `sync.mts approve --provider … --ref … --by "Christian
Scholte"` (also marks the photo labels reviewed), then `publish.mts publish
REF... --to live --yes` (private Blobs store → one production build), then
check `/en|es/properties/<slug>`. A blocker the developer or listing agency
resolves in writing goes in the overlay `clearances` (who, what, when). Never
move provider data or photos into Git or `public/`. When the first real listing
goes live, set `demoListings.enabled = false` (`src/config/features.ts`) in the
same release. Runbook: `docs/listings-publishing.md`.

## Lessons log

- 2026-12-09 — Christian: "I have all permissions I need". Do not re-ask about
  registration or MLS own-CRM; per-home blockers go to the developer or listing
  agency (the intake check lists whom to ask).
- 2026-12-07 — RedSP appends the agency account number as a bare "(1223)" line
  to descriptions; the reader strips it. Floor plans can match a listing's plot
  and built area exactly and still be one of several units: keep them "example".

- 2026-11-26 — Treated a floor plan marked "home 23" as this unit; the feed
  never linked it. Plans are examples unless the feed says otherwise.
- 2026-11-26 — Photo classifications must stay visibly provisional until the
  user reviews them (show home vs render is easy to get wrong).
- 2026-12-07 — REDSP v4 coordinates are per development, not per home (all
  multi-listing developments share one point): label the pin "Development
  (approx.)", never "This home", unless the developer gives the plot.
- 2026-12-07 — v4 fills `delivery_date` for every listing (even past dates for
  key-ready homes) and `price_to` is always 0: show the date only as the
  supplier's estimate and treat 0 as not supplied.
- 2026-12-07 — Some RedSP listings are self-build packages (model + plot chosen
  by the buyer, price includes an assumed plot): photos of the builder's other
  completed villas get `builderHome` ("Completed example"), the price gets an
  overlay `priceNote`, and listings of one development share text by design
  (not duplicates; only an identical photo counts).
- 2026-12-07 — User found the chapter template too static: real listings now get
  an immersive story (`hero` + `scenes` in the overlay; see
  docs/website-direction.md §6). Pick the strongest real photograph for the
  opening, vary scene kinds and tones, keep each passage short and grounded in
  the plan, photos or supplied facts, and say "on the plan" / "in the show home".
- 2026-12-07 — Owner's visual review of N8544: photos must be reachable from the
  opening (manual Previous/Next with a true count, "View all photos", "View
  floor plan", one shared viewer opened at the clicked image); explain a room
  with one wide orientation image + one passage + two supporting images, never
  furniture-led steps ("the sofa by the glass"); no "one level" when stairs lead
  to a roof terrace; no material claims from photos ("solid timber", "stone" →
  "timber-look", "stone-look"); aerials are "Area context", not "View"; never
  add up plan areas to match a feed figure — show both and flag it; don't say
  "private street" or "gated" without a source; put completion next to the
  price; list unknowns as questions for the developer.
- 2026-12-07 (first MLS Costa story, MLSC9184673): resales come from another
  agency, not a developer: use the agency wording (photo, price, description,
  open questions, enquiry note) that the preview switches on for `mlscosta`.
  Kyero V3 has only the System Ref: record the listing agency and its Agents
  Ref in the overlay's private `listingAgency`, never on the page. MLS photos
  can be small (800 px): use `hero.layout: "framed"` and pair/details scenes,
  no full-bleed wide/spread scenes. Shape the chapters around the home's own
  architecture (here the courtyard), not the N8544 order.
- 2026-12-08 — Owner correction on MLSC9184673: a small framed opening
  undersold a striking home. For a home with strong visuals, lead with the
  full-screen `hero.layout: "cover"` (headline lines split with "\n") and
  tell the story magazine-style: `bleed` spreads (full-width photo, text over a
  strong gradient, optional `inset`), a `collage`, a `materials` page of
  close-up crops (tiles, iron, stone; "as they appear, not verified") and a
  `statement` with an inline `{img}`. Keep overlay headings short on bright
  photos. Small (800 px) photos still go full-bleed when the user wants
  impact, but say they are soft on large screens and ask the agency for
  originals.
- 2026-12-08 (later) — The owner's critical review of MLSC9184673 reversed the
  full-bleed approach above for small (800 px) photos: soft enlarged images and
  text over dark gradients hide the detail being sold. Now: `hero.layout:
  "editorial"` (photo at natural proportions, capped to the screen height,
  title/lead/actions and facts on ivory below), `feature` scenes for a star
  room, titled `details` for tours, no statement/collage/crop pages, at most
  one courtyard-type chapter, living and pool early. Keep agency checks in
  `privateChecks` (review panel), one public `particulars` note, per-photo
  gallery `label`s, `galleryLarge`. Plot ≠ garden; an unknown energy code
  ("X") shows as "Not stated in the listing". No location chapter until the
  area is researched. Use `bleed`/`cover` only with sharp originals.
