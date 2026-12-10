# Real listings: plan for RedSP and MLS Costa (updated 7 Dec 2026)

Status: **plan only.** Nothing is implemented. It replaces the ten demo homes with
real inventory while keeping the property-story experience
(`docs/website-direction.md` §4–5). Scholte Estates stays separate from AIVENA.
Hosting is Netlify (the user moved to a paid plan on 26 Nov 2026 to switch off the badge); no further purchases or upgrades
without the user's approval.

## 0. Live subscription and private import (7 Dec 2026)

**Status:** RedSP (Zone 1, Plan BASIC AGENCIA, signed 7 Dec 2026) and a paid MLS
Costa account are issued. A private import of the real RedSP feed runs locally;
**nothing is published.** Credentials and feed links live only in the git-ignored
`.env.local`; provider data, photos and our stories only in `.private/listings/`.

### What the RedSP contract says (read 7 Dec 2026)

- The agency may advertise RedSP new-build products to its potential clients (§1).
- No redistribution: feed links must never be shared and other agencies may not
  copy the listings (§4).
- **No modification of published prices or characteristics** (§4): our stories add
  context and labels, never change supplied facts.
- The agency must be legally constituted to intermediate (§4): publication waits
  for the estate-agent registration.
- No framing of or inline links into redsp.es (§7).
- The contract's billing email is misspelled (`…@scholteestate.com`): ask RedSP to correct it.

### Feed format: Kyero v3 (current) vs REDSP v4

| Need | Kyero v3 (what we receive now) | REDSP v4 (spec V4.3) |
| --- | --- | --- |
| Publication restrictions | **None.** SP references (224 of 1,271) are known to be restricted, but not how | Per listing: website, developer contract, national/international portals, social media, international clients only |
| Completion | Only a "Key Ready" feature on some listings | `delivery_date`, `months_to_deliver` (building may start only after a reservation), `key_ready`, `off_plan`, `show_house` |
| Exact-unit availability | No | **No.** A listing is a *type* of home in a development; `price` is the cheapest available unit of that type, `price_to` the most expensive. The exact unit and its availability come from the developer |
| VAT included? | No | No |
| Useful area, terrace, distances | Parsed from feature strings | Dedicated fields |
| Development | No | `development_ref` |

**Done (7 Dec 2026):** the import now reads the **REDSP v4 General Zone 1** feed
(link in `.env.local` as `REDSP_FEED_URL`; the earlier custom feed is kept there as
`REDSP_CUSTOM_FEED_URL` for comparison only).

### What the real v4 feeds contain (checked 7 Dec 2026)

- **General Zone 1:** 1,047 listings, **all N references, no SP**. It is exactly the
  N part of the custom v4 feed (1,271 = 1,047 N + 224 SP), with identical price,
  bedrooms, bathrooms, development, delivery date, coordinates and restrictions.
  The 224 SP references are now "withdrawn" in our catalogue (not marked sold).
- **Restrictions block present on every listing.** The six flags v4 provides:
  `mandatory_contract`, `website`, `national_portals`, `international_portals`,
  `social_networks`, `only_intl_clients` (0 = no restriction, 1 = restricted).
  In General Zone 1: `website` 0 on all; `mandatory_contract` 1 on 23;
  `national_portals` 1 on 25; the other three 0. (In the custom feed the SP
  listings carried most restrictions: 188 of 224 had at least one.)
  The 23 contract listings stay blocked until a developer contract is recorded.
- **Still unknown (not in v4):** commission and collaboration terms per developer;
  photo and render rights beyond the contract; whether "website" covers only our own
  site or also landing pages and ads; which exact unit is available; whether prices
  include VAT; how quickly a sold unit disappears from the feed; whether a `0` means
  "no restriction" or "not filled in" (spec says "no restriction").
- **Coordinates mark the development, not the home.** All 308 developments with more
  than one listing share a single point; addresses are often a street corner with
  "sn" (no number). Our maps label the pin "Development (approx.)" and measure
  distances from that point. An exact pin needs the plot/unit from the developer.
- **Delivery data:** a `delivery_date` is filled for every listing, including past
  dates (back to 2010) for key-ready homes, so the page shows it only while it
  lies ahead ("Expected ‹month year›"; key-ready homes say "Key ready") and the
  date is confirmed with the developer privately. `months_to_deliver` is 0 for 1,101 listings (= not
  given). `key_ready` means some units of that type are ready, "maybe not the price
  advertised" (spec).
- **`price_to` is 0 on every listing:** treated as not supplied. `price` stays a
  "from" price.
- **Floor plans:** a plan may show a specific unit number, but the feed never says
  which unit is available. Plans are cropped to the home with unit numbers,
  letters and title blocks removed (10 Dec 2026), so they show the layout without
  naming a unit until the developer confirms which one is offered.

### Daily import and safety

`node scripts/listings/sync.mts run` (daily) downloads the feed with the private
link, validates it and only then reconciles:

- **Rejected without any change** (logged): download error, empty or non-XML file,
  fewer than 100 listings, under 70% of the last valid count, more than 5% of
  listings without reference/price/photos, duplicate references, or more than 30%
  of active listings disappearing at once (needs a manual `--accept-large-change`).
- After a **valid** feed, a missing reference becomes **withdrawn** (out of active
  marketing), never "sold". It returns automatically if it reappears. "Sold" only
  with `confirm-sold --by --note` by a person.
- Supplier data is refreshed; our stories (overlays) are never overwritten.
- **Manual approval** (`approve --ref --by`) is required, and lapses automatically
  when the supplier changes price or facts.
- Publication gate (all must pass): site-wide switch on (`realListings.publish`),
  active in the feed, restrictions known and allowing our website, no developer
  contract still missing, energy rating present, approved, no open review flags.

Tested with failed, empty, invalid, too-small and partly-dropped feeds.

### Publishing and unattended daily updates (built 2026-12-10)

Christian confirmed on 2026-12-09 that the agency has every permission it needs
to publish; `realListings.publish` is on. Publication, the gates, the daily check
of published homes (Netlify scheduled + background function, e-mail alerts,
watchdog) and every command are described in
[`listings-publishing.md`](listings-publishing.md); the one-time set-up (Netlify
token, build hook, Netlify keys, Google app password; done 2026-12-10) in
[`listings-setup.md`](listings-setup.md). Differences from the earlier proposal:
the daily check watches **published** homes only (the full private catalogue stays
on the Mac with `sync.mts`), the background function is started with a one-time
token kept in the store instead of a shared secret, and text-only supplier changes
are batched into the next rebuild (at most a week) to save credits.

### MLS Costa

- Review checks are ready for when its feed arrives: contact details in
  descriptions, duplicates (same photo, text or location/bedrooms/price), new builds
  in the resale network, agency branding (manual).
- Instructions received 7 Dec 2026; guide and recommendation in
  `docs/mls-costa-feed-setup.md` (Criteria Export, starting filters, "own CRM"
  question for Antonio). **Missing:** the feed URL (the user creates the export).

## 1. Principles

- **The full property story is the target for every listing**, not only selected
  homes. A chapter is shown only when it is supported: a photo of that home for a
  room chapter, verified information for the area chapter. Unsupported chapters are
  omitted (never filled with generic text or another home's photos) and listed in the
  listing's **gap report** so they can be completed later.
- **Supplied vs verified, kept apart** (page labels revised 10 Dec 2026, see
  `docs/website-direction.md` §7).
  - *Supplied*: facts, photos and descriptions of the home. Stated plainly on the
    page without "supplied by" attribution (we have the house); the feed date and
    source stay in the private review panel. Never presented as checked by us.
    The provider's own "nearby" figures are shown as plain distances when they
    are consistent; contradictory ones are withheld (`withheldDistances`). The
    same goes for a fact the supplier contradicts itself on (`withheldFacts`:
    `completion` when the feed says key ready but the description gives a build
    time, `pool` when the feed and the plans disagree): the page says nothing
    about it and the question goes in `privateChecks` until the developer answers.
  - *Verified*: what Scholte Estates checked itself (places, distances, area facts,
    own photos), with the check date ("Places checked ‹date›").
  - Our captions describe only what the photo and facts show.
- **One home per tour.** Renders carry one small "Visualisation" badge. Photos of
  the same type in the same development (show home) are shown without a label, but
  any photo showing something this home does not have (a garden, a private pool, a
  bigger model, another layout) is left out. Floor plans show the layout without a
  unit number. Another house is never presented as this one.
- **No invented facts.** Missing data stays missing ("on request").
- **Provider data is private until licensed.** The RedSP trial feed is used only for
  private compatibility testing (kept outside the repository); none of its properties
  is published.

## 2. Providers

### RedSP (new builds) — public facts checked

- **Pricing** (redsp.info/es/precios, Zone 1 = Castellón, Valencia, Alicante, Murcia,
  Almería; all + VAT): set-up fee €125; €40/month
  billed monthly, €105 per quarter, or €348 per year (€29/month). Includes 1 back-end
  user, 1 zone feed set, 1 custom export XML feed, 12 languages, updates by WhatsApp.
  Extra custom feed €8/month; extra users from €4–5/month. No minimum term is stated.
  The page also says "Free Setup fee on MLS Costa". It does **not** confirm that
  RedSP's own €125 set-up fee is waived for MLS Costa members; treat the €125 as
  payable until RedSP confirms otherwise in writing.
- **Feed format** (trial feed, private test, 16 listings): Kyero v3 XML. See §4.
- **Publication rights:** RedSP sells the feed as data "ready to publish" on an
  agency's website or CRM. Only a privacy and a cookie policy are public, so the
  **subscription terms must be read before anything is published** (see §3).

### MLS Costa (resales) — public facts checked

- Resale sharing network for Costa Blanca, Costa Cálida, Almería and Costa del Sol,
  about 3,000 properties, operated by Fabra Costa SL (Dénia).
- **Free account:** share your own direct listings with other members.
- **Paid account:** "XML feed out for your own website/property portals", listing
  agents' contact details and commission rates, a microsite and a basic CRM.
  **The paid price is not published.**
- Its public disclaimer: shared properties come from third-party agencies; prices
  change without notice; prices exclude taxes and costs; items in photos/renders may
  not be included.
- **Membership and feed access are unconfirmed** until the user supplies them.

## 3. Publication rights: check the provider agreement first

Both providers offer exports explicitly meant for the member's own website, so the
rights may already be granted centrally. Order of checks:

1. **Read the RedSP subscription terms and the MLS Costa (paid) membership terms.**
   Look for: a licence for members to reproduce photos and descriptions on their own
   website; a statement that the provider holds or has obtained those rights from
   developers / listing agencies; conditions (credit, hiding the developer's or listing
   agency's name, exact location/map rules, removal when withdrawn, whether photos may
   be stored or must be loaded from the provider).
2. **If the terms grant it:** no separate permission per developer or agency is
   needed; we follow the stated conditions and record the clause and date.
3. **If the terms are silent or unclear:** ask the provider for one written
   confirmation covering all listings in the feed.
4. **Only if the provider cannot confirm:** ask the individual developer or listing
   agency for each listing.

## 4. Compatibility test: RedSP trial feed (private)

| Need | In the feed | Consequence |
|---|---|---|
| Reference, price, type, town, area, beds, baths, built/plot m² | Yes, all 16 | Maps directly |
| Energy rating (required in adverts, RD 390/2021) | Yes, all 16 (A–C) | Shown on every listing |
| English and Spanish descriptions | Yes, all 16 (+9 languages) | Texts contain literal `&#13;` codes; convert to line breaks |
| Features | English only | Spanish labels needed (translation table) |
| Supplied distances (beach, shops, airport…) | In features | Shown as *supplied*, never as verified |
| Photos | 10–50 per listing (median 23), ~230 KB, hosted on `fotos15.apinmo.com` | Gallery fine; bandwidth to measure |
| Room labels for photos | **No** (only 25 images tagged `floorplan`) | Room chapters need photo classification by us (manual, or AI-assisted with human check) |
| Captions per photo | **No** | We write short captions from what each photo shows |
| Renders vs real photos | **Not marked** | Must be identified during classification |
| VAT included?, completion date, per-unit availability, development name | **No** | Ask RedSP; show "prices exclude taxes" until confirmed |
| Exact coordinates | Yes | Use only as the provider's terms allow |

## 5. One complete real listing first

Before any import, one real listing (licensed, from the actual subscription) is built
by hand as the template: arrival with facts and energy rating; room chapters from that
home's own classified photos; renders/plans labelled; EN/ES description; facts table;
an **area chapter with verified places** (name, category, source link, date verified,
distance and how it was measured; own or licensed photos only); contact action with
the reference. Reviewed with the user, then reused.

## 6. Every listing after that

Same template for all listings. Per listing, the importer produces:
- the supplied data, normalised;
- a **photo classification** step (kitchen/living, bedroom, bathroom, outdoor, render,
  floor plan, development, view) reviewed by a person;
- the chapters that are supported, in order; the rest omitted;
- a **gap report**: missing room photos, unclassified photos, missing Spanish text,
  missing tax/completion info, no verified area chapter yet.
Area chapters are verified per area or development and reused by every listing there.

## 7. Data model changes (`src/lib/properties/types.ts`)

- `source`: `{ provider: "redsp" | "mlscosta" | "own", providerRef, feedDate, licence: { clause, checkedAt, conditions } }`
- `energy`: `{ consumption, emissions }` (required to publish)
- `priceIncludesTax?`, `completionDate?`, `availability?`
- `PropertyImage`: `origin`, `kind` (+ `render`, `floorplan`, `development`, `view`),
  `classifiedBy`, `reviewedAt`, `credit?`
- `suppliedNearby`: provider figures (e.g. beach 17 km), shown as supplied
- `area`: `{ verifiedPlaces: NearbyPlace[] }`, `NearbyPlace = { name, category, sourceUrl, verifiedAt, distanceKm?, travel?: { mode, minutes, method }, photo? }`
- `story`: chapter overlay keyed by provider reference (our captions and photo choices),
  kept separate so feed updates never overwrite it
- `gaps`: generated list of missing chapters/data
- Demos switched off (`demoListings.enabled = false`) when the first real listing goes live.

## 8. Phases

| Phase | Work | Depends on |
|---|---|---|
| 0 | Subscription/membership decision, terms checked for publication rights, real feed access | User; providers |
| 1 | Data model, labels (supplied/verified, render, energy), gap report; tested on the trial feed privately | **Built 26 Nov 2026**; real feed imported privately 7 Dec 2026 (daily sync, approval gate) |
| 2 | One complete real listing with a verified area chapter; user review | Phase 0 |
| 3 | RedSP importer: normalise, validate (energy, licence), classification review, preview deploy | Phases 0–2 |
| 4 | All listings through the same template; area chapters verified area by area | Phase 3 |
| 5 | Scheduled sync and storage (reserved `scholte-estates` Supabase project) | Measured need; approval |
| 6 | MLS Costa (same steps, once membership and feed are confirmed) | User supplies access |

All phases ship through the tested pull-request workflow.

## 9. Blockers and costs

**Blockers**
1. RedSP subscription (decision) and its terms on publication rights.
2. MLS Costa paid membership and feed access: unconfirmed until supplied; paid price unknown.
3. VAT/completion/availability data for new builds (ask RedSP).
4. Your asesor's confirmation that listings may be advertised during registration, and whether the number must appear on listings.

**Costs (none committed)**
- RedSP Zone 1: €348/year + VAT (annual) or €40/month + VAT; €125 set-up + VAT (a waiver for MLS Costa members is not confirmed).
- MLS Costa paid account: price not published.
- Netlify: stays Free (300 credits/month). Real galleries (median 23 photos per listing)
  will use more bandwidth; usage is measured after Phase 3 before any recommendation.
- Supabase: free tier first.
- Time: photo classification and verification of area information.
