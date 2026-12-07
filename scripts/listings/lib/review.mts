/**
 * Review checks and the publication gate for provider listings.
 *
 * reviewFlags: problems a person must look at before approval. They cover the
 * cases Antonio warned about for MLS Costa (contact details in descriptions,
 * duplicates from different agencies or "pasa llaves" chains, new builds in a
 * resale network) and apply to RedSP too.
 *
 * eligibility: every gate a listing must pass before it may be published. Real
 * listings are never published automatically.
 */
import type { Approval, CatalogueEntry, Eligibility, SuppliedListing } from "../../../src/lib/listings/types.ts";

export interface ReviewFlag {
  kind: "contact-details" | "duplicate" | "new-build-in-resale-network" | "agency-branding" | "data";
  message: string;
}

const PHONE = /(?:\+|00)\s?\d{2}[\s.-]?\d{2,3}[\s.-]?\d{3}[\s.-]?\d{3,4}|\b[6789]\d{2}[\s.-]?\d{3}[\s.-]?\d{3}\b/g;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const URL_RE = /\bhttps?:\/\/\S+|\bwww\.[\w-]+\.\w+/gi;

/** Contact details or web addresses inside supplied text (not allowed on our site). */
export function contactDetails(s: SuppliedListing): string[] {
  const found = new Set<string>();
  for (const lines of Object.values(s.description)) {
    for (const line of lines ?? []) {
      for (const re of [PHONE, EMAIL, URL_RE]) for (const m of line.match(re) ?? []) found.add(m.trim());
    }
  }
  return [...found];
}

const metresBetween = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
};

/** Likely the same home listed twice (two agencies, or an intermediary chain). */
export function possibleDuplicates(s: SuppliedListing, others: SuppliedListing[]): string[] {
  const urls = new Set(s.images.map((i) => i.url));
  const desc = (s.description.en ?? s.description.es ?? []).join(" ").slice(0, 240);
  return others
    .filter((o) => o.source.providerRef !== s.source.providerRef || o.source.provider !== s.source.provider)
    .filter((o) => {
      // Listings of one development (other models or types) share text and the
      // development's map point by design: only an identical photo counts there.
      const sibling = o.source.provider === s.source.provider && s.developmentRef && o.developmentRef === s.developmentRef;
      if (sibling) return o.images.some((i) => urls.has(i.url));
      const sameText = desc.length > 80 && (o.description.en ?? o.description.es ?? []).join(" ").slice(0, 240) === desc;
      const samePhoto = o.images.some((i) => urls.has(i.url));
      const near =
        s.coordinates && o.coordinates && metresBetween(s.coordinates, o.coordinates) < 40 && o.bedrooms === s.bedrooms && Math.abs(o.priceEur - s.priceEur) <= s.priceEur * 0.05;
      return sameText || samePhoto || Boolean(near);
    })
    .map((o) => `${o.source.provider}:${o.source.providerRef}`);
}

export function reviewFlags(s: SuppliedListing, others: SuppliedListing[] = []): ReviewFlag[] {
  const flags: ReviewFlag[] = [];
  const contacts = contactDetails(s);
  if (contacts.length) flags.push({ kind: "contact-details", message: `Contact details or web addresses in the supplied description: ${contacts.join(", ")}. Remove before publishing; report to the provider.` });
  const dups = possibleDuplicates(s, others);
  if (dups.length) flags.push({ kind: "duplicate", message: `Possibly the same home as ${dups.join(", ")} (same photo, text, or location with the same bedrooms and price). Check for a duplicate or an intermediary chain.` });
  if (s.source.provider === "mlscosta" && s.condition === "new-build") flags.push({ kind: "new-build-in-resale-network", message: "New build in MLS Costa, which is for resales only. Do not publish; report to MLS Costa." });
  if (s.source.provider === "mlscosta") flags.push({ kind: "agency-branding", message: "Check photos and text for the listing agency's name or logo (MLS rule). Manual check." });
  if (!s.priceEur) flags.push({ kind: "data", message: "No price supplied." });
  if (!s.images.length) flags.push({ kind: "data", message: "No photos supplied." });
  return flags;
}

/**
 * All gates for publication. `globalSwitch` is the site-wide switch for real
 * listings (off until the agency registration is complete and Christian turns it on).
 */
export function eligibility(
  s: SuppliedListing,
  entry: CatalogueEntry | undefined,
  approval: Approval | undefined,
  currentHash: string,
  flags: ReviewFlag[],
  globalSwitch: boolean,
): Eligibility {
  const b: string[] = [];
  if (!globalSwitch) b.push("Real listings are switched off site-wide (agency registration and Christian's go first).");
  if (!entry || entry.status !== "active") b.push(entry?.status === "withdrawn" ? `Missing from the last valid feed since ${entry.missingSince}: withdrawn from marketing (not marked sold).` : entry?.status === "sold" ? "Marked sold." : "Not in the catalogue.");
  if (!s.source.licence) b.push("No publication licence recorded for this provider.");
  if (s.source.provider === "mlscosta") {
    b.push("MLS Costa: written confirmation that our private catalogue counts as 'own CRM' (instructions §3.2) is not recorded yet.");
    b.push("MLS Costa: availability, price and the commission shared are not yet confirmed with the listing agency (ask using its Agents Ref).");
  } else if (s.restrictions === null || s.restrictions === undefined) {
    b.push(s.marketing === "special"
      ? "SP (Special) reference: developer restrictions apply but this feed format (Kyero v3) does not say which. Switch the feed to REDSP v4 or check the reference in the RedSP platform."
      : "Publication restrictions unknown: Kyero v3 has no restrictions field. Switch the feed to REDSP v4 or check the reference in the RedSP platform.");
  } else {
    if (s.restrictions.website) b.push("The developer does not allow this home on agency websites.");
    if (s.restrictions.mandatoryContract) b.push("A contract with the developer is required before marketing: record it first.");
  }
  if (!s.energy || /^(x|)$/i.test(s.energy.consumption) || /^(x|)$/i.test(s.energy.emissions)) b.push("No usable energy rating supplied (required in property advertising).");
  if (!approval) b.push("Not approved by a person.");
  else if (approval.factsHash !== currentHash) b.push(`Approval of ${approval.approvedAt.slice(0, 10)} lapsed: the supplier changed price or facts since. Review again.`);
  for (const f of flags) if (f.kind !== "agency-branding") b.push(`Review flag: ${f.message}`);
  return { publishable: b.length === 0, blockers: b };
}
