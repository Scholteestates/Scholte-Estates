import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { realListings } from "@/config/features";
import type { Property, PropertyType } from "@/lib/properties/types";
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
  cache = (list.filter((r) => recordProblems(r).length === 0) as PublishedListing[]).sort(
    (a, b) => Number(Boolean(b.overlay.featured)) - Number(Boolean(a.overlay.featured)) || b.publishedAt.localeCompare(a.publishedAt),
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

/** A published home as a card in the property list, the home page and the area lists. */
export function toProperty(l: PublishedListing): Property {
  const { supplied: s, overlay: o } = l;
  const cover = s.images.find((i) => i.id === o.cover) ?? s.images[0];
  const coverAlt = o.classification.photos.find((c) => c.id === cover?.id)?.alt ?? o.name;
  return {
    slug: l.slug,
    reference: l.ref,
    name: o.name.en,
    localName: o.name,
    condition: s.condition,
    type: CARD_TYPES[s.type] ?? "other",
    town: s.town,
    priceEur: s.priceEur,
    priceKind: l.provider === "mlscosta" ? "asking" : "type",
    currency: "EUR",
    bedrooms: s.bedrooms ?? 0,
    bathrooms: s.bathrooms ?? 0,
    builtAreaM2: s.builtM2 ?? undefined,
    plotAreaM2: s.plotM2 ?? undefined,
    terraceAreaM2: s.terraceM2 ?? undefined,
    pool: s.pool ?? "none",
    seaView: false,
    title: o.summary,
    description: o.summary,
    features: { en: [], es: [] },
    images: cover ? [{ src: listingMediaUrl(l.slug, cover.file), alt: coverAlt }] : [],
    featured: Boolean(o.featured),
    isDemo: false,
    available: true,
    status: "available",
  };
}

export const getPublishedProperties = () => getPublishedListings().map(toProperty);
