/**
 * Real homes on scholteestates.com: intake, publication and the daily check.
 * Runbook: docs/listings-publishing.md · one-time setup: docs/listings-setup.md
 *
 *   node scripts/listings/publish.mts check REF...                    intake: every gate, what is missing, whom to contact
 *   node scripts/listings/publish.mts publish REF... --to live --yes   publish approved homes, then one production build
 *   node scripts/listings/publish.mts unpublish REF|SLUG... --reason "…" --by "…" --to live --yes
 *   node scripts/listings/publish.mts status [--to live]               what is on the site, what was taken off, last checks
 *   node scripts/listings/publish.mts check-now [--to live]            run the daily check now (same code as on Netlify)
 *   node scripts/listings/publish.mts pull [--to live]                 copy published homes into this checkout for a local build
 *
 * --to local   (default) a test store in .private/listings/store-local
 * --to preview the store Deploy Previews read ("listings-preview")
 * --to live    the website's store ("listings"); changes need --yes
 * preview/live use NETLIFY_AUTH_TOKEN and NETLIFY_SITE_ID from .env.local.
 * Options: --dry-run (publish: build the record, write nothing), --no-build.
 *
 * Feed links, tokens and passwords are never printed. Published records hold
 * only what the public page shows (scripts/listings/lib/public.mts).
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { appendFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import sharp from "sharp";
import type { Approval, CatalogueEntry, ListingOverlay, PublicOverlay, PublishedListing, PublishedMedia, SuppliedListing } from "../../src/lib/listings/types.ts";
import { buildStarterFor, reportBanner } from "./lib/safeguards.mts";
import { factsHash, normalise, readFeed } from "./lib/feed.mts";
import { eligibility, reviewFlags, type ReviewFlag } from "./lib/review.mts";
import { withOwnImages } from "./lib/own-images.mts";
import { blurPlaceholder } from "./lib/blur.mts";
import { liveBlockers, publicSlug, recordProblems, toPublicClearances, toPublicOverlay, toPublicSupplied, usableEnergy, withClearances } from "./lib/public.mts";
import { FsStore, STORE_NAME, keys, type Channel, type ListingStore, type WithdrawnEntry } from "./lib/store.mts";
import { PROVIDER_NAME, readPublished, readState, runDailyCheck } from "./lib/daily.mts";
import { reportMail } from "./lib/alerts.mts";

type Provider = "redsp" | "mlscosta";
const PROVIDERS: Provider[] = ["redsp", "mlscosta"];
const repoRoot = path.resolve(import.meta.dirname, "../..");
// LISTINGS_PRIVATE_DIR: a copy of the private data for tests (never needed in normal use).
const privateDir = process.env.LISTINGS_PRIVATE_DIR ? path.resolve(process.env.LISTINGS_PRIVATE_DIR) : path.join(repoRoot, ".private", "listings");
const now = () => new Date().toISOString();

// ---------------------------------------------------------------- arguments

const argv = process.argv.slice(2);
const command = argv[0];
const flags = new Map<string, string | true>();
const positional: string[] = [];
for (let i = 1; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith("--")) positional.push(a);
  else if (["to", "reason", "by"].includes(a.slice(2)) && argv[i + 1] !== undefined) flags.set(a.slice(2), argv[++i]);
  else flags.set(a.slice(2), true);
}
const opt = (k: string) => (typeof flags.get(k) === "string" ? (flags.get(k) as string) : undefined);
const target = (opt("to") ?? "local") as "local" | Channel;
if (!["local", "preview", "live"].includes(target)) throw new Error("--to must be local, preview or live");

function envValue(key: string): string | undefined {
  if (process.env[key]) return process.env[key];
  const f = path.join(repoRoot, ".env.local");
  if (!existsSync(f)) return undefined;
  for (const line of readFileSync(f, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && m[1] === key) return m[2].replace(/^["']|["']$/g, "");
  }
  return undefined;
}

// ---------------------------------------------------------------- store, feeds, builds

async function openStore(): Promise<{ store: ListingStore; channel: Channel; label: string }> {
  if (target === "local") return { store: new FsStore(path.join(privateDir, "store-local")), channel: "preview", label: "local test store" };
  const token = envValue("NETLIFY_AUTH_TOKEN");
  const siteID = envValue("NETLIFY_SITE_ID");
  if (!token || !siteID) throw new Error("NETLIFY_AUTH_TOKEN and NETLIFY_SITE_ID must be in .env.local (docs/listings-setup.md, step 1)");
  const { getStore } = await import("@netlify/blobs");
  return { store: getStore({ name: STORE_NAME[target], siteID, token }) as unknown as ListingStore, channel: target, label: `Netlify store "${STORE_NAME[target]}"` };
}

/** Downloads a provider's feed; errors never contain the link. */
async function fetchFeed(provider: string): Promise<string> {
  const key = provider === "redsp" ? "REDSP_FEED_URL" : provider === "mlscosta" ? "MLSCOSTA_FEED_URL" : "";
  if (!key) throw new Error(`no feed for ${provider}`);
  const url = envValue(key);
  if (!url) throw new Error(`${key} is not set`);
  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(180_000) });
  } catch (e) {
    throw new Error(`download failed (${(e as { cause?: { code?: string } }).cause?.code ?? (e as Error).name})`);
  }
  if (!res.ok) throw new Error(`download failed (HTTP ${res.status})`);
  return res.text();
}

/** One production build: the build hook when set, else the Netlify API (same token as the store). */
async function triggerBuild(reason: string) {
  const hook = envValue("LISTINGS_BUILD_HOOK");
  const res = hook
    ? await fetch(`${hook}?trigger_title=${encodeURIComponent(reason)}`, { method: "POST" })
    : await fetch(`https://api.netlify.com/api/v1/sites/${envValue("NETLIFY_SITE_ID")}/builds`, { method: "POST", headers: { Authorization: `Bearer ${envValue("NETLIFY_AUTH_TOKEN")}` } });
  if (!res.ok) throw new Error(`Netlify did not start the build (HTTP ${res.status})`);
  console.log(`production build started: ${reason} (about 2–4 minutes; 15 credits)`);
}

const requireYes = () => {
  if (target === "live" && !flags.has("yes") && !flags.has("dry-run")) throw new Error("changes to the live website need --yes");
};

// ---------------------------------------------------------------- private data

const readJson = <T,>(f: string, fallback: T): T => (existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as T) : fallback);
const providerOf = (ref: string) => PROVIDERS.find((p) => existsSync(path.join(privateDir, p, "supplied", `${ref}.json`)));

function latestFeed(provider: Provider) {
  const dir = path.join(privateDir, provider, "feeds");
  if (!existsSync(dir)) return null;
  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".xml"))
    .map((f) => {
      // Feed files are named with their download time (e.g. redsp-v4-20261207T203751Z.xml).
      const m = f.match(/(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z/);
      return { f: path.join(dir, f), t: m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : statSync(path.join(dir, f)).mtimeMs };
    })
    .sort((a, b) => b.t - a.t);
  return files[0] ?? null;
}

// ---------------------------------------------------------------- check (intake)

async function runCheck(refs: string[]) {
  if (!refs.length) throw new Error("usage: publish.mts check REF...");
  const feeds = new Map<Provider, { at: string; format: SuppliedListing["feedFormat"]; byRef: Map<string, SuppliedListing>; all: SuppliedListing[] }>();
  for (const p of PROVIDERS) {
    const latest = latestFeed(p);
    if (!latest) continue;
    const feed = readFeed(await readFile(latest.f, "utf8"));
    if (!feed.format) continue;
    const at = new Date(latest.t).toISOString();
    const all = feed.properties.map((n) => normalise(n, feed.format!, `${PROVIDER_NAME[p]} feed (${feed.format})`, at, p));
    feeds.set(p, { at, format: feed.format, byRef: new Map(all.map((s) => [s.source.providerRef.toUpperCase(), s])), all });
  }
  const out: string[] = [`# Intake check, ${now().slice(0, 16).replace("T", " ")} UTC`, ""];
  for (const p of PROVIDERS) {
    const f = feeds.get(p);
    const ageH = f ? Math.round((Date.now() - Date.parse(f.at)) / 36e5) : null;
    out.push(`- ${PROVIDER_NAME[p]} feed: ${f ? `${f.all.length} listings, downloaded ${f.at.slice(0, 16).replace("T", " ")} UTC (${ageH} h ago)${ageH! > 24 ? " — run `node scripts/listings/sync.mts run --provider " + p + "` for today's data" : ""}` : "none downloaded yet"}`);
  }
  out.push("");
  const contactsAll: string[] = [];
  for (const raw of refs) {
    const ref = raw.trim().toUpperCase();
    const p = PROVIDERS.find((x) => feeds.get(x)?.byRef.has(ref));
    if (!p) {
      out.push(`## ${ref}`, "", `Not in the latest RedSP or MLS Costa feed. Check the reference (RedSP: N1234; MLS Costa: the MLS System Ref), or the home was withdrawn.`, "");
      continue;
    }
    const f = feeds.get(p)!;
    const s = f.byRef.get(ref)!;
    const base = path.join(privateDir, p);
    const entry = readJson<{ entries: Record<string, CatalogueEntry> }>(path.join(base, "catalogue.json"), { entries: {} }).entries[ref];
    const approval = readJson<Record<string, Approval>>(path.join(base, "approvals.json"), {})[ref];
    const overlay = readJson<ListingOverlay | null>(path.join(base, "overlays", `${ref}.json`), null);
    const selected = readJson<string[]>(path.join(base, "selected.json"), []).includes(ref);
    const flagsFound: ReviewFlag[] = reviewFlags(s, f.all);
    const e = eligibility(s, entry ?? ({ status: "active" } as CatalogueEntry), approval, factsHash(s), flagsFound, true, overlay ?? undefined);
    const cl = toPublicClearances(overlay?.clearances);
    const via = p === "redsp" ? "RedSP (your contact there passes it to the developer)" : `the listing agency, found in the MLS Costa platform under MLS ref ${ref}`;
    const contacts: string[] = [];
    if (p === "mlscosta" && s.condition === "new-build") contacts.push(`Not possible: a new build in MLS Costa (resales only). Report it to MLS Costa.`);
    if (p === "redsp" && s.restrictions?.website && !cl?.website) contacts.push(`${via}: written permission to show ${ref} on our own website (the feed marks it "no agency websites").`);
    if (p === "redsp" && s.restrictions?.mandatoryContract && !cl?.contract) contacts.push(`${via}: the developer's collaboration contract for ${ref} (the feed says a contract is required first).`);
    if (!usableEnergy(withClearances(s, cl).energy)) contacts.push(`${via}: the energy rating of ${ref} (letters for consumption and emissions; the feed has ${s.energy ? `${s.energy.consumption}/${s.energy.emissions}` : "none"}).`);
    const steps: string[] = [];
    if (!contacts.some((c) => c.startsWith("Not possible"))) {
      if (!selected) steps.push(`Claude: select ${ref} and download its photos (sync select + run).`);
      if (!overlay) steps.push("Claude: classify the photos and write the story (listing-story skill), then send you the preview.");
      else if (!approval) steps.push("You: review the preview; Claude then records your approval.");
      else if (approval.factsHash !== factsHash(s)) steps.push("You: review again (the supplier changed facts or price since your approval).");
      if (flagsFound.some((x) => x.kind === "contact-details") && !overlay?.hideSuppliedDescription) steps.push("Claude: hide the supplied description (it contains contact details or web addresses).");
      if (flagsFound.some((x) => x.kind === "duplicate")) steps.push("Check the possible duplicate named below before publishing.");
      if (e.publishable) steps.push(`Ready: publish with \`node scripts/listings/publish.mts publish ${ref} --to live --yes\`.`);
    }
    out.push(
      `## ${ref} · ${PROVIDER_NAME[p]} · ${s.typeSupplied || s.type} in ${s.town} · €${s.priceEur.toLocaleString("en-GB")}${s.priceToEur ? `–${s.priceToEur.toLocaleString("en-GB")}` : ""}`,
      "",
      `${s.condition === "new-build" ? "New build" : "Resale"}, ${s.bedrooms} bed / ${s.bathrooms} bath${s.builtM2 ? `, ${s.builtM2} m² built` : ""}${s.plotM2 ? `, plot ${s.plotM2} m²` : ""}; ${s.images.length} photos in the feed; energy ${s.energy ? `${s.energy.consumption}/${s.energy.emissions}` : "not supplied"}${p === "redsp" ? `; restrictions: ${s.restrictions ? [s.restrictions.website ? "no agency websites" : "websites allowed", s.restrictions.mandatoryContract ? "contract required" : "no contract required"].join(", ") : "unknown"}` : ""}.`,
      `Our side: ${selected ? "selected" : "not selected"}, ${overlay ? `story written${overlay.classification.reviewedBy ? `, reviewed by ${overlay.classification.reviewedBy}` : ""}` : "no story yet"}, ${approval ? `approved by ${approval.approvedBy} on ${approval.approvedAt.slice(0, 10)}` : "not approved"}.`,
      "",
      `**Publication now:** ${e.publishable ? "allowed" : "blocked"}`,
      ...e.blockers.map((b) => `- ${b}`),
      ...(e.reminders ?? []).map((r) => `- Reminder: ${r}`),
      "",
      ...(contacts.length ? ["**Ask:**", ...contacts.map((c) => `- ${c}`), ""] : []),
      ...(steps.length ? ["**Next steps:**", ...steps.map((x) => `- ${x}`), ""] : []),
    );
    contactsAll.push(...contacts.map((c) => `${ref}: ${c}`));
  }
  if (contactsAll.length) out.push("## Who to contact (all references)", "", ...contactsAll.map((c) => `- ${c}`), "");
  const dir = path.join(privateDir, "intake");
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, `${now().slice(0, 19).replace(/[:T]/g, "-")}.md`);
  await writeFile(file, out.join("\n"));
  console.log(out.join("\n"));
  console.log(`(saved privately: ${path.relative(repoRoot, file)})`);
}

// ---------------------------------------------------------------- publish

async function allRecords(store: ListingStore) {
  const found: { slug: string; provider: string; ref: string; record: PublishedListing; where: "live" | "withdrawn" }[] = [];
  for (const where of ["live", "withdrawn"] as const) {
    for (const { key } of (await store.list({ prefix: `${where}/` })).blobs) {
      const v = (await store.get(key, { type: "json" })) as PublishedListing | WithdrawnEntry | null;
      const record = where === "live" ? (v as PublishedListing | null) : (v as WithdrawnEntry | null)?.record;
      if (record?.slug) found.push({ slug: record.slug, provider: record.provider, ref: record.ref, record, where });
    }
  }
  return found;
}

async function runPublish(refs: string[]) {
  if (!refs.length) throw new Error("usage: publish.mts publish REF... --to live --yes");
  requireYes();
  const { store, label } = await openStore();
  const publishSwitch = /realListings\s*=\s*\{\s*publish:\s*true/.test(readFileSync(path.join(repoRoot, "src/config/features.ts"), "utf8"));
  const existing = await allRecords(store);
  const done: string[] = [];
  for (const raw of refs) {
    const ref = raw.trim().toUpperCase();
    const p = providerOf(ref);
    const fail = (why: string[]) => {
      console.log(`✗ ${ref} not published:\n${why.map((w) => `  - ${w}`).join("\n")}`);
      process.exitCode = 1;
    };
    if (!p) {
      fail([`no private data for ${ref}: run \`publish.mts check ${ref}\`, then select and import it`]);
      continue;
    }
    const base = path.join(privateDir, p);
    const s = readJson<SuppliedListing>(path.join(base, "supplied", `${ref}.json`), null as never);
    const o = readJson<ListingOverlay | null>(path.join(base, "overlays", `${ref}.json`), null);
    if (!o) {
      fail(["no story yet (overlays/" + ref + ".json)"]);
      continue;
    }
    const catalogue = readJson<{ lastValidRun?: string; entries: Record<string, CatalogueEntry> }>(path.join(base, "catalogue.json"), { entries: {} });
    const approval = readJson<Record<string, Approval>>(path.join(base, "approvals.json"), {})[ref];
    const flagsFound = (readJson<Record<string, { flags?: ReviewFlag[] }>>(path.join(base, "review.json"), {})[ref]?.flags) ?? reviewFlags(s);
    const e = eligibility(s, catalogue.entries[ref], approval, factsHash(s), flagsFound, publishSwitch, o);
    const why = [...e.blockers];
    const ageH = catalogue.lastValidRun ? (Date.now() - Date.parse(catalogue.lastValidRun)) / 36e5 : Infinity;
    if (ageH > 36) why.push(`the ${PROVIDER_NAME[p]} data is ${Number.isFinite(ageH) ? `${Math.round(ageH)} h` : "too"} old: run \`node scripts/listings/sync.mts run --provider ${p}\` first`);
    const clearances = toPublicClearances(o.clearances);
    const facts = withClearances(s, clearances);
    for (const b of liveBlockers(facts, clearances)) if (!why.some((w) => w.toLowerCase().includes(b.slice(0, 20).toLowerCase()))) why.push(b);
    // A listing shown as an option of another one appears only on that listing's page: it goes live with it, never alone.
    const inRun = (r: string) => refs.some((x) => x.trim().toUpperCase() === r);
    const isLive = (r: string) => existing.some((x) => x.provider === p && x.ref === r);
    if (o.optionOf && !inRun(o.optionOf) && !isLive(o.optionOf)) why.push(`shown as an option of ${o.optionOf}: publish it together with ${o.optionOf} (or after it)`);
    const optionRefs = (o.scenes ?? []).flatMap((sc) => (sc.kind === "options" ? sc.items.map((it) => it.ref) : [])).filter((r) => r !== ref);
    for (const r of optionRefs) if (!inRun(r) && !isLive(r)) console.log(`  note: option ${r} of ${ref} is not published yet; the page shows ${ref} alone until it is`);
    const keep = new Set(o.classification.photos.filter((c) => !c.omitReason).map((c) => c.id));
    if (!keep.has(o.cover)) why.push(`the cover photo (${o.cover}) is not classified or is omitted`);
    const photos = withOwnImages(s, o, base).images.filter((i) => keep.has(i.id));
    const missing = photos.filter((i) => !i.file || !existsSync(path.join(base, i.file)));
    if (missing.length) why.push(`photo files missing locally: ${missing.map((i) => i.id).join(", ")} (run sync for ${ref})`);
    const prior = existing.find((x) => x.provider === p && x.ref === ref);
    let slug = "";
    try {
      slug = prior?.slug ?? publicSlug(s, o);
    } catch (err) {
      why.push((err as Error).message);
    }
    const clash = existing.find((x) => x.slug === slug && !(x.provider === p && x.ref === ref));
    if (clash) why.push(`the address ${slug} is already used by ${clash.ref}: set overlay.slug`);
    if (why.length) {
      fail(why);
      continue;
    }

    // Our photo copies: upright, at most 2400 px, JPEG, every metadata field removed.
    const media: PublishedMedia[] = [];
    const uploads: [string, Buffer][] = [];
    const images: { id: number; file: string; fileEs?: string }[] = [];
    const encode = async (id: number, source: string, tag = "") => {
      const { data, info } = await sharp(path.join(base, source))
        .rotate()
        .resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 82, mozjpeg: true })
        .toBuffer({ resolveWithObject: true });
      const sha256 = createHash("sha256").update(data).digest("hex");
      const file = `${String(id).padStart(2, "0")}${tag}-${sha256.slice(0, 12)}.jpg`;
      media.push({ id, file, width: info.width, height: info.height, bytes: data.length, sha256, blur: await blurPlaceholder(data) });
      uploads.push([keys.media(slug, file), data]);
      return file;
    };
    for (const img of photos) {
      const file = await encode(img.id, img.file!);
      // Our Spanish version of the same image (a plan with Spanish room names) goes out beside it.
      const fileEs = img.fileEs ? await encode(img.id, img.fileEs, "-es") : undefined;
      images.push({ id: img.id, file, ...(fileEs ? { fileEs } : {}) });
    }
    // Our film of the home (overlay `film`): the MP4 is our own encode and goes out as it is; the poster like a photo.
    let film: NonNullable<PublicOverlay["film"]> | undefined;
    if (o.film) {
      const video = (source: string, tag: string) => {
        const mp4 = readFileSync(path.join(base, source));
        const sha256 = createHash("sha256").update(mp4).digest("hex");
        const file = `film${tag}-${sha256.slice(0, 12)}.mp4`;
        media.push({ id: 0, file, width: 1920, height: 1080, bytes: mp4.length, sha256 });
        uploads.push([keys.media(slug, file), mp4]);
        return file;
      };
      film = {
        file: video(o.film.file, ""),
        ...(o.film.fileEs ? { fileEs: video(o.film.fileEs, "-es") } : {}),
        poster: await encode(0, o.film.poster, "-film-poster"),
        seconds: o.film.seconds,
        ...(o.film.kind ? { kind: o.film.kind } : {}),
        ...(o.film.section ? { section: o.film.section } : {}),
      };
    }
    const t = now();
    const hide = Boolean(o.hideSuppliedDescription);
    const record: PublishedListing = {
      schema: 1,
      slug,
      provider: p,
      ref,
      publishedAt: prior?.record.publishedAt ?? t,
      approvedBy: approval!.approvedBy,
      approvedAt: approval!.approvedAt,
      approvedFactsHash: approval!.factsHash,
      updatedAt: t,
      checkedAt: t,
      clearances,
      supplied: toPublicSupplied(facts, images, { hideDescription: hide }),
      overlay: { ...toPublicOverlay(o, keep), ...(film ? { film } : {}) },
      media,
    };
    const problems = recordProblems(record);
    if (problems.length) {
      fail([`record check failed: ${problems.join(", ")}`]);
      continue;
    }
    const mb = (media.reduce((n, m) => n + m.bytes, 0) / 1e6).toFixed(1);
    if (flags.has("dry-run")) {
      console.log(`(dry run) ${ref} → /en/properties/${slug}: ${media.length} photos, ${mb} MB; record ${JSON.stringify(record).length} bytes`);
      continue;
    }
    for (const [k, data] of uploads) await store.set(k, new Blob([new Uint8Array(data)]));
    await store.setJSON(keys.live(slug), record); // after the photos: a record never points at missing files
    const used = new Set(uploads.map(([k]) => k));
    for (const { key } of (await store.list({ prefix: `media/${slug}/` })).blobs) if (!used.has(key)) await store.delete(key);
    await store.delete(keys.withdrawn(slug));
    await appendFile(path.join(privateDir, "publications.jsonl"), JSON.stringify({ at: t, action: "publish", target, ref, provider: p, slug, photos: media.length, approvedBy: approval!.approvedBy }) + "\n");
    console.log(`✓ ${ref} published to the ${label}: /en/properties/${slug} (${media.length} photos, ${mb} MB)`);
    for (const r of e.reminders ?? []) console.log(`  reminder: ${r}`);
    done.push(ref);
  }
  if (done.length && target === "live" && !flags.has("no-build")) await triggerBuild(`Publish ${done.join(", ")}`);
  else if (done.length && target === "preview") console.log("Deploy Previews read this store when they build: push a commit to the pull request (or retry its deploy) to see the homes there.");
  else if (done.length && target === "local") console.log("Local test: `publish.mts pull` then `npm run build` and `npm run start`.");
}

// ---------------------------------------------------------------- unpublish, status, check-now, pull

async function runUnpublish(items: string[]) {
  if (!items.length || !opt("reason") || !opt("by")) throw new Error('usage: publish.mts unpublish REF|SLUG... --reason "…" --by "…" [--to live --yes]');
  requireYes();
  const { store, label } = await openStore();
  const { records } = await readPublished(store);
  const done: string[] = [];
  for (const x of items) {
    const r = records.find((l) => l.slug === x || l.ref === x.toUpperCase());
    if (!r) {
      console.log(`✗ ${x} is not on the site (${label})`);
      process.exitCode = 1;
      continue;
    }
    const entry: WithdrawnEntry = { record: r, withdrawnAt: now(), reason: opt("reason")!, kind: "manual", by: opt("by")! };
    await store.setJSON(keys.withdrawn(r.slug), entry);
    await store.delete(keys.live(r.slug));
    await appendFile(path.join(privateDir, "publications.jsonl"), JSON.stringify({ at: entry.withdrawnAt, action: "unpublish", target, ref: r.ref, slug: r.slug, reason: entry.reason, by: entry.by }) + "\n");
    console.log(`✓ ${r.ref} taken off (${label}); its photos are deleted after 30 days`);
    done.push(r.ref);
  }
  if (done.length && target === "live" && !flags.has("no-build")) await triggerBuild(`Unpublish ${done.join(", ")}`);
}

async function runStatus() {
  const { store, label } = await openStore();
  const { records, invalid } = await readPublished(store);
  const state = await readState(store);
  console.log(`${label}: ${records.length} home(s) published`);
  for (const r of records)
    console.log(`- ${r.ref} (${PROVIDER_NAME[r.provider]}) /en/properties/${r.slug} · €${r.supplied.priceEur.toLocaleString("en-GB")} · published ${r.publishedAt.slice(0, 10)} · checked ${r.checkedAt.slice(0, 16).replace("T", " ")}${r.needsReview ? ` · NEEDS REVIEW since ${r.needsReview.since.slice(0, 10)}` : ""}`);
  for (const i of invalid) console.log(`! unreadable record ${i.key}: ${i.problems.join(", ")}`);
  const withdrawn = await Promise.all((await store.list({ prefix: "withdrawn/" })).blobs.map(async ({ key }) => (await store.get(key, { type: "json" })) as WithdrawnEntry | null));
  for (const w of withdrawn.filter(Boolean).sort((a, b) => b!.withdrawnAt.localeCompare(a!.withdrawnAt)).slice(0, 15))
    console.log(`- taken off ${w!.withdrawnAt.slice(0, 10)}: ${w!.record.ref} (${w!.kind}) ${w!.reason}${w!.mediaDeleted ? " · photos deleted" : ""}`);
  console.log(`Daily check: last run ${state.lastRunAt ?? "never"}, last fully OK ${state.lastOkAt ?? "never"}`);
  for (const [p, v] of Object.entries(state.providers)) console.log(`  ${PROVIDER_NAME[p]}: last valid feed ${v?.lastValidAt ?? "—"} (${v?.lastValidCount ?? "—"} listings)${v?.lastError ? `; last error ${v.lastErrorAt?.slice(0, 16)}: ${v.lastError}` : ""}`);
  for (const b of state.builds.slice(-3)) console.log(`  build ${b.at.slice(0, 16)}: ${b.reason} (${b.ok ? "started" : "failed"})`);
}

async function runCheckNow() {
  if (target === "live") requireYes();
  const { store, channel } = await openStore();
  if ((target === "live") !== (channel === "live")) throw new Error("store and target disagree: refusing to run");
  console.log(reportBanner(target));
  // Off live the build starter refuses outright (the check skips builds off live too).
  const report = await runDailyCheck({ store, channel, fetchFeed, triggerBuild: buildStarterFor(target, triggerBuild), log: (m) => console.log(m) });
  const mail = reportMail(report, { digest: true });
  console.log(mail ? `\n${mail.subject}\n\n${mail.text}` : JSON.stringify(report, null, 2));
  console.log(`\n${reportBanner(target)}`);
}

async function runPull() {
  const { store, label } = await openStore();
  const { records, invalid } = await readPublished(store);
  const outDir = path.join(repoRoot, ".published");
  const mediaRoot = path.join(repoRoot, "public", "listing-media");
  await rm(outDir, { recursive: true, force: true });
  await rm(mediaRoot, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  for (const r of records) {
    await mkdir(path.join(mediaRoot, r.slug), { recursive: true });
    for (const m of r.media) {
      const buf = await store.get(keys.media(r.slug, m.file), { type: "arrayBuffer" });
      if (!buf) throw new Error(`${r.slug}/${m.file} is missing from the ${label}`);
      const data = Buffer.from(buf);
      if (createHash("sha256").update(data).digest("hex") !== m.sha256) throw new Error(`${r.slug}/${m.file} does not match its checksum`);
      await writeFile(path.join(mediaRoot, r.slug, m.file), data);
    }
  }
  await writeFile(path.join(outDir, "listings.json"), JSON.stringify({ fetchedAt: now(), store: label, context: "local", listings: records }));
  for (const i of invalid) console.log(`! left out ${i.key}: ${i.problems.join(", ")}`);
  console.log(`${records.length} home(s) from the ${label} copied into .published/ and public/listing-media/ (git-ignored).`);
}

// ---------------------------------------------------------------- main

try {
  if (command === "check") await runCheck(positional);
  else if (command === "publish") await runPublish(positional);
  else if (command === "unpublish") await runUnpublish(positional);
  else if (command === "status") await runStatus();
  else if (command === "check-now") await runCheckNow();
  else if (command === "pull") await runPull();
  else {
    console.error("usage: publish.mts check|publish|unpublish|status|check-now|pull … (see the header of this file)");
    process.exitCode = 1;
  }
} catch (e) {
  console.error(`error: ${(e as Error).message}`);
  process.exitCode = 1;
}

