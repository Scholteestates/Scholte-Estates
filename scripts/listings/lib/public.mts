/**
 * From a private listing to what the public website may show, and the
 * comparisons the daily check makes against a published listing.
 *
 * Shared by scripts/listings/publish.mts (on the Mac) and the daily check
 * (Netlify function). Supplied facts pass through a whitelist; our story drops
 * every private field by name. Node built-ins only.
 */
import type { ListingOverlay, PublicClearances, PublicOverlay, PublicSupplied, SuppliedListing } from "../../../src/lib/listings/types.ts";
import { SLUG_RE } from "../../../src/lib/listings/record.mts";
import { sameDelivery } from "../../../src/lib/listings/delivery.mts";

/** Overlay fields that never leave the Mac (private review, internal notes, our checks). */
export const PRIVATE_OVERLAY_KEYS = ["listingAgency", "notes", "privateChecks", "flagsCleared", "clearances", "area", "slug", "classification", "withheldDistances", "ownImages"] as const;

/** Supplied facts the page shows; `hideDescription` leaves the supplied text out entirely (e.g. it carries contact details). */
export function toPublicSupplied(s: SuppliedListing, images: { id: number; file: string; fileEs?: string }[], opts: { hideDescription?: boolean } = {}): PublicSupplied {
  return {
    source: { provider: s.source.provider, providerRef: s.source.providerRef, updatedAt: s.source.updatedAt },
    condition: s.condition,
    type: s.type,
    typeSupplied: s.typeSupplied,
    town: s.town,
    province: s.province,
    locationDetail: s.locationDetail,
    coordinates: s.coordinates,
    locationPrecision: s.locationPrecision,
    priceEur: s.priceEur,
    priceToEur: s.priceToEur,
    bedrooms: s.bedrooms,
    bathrooms: s.bathrooms,
    builtM2: s.builtM2,
    usefulM2: s.usefulM2,
    plotM2: s.plotM2,
    terraceM2: s.terraceM2,
    pool: s.pool,
    parkingSpaces: s.parkingSpaces,
    energy: s.energy,
    description: opts.hideDescription ? {} : s.description,
    features: s.features,
    distances: s.distances,
    delivery: s.delivery,
    feedFormat: s.feedFormat,
    images,
  };
}

/** Our story without private fields; only the photos we publish (`keep`), without internal omit notes. */
export function toPublicOverlay(o: ListingOverlay, keep: Set<number>): PublicOverlay {
  const rest: Record<string, unknown> = { ...o };
  for (const k of PRIVATE_OVERLAY_KEYS) delete rest[k];
  if (Array.isArray(rest.galleryOrder)) rest.galleryOrder = (rest.galleryOrder as number[]).filter((id) => keep.has(id));
  return {
    ...(rest as Omit<PublicOverlay, "classification" | "withheldDistances">),
    classification: {
      reviewedBy: o.classification.reviewedBy,
      photos: o.classification.photos.filter((c) => keep.has(c.id)).map((c) => {
        const copy = { ...c };
        delete copy.omitReason;
        return copy;
      }),
    },
    withheldDistances: o.withheldDistances?.map((w) => ({ key: w.key })),
  };
}

export const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Public address: our chosen slug, or "<type>-<town>-<ref>", e.g. "villa-villamartin-mlsc9184673". */
export function publicSlug(s: SuppliedListing, o: Pick<ListingOverlay, "slug">): string {
  const slug = o.slug ?? [s.type === "other" ? slugify(s.typeSupplied) || "home" : s.type, slugify(s.town), slugify(s.source.providerRef)].filter(Boolean).join("-");
  if (!SLUG_RE.test(slug) || slug.length > 90) throw new Error(`unusable public slug "${slug}"`);
  return slug;
}

/** Energy rating usable in advertising: a letter for both consumption and emissions (not "X" or empty). */
export const usableEnergy = (e?: { consumption: string; emissions: string }) => Boolean(e && /^[A-G]$/i.test(e.consumption.trim()) && /^[A-G]$/i.test(e.emissions.trim()));

// ---------------------------------------------------------------- daily comparison

type Field = { key: keyof PublicSupplied; label: string; material: boolean };

/**
 * Supplied facts the daily check compares. "material" changes may contradict
 * our story (rooms, sizes, type, place, rating): the listing stays up with the
 * supplier's new facts and is marked for a person to re-read. Price, text and
 * features update quietly (an alert still says what changed).
 */
export const WATCHED: Field[] = [
  { key: "priceEur", label: "price", material: false },
  { key: "priceToEur", label: "price to", material: false },
  { key: "condition", label: "new build / resale", material: true },
  { key: "type", label: "type", material: true },
  { key: "typeSupplied", label: "type (supplied word)", material: true },
  { key: "town", label: "town", material: true },
  { key: "province", label: "province", material: true },
  { key: "locationDetail", label: "location detail", material: false },
  { key: "coordinates", label: "map point", material: true },
  { key: "locationPrecision", label: "map point precision", material: true },
  { key: "bedrooms", label: "bedrooms", material: true },
  { key: "bathrooms", label: "bathrooms", material: true },
  { key: "builtM2", label: "built area", material: true },
  { key: "usefulM2", label: "useful area", material: true },
  { key: "plotM2", label: "plot", material: true },
  { key: "terraceM2", label: "terrace", material: true },
  { key: "pool", label: "pool", material: true },
  { key: "parkingSpaces", label: "parking spaces", material: true },
  { key: "energy", label: "energy rating", material: true },
  { key: "delivery", label: "completion", material: true },
  { key: "description", label: "supplied description", material: false },
  { key: "features", label: "features", material: false },
  { key: "distances", label: "supplied distances", material: false },
];

const show = (v: unknown) => (v === undefined || v === null ? "—" : typeof v === "object" ? JSON.stringify(v).slice(0, 120) : String(v));
/** Order-insensitive form (feeds reorder features and distances without changing them). */
const canonical = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(canonical).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
    : v && typeof v === "object"
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, canonical(x)]))
      : v;
const same = (a: unknown, b: unknown) => JSON.stringify(canonical(a ?? null)) === JSON.stringify(canonical(b ?? null));

/** Changes that only touch supplied wording (text, features, distances, location wording): batched into the next rebuild. */
export const TEXT_ONLY = new Set(["supplied description", "features", "supplied distances", "location detail"]);

export type FactChange = { label: string; from: string; to: string; material: boolean };

/**
 * What changed between two readings of a home's supplied facts. `at` gives when each was read:
 * with it, a completion date the supplier recalculates every day ("today + N months from
 * reservation", src/lib/listings/delivery.mts) is not a change; without it, every date change is.
 */
export function diffSupplied(before: PublicSupplied, after: PublicSupplied, at: { before?: string; after?: string } = {}): FactChange[] {
  const differs = (f: Field) =>
    f.key === "description"
      ? JSON.stringify(before.description ?? {}) !== JSON.stringify(after.description ?? {})
      : f.key === "delivery"
        ? !sameDelivery(before.delivery, at.before, after.delivery, at.after)
        : !same(before[f.key], after[f.key]);
  return WATCHED.filter(differs).map((f) => ({
    label: f.label,
    from: f.key === "description" ? "(text)" : show(before[f.key]),
    to: f.key === "description" ? "(changed text)" : show(after[f.key]),
    material: f.material,
  }));
}

/** Clearances as kept with a published home: dates and the confirmed rating, no notes or names. */
export function toPublicClearances(c: ListingOverlay["clearances"]): PublicClearances | undefined {
  if (!c) return undefined;
  const out: PublicClearances = {};
  if (c.website) out.website = c.website.at;
  if (c.contract) out.contract = c.contract.at;
  if (c.energy && usableEnergy(c.energy)) out.energy = { consumption: c.energy.consumption.toUpperCase(), emissions: c.energy.emissions.toUpperCase(), at: c.energy.at };
  return Object.keys(out).length ? out : undefined;
}

/** The feed's facts with a confirmed energy rating filled in where the feed has no usable one. */
export function withClearances(s: SuppliedListing, c?: PublicClearances): SuppliedListing {
  if (c?.energy && !usableEnergy(s.energy)) return { ...s, energy: { consumption: c.energy.consumption, emissions: c.energy.emissions } };
  return s;
}

/**
 * Reasons a published listing must come off the site now (the daily check and
 * a re-publication both use this). Missing from the feed is handled separately.
 * Written clearances (website permission, signed contract, confirmed energy
 * rating) are honoured; a new build in the MLS resale network never is.
 */
export function liveBlockers(s: SuppliedListing, c?: PublicClearances): string[] {
  const b: string[] = [];
  if (s.source.provider === "redsp") {
    if (s.restrictions === null || s.restrictions === undefined) b.push("publication restrictions unknown (feed format without restrictions)");
    else {
      if (s.restrictions.website && !c?.website) b.push("the developer does not allow this home on agency websites");
      if (s.restrictions.mandatoryContract && !c?.contract) b.push("the developer requires a contract before marketing");
    }
  }
  if (s.source.provider === "mlscosta" && s.condition === "new-build") b.push("new build in the MLS resale network (not allowed)");
  if (!usableEnergy(withClearances(s, c).energy)) b.push("no usable energy rating in the feed (required in advertising)");
  if (!s.priceEur) b.push("no price in the feed");
  return b;
}

/** Shape check for a stored record (the website build skips anything that fails it). */
export { recordProblems, SLUG_RE, MEDIA_FILE_RE } from "../../../src/lib/listings/record.mts";
