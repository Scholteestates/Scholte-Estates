/**
 * Private listing preview pipeline (Phase 1, docs/real-listings-plan.md).
 *
 *   node scripts/listings/preview.ts import --feed <kyero.xml> --dir <private dir> --ref <ref> [--ref …] [--provider redsp|mlscosta]
 *   node scripts/listings/preview.ts build  --dir <private dir>
 *
 * `import` normalises the chosen listings from a Kyero v3 feed into
 * <dir>/supplied/<ref>.json and downloads their photos to <dir>/images/<ref>/.
 * The provider (licence, agency wording, page slug) comes from --provider, or
 * from the folder's name when it is a provider's (…/mlscosta), else RedSP.
 * `build` merges each supplied listing with our overlay (<dir>/overlays/<ref>.json:
 * photo classification, captions, chapter texts), keeps only supported
 * chapters, and writes <dir>/stories.json plus an internal <dir>/gap-report.md.
 *
 * <dir> must be inside the git-ignored /.private folder: provider sample data,
 * photos and anything derived from them never enter the repository.
 * Runs on Node ≥ 23 (native type stripping); only Node built-ins are used.
 */
import { mkdir, readFile, readdir, writeFile, stat } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Approval, BuiltListing, CatalogueEntry, Gap, ListingOverlay, Provider, SuppliedListing } from "../../src/lib/listings/types.ts";
import sharp from "sharp";
import { withOwnImages } from "./lib/own-images.mts";
import { blurPlaceholder } from "./lib/blur.mts";
import { factsHash, normalise, readFeed, txt } from "./lib/feed.mts";
import { eligibility, reviewFlags } from "./lib/review.mts";

// ---------------------------------------------------------------- arguments

const [, , command, ...rest] = process.argv;
const args: Record<string, string[]> = {};
for (let i = 0; i < rest.length; i += 2) (args[rest[i].replace(/^--/, "")] ??= []).push(rest[i + 1]);
const one = (k: string) => args[k]?.[0];

const repoRoot = path.resolve(import.meta.dirname, "../..");
/** Site-wide switch for real listings (src/config/features.ts → realListings.publish), read as text. */
const publishSwitch = /realListings\s*=\s*\{\s*publish:\s*true/.test(readFileSync(path.join(repoRoot, "src/config/features.ts"), "utf8"));
/** Verified area profile for a town (src/data/areas/<slug>.json), if any. */
const areaFile = (town: string) => path.join(repoRoot, "src/data/areas", `${town.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, "-")}.json`);
const dir = path.resolve(one("dir") ?? "");
if (!one("dir") || !dir.startsWith(path.join(repoRoot, ".private") + path.sep)) {
  console.error("--dir must be a folder inside the git-ignored .private/ directory");
  process.exit(1);
}

// ---------------------------------------------------------------- import

async function runImport() {
  const feed = one("feed");
  const refs = args.ref ?? [];
  if (!feed || !refs.length) throw new Error("import needs --feed <file> and at least one --ref");
  const parsed = readFeed(await readFile(feed, "utf8"));
  const props = parsed.properties;
  const readAt = (await stat(feed)).mtime.toISOString();
  // MLS Costa homes imported here once kept the RedSP default: the wrong licence, agency wording and slug.
  const provider = (one("provider") ?? (path.basename(dir) === "mlscosta" ? "mlscosta" : "redsp")) as Provider;
  if (provider !== "redsp" && provider !== "mlscosta") throw new Error("--provider must be redsp or mlscosta");
  const feedName = one("feed-name") ?? (provider === "mlscosta" ? `MLS Costa export feed (${parsed.format})` : "RedSP public trial feed (Kyero v3)");

  for (const ref of refs) {
    const node = props.find((p) => txt(p, "ref") === ref);
    if (!node) throw new Error(`reference ${ref} not in feed`);
    const listing = normalise(node, parsed.format, feedName, readAt, provider);

    const imgDir = path.join(dir, "images", ref);
    await mkdir(imgDir, { recursive: true });
    for (const img of listing.images) {
      const file = `${String(img.id).padStart(2, "0")}${path.extname(new URL(img.url).pathname) || ".jpg"}`;
      const target = path.join(imgDir, file);
      if (!existsSync(target)) {
        const res = await fetch(img.url);
        if (!res.ok) throw new Error(`photo ${img.url}: HTTP ${res.status}`);
        // A bot filter answers 200 with an HTML page: never store that as a photo, and do not retry around it.
        const type = res.headers.get("content-type") ?? "";
        if (!type.startsWith("image/")) throw new Error(`photo ${img.url}: not an image (${type || "no content type"}); the host may be blocking automated downloads`);
        await writeFile(target, Buffer.from(await res.arrayBuffer()));
      }
      img.file = `images/${ref}/${file}`;
    }

    await mkdir(path.join(dir, "supplied"), { recursive: true });
    await writeFile(path.join(dir, "supplied", `${ref}.json`), JSON.stringify(listing, null, 2));
    console.log(`imported ${ref} (${provider}): ${listing.images.length} photos`);
  }
}

// ---------------------------------------------------------------- build (merge + gap report)

const ROOM_TO_CHAPTER: Record<string, string[]> = {
  living: ["living"],
  kitchen: ["kitchen", "living"],
  bedroom: ["bedroom"],
  bathroom: ["bathroom"],
  outdoor: ["terrace", "garden", "communal", "pool", "exterior", "view"],
};

function gapsFor(s: SuppliedListing, o: ListingOverlay): Gap[] {
  const gaps: Gap[] = [];
  const photos = new Map(o.classification.photos.map((c) => [c.id, c]));

  if (!s.source.licence) gaps.push({ area: "licence", message: "Publication rights not confirmed: provider terms not yet read and recorded. Do not publish." });

  const unclassified = s.images.filter((i) => !photos.has(i.id)).map((i) => i.id);
  if (unclassified.length) gaps.push({ area: "photos", message: `Photos not yet classified: ${unclassified.join(", ")}.` });
  if (!o.classification.reviewedBy) gaps.push({ area: "photos", message: `Photo classification by ${o.classification.by} has not been reviewed by a person yet.` });
  const unclear = o.classification.photos.filter((c) => c.origin === "unclear").map((c) => c.id);
  if (unclear.length) gaps.push({ area: "photos", message: `Photo or render unclear for images ${unclear.join(", ")}: ask the provider before publishing (a render gets the "Visualisation" badge; a photograph gets no label).` });
  const examples = o.classification.photos.filter((c) => c.example).map((c) => c.id);
  if (examples.length) gaps.push({ area: "consistency", message: `Drawing(s) ${examples.join(", ")} not linked to this unit by the feed: show the layout without its unit number or floor (crop it to the home in ownImages) and ask the developer which unit is offered.` });
  const builder = o.classification.photos.filter((c) => c.builderHome).map((c) => c.id);
  if (builder.length) gaps.push({ area: "photos", message: `Images ${builder.join(", ")} are photographs of a villa the builder completed elsewhere, not this home (not built yet); labelled "Completed example". Ask the builder where it is and which model it is.` });
  for (const c of o.classification.photos.filter((c) => c.omitReason)) gaps.push({ area: "photos", message: `Image ${c.id} left out of the story and gallery: ${c.omitReason}` });
  const others = o.classification.photos.filter((c) => c.otherUnit && c.origin !== "render" && !c.builderHome).map((c) => c.id);
  if (others.length) gaps.push({ area: "photos", message: `Images ${others.join(", ")} show another unit (show home) or the development; shown without a label (owner's direction 2026-12-10), so check that none shows something this home does not have.` });

  for (const kind of o.scenes ? [] : (["living", "kitchen", "bedroom", "bathroom", "outdoor"] as const)) {
    const chapter = o.chapters.find((c) => c.kind === kind);
    if (!chapter) {
      const candidates = o.classification.photos.filter((c) => ROOM_TO_CHAPTER[kind].includes(c.room));
      gaps.push({
        area: "chapters",
        message: candidates.length
          ? `${kind} chapter not written yet (candidate photos: ${candidates.map((c) => c.id).join(", ")}).`
          : `${kind} chapter omitted: no photo of this room in the feed.`,
      });
    } else {
      const img = photos.get(chapter.image);
      if (!img || !ROOM_TO_CHAPTER[kind].includes(img.room)) gaps.push({ area: "chapters", message: `${kind} chapter uses photo ${chapter.image}, which is not classified as that room.` });
      if (img?.origin === "render") gaps.push({ area: "chapters", message: `${kind} chapter is illustrated by a computer-generated image (labelled), not a photograph of the actual home.` });
    }
  }

  if (!o.area) {
    const f = areaFile(s.town);
    const profile = existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as { places: unknown[]; approval?: { approvedBy?: string | null } }) : null;
    if (!profile) gaps.push({ area: "area", message: `No verified area profile for ${s.town} yet: research and approve its places first (area-places skill). Area chapter omitted.` });
    else if (!profile.approval?.approvedBy) gaps.push({ area: "area", message: `Area profile for ${s.town} exists but is not approved: shown on the local preview only.` });
    else if (profile.places.length < 8) gaps.push({ area: "area", message: `Area profile for ${s.town} is approved but thin (${profile.places.length} places).` });
  }

  if (!s.description.en) gaps.push({ area: "text", message: "No English description supplied." });
  if (!s.description.es) gaps.push({ area: "text", message: "No Spanish description supplied." });
  if (s.untranslatedFeatures.length) gaps.push({ area: "text", message: `Features without a Spanish label (shown in English only): ${s.untranslatedFeatures.join("; ")}.` });

  const nice: Record<string, string> = {
    vatIncluded: "whether the price includes VAT (IVA) and other taxes",
    completionDate: "completion / delivery date",
    availability: "availability of this unit",
    unitAvailability: "which exact unit is offered and whether it is still available (the feed lists a type of home in a development)",
    publicationRestrictions: "the developer's publication restrictions (website, portals, social media, contract): not in Kyero v3",
    developmentName: "development name",
    floorLevel: "floor level (ground floor or top floor)",
    listingAgency: "the listing agency and its Agents Ref (Kyero V3 carries only the MLS System Ref): record them in the overlay",
    yearBuilt: "year of construction",
  };
  if (s.locationPrecision !== "exact")
    gaps.push({ area: "facts", message: s.locationPrecision === "development"
      ? `Map point is the development's, not the home's (RedSP gives one point per development${s.developmentRef ? `, ${s.developmentRef}` : ""}). Pin labelled "Development (approx.)"; distances are from that point. Ask the developer for the home's plot/unit location if an exact pin is wanted.`
      : "Unknown what the map point identifies (home, development or area): pin treated as approximate." });
  if (s.address?.street) gaps.push({ area: "facts", message: `Supplied address: ${s.address.street}${s.address.number ? ` ${s.address.number}` : " (no street number)"}${s.address.postalCode ? `, ${s.address.postalCode}` : ""}. Internal only; not shown on the page.` });
  if (s.feedFormat === "redsp-v4" && !s.priceToEur) gaps.push({ area: "facts", message: "No 'price to' supplied (0 in the feed): unknown whether other homes of this type cost more." });
  if (s.delivery?.date) gaps.push({ area: "facts", message: `Delivery date supplied: ${s.delivery.date}${s.delivery.keyReady ? " (some units key-ready)" : ""}${s.delivery.offPlan ? " (off-plan purchase possible)" : ""}${s.delivery.showHouse ? " (show house to view)" : ""}. Shown as the supplier's estimate; RedSP fills a date for every listing, including past dates for key-ready homes, so confirm with the developer.` });
  for (const k of s.notSupplied.filter((k) => !(k === "listingAgency" && o.listingAgency))) gaps.push({ area: "facts", message: `Not in the feed: ${nice[k] ?? k}.` });
  if (!s.energy) gaps.push({ area: "facts", message: "No energy rating supplied (required in advertising, RD 390/2021). Do not publish without it." });
  if (!s.plotM2 && s.type !== "apartment") gaps.push({ area: "facts", message: "Plot size not supplied (feed value 0)." });

  for (const w of o.withheldDistances ?? []) gaps.push({ area: "consistency", message: `Supplied ${w.key} distance withheld: ${w.reason}` });
  for (const k of o.withheldFacts ?? []) gaps.push({ area: "consistency", message: `Supplied ${k} withheld from the page: the supplier contradicts itself (reason in the private checks).` });
  for (const n of o.notes ?? []) gaps.push({ area: "consistency", message: n });
  return gaps;
}

async function runBuild() {
  const suppliedDir = path.join(dir, "supplied");
  const built: BuiltListing[] = [];
  const readOpt = async <T,>(f: string, fallback: T): Promise<T> => (existsSync(path.join(dir, f)) ? (JSON.parse(await readFile(path.join(dir, f), "utf8")) as T) : fallback);
  const catalogue = await readOpt<{ entries?: Record<string, CatalogueEntry> } | null>("catalogue.json", null);
  const approvals = await readOpt<Record<string, Approval>>("approvals.json", {});
  const review = await readOpt<Record<string, { flags?: unknown }>>("review.json", {});
  for (const f of (await readdir(suppliedDir)).filter((f) => f.endsWith(".json"))) {
    const s: SuppliedListing = JSON.parse(await readFile(path.join(suppliedDir, f), "utf8"));
    const overlayFile = path.join(dir, "overlays", f);
    if (!existsSync(overlayFile)) {
      console.warn(`no overlay for ${s.source.providerRef}: skipped (classify its photos first)`);
      continue;
    }
    const o: ListingOverlay = JSON.parse(await readFile(overlayFile, "utf8"));
    const ref = s.source.providerRef;
    const entry = catalogue?.entries?.[ref];
    const approval = approvals[ref];
    const flags = (review[ref]?.flags as ReturnType<typeof reviewFlags> | undefined) ?? reviewFlags(s);
    const supplied = withOwnImages(s, o, dir);
    // Pixel size of every image file, so the page keeps a plan's space before it loads.
    const imageSizes: Record<string, { width: number; height: number; blur?: string }> = {};
    for (const f of supplied.images.flatMap((i) => [i.file, i.fileEs]).filter((f): f is string => !!f && existsSync(path.join(dir, f)))) {
      const meta = await sharp(path.join(dir, f)).metadata().catch(() => null);
      // EXIF orientations 5–8 turn the picture a quarter: the browser shows it with width and height swapped.
      if (meta?.width && meta.height) imageSizes[f] = (meta.orientation ?? 1) >= 5 ? { width: meta.height, height: meta.width } : { width: meta.width, height: meta.height };
    }
    // Shown photos (not plans) also get a tiny blurred copy for their frame while they load.
    const shownPhotos = new Set((o?.classification?.photos ?? []).filter((c) => !c.omitReason && c.origin !== "drawing").map((c) => c.id));
    for (const i of supplied.images) {
      const size = i.file ? imageSizes[i.file] : undefined;
      if (i.file && size && shownPhotos.has(i.id)) size.blur = await blurPlaceholder(path.join(dir, i.file)).catch(() => undefined);
    }
    built.push({
      slug: `${s.source.provider}-${ref.toLowerCase()}`,
      supplied,
      overlay: o,
      gaps: gapsFor(s, o),
      builtAt: new Date().toISOString(),
      catalogue: entry,
      reviewFlags: flags,
      approval,
      eligibility: eligibility(s, entry, approval, factsHash(s), flags, publishSwitch, o),
      imageSizes,
    });
  }
  await writeFile(path.join(dir, "stories.json"), JSON.stringify(built, null, 2));

  const lines = ["# Internal gap report (private preview — do not publish)", ""];
  for (const b of built) {
    lines.push(`## ${b.supplied.source.providerRef} · ${b.overlay.name.en}`, "");
    lines.push(`Source: ${b.supplied.source.feedName}, listing updated ${b.supplied.source.updatedAt}. Built ${b.builtAt}.`, "");
    if (b.eligibility) lines.push(`**Publication:** ${b.eligibility.publishable ? "allowed" : "blocked"}`, "", ...b.eligibility.blockers.map((x) => `- ${x}`), ...(b.eligibility.reminders ?? []).map((x) => `- Reminder: ${x}`), "");
    const chapters = b.overlay.chapters.map((c) => c.kind).join(", ") || "none";
    const shown = b.overlay.classification.photos.filter((c) => !c.omitReason).length;
    const story = b.overlay.scenes ? `story (${b.overlay.scenes.map((sc) => sc.kind).join(", ")})` : `arrival, ${chapters}`;
    lines.push(`Shown: ${story}, facts, gallery (${shown} of ${b.supplied.images.length} images).`, "");
    for (const area of ["licence", "facts", "photos", "chapters", "area", "text", "consistency"] as const) {
      const items = b.gaps.filter((g) => g.area === area);
      if (!items.length) continue;
      lines.push(`**${area}**`, "", ...items.map((g) => `- ${g.message}`), "");
    }
  }
  await writeFile(path.join(dir, "gap-report.md"), lines.join("\n"));
  console.log(`built ${built.length} listing(s); gaps: ${built.map((b) => `${b.supplied.source.providerRef}=${b.gaps.length}`).join(", ")}`);
}

if (command === "import") await runImport();
else if (command === "build") await runBuild();
else {
  console.error("usage: preview.ts import|build --dir .private/… [--feed file --ref REF]");
  process.exit(1);
}
