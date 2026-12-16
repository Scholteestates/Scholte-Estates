# Website direction

Source: *Scholte Estates — Website direction and the next design pass*, decision
record and implementation brief supplied by the user on 25 November 2026.

This file has four parts:

1. **Confirmed requirements.** The user decided these. They are binding.
2. **Recommended storyboard.** This is the brief's first suggested direction for the landing page.
3. **Second pass.** The user's feedback, the lessons from the reference, the revised six-section sequence, the proportions and the **motion plan**. Where it differs from part 2, this part applies.
4. **Property stories.** This is the lasting listing standard. It is recorded now and implemented later.

---

## 1. Confirmed requirements (user decisions)

- **Landing-page flow.** The landing page lacked the flow and varied movement the user liked in the InterNest reference. The design must improve the whole journey through the page, not individual sections.
- **Property presentation is a core strength.** Scholte Estates should present each home as a story:
  - images in a sensible order, each with its own specific caption
  - illustrated information about the surrounding area, restaurants, schools and other useful places
- **Scope of this pass.** Document the long-term property experience now. Implement only on the landing page, including a preview of the property-story approach.
- **Devices and languages.** Desktop is a priority. Mobile needs a deliberately designed version too. English and Spanish stay.
- **Keep working:** search, filters, the language switch, contact links (WhatsApp, email, phone) and the demo labels.
- **Brand.** Keep the plain company name until the logo and business card arrive. Keep the forest green, ivory and restrained champagne/gold direction. Do not make a replacement logo.
- **Stay local.**
  - No public deployment, purchases, DNS changes or AIVENA work.
  - Pushing to the public repository is still an open decision. Do not infer approval to publish demo content from the brief.

### Positioning

> **Understand the home. Discover the life around it.**

The aim is to help buyers make a better-informed decision before a viewing: how the spaces work, what the surroundings offer, and which practical details matter.

This is a direction to build towards. It is not a claim that every current listing already offers it. Copy must not suggest otherwise.

### Diagnosis of the previous version

- The desktop layouts kept repeating one pattern: a centred container, a large heading, broad padding and a three-column row.
- Featured homes and new-builds used the same tall card rows.
- Villa Oliva appeared in the hero and in both listing groups.
- The area panel showed another property exterior, which introduced the area itself very little.

---

## 2. Recommended storyboard (landing page)

Each section answers a different buyer question and uses a distinct composition. Movement comes from a small, coherent set of motions.

| # | Section | Content and movement |
|---|---|---|
| 1 | **Arrive** | **Hero.** Establish the Costa Blanca, the agency and the home-and-area promise. Use a brighter, readable image treatment, a short headline and the working search. Reveal the heading, supporting line and search in a controlled sequence. Add a very slow image pan or a small set of deliberate crossfades. |
| 2 | **Understand** | **Concise introduction.** Explain in two or three sentences what buyers gain. Use an asymmetric image/text layout with a short image reveal. Keep it brief so the page moves on quickly. |
| 3 | **Explore one home** | **Signature property-story preview.** One substantial image with two or three short chapters (*The spaces*, *Life outside*, *The setting*). Desktop: the image stays briefly in view while captions change as the visitor scrolls, with native scrolling. Mobile: a simple vertical sequence. |
| 4 | **Find possibilities** | **Curated homes.** A compact browse section. Use All / New build / Resale tabs, not two near-identical card rows. Each preview has a specific descriptive hook; price, location, rooms and area stay easy to compare. Subtle image movement on hover, and clear carousel feedback. |
| 5 | **Explore the setting** | **Area discovery.** An image-led selector of towns and areas; choosing one changes its image and copy together. Use verified area material when it exists. Label any concept imagery or sample content clearly. |
| 6 | **Understand the process** | **Buying support.** Keep it concise. A restrained line or active-step indicator progresses as the steps come into view. Do not repeat the property section's layout. |
| 7 | **Take the next step** | **Contact.** One clear invitation with working WhatsApp and email links. A deliberate transition into the final green section, with minimal motion. |

**Motion principles**

- One signature sequence, varied supporting reveals and consistent easing.
- Keep native scrolling, readable text and useful controls. Respect reduced motion.
- Keep sticky scenes brief.
- Touch should feel natural, and every core action must work without hover.

### Review criteria for landing-page work

- **Desktop:** check the full page at about 1440 × 900 and at 1920 × 1080. Give composition and motion explicit attention.
- **Mobile:** check about 390 × 844 plus a narrower phone. The sticky story must become a clear, touch-friendly sequence.
- **Live flow:** scroll at normal speed and in reverse. Images, captions and transitions must stay coordinated, readable and smooth. Screenshots alone do not show motion, so demonstrate it live or with a short recording.
- **Function and accessibility:** keyboard navigation, native scrolling, reduced motion, search, carousel and tab controls, the language switch and contact links.
- **Build:** lint, typecheck and production build. Report what changed and what remains.

---

## 3. Second pass (25 Nov 2026): decisions and motion plan

**Status: approved by the user on 25 November 2026** (second-pass landing page, local preview). Later changes to the landing page should preserve this structure, proportions and motion plan unless the user asks otherwise.

### User feedback driving this pass

- **Direction:** closer, but not approved. Refine the proportions, the flow and how deliberate the motion feels.
- **Desktop sections that felt oversized:**
  - the introduction
  - the story image, which hid its caption and facts under the sticky header
  - the featured-homes block, whose parts felt disconnected
  - the area section, which was unbalanced
- **Copy:** development explanations belong in this document, not on the page. Visitor copy should show the approach to buyers.
- **Story preview:** one convincing preview, using real views of the same home. The remaining assets are prepared for later listing pages.

### What we took from the InterNest reference (principles, not assets)

- **Compact sections.** At 900 px high, most sections are about one screen. The heading sits close to its content, with roughly 40–56 px between them.
- **Headings in two weights** (a light line plus an emphasised line) give hierarchy without large sizes. We adapt this using Cormorant Garamond, with an italic gold emphasis.
- **One motion vocabulary throughout:**
  - lines rise out of a mask (about 1.2–1.5 s, ease-out)
  - supporting text fades up 16–24 px (about 1 s) with a small stagger
  - images use a clip-path wipe while the photo settles from a slight zoom
- **Hero slideshow:** a slow zoom of about 6.5 s per slide, with a visible progress tick for each slide.
- **Image scenes:** an interactive image with markers that open short information cards. We adapt this as the story's chapter index, with photos changing with the chapter.
- **A distinct closing scene,** a door that opens as you scroll. Ours is the green contact panel widening to full width.
- **Not adopted:**
  - smooth-scroll hijacking (Lenis); scrolling stays native
  - review sections and other content we cannot support

### Revised page sequence (six sections)

1. **Arrive (hero).** The slideshow, headline and search.
2. **Approach.** A compact band: a short statement, three service links, and two overlapping images of one home.
3. **One home, chapter by chapter (signature).** A sticky scene in which the photos change with the chapters. It ends with a separately labelled neighbourhood scene.
4. **Homes to explore.** The heading, tabs and carousel sit close together as one block.
5. **Areas.** A selector beside an illustrative neighbourhood scene, with an inset map. Copy and example homes change together.
6. **Buying process, then contact.** A quiet timeline, then the green contact panel opening out.

Quiet sections (2, 4 and 6) alternate with the stronger moments (1, 3, 5 and the contact panel).

### Real homes on the home page (11 Dec 2026)

The owner asked to replace the demo homes and lead with "the most expensive
and good looking properties and images". The six sections stay as approved;
their content now comes from the published homes' `showcase`
(docs/listings-publishing.md):

- **Hero:** one real photograph per top home (up to four, in rank order), each
  with a small link naming the home ("Villa · Polop →") on desktop.
- **Approach:** two photos of one home, its name linked underneath.
- **One home, chapter by chapter:** four chapters from the most expensive
  home's own story, with its price and facts.
- **Homes to explore:** ranked homes first, then by price, highest first.
  Render covers carry a "Visualisation" badge.
- **Areas:** a photo of one of our homes in each area, named and linked,
  instead of the illustrative scenes. Areas without homes are left out.

### Proportions

- **Viewports.** Design for 1366 × 768, 1440 × 900 and 1920 × 1080. Each composition must fit below the scrolled header (80 px on desktop) at 768 px high.
- **Spacing and type.**
  - Section padding is about 80–96 px on desktop and 64 px on mobile.
  - Section headings are at most about 3 rem on desktop.
  - Body text stays at 16–18 px.
- **Story.** The sticky stage is `100svh − header − margins`, capped at about 46 rem. The image, caption, chapter index, active text and key facts are all visible together.

### Motion plan

All motion uses one ease-out curve, `cubic-bezier(0.215, 0.61, 0.355, 1)`. Scrolling is always native, with no snapping or hijacking.

| Effect | Purpose | Trigger | Sequence | Settled state | Fast / reverse / stopped |
|---|---|---|---|---|---|
| **Hero entrance** | Orientation; the headline is read first | Page load | Image settles 1.08→1 (2.4 s). Eyebrow at 0.1 s; headline lines rise from a mask at 0.25 s and 0.4 s (1.2 s each); lead at 0.75 s; search at 0.95 s | Everything static and fully legible | Runs once. The search works during the animation. |
| **Hero slideshow** | Atmosphere without competing with the text | Starts after the entrance (first change at 8 s) | 1.6 s crossfade; each slide zooms slowly over 9 s; a progress tick fills per slide | The current slide holds | Pauses when the tab is hidden or the pause button is pressed. With reduced motion, the first image stays still. |
| **Hero background drift** | Depth while leaving the hero | Scroll position (0→1 as the hero leaves) | The image moves 0→6% at a slower rate than the text. The text itself does not move or fade. | Rest position at the top | Follows the scroll position exactly, so it reverses naturally. |
| **Section reveals** | Pace reading; quieter in quiet sections | An element 12% into view, or already passed | Headline lines rise from a mask; text fades up 20 px; staggered 0.08–0.12 s; about 1 s each | Visible, with no transforms left | Plays once and never re-hides on reverse. Anything already above the viewport (fast scroll, jump links, End key) is revealed at once. If scripts fail, nothing is hidden. |
| **Image wipe** | Introduce photographs | As above | Clip from the bottom (1.2 s) while the image scales 1.12→1 (1.6 s) | Full image | As above |
| **Story chapters (signature)** | Show how a home works, room by room, then the setting | Scroll position within the story section (about 55 svh per chapter) | On a chapter change: the photo crossfades (0.8 s) with a 1.04→1 settle; the caption and active text fade up (0.5 s); the index marker moves; the progress bar follows the scroll | The current chapter's photo, caption and text, all aligned | Derived from position, so photo, caption and index always match, including in reverse or after a jump. Index entries are buttons that scroll to their chapter. With reduced motion, changes are instant. |
| **Homes tabs** | Switch sets without leaving the block | Click or arrow keys | Cards fade up 0.5 s, staggered 0.06 s; the tab underline slides | The new set is visible and the counter updated | No scroll movement |
| **Area selector** | Compare places | Click or arrow keys | The scene crossfades (0.7 s); copy and homes fade up (0.45 s); the map pin moves and pulses | The selected area's scene, copy and pin | Not scroll-driven |
| **Process timeline** | Quiet progress cue | Scroll position | The line fills; dots light as they are reached | All dots lit once passed | Follows position, so it reverses naturally. With reduced motion, it is fully drawn. |
| **Contact panel** | A deliberate closing transition | Scroll position | Opens from an inset, rounded card to full width | Full width | Follows position. With reduced motion, it is full width. |

**Fail-safes**

- Reveal styles only apply when the html element has the `motion-ready` class. The motion script sets it.
- If scripts fail or hydration breaks, all content stays visible.
- Reduced motion removes transforms and transitions. Content is never hidden.

## 4. Property stories — the lasting listing standard

Every real listing should eventually offer the following.

- **Immediate overview.** Price, location, size, bedrooms, bathrooms and availability stay easy to find and compare. The story adds understanding around these facts and never replaces them.
- **Guided visual tour.** Images follow a sensible route through the home. Each caption is specific: what the space is, a useful feature, how it connects to another room, or a practical consideration. No interchangeable marketing lines.
- **Life in the spaces.** How the terrace, kitchen, living area, garden and other relevant spaces work. Use the actual property's material. Known limitations are explained in conversation and kept in the private review panel, not on the page (§7).
- **The neighbourhood.** The surrounding streets or area, with images and short context on the setting and day-to-day conveniences. Never imply that a generic regional photo shows the immediate surroundings.
- **Places nearby.** Relevant restaurants, schools, shops, healthcare, beaches, transport and other useful places, with images and factual descriptions. Choose them to show practical life around the home.
- **A useful next step.** Offer a viewing or a conversation based on the buyer's questions, and carry the listing reference through. Key details stay accessible throughout.

### Content and image rules

- **Nearby places.** For every real nearby place, store its name, category, source link and verification date.
- **Distances.** Verify the place's relationship to the property before publishing a distance or travel time, and state the travel mode.
- **Real places.** Use owned or licensed photographs for any identifiable real place.
- **Generated images.** Label them as illustrative. Never present them as evidence of a real restaurant, school or neighbourhood.
- **One home per tour.** Never combine images of different houses into a "tour" of one home. Each demo home has its own five coherent views, clearly presented as a demo.

### Future content model (record now, implement later)

- Ordered **story chapters**, each with a heading, body, image, caption, alt text and language variants.
- An **area profile.**
- **Nearby places**, with image attribution and verification fields: name, category, source link, verified date, distance and travel mode.
- **Practical notes.**
- The existing structured **property facts**.
- English and Spanish content is always paired.

This is a content requirement. It does **not** authorise a new database or admin system yet; Supabase, CRM/feeds and AIVENA integration keep their existing later stages.

**Status (25 Nov 2026, second pass):**

- **Expanded demo assets.** Every demo home now has five fictional views (original, kitchen, bedroom, bathroom, outdoor) and one separately labelled illustrative neighbourhood scene.
  - All views are stored in `src/data/demo-properties.json` with a specific bilingual title and caption.
  - Each home has an ordered `story` and an `areaVerification` record listing what must be verified before a real neighbourhood chapter is published.
- **Extraction.** The 60 images were extracted from *Scholte_Estates_Demo_Properties (2).pdf* using `pdfdetach`/`pdfimages`, rather than the supplied PyMuPDF helper (reviewed; same steps). Each was verified against the embedded SHA-256 manifest, which is kept in the fixture.
- **Landing page.** Only SE-DEMO-006 *Horizonte Azul* is told on the landing page, in four chapters: kitchen, bedroom, outdoor, and the illustrative setting.
- **Listing pages:** all ten stories, including the bathroom chapter, are told in full on the detail pages (§5).
- **Illustrative scenes.** The neighbourhood scenes illustrate atmosphere only. They name no real restaurant or school and claim no proximity. They are always labelled "Illustrative scene".

**Development notes moved off the landing page**

These explanations used to appear on the page and are recorded here instead:

- "This is how we want to present every home."
- "Next in a real listing": each real home continues its story with the neighbourhood and useful places nearby (restaurants, schools, shops, beaches, healthcare), with photographs and verified details.
- From the asset pack, a real neighbourhood chapter will add:
  - **Food and cafés:** name, address, original or licensed photograph, opening information and source date.
  - **Schools and family needs:** verified school details and admissions information, with no unsupported catchment claims.
  - **Daily life and getting around:** shops, transport and outdoor spaces. Measure routes only once an exact property address exists.

## 5. Property detail pages as stories (26 Nov 2026)

Brief: *Scholte Estates Property Stories Asset Pack* (START_HERE_CLAUDE.md). The pack's 60 images are byte-identical to those already in the project and its story text matches the fixture, so no data migration was needed. The old template showed only `images[0]`; the new template renders every image and chapter.

**Reading sequence** (one template for all ten homes, both languages):

| # | Chapter | Composition | Purpose and next action |
|---|---|---|---|
| 1 | Arrival | Cover image (8 cols) beside name, town, one-line title, example price and four key facts; fits under the header at 1366×768 | Orientation; "Begin the tour" link to chapter 2 |
| 2 | Kitchen and dining | Wide 3:2 image left, text right | Daily living |
| 3 | Bedroom | Text bottom-left, 4:3 image right | Rest and outlook |
| 4 | Bathroom | Smaller portrait crop, text right (scale drops on purpose) | Practical detail |
| 5 | Outdoors | Full-bleed image with an overlapping text card inside the same scene | The release: outdoor life |
| 6 | The setting | Forest-green band; illustrative scene with a permanent "Illustrative scene" badge, the chapter text, general area copy where the town matches a landing-page area, and our verification standard | Separates home from area; never implies a real venue or proximity |
| 7 | The facts | Overview, features, full key-details table, demo notice and "Find a similar home" (WhatsApp / email with reference) | The contact action |
| 8 | Gallery | All six images in a grid; native `<dialog>` viewer with counter, captions, arrows, swipe, Escape; each thumbnail is a plain link without JavaScript | Direct inspection |

**Motion.** Images wipe in with the existing mask reveal; text fades up 0.15–0.25 s later. The sticky chapter index (below the header) follows the scroll position every animation frame, so the active chapter is right when scrolling forward, backward, jumping or resting; it never takes over scrolling. Reduced motion and no-JavaScript show everything at rest.

**Truthfulness.** Demo badge, bilingual demo notice, "Example price", "AI-generated demo image" on every image, "Illustrative scene" on every area image, `noindex` on every demo page. Contact copy asks about similar real homes only.

**Homepage.** The story preview (Horizonte Azul: kitchen, bedroom, outdoors, setting) now leads to the full page with "Follow the full story of this home".

---

## Remaining asset needs and follow-up

- **Real photography:**
  - several coherent images per real listing, for the guided tour
  - owned or licensed photos of towns and areas, for area discovery (currently a schematic map plus demo homes)
  - photos of nearby places
- **Verified local information:** restaurants, schools, healthcare, beaches and transport, with source links and verification dates.
- **Logo and business card,** to finalise the colour tokens and header.
- **Next build stages:**
  1. area profiles
  2. nearby-place data (verified)


## 6. Immersive property story (direction of 7 Dec 2026; N8544 design approved by the user 7 Dec 2026)

After reviewing the N10037 preview, the user asked for more visual impact: a
large opening image with a short headline and the price beside it; a story that
alternates wide photographs, close details, paired images and short passages;
forest/ivory/beige backgrounds that change the pace; considered reveals, gentle
transitions and occasional sticky image sequences (natural scrolling, fast on
mobile, reduced motion respected); property-specific writing grounded in the
actual home; accurate image labels and price qualifications; internal review
notes kept in the collapsible private review strip.

Implemented for real listings as `src/components/property/immersive-story.tsx`
(+ `story-sequence.tsx`), driven by `hero` and `scenes` in a listing's overlay
(types in `src/lib/listings/types.ts`). Scene kinds: statement, wide, pair,
details, sequence, figure, plan, area. Wide images drift with CSS scroll-driven
animation only where supported. Demo homes still use `property-story.tsx` (switching them is not
authorised yet). First example: RedSP N8544 (Lo Marabú).

**Refinement after the owner's review (7 Dec 2026).** The page now follows a
visit: arrive → three reasons → outdoors → indoors (one living chapter) →
bedrooms and bathrooms → roof → plan → location → facts. The opening photo has
manual Previous/Next with a true image count and opens one shared full-screen
viewer (`gallery-viewer.tsx`: thumbnails, filters by kind, zoom for plans,
keyboard, swipe, focus and scroll restored); price, key facts, completion and
"View floor plan" sit directly under the photo on every screen size. New scene
kinds: `intro` (statement + reasons) and `spread` (wide image, passage, two
supporting images); figures can show a cropped detail of a plan. Facts are
grouped (property / outdoor space / availability and costs) with a "still to
confirm" list; enquiry buttons add the reference and page link automatically.
Sticky index is short (Overview, Outdoors, Living, Bedrooms, Plan, Location,
Facts) with a persistent "Photos" action.

## 7. Owner's copy and image direction (10 Dec 2026)

From the owner's critical review of the Cabo Roig drafts (RedSP N8681 and N8677,
now the model stories). It applies to every listing on the site and replaces the
public "still to confirm" list in §6 and the show-home and example-plan labels in
`docs/real-listings-plan.md`.

- **The page sells the home; we have the house.** The goal is that a visitor
  contacts Scholte Estates. Nothing on the page makes them feel the home shown is
  not the one for sale, or that a developer or another agency is the better
  contact: no "show home", "example plan", "the developer says", "supplied",
  "provisional", "to be confirmed" or furniture disclaimers. Details are explained
  in conversation; caveats live in the private review panel (`privateChecks`).
- **Inform, don't imagine** (replaces "Spark the dream", owner's full review of
  11 Dec 2026, below): a visitor should understand the home well enough to want
  to see it. Plain, warm, precise sentences about how it works, never imagined
  scenes ("morning coffee in the sun, long evenings outside").
- **Positive, true words:** big, open, bright, light, modern, private, easy,
  included, central, friendly, new, special, extra, smooth, clean, tidy, warm,
  sunny, where the photos and facts support them ("exclusive", "spacious" and
  "cosy" were dropped on 11 Dec: say what makes a room big or private instead).
  Never phrasing that makes a home sound small ("one room for living and dining").
- **Simple numbers:** square metres or nothing; no room dimensions. The key facts
  under the price show a terrace (in place of a plot) only from 10 m²; a
  balcony-size terrace stays in the facts table.
- **Contradicted facts stay off the page:** when the supplier contradicts itself
  (key ready vs a build time, communal vs private pool), the page states neither
  (`withheldFacts`) and the question goes to the developer.
- **Plain, true titles:** lead with the home's real strength; never dress up
  something ordinary (a building, a pool area, back stairs) as special.
- **Images:** the best-looking photo for each role. Open with a collage of the
  best interior photos (`hero.layout: "mosaic"`; villas may lead with their own
  pool or terrace); exterior and development photos come last (at most two for
  an apartment), with the floor plan. Leave out weak, confusing or unattractive
  photos and any photo showing something this home does not have. Same-type
  show-home photos are shown without a label; renders keep one small
  "Visualisation" badge.
- **Floor plans:** cropped to the home, without unit numbers, title blocks or key
  plans (the feed never confirms which unit is offered), with m² only.
- **Straight hyphens** in headings: the derived "Scholte Hyphen" font
  (`scripts/fonts/straight-hyphen.py`) replaces Cormorant Garamond's slanted one.

### Second review (10 Dec 2026, applies to every home)

- **Natural, everyday words.** The positive words above are a palette, not a
  checklist: use one only where it comes naturally. No forced word-play, no
  over-explaining, and no idea or phrase repeated on a page (nor the same
  formula on every page). Rejected examples: "Breakfast outside, right by the
  living room" (sounds small); "Glass doors lead straight from the living room
  to the covered terrace, with more sunny space beyond…" (forced).
- **Not literal.** No captions that state the obvious ("Bathroom with a bath"):
  photo captions stay empty and the text above the photos tells the story. Never
  list fittings in a way that sounds mean ("shower screens included").
- **Bathrooms by convenience:** how many there are and where (one with each
  bedroom, one downstairs for guests), not what is in them.
- **Let visitors furnish it themselves:** with a plain photo, invite them to
  picture their own furniture, a plant or a painting rather than describing it.
- **Confusing figures stay off the page:** two figures that look alike or
  disagree with the plan (a terrace and a built area both 69 m²) are not shown
  side by side; the question goes to `privateChecks`.
- **Floor plans must be easy to read at a glance:** the developer's geometry,
  cleaned (no tile grids, hatching, dimension text or unit codes), with plain
  room names in the page's own language (Manrope on white pills, legible on a
  desktop page). English and Spanish are separate files (`ownImages` `file` and
  `fileEs`); on phones the full-size viewer's zoom shows the detail.
- **The area chapter closes every real listing:** "Life in <town>", two short
  paragraphs that name well-known checked places (restaurants, bars, shopping,
  beaches, walks) so a visitor feels they already know the area. Plain and warm,
  true to the places' own sources, stored as the area profile's `story` and
  approved with its places (see the **area-places** skill). MLS points without a
  stated precision show as "Approx. location".
  The text gives the reason to go and the place cards give the facts: never the
  same description in both, and nothing the listing's own text already says.
  Place names appear on both language pages, so no English words in brackets.

### Third request (10 Dec 2026, applies to every home)

- **Floor areas add up at a glance.** Built area next to a smaller plot reads
  "over three floors"; a built or useful figure that does not fit the plans is
  withheld and asked about privately, never shown side by side with one that
  contradicts it.
- **"Why we chose this home":** three short, true reasons in our own voice,
  signed by Christian, just before the facts and the enquiry. Each gives a new
  angle (value against nearby homes, who the home suits, what it saves you)
  instead of repeating the intro cards, and uses everyday words.
- **Schools on the maps,** including the Norwegian schools in Rojales and
  l'Alfàs del Pi for the towns around them; a reason mentions them where a home
  is near one. Den Norske Skolen Albir (l'Albir, grades 1–10) has no
  OpenStreetMap element yet, so it is named in the text but has no pin.
- **Maps show relief** (self-hosted hillshade), and the Google option opens on
  the satellite photo. Google cannot be the first map a visitor sees without
  their consent.

### Homes offered as options (11 Dec 2026, every development)

- **One listing for one type of home in one development.** When a development
  lists the same home on different floors with the same photos (e.g. N9884
  ground floor with garden, N9885 top floor with roof solarium), the website
  shows one listing with "Choose your floor": each option with its own plan,
  price, sizes and contact button. The text says plainly why the photos are
  the same (same layout and finish inside) and whether the keys are ready or
  when they are expected. Runbook: `docs/listings-publishing.md`.

### Full editorial review (11 Dec 2026, every listing and area text)

The owner's examples were symptoms of a broader problem: every listing is
reviewed from start to finish, including shared and generated text. The full
working standard is private (`.private/review-pack/_work/2026-12-11/rewrite/STANDARD.md`);
its rules:

- **Understand the home first** from its supplied facts, plans and photos:
  layout, strongest features, likely buyers, real limitations. Unresolved facts
  go to `privateChecks`, never onto the page.
- **An informative story in an order that suits the home:** how rooms and
  floors connect, what makes each space useful, what sets it apart. Merge thin
  chapters; homes need not have identical sections. The intro explains the
  layout and its three cards give practical facts (parking, storage, lift…).
- **No** repetitive short captions, forced poetic headings, generic praise,
  imagined lifestyle scenes, instructions to the reader ("slide the doors
  open"), viewing positions ("from the bed, an arched window frames the sea":
  say the bedroom has a sea outlook through its arched window, then something
  useful about its space, storage or bathroom). Never invent details.
- **"Why we chose this home":** only the strongest supported reasons, each
  explaining the feature and its practical value; fewer strong reasons beat
  three weak ones. Doctor and supermarket belong in the area chapter. No
  promises ("your holiday starts as soon as you arrive"), no value claim without
  a proper comparison (at least three recent comparable homes, recorded
  privately), and nothing that implies personal inspections or a selection
  process that did not happen (the shared intro is now "What stood out to us
  about this home").
- **Every visible text counts:** headline, lead, cards, passages, support
  texts, option cards, plan rows, why, facts list, alt text, card name and
  summary (the search and sharing description). EN and ES carry the same facts,
  each written naturally.
- **Area texts** inform rather than instruct: what the town is like and what is
  there, every claim backed by a kept place or its source.
- **Scrolling:** restrained fades and small movements shared by every story;
  photos load about two and a half screens ahead, their frames are sized before
  they load and show a tiny blurred copy until then, so fast scrolling on a slow
  connection never leaves an empty section; reduced motion and failed scripts
  show everything at once.
