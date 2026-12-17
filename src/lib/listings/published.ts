import "server-only";
import { townName } from "@/lib/listings/names";
import { readFileSync } from "node:fs";
import path from "node:path";
import { realListings } from "@/config/features";
import type { Property, PropertyImage, PropertyType, StoryChapter } from "@/lib/properties/types";
import { recordProblems } from "./record.mts";
import type { PublishedListing } from "./types";

/**
 * Real homes on the public site. They are published from a private Netlify
 * Blobs store (scripts/listings/publish.mts), never from Git: before each build
 * the local build plugin (netlify/plugins/published-listings) copies the
 * records to `.published/listings.json` and our photo copies to
 * `public/listing-media/<slug>/`. Both are git-ignored. With
 * `realListings.publish` off, nothing here renders.
 */
export const PUBLISHED_FILE = path.join(process.cwd(), ".published", "listings.json");

let cache: PublishedListing[] | null = null;

/** Every valid published record, including the ones shown only as an option of another listing. */
function getRecords(): PublishedListing[] {
  if (!realListings.publish) return [];
  if (cache) return cache;
  let raw: unknown = null;
  try {
    raw = JSON.parse(readFileSync(PUBLISHED_FILE, "utf8"));
  } catch {
    raw = null; // no published homes fetched for this build
  }
  const list = Array.isArray((raw as { listings?: unknown } | null)?.listings) ? (raw as { listings: unknown[] }).listings : [];
  /** Ranked homes first (overlay.showcase.rank), then featured ones, then the highest price. */
  const rank = (l: PublishedListing) => l.overlay.showcase?.rank ?? (l.overlay.featured ? 1000 : 2000);
  cache = (list.filter((r) => recordProblems(r).length === 0) as PublishedListing[]).sort(
    (a, b) => rank(a) - rank(b) || b.supplied.priceEur - a.supplied.priceEur || b.publishedAt.localeCompare(a.publishedAt),
  );
  return cache;
}

/**
 * The homes with a page of their own. A listing shown as an option of another one
 * (overlay `optionOf`) never has one: it appears on that listing's page, and not at
 * all while that listing is not published.
 */
export const getPublishedListings = (): PublishedListing[] => getRecords().filter((l) => !l.overlay.optionOf);

export const getPublishedListing = (slug: string) => getPublishedListings().find((l) => l.slug === slug);

/** The published listings shown as options on this listing's page (same provider, `optionOf` = its reference). */
export const getListingOptions = (l: PublishedListing) => getRecords().filter((x) => x.overlay.optionOf === l.ref && x.provider === l.provider);

/**
 * The options of a listing that its page actually shows: the ones its `options` scene names
 * that are published. Empty unless at least two (this listing included) are available.
 */
function shownOptions(l: PublishedListing): PublishedListing[] {
  const scene = l.overlay.scenes?.find((s) => s.kind === "options");
  if (!scene || scene.kind !== "options") return [];
  const others = getListingOptions(l);
  const shown = scene.items.flatMap((it) => (it.ref === l.ref ? [l] : others.filter((x) => x.ref === it.ref)));
  return shown.length >= 2 && shown.includes(l) ? shown : [];
}

/** Our re-encoded copy of one of a published home's photos (static file in the deploy). */
export const listingMediaUrl = (slug: string, file: string) => `/listing-media/${slug}/${file}`;

const CARD_TYPES: Record<string, PropertyType> = {
  apartment: "apartment",
  townhouse: "townhouse",
  villa: "villa",
  bungalow: "bungalow",
  plot: "plot",
  penthouse: "penthouse",
  "country-house": "country-house",
};

/** One of a published home's photos (our copy), with its alt text; renders are marked. */
export function listingPhoto(l: PublishedListing, id: number | undefined): PropertyImage | null {
  const img = l.supplied.images.find((i) => i.id === id);
  if (!img) return null;
  const c = l.overlay.classification.photos.find((p) => p.id === img.id);
  return { src: listingMediaUrl(l.slug, img.file), alt: c?.alt ?? l.overlay.name, ...(c?.origin === "render" ? { isRender: true } : {}) };
}

/** A–G energy letter, or undefined when the rating is missing or not a letter. */
const energyLetter = (e: { consumption: string } | undefined) => (e && /^[A-G]$/i.test(e.consumption.trim()) ? e.consumption.trim().toUpperCase() : undefined);

/**
 * The card's status facts for a new build (and every option it is offered with):
 * key ready, or the supplier's completion date while it is still ahead; a show home
 * to visit. Nothing for resales, for a listing whose overlay withholds completion,
 * or where the options do not agree.
 */
function cardStatus(all: PublishedListing[], asOf: string): Property["buildStatus"] {
  if (all.some((x) => x.provider !== "redsp" || x.overlay.withheldFacts?.includes("completion"))) return undefined;
  const d = all.map((x) => x.supplied.delivery);
  const keyReady = d.every((x) => x?.keyReady === true);
  const dates = d.map((x) => (x?.keyReady ? undefined : x?.date && x.date.slice(0, 7) >= asOf.slice(0, 7) ? x.date.slice(0, 7) : undefined));
  const readyBy = !keyReady && dates[0] && dates.every((x) => x === dates[0]) ? `${dates[0]}-01` : undefined;
  const showHouse = d.every((x) => x?.showHouse === true);
  if (!keyReady && !readyBy && !showHouse) return undefined;
  return { ...(keyReady ? { keyReady } : {}), ...(readyBy ? { readyBy } : {}), ...(showHouse ? { showHouse } : {}) };
}

/** A published home as a card in the property list, the home page and the area lists. */
export function toProperty(l: PublishedListing): Property {
  const { supplied: s, overlay: o } = l;
  const cover = listingPhoto(l, o.cover) ?? listingPhoto(l, s.images[0]?.id);
  const areaImage = listingPhoto(l, o.showcase?.area);
  /** A home offered as several options (e.g. ground or top floor): the card shows the lowest price, "From · 2 options". */
  const options = shownOptions(l);
  /** Such a listing shows its opening collage on the card instead of one photo (owner, 2026-12-11): the hero's first three photos. */
  const collage = options.length && o.hero
    ? [o.hero.image, ...(o.hero.images ?? [])]
        .filter((id, i, all) => all.indexOf(id) === i)
        .map((id) => listingPhoto(l, id))
        .filter((p): p is PropertyImage => p !== null)
        .slice(0, 3)
    : [];
  /** One built area on the card only when every option has it (otherwise each option's page row shows its own). */
  const builtShared = options.every((x) => x.supplied.builtM2 === s.builtM2);
  const all = options.length ? options : [l];
  // Same reference date as the page (the last daily check), so card and page agree.
  const buildStatus = cardStatus(all, l.checkedAt);
  const energies = all.map((x) => energyLetter(x.supplied.energy));
  const energy = energies.every((e) => e === energies[0]) ? energies[0] : undefined;
  return {
    slug: l.slug,
    reference: options.length ? options.map((x) => x.ref).join(" · ") : l.ref,
    name: o.name.en,
    localName: o.name,
    // A renovated older building the feed calls a new build (overlay label "Renovated") is not "obra nueva" on the cards and tabs.
    condition: /renovat/i.test(o.conditionLabel?.en ?? "") ? "renovated" : s.condition,
    type: CARD_TYPES[s.type] ?? "other",
    town: townName(s.town),
    priceEur: options.length ? Math.min(...options.map((x) => x.supplied.priceEur)) : s.priceEur,
    priceKind: options.length ? "from" : l.provider === "mlscosta" ? "asking" : "type",
    ...(options.length ? { optionCount: options.length } : {}),
    currency: "EUR",
    bedrooms: s.bedrooms ?? 0,
    bathrooms: s.bathrooms ?? 0,
    builtAreaM2: o.withheldFacts?.includes("built") || !builtShared ? undefined : (s.builtM2 ?? undefined),
    ...(buildStatus ? { buildStatus } : {}),
    ...(energy ? { energy } : {}),
    plotAreaM2: o.withheldFacts?.includes("plot") ? undefined : (s.plotM2 ?? undefined),
    terraceAreaM2: o.withheldFacts?.includes("terrace") ? undefined : (s.terraceM2 ?? undefined),
    pool: s.pool ?? "none",
    seaView: false,
    title: o.summary,
    description: o.summary,
    features: { en: [], es: [] },
    images: collage.length === 3 ? collage : cover ? [cover] : [],
    featured: Boolean(o.featured || o.showcase?.rank),
    ...(o.showcase?.rank ? { rank: o.showcase.rank } : {}),
    ...(areaImage ? { areaImage } : {}),
    isDemo: false,
    available: true,
    status: "available",
  };
}

export const getPublishedProperties = () => getPublishedListings().map(toProperty);

/** A showcase photo with the home it shows (for a caption that links to the home). */
export type ShowcasePhoto = PropertyImage & { home: Property };

/**
 * The home page's real homes and photos (overlay.showcase, in rank order): up to four
 * hero photos, one per home; the approach band's two photos of one home; the one-home
 * preview. Empty when no published home has a showcase.
 */
export function getShowcase(): {
  hero: ShowcasePhoto[];
  intro?: { home: Property; main: PropertyImage; inset: PropertyImage | null };
  story?: { home: Property; chapters: (StoryChapter & { photo: PropertyImage })[] };
} {
  const list = getPublishedListings();
  const hero = list
    .flatMap((l) => {
      const photo = listingPhoto(l, l.overlay.showcase?.hero);
      return photo ? [{ ...photo, home: toProperty(l) }] : [];
    })
    .slice(0, 4);
  const introHome = list.find((l) => l.overlay.showcase?.intro && listingPhoto(l, l.overlay.showcase.intro[0]));
  const intro = introHome && {
    home: toProperty(introHome),
    main: listingPhoto(introHome, introHome.overlay.showcase!.intro![0])!,
    inset: listingPhoto(introHome, introHome.overlay.showcase!.intro![1]),
  };
  const storyHome = list.find((l) => (l.overlay.showcase?.story?.length ?? 0) > 1);
  const chapters = (storyHome?.overlay.showcase?.story ?? []).flatMap((c, i) => {
    const photo = storyHome && listingPhoto(storyHome, c.image);
    return photo ? [{ id: `${storyHome.slug}-${i + 1}`, kind: c.kind, heading: c.heading, body: c.body, image: c.kind, photo }] : [];
  });
  return {
    hero,
    ...(intro ? { intro } : {}),
    ...(storyHome && chapters.length > 1 ? { story: { home: toProperty(storyHome), chapters } } : {}),
  };
}
