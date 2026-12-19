# Publishing real homes on scholteestates.com

How a RedSP or MLS Costa home goes from the provider feed onto the website and
stays correct by itself afterwards. Set-up (done 2026-12-10; renewals):
[`listings-setup.md`](listings-setup.md). Background and contracts:
[`real-listings-plan.md`](real-listings-plan.md).

**Confirmed 2026-12-09:** Christian confirmed that the agency has every
permission it needs to publish ("I have all permissions I need"). The
site-wide switch `realListings.publish` (`src/config/features.ts`) is therefore
on, and the MLS "own CRM" question is closed. Every home still passes the
per-home gates below. When one of them blocks a home, we ask the developer or
the listing agency and record their written answer. We never edit the
supplied facts.

## 1. From reference numbers to a live page

1. **Christian sends reference numbers** (RedSP: `N1234`; MLS Costa: the MLS
   System Ref, e.g. `MLSC9184673`).
2. **Fresh feeds:** `node scripts/listings/sync.mts run --provider redsp` and
   `--provider mlscosta`. A feed that fails validation changes nothing.
3. **Intake check:** `node scripts/listings/publish.mts check REF...`. For each
   reference it gives:
   - the facts and photo count;
   - every gate, and whether publication is allowed now;
   - what to ask, and whom;
   - the next steps.

   It closes with one "Who to contact" list for all references. The report is
   saved privately in `.private/listings/intake/`.
4. **Story:** select the home (`sync.mts select --provider … --ref …`, then
   `run`), classify its photos and write the story (listing-story skill), then
   build the private preview (`preview.mts build`).
5. **Christian reviews the preview** on the local dev server
   (`/en/preview/<provider>-<ref>`, review panel on top).
6. **Approval:**
   `node scripts/listings/sync.mts approve --provider … --ref … --by "Christian Scholte"`.
   It records who approved the facts, and also marks the photo labels and
   story as reviewed. The approval lapses when the supplier changes price or
   facts.
7. **Publish:** `node scripts/listings/publish.mts publish REF... --to live --yes`.
   - It refuses a home that fails any gate.
   - It re-encodes the photos (upright, at most 2400 px, every metadata field
     removed).
   - It writes them and a public-only record to the private Netlify Blobs
     store, then starts **one** production build (15 credits) for all the
     references given.
   - The page appears at `/en|es/properties/<type>-<town>-<ref>` (e.g.
     `villa-ciudad-quesada-n8544`) within a few minutes. The address stays
     fixed for good.
8. **Check the live page** (and the Spanish one).

`demoListings.enabled` was set to `false` with the first real homes
(2026-12-11, owner: "replace the fake listings").

**The home page (overlay `showcase`).** The owner asked for the most expensive
and best-looking homes and photos up front (2026-12-11). Each home's private
overlay can carry a public `showcase` (types in `src/lib/listings/types.ts`),
published with the home and read by `getShowcase()` in
`src/lib/listings/published.ts`:

| Field | Effect |
|---|---|
| `rank` | Order on the home page and in the property list (1 first; also marks the home featured). Homes without a rank follow, highest price first. |
| `hero` | Photo id for the opening slideshow (one per home, up to four homes, in rank order), with a small link to the home. |
| `intro` | `[main, inset]`: the approach band's two photos, named and linked under them (first ranked home that has one). |
| `story` | Chapters (`kind`, `image`, `heading`, `body` in EN/ES) of the one-home preview (first ranked home with two or more). |
| `area` | The photo beside the area selector for the home's area (`src/config/areas.ts` maps towns to areas). |

Use real photographs only (no renders) for `hero`, `intro` and `story`. Text
follows the owner's direction (docs/website-direction.md §7): reuse or tighten
the home's own story passages. A change to `showcase` reaches the site with the
next publication of that home (`publish.mts publish REF … --to live --yes`).
With no showcase at all, the home page falls back cleanly: the illustrated
hero, the real cards, no demo wording.

## 2. Gates (all must pass)

Code: `scripts/listings/lib/review.mts` (`eligibility`) and
`scripts/listings/lib/public.mts` (`liveBlockers`, also run daily).

| Gate | Blocks when | Resolved by |
|---|---|---|
| Active in the feed | missing from the last valid feed | nothing to do: withdrawn (never "sold" without a person) |
| RedSP website restriction | the feed says "no agency websites" | written permission from the developer (via RedSP), recorded as `clearances.website` |
| RedSP mandatory contract | the feed says a contract comes first | the signed contract (via RedSP), recorded as `clearances.contract` |
| MLS new build | a new build in the MLS resale network | never publishable; report it to MLS Costa |
| Energy rating | no letter A–G for consumption **and** emissions (2,382 of 2,929 MLS listings show X/X) | the rating in writing from the developer or listing agency, recorded as `clearances.energy` with both letters |
| Price | none supplied | nothing: not publishable |
| Review flags | contact details in the supplied text; a possible duplicate | `hideSuppliedDescription: true`; a duplicate checked and cleared in `flagsCleared` |
| Story reviewed | photo labels not reviewed | the approval step marks them reviewed |
| Approval | none, or the facts changed since | Christian's review and a new approval |
| Fresh data | the provider data is older than 36 h | `sync.mts run` |

A written clearance goes in the private overlay, with who, what and when:

```json
"clearances": {
  "energy": { "consumption": "E", "emissions": "E", "note": "Certificate e-mailed by <agency>, ref …", "by": "Christian Scholte", "at": "2026-12-12" }
}
```

The published record keeps only the date (and the two letters for energy),
never the note. A feed rating that later becomes usable always wins over the
recorded one.

**Reminder (not blocking), MLS Costa:** before sending a home to a client,
confirm availability, price and the shared commission with the listing agency
(its Agents Ref).

## 3. What is stored where

| Where | What | Who can read it |
|---|---|---|
| `.private/listings/` (Mac, git-ignored) | feeds, supplied data, photos, stories, approvals, intake reports, `publications.jsonl` | only this Mac |
| Netlify Blobs store `listings` | live records `live/<slug>.json`, our photo copies `media/<slug>/…`, withdrawn records, check state, run reports (120 days) | the site's builds and functions; the Mac with the token |
| Netlify Blobs store `listings-preview` | test copies for Deploy Previews | the same |
| `.published/` and `public/listing-media/` (git-ignored) | copied in before each build by `netlify/plugins/published-listings` | the build (photos become public files) |

A published record holds only what the page shows:
- supplied facts, without the feed link, photo source addresses or licence text;
- our story, without the listing agency, notes, private checks, clearance notes
  or omitted photos;
- the photo checksums.

Shape check: `src/lib/listings/record.mts`. Field list:
`scripts/listings/lib/public.mts`. Secrets (feed links, build hook, mail
password) live only in Netlify's Keys and secrets (marked secret, real values
for production only) and the Mac's `.env.local`, never in the store.

## 4. The daily check (unattended)

`netlify/functions/listings-check` runs at 05:00 UTC on the production deploy.
It starts `listings-check-background` (up to 15 minutes) with a one-time
token; any other request to that function does nothing. Logic:
`scripts/listings/lib/daily.mts` (tests: `npm run test:listings`).

**Feeds:**
- Only providers with homes on the site are downloaded.
- A failed, invalid or suspiciously small feed changes nothing for that
  provider. It triggers an "Action needed" e-mail.

**Homes taken off at once** (kept as "withdrawn", never "sold"):
- missing from a valid feed. If it comes back within 30 days with the same
  facts, it returns by itself;
- a new developer restriction or contract requirement;
- an MLS home that turns into a new build;
- the energy rating disappears without a recorded one;
- no price.

**Mass-withdrawal guard:** when more than 30% of one provider's homes (and
more than one) vanish at once, nothing is taken down. A person checks first.

**Supplier changes are shown as supplied:**
- A **price** or **fact** change (rooms, sizes, type, place, pool, rating,
  completion) rebuilds the site the same morning.
- **Fact** changes also mark the home "needs review": re-read the story,
  re-approve and re-publish.
- **Text-only** changes are saved at once. They go live with the next rebuild,
  at the latest after 7 days, with no e-mail.
- **Contact details** appearing in a supplied text hide that text
  automatically.

**Rolling completion dates (added 2026-12-19):** some RedSP off-plan homes give
"months from reservation" (`months_to_deliver`) and a `delivery_date` that
RedSP recalculates every day as today + those months (N8544: 15 months; it
started seven needless builds, 12-19 Dec 2026). Such a date is not a change:
not for the daily check, not for the approval fingerprint. The page shows
"Estimated approximately N months from reservation, subject to developer
confirmation" instead of a date. Other months, a fixed date, a delay, key
ready, off plan or show house still count as completion changes
(`src/lib/listings/delivery.mts`, tests in `scripts/listings/test/`).

**Never changed automatically:** our photos and story.

**Builds:** at most one per run (15 credits each).

**Photos:** deleted 30 days after a home is taken off.

**E-mails** go from the agency mailbox to itself, at most one per run:
- Changes, withdrawals and returns.
- "Action needed": a feed problem, held withdrawals, an unreadable record or a
  failed rebuild.
- A Monday summary ("checks OK").
- A warning when a check has not completed for 30 hours.

From the Mac: `publish.mts check-now --to live --yes` runs the same check, and
`publish.mts status --to live` shows the homes, withdrawals and last runs.

**Test runs (added 2026-12-19):** `check-now` without `--to live` runs
against the local test store (or `--to preview`). It cannot start a
production build (the build starter refuses and the check skips builds off
live), sends no e-mail (`check-now` never does, live included), and cannot
read or write the live store. Its report is headed "TEST RUN … NOT SENT".

## 5. Other commands

```bash
node scripts/listings/publish.mts unpublish N8544 --reason "Sold, confirmed by the developer" --by "Christian Scholte" --to live --yes
```

```bash
node scripts/listings/publish.mts status --to live
```

```bash
node scripts/listings/publish.mts pull --to live
```

- `--to local` (the default) uses a test store in `.private/listings/store-local`.
  `publish.mts pull` then `npm run build && npm run start` shows the result
  locally.
- `--to preview` fills the store that Deploy Previews read.
- `--dry-run` builds a record without writing anything.
- A sold home: `sync.mts confirm-sold` (private catalogue) and `publish.mts
  unpublish` (website).

## 6. When something goes wrong

| Symptom | Meaning | Action |
|---|---|---|
| "Action needed: … feed problem" | the provider's feed failed today; nothing changed | wait a day; if it repeats, check the feed in the provider platform |
| "homes missing from a feed" | many homes vanished at once; nothing was taken down | ask the provider; unpublish the ones really gone |
| "the daily check did not complete" | the check crashed or did not start | Netlify → Logs → Functions → `listings-check-background`; or `check-now` from the Mac |
| production deploy failed: "Published listings: … could not be read" | the build could not read the store; the live site keeps its last deploy | retry the deploy; if it repeats, look at Netlify Blobs status |
| production deploy failed: "photo problem" | a record points at a missing or corrupt photo | `publish` the home again, or `unpublish` it |
| `publish.mts` says the token is missing or rejected | `.env.local` has no token, or it expired | renew the token (setup guide, "Renewing or replacing"; it expires 2027-12-10) |

## 7. Costs

- Production build: 15 credits. Publishing, unpublishing and urgent daily
  changes each cost one build. Text-only changes are batched weekly.
- The daily check runs about a minute of function time: well under 1 credit a
  day.
- Deploy Previews cost no credits.
- Photo traffic counts as bandwidth (20 credits per GB). Pages use the Netlify
  Image CDN sizes, so a full story visit loads a few MB.

## A film of the home (added 2026-12-10)

- Optional overlay field `film: { file, fileEs?, poster, seconds }`: our own
  16:9 MP4 edit (no sound, AI note burnt in), the Spanish-captioned version
  and a poster frame, all beside the photos in `.private/listings/<provider>/images/<REF>/`.
  N8681 is the first (`work/video-test/film-web.swift`, `./film-web out.mp4 [es]`,
  then re-encode at 4 Mbps, about 20 MB each).
- The page never autoplays it. "Watch the film 0:43" sits on the main photo of
  the opening collage (top-left on phones, bottom-left from tablet up) and
  beside "Photos" in the sticky bar. It opens a full-screen player with
  controls and the AI note underneath; at the end "Watch again" and the
  contact action appear under the player, leaving the film's own closing card clear.
- `publish.mts` uploads the MP4s as they are (checked by SHA-256 like the
  photos) and re-encodes the poster; each watched play costs about 20 MB of
  Netlify traffic, nothing loads until the visitor presses play.
- Drone films (added 2026-12-18, N9986 first): `film.kind: "drone"` marks our
  own real footage with its soundtrack (plays with sound, note "Filmed with our
  own drone"), and `film.section: { eyebrow, title ("line 1\nline 2"), lead }`
  shows it in its own section right under the opening with the player inline.
  Publish the code first, then republish the home (the old code would show a
  drone film with the AI note).

## Homes offered as options: one listing (added 2026-12-11)

Owner, 2026-12-11: homes of the same type in one development (e.g. a
ground-floor bungalow with a garden and a top-floor one with a roof solarium,
listed with the same photos) are shown as **one listing that offers the
options side by side**, saying why the photos are shared and when the keys are
expected.

- **Lead:** the cheapest option tells the story. Its overlay has an `options`
  scene (`heading`, `body`, `items: [{ ref, title, text, plan? }]`, the lead
  included). Each option shows its own plan (a classification id of *that*
  listing), price, rooms, sizes, completion and an "Ask about this option"
  WhatsApp message with its reference.
- **Other options:** a minimal overlay with `optionOf: "<lead ref>"` (name,
  summary, classification showing only its own plan, `cover` = that plan,
  `chapters: []`). It has no page, card or sitemap entry, and is hidden while
  the lead is not published.
- The page shows "From" with the lowest price and the references joined
  ("N9884 · N9885"); the card says "From · 2 options". Facts the options do not
  share (terrace, price, energy if different) move into the option cards.
- **Publish them together** (`publish.mts publish N9884 N9885 --to live --yes`);
  an option without its lead is refused. Each reference keeps its own daily
  check: if one is withdrawn, the page shows the other alone.
- The private preview of an option redirects to its lead, with one review
  panel per listing. Approve each reference with `sync.mts approve`.
- **The card shows the opening collage** (owner, 2026-12-11): the lead's
  `hero.image` and the next two `hero.images`, one large and two small, instead
  of a single photo. The card's built area is left off when the options differ.
- **A live home that becomes an option** (N9892 → N9577, N8681 → N8677 on
  11 Dec): its old address redirects permanently (308) to the lead's page
  (`next.config.ts` reads `.published/listings.json` at build time). The lead
  is not always the cheapest: keep the one with the richer story. Its name,
  summary, opening and intro cards must be true for every option; a film or
  plan chapter of one option moves to the lead or into its option card.
  Overlay patch for those two pairs: `_work/2026-12-11/gen/options-pairs.py`
  (re-run it after their generators).

## Area profile per listing (added 2026-12-11)

`areaProfile: "<id>"` in an overlay picks the area chapter's profile
(`src/data/areas/<id>.json`) when the feed's town or neighbourhood name leads
to the wrong one, e.g. Orihuela Costa homes in La Zenia or Villamartín. It
replaces the lookup by name, under the same rule: an unapproved profile shows
only on the local dev server.

## Generic map points and plots that are not land (added 2026-12-11)

- **`locationWithheld: true`** when the feed's map point does not place the
  home. Some MLS agencies give one point to many listings (in the feed of
  7 Dec 2026, one Ciudad Quesada point was shared by 24 listings and one
  Orihuela Costa point by 29). The area chapter then shows the town map, its
  checked places and the listing's own area text, with no home pin and no
  distances; no page text or "why" reason may rest on a distance from that
  point. Note the reason in `privateChecks` and ask the agency for the
  address. Count how many feed listings share a point before trusting it.
- **`withheldFacts: ["plot"]`** hides a plot figure that is not the home's
  own land, such as a penthouse or flat whose terrace or share of the grounds
  the feed gives as its plot (key facts, facts table, option rows and card).
