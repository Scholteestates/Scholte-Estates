/**
 * Real-listing data model (Phase 1, docs/real-listings-plan.md §7).
 *
 * Three layers, kept apart so a feed update never overwrites our own work:
 *  1. SuppliedListing  — what the provider's feed says, normalised, never edited.
 *  2. ListingOverlay   — our photo classification, captions and chapter texts.
 *  3. BuiltListing     — the merge of both: supported chapters only, plus a gap
 *                        report for everything still missing (internal only).
 *
 * Provider data stays private until the provider's terms allow publication:
 * sample/trial feeds are only processed into the git-ignored /.private folder.
 * Type-only module (no runtime code) so plain Node scripts can import it.
 */

export type Lang = "en" | "es";
export type Text = Record<Lang, string>;

export type Provider = "redsp" | "mlscosta" | "own";

export interface ListingSource {
  provider: Provider;
  /** Provider's reference shown on its listing, e.g. "N8791". */
  providerRef: string;
  /** Provider's internal id. */
  providerId: string;
  /** Last-change date stated in the feed. */
  updatedAt: string;
  /** When we read the feed. */
  feedReadAt: string;
  /** Name of the feed, e.g. "RedSP public trial feed (Kyero v3)". */
  feedName: string;
  /** Licence check: null until the provider's terms are read and recorded. */
  licence: { clause: string; checkedAt: string; conditions: string[] } | null;
}

export interface SuppliedImage {
  /** Position in the feed (1-based). */
  id: number;
  url: string;
  /** Local file (private preview only), relative to the listing folder. */
  file?: string;
  /** Spanish version of our own image (e.g. a plan with Spanish room names), from overlay `ownImages`. */
  fileEs?: string;
  tags: string[];
}

/** A provider "nearby" figure, e.g. "Beach: 7000 Meters". Never verified by us. */
export interface SuppliedDistance {
  key: string;
  label: Text;
  metres: number;
}

export interface SuppliedListing {
  source: ListingSource;
  condition: "new-build" | "resale";
  type: string;
  /** Provider's own type word, e.g. "Bungalow". */
  typeSupplied: string;
  town: string;
  province: string;
  locationDetail?: string;
  coordinates?: { lat: number; lng: number };
  /**
   * What the coordinates identify. RedSP gives one point per development
   * (every listing of a development shares it), so "development"; "unknown"
   * when the feed format says nothing. Only "exact" may be shown as the home.
   */
  locationPrecision?: "exact" | "development" | "unknown";
  /** Supplied street address (RedSP v4). "sn" = sin número (no street number). */
  address?: { street?: string; number?: string; postalCode?: string };
  priceEur: number;
  bedrooms: number;
  bathrooms: number;
  builtM2?: number;
  usefulM2?: number;
  plotM2?: number;
  terraceM2?: number;
  pool: "private" | "communal" | "none";
  parkingSpaces?: number;
  energy?: { consumption: string; emissions: string };
  /** Description per language, as supplied (paragraphs, entities decoded). */
  description: Partial<Record<Lang, string[]>>;
  /** Features we could translate, plus the raw strings we could not. */
  features: Text[];
  untranslatedFeatures: string[];
  distances: SuppliedDistance[];
  images: SuppliedImage[];
  /** Data the feed does not provide (VAT, completion date, availability…). */
  notSupplied: string[];
  /** Feed format the listing was read from. */
  feedFormat?: "kyero-v3" | "redsp-v3" | "redsp-v4";
  /**
   * RedSP marketing class from the reference prefix: N = general marketing,
   * SP = "Special" developer with publication restrictions.
   */
  marketing?: "general" | "special";
  /**
   * Per-listing publication restrictions (RedSP v4 `<restrictions>`).
   * `null` = not in this feed format (Kyero v3): unknown, so never publishable.
   */
  restrictions?: ListingRestrictions | null;
  /** RedSP v4: "from" price is the cheapest available unit of this type; `priceToEur` the most expensive. */
  priceToEur?: number;
  /** RedSP v4 completion data (absent in Kyero v3). */
  delivery?: { date?: string; monthsAfterReservation?: number; keyReady?: boolean; offPlan?: boolean; showHouse?: boolean };
  developmentRef?: string;
}

export interface ListingRestrictions {
  /** A contract with the developer is required before marketing. */
  mandatoryContract: boolean;
  /** Not allowed on our own website. */
  website: boolean;
  nationalPortals: boolean;
  internationalPortals: boolean;
  socialNetworks: boolean;
  /** Only buyers not resident in Spain. */
  onlyInternationalClients: boolean;
}

/** Our catalogue state per provider reference (private; kept across feed runs). */
export interface CatalogueEntry {
  ref: string;
  provider: Provider;
  /** active = in the last valid feed; withdrawn = missing from a valid feed (not proven sold); sold = confirmed by a person. */
  status: "active" | "withdrawn" | "sold";
  firstSeen: string;
  lastSeen: string;
  missingSince?: string;
  soldConfirmed?: { by: string; at: string; note: string };
  marketing: "general" | "special";
  town: string;
  priceEur: number;
  updatedAt: string;
  /** Hash of the supplier facts we publish; a change suspends approval. */
  factsHash: string;
  history: { at: string; event: string }[];
}

export interface Approval {
  ref: string;
  approvedBy: string;
  approvedAt: string;
  /** factsHash at approval time; approval lapses when the supplier facts change. */
  factsHash: string;
}

/** Why a listing may or may not be published, computed from all gates. */
export interface Eligibility {
  publishable: boolean;
  blockers: string[];
  /** Not blocking: things to do before sending the home to a client. */
  reminders?: string[];
}

export type PhotoRoom =
  | "exterior"
  | "living"
  | "kitchen"
  | "bedroom"
  | "bathroom"
  | "terrace"
  | "garden"
  | "communal"
  /** A private pool, indoors or out. */
  | "pool"
  | "view"
  /** Aerial or wider-area image (not a view from the home). */
  | "context"
  | "floorplan"
  | "other";

/** What an image is: a photograph, a computer-generated render, a drawing (floor plan), or unclear. */
export type PhotoOrigin = "photo" | "render" | "drawing" | "unclear";

export interface PhotoClassification {
  id: number;
  room: PhotoRoom;
  origin: PhotoOrigin;
  /** True when the image shows a show home / another unit of the development. */
  otherUnit?: boolean;
  /**
   * True when the image shows a home the builder completed elsewhere (e.g. a
   * self-build model that is not built yet): never this home.
   */
  builderHome?: boolean;
  /** Set to leave a supplied image out of the story and gallery (tilted, duplicate…); listed in the gap report. */
  omitReason?: string;
  /** True for a drawing (e.g. floor plan) the feed does not link to this exact unit: shown as an example only. */
  example?: boolean;
  alt: Text;
  caption: Text;
  /** Precise subject name for the gallery and viewer ("Upper gallery", "Staircase"); defaults to the room label. */
  label?: Text;
}

export type ChapterKind = "living" | "kitchen" | "bedroom" | "bathroom" | "outdoor";

/** One chapter of the home page's one-home preview: a photo of the home and a short passage. */
export interface ShowcaseChapter {
  /** Chapter name on the home page: "original" is "The home", "neighbourhood" is "The setting". */
  kind: "original" | "kitchen" | "bedroom" | "bathroom" | "outdoor" | "neighbourhood";
  image: number;
  heading: Text;
  body: Text;
}

export interface OverlayChapter {
  kind: ChapterKind;
  /** Photo id from the classification. */
  image: number;
  heading: Text;
  body: Text;
}

export interface VerifiedPlace {
  name: string;
  category: string;
  sourceUrl: string;
  verifiedAt: string;
  verifiedBy: string;
  distanceKm?: number;
  method?: string;
}

export interface ListingOverlay {
  providerRef: string;
  /** Our name and one-line summary, written from the supplied facts. */
  name: Text;
  summary: Text;
  cover: number;
  classification: {
    by: string;
    at: string;
    /** Null until a person has checked every classification. */
    reviewedBy: string | null;
    photos: PhotoClassification[];
  };
  chapters: OverlayChapter[];
  /** Verified area chapter; omitted entirely until places are verified. */
  area?: { heading: Text; body: Text; places: VerifiedPlace[] };
  /** Supplied distances we hold back (e.g. contradicted elsewhere in the feed). */
  withheldDistances?: { key: string; reason: string }[];
  /**
   * The feed's map point does not place this home (e.g. one generic point an agency gives many
   * listings): the area chapter shows the town and its checked places with the listing's own area
   * text, without a home pin or distances. The reason goes in `privateChecks`.
   */
  locationWithheld?: boolean;
  /** Replaces the generic "from price" note when it does not fit (e.g. a self-build package). */
  priceNote?: Text;
  /**
   * Immersive story (2026-12-07 direction): a full-height opening image with a
   * short headline, then a composed sequence of scenes. When present, the
   * preview renders ImmersiveStory instead of the chapter template.
   */
  hero?: {
    image: number;
    headline: Text;
    lead?: Text;
    /** "framed" for small supplied photos that would look soft full-width; "mosaic" opens with a collage of `images`. */
    layout?: "full" | "framed" | "cover" | "editorial" | "mosaic";
    /** Mosaic opening (owner's review 2026-12-10): 3–5 photo ids, the first shown large. */
    images?: number[];
  };
  /** Supplied features (English labels) left off the page, e.g. a feature the photos contradict. */
  omitFeatures?: string[];
  /** Shown instead of the supplied condition in the eyebrow and facts (e.g. "Renovated" for a renovated building the feed calls a new build). */
  conditionLabel?: Text;
  /**
   * Supplied facts kept off the page because the supplier contradicts itself, like contradicted
   * distances (e.g. the feed says key ready while its description gives 11 months from reservation;
   * the feed says communal pool while the plans draw a private pool or none). The reason goes in
   * `privateChecks`. "completion" hides the key-ready or expected-date line; "pool" hides the pool
   * row and every pool feature; "terrace" hides the terrace size (e.g. a terrace figure equal to the
   * built area while the plan draws far less). "built" and "useful" hide a floor area that does not
   * fit the plan (a 189 m² built figure for a 100 m² single-level layout; a useful area that counts
   * one floor of two): the figures left on the page must add up at a glance (owner, 2026-12-10).
   * "plot" hides a plot figure that is not the home's own land (a penthouse or flat whose terrace or
   * share of the grounds the feed gives as its plot).
   */
  withheldFacts?: ("completion" | "pool" | "terrace" | "built" | "useful" | "plot")[];
  /**
   * Floors the built area is spread over, from the plans or the supplied description. Shown beside
   * the built area ("over three floors") so a built area close to or above the plot size makes sense.
   */
  floors?: number;
  /**
   * "Why we chose this home" (owner's request, 2026-12-10): three short reasons this home made our
   * selection, in our own voice, shown before the facts and the enquiry. Only true, checkable
   * reasons (the home, its setting, its value); no figure the page does not support.
   */
  why?: { reasons: { title: Text; text: Text }[] };
  /**
   * Our own versions of supplied images (same subject, e.g. a photo edited or
   * re-cropped by the agency), used in place of the feed file everywhere. The
   * file lives beside the feed photos (images/<ref>/own-NN.jpg). Private.
   */
  ownImages?: { id: number; file: string; /** Spanish version (a plan with Spanish room names). */ fileEs?: string; note: string; by: string; at: string }[];
  /** Private review only (never shown publicly): the listing agency and its own reference (MLS Costa "Agents Ref"). */
  listingAgency?: { name: string; agentRef?: string };
  scenes?: OverlayScene[];
  /** Curated gallery order (photo ids); images not listed follow in feed order. */
  galleryOrder?: number[];
  /** Questions still open for the buyer, shown with the facts (e.g. what the price includes). */
  openQuestions?: Text[];
  /** One plain public note on the particulars, shown with the facts (replaces a public list of open questions). */
  particulars?: Text;
  /** Checks still open with the listing agency: private review panel only, never on the page. */
  privateChecks?: Text[];
  /** Larger gallery thumbnails (four columns) for a home with few, rich photos. */
  galleryLarge?: boolean;
  /**
   * A short film of the home (owner's request 2026-12-10): our own 16:9 edit
   * made with AI video from the home's real photos, no sound. Shown behind a
   * "Watch the film" button in the opening, never autoplayed. Preview: files
   * beside the photos (images/<ref>/film.mp4); published: our copies in
   * /listing-media/<slug>/ (scripts/listings/publish.mts).
   */
  film?: {
    file: string;
    /** Spanish captions. */
    fileEs?: string;
    poster: string;
    seconds: number;
    /** "drone": our own drone footage, real and with sound (owner, 2026-12-18); default "ai" (silent, AI note). */
    kind?: "ai" | "drone";
    /** Its own section right under the opening, with the player inline (owner, 2026-12-18). */
    section?: { eyebrow: Text; title: Text; lead?: Text };
  };
  notes?: string[];
  /** Public web address (slug), fixed at first publication; derived from type, town and reference when absent. */
  slug?: string;
  /** Listed first among the homes on the home page and in the property list. */
  featured?: boolean;
  /**
   * The home page (owner, 2026-12-11: lead with the most expensive and best-looking homes and
   * photos). `rank` orders the homes on the home page and in the property list (1 first; homes
   * without a rank follow, highest price first) and marks the home featured. Photo ids, real
   * photographs only: `hero` for the opening slideshow, `intro` the two photos of the approach band
   * (main, inset), `area` the picture beside the area selector, `story` the chapters of the
   * one-home preview (the first ranked home with a story is shown).
   */
  showcase?: {
    rank?: number;
    hero?: number;
    intro?: [number, number];
    area?: number;
    story?: ShowcaseChapter[];
  };
  /**
   * Review flags a person has checked and cleared, with how (e.g. "not a
   * duplicate: other unit of the same development"). A new build in the MLS
   * resale network can never be cleared.
   */
  flagsCleared?: { kind: string; note: string; by: string; at: string }[];
  /** Leave the supplied description off the page (e.g. it carries another agency's contact details). */
  hideSuppliedDescription?: boolean;
  /**
   * Shown on another listing's page as one of its options (owner, 2026-12-11: units of one home
   * type in the same development appear as one listing with a choice). The reference of that
   * listing, whose `options` scene names this one. Such a listing has no page, card or sitemap
   * entry of its own, and is not shown at all while that listing is not published.
   */
  optionOf?: string;
  /**
   * The area profile (`src/data/areas/<id>.json`) for this listing's area chapter, when its neighbourhood or
   * town name does not lead to the right one (e.g. an Orihuela Costa home in La Zenia or Villamartín). It
   * replaces the lookup by name; like any profile, an unapproved one shows only on the local dev server.
   */
  areaProfile?: string;
  /**
   * Feed blockers resolved in writing with the developer or the listing agency
   * (docs/listings-publishing.md, "Who to contact"). Recorded by a person from
   * a written answer; never inferred. A new build in the MLS resale network
   * cannot be cleared.
   */
  clearances?: {
    /** Written permission to show the home on our website although the feed restricts it. */
    website?: Clearance;
    /** The developer's collaboration contract is signed (RedSP "mandatory contract"). */
    contract?: Clearance;
    /** Energy rating confirmed by the developer or listing agency when the feed has none. */
    energy?: Clearance & { consumption: string; emissions: string };
  };
}

/** Who confirmed what in writing, and when. */
export interface Clearance {
  note: string;
  by: string;
  at: string;
}

/** Clearances as kept with a published home: dates only, no notes. */
export interface PublicClearances {
  website?: string;
  contract?: string;
  energy?: { consumption: string; emissions: string; at: string };
}

/** Background of a scene: our ivory, the darker forest green or the logo beige. */
export type SceneTone = "ivory" | "forest" | "beige";

type SceneBase = {
  id?: string;
  tone: SceneTone;
  /** Small eyebrow above the heading. */
  label?: Text;
  /** Name in the sticky chapter index; scenes without it are not listed. */
  nav?: Text;
};

/** Part of an image, as fractions of its width and height (e.g. one drawing on a plan sheet). */
export type ImageCrop = { x: number; y: number; w: number; h: number };

/** One composed block of the immersive story. Images are photo ids from the classification. */
export type OverlayScene =
  /** Opening statement with a few short reasons to explore. */
  | (SceneBase & { kind: "intro"; heading: Text; body: Text; note?: Text; reasons: { title: Text; text: Text }[] })
  /** One room explained: a wide orientation image, a passage, then two supporting images. */
  | (SceneBase & { kind: "spread"; image: number; heading: Text; body: Text; note?: Text; supports: { image: number; text: Text }[]; planLink?: boolean })
  /** A short statement in large type. "{img}" in the text places a small inline photo (image). */
  | (SceneBase & { kind: "statement"; text: Text; note?: Text; image?: number })
  /** Magazine spread: one photo across the full width and most of the screen height, a short passage over it and an optional smaller inset photo. */
  | (SceneBase & { kind: "bleed"; image: number; heading: Text; body?: Text; align?: "left" | "right"; inset?: number })
  /** Several photos floating at different sizes around a large heading. */
  | (SceneBase & { kind: "collage"; heading: Text; body?: Text; images: number[] })
  /** Close-ups cropped from the supplied photos (tiles, iron, stone), each with a short line. The full photo opens in the viewer. */
  | (SceneBase & { kind: "materials"; heading: Text; body?: Text; note?: Text; items: { image: number; crop: ImageCrop; text: Text }[] })
  /** One full-width image with an optional short passage beside or over it. */
  | (SceneBase & { kind: "wide"; image: number; heading?: Text; body?: Text; textSide?: "left" | "right" })
  /** Two images of different sizes with a short passage. */
  | (SceneBase & { kind: "pair"; images: [number, number]; heading?: Text; body?: Text })
  /** A row of close details, each with its own short line. */
  | (SceneBase & { kind: "details"; heading?: Text; body?: Text; items: { image: number; title?: Text; text: Text }[] })
  /** One photograph at its natural proportions with the text beside it on a plain field, and an optional second view under the text. */
  | (SceneBase & { kind: "feature"; image: number; heading: Text; body: Text; note?: Text; second?: number; side?: "left" | "right" })
  /** Sticky image sequence: the image changes as short passages scroll past. */
  | (SceneBase & { kind: "sequence"; heading?: Text; steps: { image: number; heading: Text; body: Text }[] })
  /** One large figure (e.g. a terrace area) with a short passage and an optional image. */
  | (SceneBase & { kind: "figure"; value: string; unit: Text; heading: Text; body: Text; image?: number; imageCrop?: ImageCrop; imageCaption?: Text; planLink?: boolean })
  /** A floor plan with its measurements (example plans stay labelled). */
  | (SceneBase & { kind: "plan"; image: number; heading: Text; body: Text; rows: { label: Text; value: string }[]; note?: Text })
  /**
   * One home type offered as several listings of the same development (e.g. ground floor with a
   * garden or top floor with a solarium), shown side by side. Each item is a listing reference:
   * this listing, or one whose overlay has `optionOf` set to this listing. Price, rooms, sizes and
   * completion come from each listing's own supplied facts; `plan` is a photo id of that listing
   * (its own floor plan). Items whose listing is not available are left out; with fewer than two
   * the scene is left out and the page shows this listing alone.
   */
  | (SceneBase & { kind: "options"; heading: Text; body: Text; items: { ref: string; title: Text; text: Text; plan?: number }[] })
  /** Where the verified area map goes; optional own heading and text replace the area profile's story. */
  | (SceneBase & { kind: "area"; heading?: Text; story?: { en: string[]; es: string[] } });

export interface Gap {
  area: "photos" | "chapters" | "facts" | "text" | "area" | "licence" | "consistency";
  message: string;
}

export interface BuiltListing {
  slug: string;
  supplied: SuppliedListing;
  overlay: ListingOverlay;
  gaps: Gap[];
  builtAt: string;
  /** Catalogue state, review flags and the publication gate (private review only). */
  catalogue?: CatalogueEntry;
  reviewFlags?: { kind: string; message: string }[];
  approval?: Approval;
  eligibility?: Eligibility;
  /**
   * Pixel size of each image file (preview build), so plans keep their space before they load, and
   * for shown photos a tiny blurred copy (data URL) that the page shows until the photo has loaded.
   */
  imageSizes?: Record<string, { width: number; height: number; blur?: string }>;
}

// ---------------------------------------------------------------- published listings

/**
 * Supplied facts a public page may show: a whitelist. Never the address,
 * provider ids, licence text, feed names or provider photo links.
 */
export type PublicSupplied = Pick<
  SuppliedListing,
  | "condition"
  | "type"
  | "typeSupplied"
  | "town"
  | "province"
  | "locationDetail"
  | "coordinates"
  | "locationPrecision"
  | "priceEur"
  | "priceToEur"
  | "bedrooms"
  | "bathrooms"
  | "builtM2"
  | "usefulM2"
  | "plotM2"
  | "terraceM2"
  | "pool"
  | "parkingSpaces"
  | "energy"
  | "description"
  | "features"
  | "distances"
  | "delivery"
  | "feedFormat"
> & {
  source: Pick<ListingSource, "provider" | "providerRef" | "updatedAt">;
  /** Our published copies only (see PublishedMedia); `fileEs` is the Spanish version of our own image. */
  images: { id: number; file: string; fileEs?: string }[];
};

/**
 * Our story as published: every private field removed by name
 * (scripts/listings/lib/public.mts PRIVATE_OVERLAY_KEYS: listing agency, notes,
 * private checks, cleared-flag notes, slug, internal classifier names, omitted
 * photos, the reasons for withheld distances and our own image versions, which
 * are published as ordinary photos). Keep both lists in step.
 */
export type PublicOverlay = Omit<ListingOverlay, "listingAgency" | "notes" | "privateChecks" | "flagsCleared" | "clearances" | "area" | "slug" | "classification" | "withheldDistances" | "ownImages"> & {
  classification: { reviewedBy: string | null; photos: PhotoClassification[] };
  withheldDistances?: { key: string }[];
};

/** One published photo: our re-encoded copy (metadata stripped), served from /listing-media/<slug>/<file>. */
export interface PublishedMedia {
  /** Photo id from the feed, as used by the overlay. */
  id: number;
  file: string;
  width: number;
  height: number;
  bytes: number;
  sha256: string;
  /** Tiny blurred copy (WebP data URL, a few hundred bytes) shown until the photo has loaded. */
  blur?: string;
}

/**
 * A home on the public website. Stored privately on Netlify (Blobs, never in
 * Git) by `scripts/listings/publish.mts` after approval, read by every build
 * (`scripts/listings/fetch-published.mjs`) and kept current by the daily check.
 */
export interface PublishedListing {
  schema: 1;
  slug: string;
  provider: Provider;
  ref: string;
  publishedAt: string;
  approvedBy: string;
  approvedAt: string;
  /** Supplier facts hash at approval (scripts/listings/lib/feed.mts factsHash). */
  approvedFactsHash: string;
  /** Last change to this record: publication, re-publication or a daily supplier update. */
  updatedAt: string;
  /** Last daily check that found the listing in a valid feed and still allowed. */
  checkedAt: string;
  /** Supplier facts changed after approval (applied as supplied): a person re-reads the story. */
  needsReview?: { since: string; changes: string[] };
  /** Feed blockers resolved in writing (dates only); the daily check honours them. */
  clearances?: PublicClearances;
  supplied: PublicSupplied;
  overlay: PublicOverlay;
  media: PublishedMedia[];
}
