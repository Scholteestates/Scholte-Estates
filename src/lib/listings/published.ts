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

export function getPublishedListings(): PublishedListing[] {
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

export const getPublishedListing = (slug: string) => getPublishedListings().find((l) => l.slug === slug);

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

/** A published home as a card in the property list, the home page and the area lists. */
export function toProperty(l: PublishedListing): Property {
  const { supplied: s, overlay: o } = l;
  const cover = listingPhoto(l, o.cover) ?? listingPhoto(l, s.images[0]?.id);
  const areaImage = listingPhoto(l, o.showcase?.area);
  return {
    slug: l.slug,
    reference: l.ref,
    name: o.name.en,
    localName: o.name,
    // A renovated older building the feed calls a new build (overlay label "Renovated") is not "obra nueva" on the cards and tabs.
    condition: /renovat/i.test(o.conditionLabel?.en ?? "") ? "renovated" : s.condition,
    type: CARD_TYPES[s.type] ?? "other",
    town: townName(s.town),
    priceEur: s.priceEur,
    priceKind: l.provider === "mlscosta" ? "asking" : "type",
    currency: "EUR",
    bedrooms: s.bedrooms ?? 0,
    bathrooms: s.bathrooms ?? 0,
    builtAreaM2: o.withheldFacts?.includes("built") ? undefined : (s.builtM2 ?? undefined),
    plotAreaM2: s.plotM2 ?? undefined,
    terraceAreaM2: o.withheldFacts?.includes("terrace") ? undefined : (s.terraceM2 ?? undefined),
    pool: s.pool ?? "none",
    seaView: false,
    title: o.summary,
    description: o.summary,
    features: { en: [], es: [] },
    images: cover ? [cover] : [],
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
