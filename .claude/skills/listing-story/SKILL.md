---
name: listing-story
description: Turn a provider listing (RedSP or MLS Costa Kyero XML feed, or an owner's own home) into a Scholte Estates property story — import, photo selection and classification, collage opening, chapters, cropped plans, gap report, area map with exact pin. Use for any real-listing or property-feed work in the Scholte Estates project.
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

Read the owner's copy and image direction first (`docs/website-direction.md`
§7, 10 Dec 2026). Model stories: RedSP N8681 and N8677.

- **Classify every photo** (private): room, origin `photo | render | drawing |
  unclear`, `otherUnit` for show homes / other units, `example` for a floor
  plan the feed does not tie to this unit. `reviewedBy` stays `null` until the
  user checks the photos. The page shows no classification labels: renders get
  one small "Visualisation" badge, photographs nothing.
- **Pick, then leave out.** The best-looking photo for each role; omit
  (`omitReason`) weak, confusing or unattractive photos and any photo showing
  something this home does not have (a garden for a penthouse, a private pool,
  a bigger model, another layout).
- **Opening**: `hero.layout: "mosaic"` with 3–4 ids, the best interior first
  (villas may lead with their own pool, terrace or façade). Never an aerial,
  the building, a communal area or a plan.
- **Order**: intro (3 reasons) → the best rooms and the home's own outdoor
  space → kitchen → bedrooms → bathrooms → at most two community or area
  photos → floor plan → area map.
- **Words**: supplied facts, the plan or the photos only, stated plainly (no
  "show home", "example", "the developer says", hedges); positive and true;
  m² only, no room dimensions; plain titles.
- **Floor plans**: crop each plan to the home and remove unit numbers or
  letters, title blocks and key plans; save as `images/<REF>/own-NN.jpg` and
  list it in `ownImages` (it replaces the feed file in preview and publication).
- **Caveats are private**: open questions, show-home notes and dates to confirm
  go in `privateChecks`. `hideSuppliedDescription` unless the supplied text is
  clean and correct.
- **Contradictions** (e.g. airport 23 km in features vs 30 km in text):
  withhold the figure (`withheldDistances`) and note it. A contradicted fact
  (key ready vs "11 months from reservation", communal pool vs a private pool
  on the plan) goes in `withheldFacts` (`completion`, `pool`) with the question
  in `privateChecks`; never pick one version or reword it into a third.
- Never invent: VAT, completion date, availability, garden, appliances: what
  is not supplied stays off the page and goes in `privateChecks`.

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

- 2026-12-19 — N8544's RedSP `delivery_date` is recalculated daily (today +
  `months_to_deliver`), so the daily check started seven paid builds and its
  approval lapsed every day, while the summary said "due March 2028". A home
  with months from reservation and not key ready gets no date on the page:
  "Estimated approximately N months from reservation, subject to developer
  confirmation" (owner's wording), never "due <month>" in the copy.

- 2026-12-18 — Christian's drone film "for the La Marquesa property" was live
  listing N9986, but I said it matched none of our homes: my search for
  "marquesa" was cut short with `head` and only MLS overlays were compared.
  Search every overlay without truncating and compare photos of the live
  listings before saying a home is not ours. He then looked for the film on
  the listing page, not the home page: a film of one home goes on that home's
  page (overlay `film`, `kind: "drone"`, `section`).
- 2026-12-11 (owner's full editorial review) — "The examples are symptoms of a
  broader problem": fixing the passages he quoted does not finish a review.
  Understand each home from its facts, plans and photos first, then assess
  every section of every listing (card name and summary, alt texts, option
  cards and facts list included) and make a separate pass for vague,
  repetitive, unsupported or photo-restating text. No imagined scenes,
  instructions to the reader, viewing positions or generic praise; why reasons
  explain the feature's practical value, fewer if only fewer are strong; never
  imply inspections or a selection we did not make. Standard, tools
  (`copylint.mts`, `dump.mts`, `sheet.mts`) and per-home reports:
  `.private/review-pack/_work/2026-12-11/rewrite/`; summary in
  docs/website-direction.md §7 "Full editorial review".
- 2026-12-11 (12:20) — A fresh feed when the feed server shows the Mac its bot
  check: Christian did not know what to do with "save a fresh copy from
  Chrome". Put the link on his clipboard from `.env.local` and give numbered
  steps (Chrome, Cmd+V, Enter, wait for the data, Cmd+S, say "saved"). Chrome
  saves to his home folder; copy the file to its own scratch folder, check it
  is the raw XML (no HTML wrapper, closing root tag), then `sync.mts run
  --provider mlscosta --file <copy>`. Never try to get past the bot check.
  Property-advert rules for every listing: `.private/legal/advertising-rules.md`.
- 2026-12-11 (11:04) — Christian on the live site: two apartments of one
  building with the same photos (San Fulgencio N9577/N9892, Cabo Roig
  N8677/N8681) must also be one listing with options, and its card shows the
  opening collage. Check live pairs too, not only new drafts; redirect the
  option's old page to the lead.
- 2026-12-11 — Christian: homes of the same type in one development with the
  same photos (N9884 ground floor + N9885 top floor) are one listing with two
  options, explaining why the photos are shared and whether the keys are
  ready. Lead overlay gets an `options` scene; the others `optionOf` (see
  docs/listings-publishing.md). Orihuela Costa homes name their area profile
  with `areaProfile` (La Zenia, Villamartín…) instead of the town lookup.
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
- 2026-12-10 — Owner's critical review of N8681/N8677, binding for every
  listing. It replaces "say 'in the show home' / 'on the plan'" (12-07),
  visibly "provisional" labels (11-26), public open questions and
  `particulars` (12-07, 12-08) and the "supplier's estimate" date label (12-07).
  The page sells the home and leads to contact with us ("WE HAVE THE HOUSE"):
  no show-home, example-plan, developer or provisional wording; caveats in
  `privateChecks`. Collage of the best interior photos first; exteriors last
  (two for an apartment) with the plan; plans cropped to the home without unit
  labels; m² only; positive, true words, never phrasing that makes a home sound
  small; plain titles that don't dress up ordinary things; the best photo for
  each role. Renders keep a small "Visualisation" badge; photos showing
  something the home lacks are left out. Headings use a straight hyphen.
- 2026-12-10 (rework of all drafts) — Two homes of one building (N9892,
  N9577) carry byte-identical photo sets under different URLs; the duplicate
  gate compares URLs and stays silent. When two homes of one development are
  chosen, compare the photo files and ask the owner whether to show both.
  A supplier that contradicts itself (key ready vs "11 months from
  reservation"; communal pool vs a private pool on the site plan) gets
  `withheldFacts`, never a chosen or reworded version. A balcony-size terrace
  (under 10 m²) stays out of the key facts. The dev server kept an old
  `globals.css` after the font change (it recompiled only after a content
  edit): check the served `--font-serif` before judging fonts in screenshots.
- 2026-12-10 (owner's second review, every home) — The positive-word list is
  a palette, not a quota: forced phrases ("Glass doors lead straight from the
  living room…") and literal ones ("Bathroom with a bath", "shower screens
  included") read badly. Captions stay empty; bathrooms are told by how many
  and where; a plain photo invites the visitor to picture their own things.
  Check repeats before hand-back (3-word phrases within a page, 4-word ones on
  three or more pages). CAD plans must be redrawn readable: keep the
  developer's geometry, remove tile grids, hatching and old labels, set room
  names per language in separate files (`ownImages.file`/`fileEs`), and look
  at them on the page at desktop size (labels under about 12 px were too
  small). A home without an area chapter is unfinished: research the town
  (area-places) and write its `story`. MLS points have no stated precision:
  the pin reads "Approx. location", never "Development".
- 2026-12-10 (self-review) — The town text and the home's own location text
  said the same thing twice on one page ("Altea, Benidorm and the beaches are
  a short drive away"; "a traditional Spanish town"). Read each page from top
  to bottom with the area chapter included, and drop the weaker repeat. The
  red Next.js "1 Issue" badge on previews was a dev-only React key warning
  (server-rendered intro passed into the map's children list), now fixed.
- 2026-12-10 (owner's third request) — "Make sure that built area and plot
  area makes sense": N6033 showed a 189 m² built area for a ~100 m² single-level
  layout. Check built, useful, plot and terrace against the plans for every
  home before hand-back; withhold the figure that does not fit
  (`withheldFacts` `built` / `useful`), add "over N floors" (`floors`) where a
  villa's built area is close to or above its plot, and say why in
  `privateChecks`. New section "Why we chose this home" (`why.reasons`): my
  first draft used figures the page withholds (airport and golf distances for
  N9577 and N9262) and "gated" where the page leaves it out. Read
  `withheldDistances`, `withheldFacts` and `omitFeatures` before writing any
  reason, and give each reason a new angle instead of repeating the intro cards.
- 2026-12-11 — Owner: "replace the fake listings", leading with "the most
  expensive and good looking properties and images". The home page now reads
  each overlay's public `showcase` (rank, hero, intro pair, one-home story,
  area photo; docs/listings-publishing.md). Real photographs only there;
  reuse the home's own story passages, rewritten where a passage leans on a
  scene the home page does not show ("one with each bedroom"). Approval is
  his own plain words: the auto-mode check blocked `sync.mts approve` taken
  from "get this on the website now". Ask him to approve the named homes and
  area maps first.
- 2026-12-11 — 23 MLS Costa homes imported for preview with `preview.mts
  import` took the RedSP defaults (provider, licence clause, agency wording,
  `redsp-…` slug). The importer now takes `--provider` and reads it from a
  provider folder's name (`.private/listings/mlscosta`); check
  `source.provider` after any import outside `sync.mts`.
