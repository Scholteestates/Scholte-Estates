/**
 * Shape check for a published listing record, shared by the website build
 * (src/lib/listings/published.ts) and the publishing scripts
 * (scripts/listings/lib/public.mts). No runtime imports: Node runs this file
 * directly in the scripts. A record that fails any check is left off the site.
 */
import type { PublishedListing } from "./types.ts";

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MEDIA_FILE_RE = /^[a-z0-9-]+\.(?:jpg|webp|png|mp4)$/;

export function recordProblems(r: unknown): string[] {
  const p: string[] = [];
  const x = r as Partial<PublishedListing> | null;
  if (!x || typeof x !== "object") return ["not an object"];
  if (x.schema !== 1) p.push("unknown schema");
  if (typeof x.slug !== "string" || !SLUG_RE.test(x.slug) || x.slug.length > 90) p.push("bad slug");
  if (x.provider !== "redsp" && x.provider !== "mlscosta") p.push("bad provider");
  if (typeof x.ref !== "string" || !x.ref) p.push("no reference");
  const s = x.supplied;
  if (!s || typeof s.priceEur !== "number" || !(s.priceEur > 0) || !s.source || typeof s.town !== "string" || !Array.isArray(s.images)) p.push("no supplied facts");
  const o = x.overlay;
  if (!o || !o.name?.en || !o.name?.es || !o.classification || !Array.isArray(o.classification.photos)) p.push("no story");
  if (!Array.isArray(x.media) || x.media.length === 0) p.push("no media");
  else if (x.media.some((m) => !m || typeof m.file !== "string" || !MEDIA_FILE_RE.test(m.file) || typeof m.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(m.sha256))) p.push("bad media entry");
  else if (s && Array.isArray(s.images)) {
    const files = new Set(x.media.map((m) => m.file));
    if (s.images.some((i) => !files.has(i.file) || (i.fileEs !== undefined && !files.has(i.fileEs)))) p.push("a photo without its media file");
    if (o?.film && (!files.has(o.film.file) || !files.has(o.film.poster) || (o.film.fileEs !== undefined && !files.has(o.film.fileEs)))) p.push("a film without its media files");
  }
  return p;
}
