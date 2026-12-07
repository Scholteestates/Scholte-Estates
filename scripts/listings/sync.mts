/**
 * Daily provider feed sync (private catalogue; nothing is published from here).
 *
 *   node scripts/listings/sync.mts run      [--provider redsp|mlscosta] [--file feed.xml] [--accept-large-change]
 *   node scripts/listings/sync.mts status   [--provider redsp|mlscosta]
 *   node scripts/listings/sync.mts select   --ref N1234 [--ref …]      add listings to the private preview
 *   node scripts/listings/sync.mts approve  --ref N1234 --by "Name"   manual approval (lapses when facts change)
 *   node scripts/listings/sync.mts revoke   --ref N1234
 *   node scripts/listings/sync.mts confirm-sold --ref N1234 --by "Name" --note "…"
 *
 * Safety rules:
 * - The feed link is a credential: read from .env.local (REDSP_FEED_URL / MLSCOSTA_FEED_URL), never logged, never committed.
 * - A failed, empty, invalid or suspiciously small download changes NOTHING: the last valid
 *   snapshot and the catalogue stay as they were, and the run is logged as failed.
 * - Only after a valid feed is a reference missing from it set to "withdrawn" (out of active
 *   marketing). It is never marked "sold" automatically; that needs confirm-sold by a person.
 *   A withdrawn reference that reappears becomes active again.
 * - Supplier data (supplied/) is refreshed; our stories (overlays/) are never touched.
 *
 * Data lives in .private/listings/<provider>/ (git-ignored). Node built-ins only.
 */
import { mkdir, readFile, readdir, rename, rm, stat, writeFile, appendFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Approval, CatalogueEntry, SuppliedListing } from "../../src/lib/listings/types.ts";
import { child, factsHash, normalise, readFeed, txt } from "./lib/feed.mts";
import { reviewFlags } from "./lib/review.mts";

const [, , command, ...rest] = process.argv;
const args: Record<string, string[]> = {};
for (let i = 0; i < rest.length; i++) {
  const k = rest[i].replace(/^--/, "");
  if (rest[i + 1] === undefined || rest[i + 1].startsWith("--")) (args[k] ??= []).push("true");
  else (args[k] ??= []).push(rest[++i]);
}
const one = (k: string) => args[k]?.[0];

const repoRoot = path.resolve(import.meta.dirname, "../..");
const provider = (one("provider") ?? "redsp") as "redsp" | "mlscosta";
const base = path.join(repoRoot, ".private", "listings", provider);
const files = {
  feeds: path.join(base, "feeds"),
  failed: path.join(base, "feeds", "failed"),
  catalogue: path.join(base, "catalogue.json"),
  approvals: path.join(base, "approvals.json"),
  selected: path.join(base, "selected.json"),
  review: path.join(base, "review.json"),
  runs: path.join(base, "runs.jsonl"),
  supplied: path.join(base, "supplied"),
  images: path.join(base, "images"),
};

/** Validation thresholds (see the safety rules above). */
const MIN_BYTES = 100_000;
const MIN_PROPERTIES = 100;
const MIN_RATIO_OF_LAST = 0.7; // a feed with < 70% of the last valid count is suspicious
const MAX_WITHDRAW_RATIO = 0.3; // withdrawing > 30% of active listings at once needs --accept-large-change
const KEEP_SNAPSHOTS = 7;

type Catalogue = { provider: string; lastValidRun?: string; lastValidCount?: number; lastValidFeedFormat?: string; entries: Record<string, CatalogueEntry> };

const readJson = async <T,>(f: string, fallback: T): Promise<T> => (existsSync(f) ? (JSON.parse(await readFile(f, "utf8")) as T) : fallback);
const writeJson = (f: string, v: unknown) => writeFile(f, JSON.stringify(v, null, 2) + "\n");
const now = () => new Date().toISOString();
const log = (entry: Record<string, unknown>) => appendFile(files.runs, JSON.stringify({ at: now(), provider, ...entry }) + "\n");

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

class FeedRejected extends Error {}

async function download(target: string) {
  const key = provider === "redsp" ? "REDSP_FEED_URL" : "MLSCOSTA_FEED_URL";
  const url = envValue(key);
  if (!url) throw new FeedRejected(`${key} is not set in .env.local`);
  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(300_000) });
  } catch (e) {
    throw new FeedRejected(`download failed: ${(e as Error).name}`);
  }
  if (!res.ok) throw new FeedRejected(`download failed: HTTP ${res.status}`);
  await writeFile(target, Buffer.from(await res.arrayBuffer()));
}

async function runSync() {
  await mkdir(files.failed, { recursive: true });
  await mkdir(files.supplied, { recursive: true });
  const stamp = now().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const incoming = path.join(files.feeds, `incoming-${stamp}.xml`);
  const catalogue = await readJson<Catalogue>(files.catalogue, { provider, entries: {} });

  // 1. Get the feed (download, or a local file for tests).
  try {
    if (one("file")) await writeFile(incoming, await readFile(path.resolve(one("file")!)));
    else await download(incoming);

    // 2. Validate before touching anything.
    const size = (await stat(incoming)).size;
    if (size < MIN_BYTES) throw new FeedRejected(`feed too small (${size} bytes)`);
    const xml = await readFile(incoming, "utf8");
    if (!/^\s*<\?xml|^\s*<root/.test(xml)) throw new FeedRejected("not an XML feed");
    const feed = readFeed(xml);
    if (!feed.format) throw new FeedRejected("unknown feed format");
    const props = feed.properties;
    if (props.length < MIN_PROPERTIES) throw new FeedRejected(`only ${props.length} properties (minimum ${MIN_PROPERTIES})`);
    if (catalogue.lastValidCount && props.length < catalogue.lastValidCount * MIN_RATIO_OF_LAST)
      throw new FeedRejected(`only ${props.length} properties, under ${Math.round(MIN_RATIO_OF_LAST * 100)}% of the last valid feed (${catalogue.lastValidCount})`);
    const refs = props.map((p) => txt(p, "ref"));
    const incomplete = props.filter((p) => !txt(p, "ref") || !Number(txt(p, "price")) || !child(p, "images")).length;
    if (incomplete > props.length * 0.05) throw new FeedRejected(`${incomplete} properties without reference, price or photos`);
    if (new Set(refs).size !== refs.length) throw new FeedRejected("duplicate references in the feed");

    // 3. Reconcile against the catalogue.
    const readAt = now();
    const feedName = `${provider === "mlscosta" ? "MLS Costa export feed" : "RedSP feed"} (${feed.format})`;
    const listings = new Map<string, SuppliedListing>(props.map((p) => [txt(p, "ref"), normalise(p, feed.format, feedName, readAt, provider)]));
    const active = Object.values(catalogue.entries).filter((e) => e.status === "active");
    const missing = active.filter((e) => !listings.has(e.ref));
    if (active.length && missing.length > active.length * MAX_WITHDRAW_RATIO && one("accept-large-change") !== "true")
      throw new FeedRejected(`${missing.length} of ${active.length} active listings would be withdrawn at once; re-run with --accept-large-change after checking with the provider`);

    let added = 0, changed = 0, returned = 0;
    for (const [ref, s] of listings) {
      const hash = factsHash(s);
      const e = catalogue.entries[ref];
      if (!e) {
        catalogue.entries[ref] = { ref, provider, status: "active", firstSeen: readAt, lastSeen: readAt, marketing: s.marketing ?? "general", town: s.town, priceEur: s.priceEur, updatedAt: s.source.updatedAt, factsHash: hash, history: [{ at: readAt, event: "new in feed" }] };
        added++;
        continue;
      }
      if (e.status === "withdrawn") {
        e.history.push({ at: readAt, event: `back in the feed (missing since ${e.missingSince})` });
        e.status = "active";
        delete e.missingSince;
        returned++;
      }
      if (e.factsHash !== hash) {
        e.history.push({ at: readAt, event: e.priceEur !== s.priceEur ? `price ${e.priceEur} → ${s.priceEur}` : "supplier facts changed" });
        changed++;
      }
      Object.assign(e, { lastSeen: readAt, town: s.town, priceEur: s.priceEur, updatedAt: s.source.updatedAt, factsHash: hash, marketing: s.marketing ?? e.marketing });
    }
    for (const e of missing) {
      e.status = "withdrawn";
      e.missingSince = readAt;
      e.history.push({ at: readAt, event: "not in a valid feed: withdrawn from marketing (not marked sold)" });
    }
    catalogue.lastValidRun = readAt;
    catalogue.lastValidCount = props.length;
    catalogue.lastValidFeedFormat = feed.format;

    // 4. Refresh supplier data for the listings in the private preview (stories untouched).
    const selected = await readJson<string[]>(files.selected, []);
    const all = [...listings.values()];
    const review: Record<string, unknown> = await readJson(files.review, {});
    for (const ref of selected) {
      const s = listings.get(ref);
      if (!s) continue;
      await mkdir(path.join(files.images, ref), { recursive: true });
      for (const img of s.images) {
        const file = `${String(img.id).padStart(2, "0")}${path.extname(new URL(img.url).pathname) || ".jpg"}`;
        const target = path.join(files.images, ref, file);
        if (!existsSync(target)) {
          const res = await fetch(img.url, { signal: AbortSignal.timeout(60_000) });
          if (res.ok) await writeFile(target, Buffer.from(await res.arrayBuffer()));
        }
        if (existsSync(target)) img.file = `images/${ref}/${file}`;
      }
      await writeJson(path.join(files.supplied, `${ref}.json`), s);
      review[ref] = { checkedAt: readAt, flags: reviewFlags(s, all) };
    }
    await writeJson(files.review, review);

    // 5. Keep the snapshot, prune old ones, save the catalogue.
    await rename(incoming, path.join(files.feeds, `${feed.format}-${stamp}.xml`));
    const snaps = (await readdir(files.feeds)).filter((f) => /^(kyero|redsp)-.*\.xml$/.test(f)).sort().reverse();
    for (const f of snaps.slice(KEEP_SNAPSHOTS)) await rm(path.join(files.feeds, f));
    await writeJson(files.catalogue, catalogue);

    const counts = Object.values(catalogue.entries).reduce<Record<string, number>>((a, e) => ((a[e.status] = (a[e.status] ?? 0) + 1), a), {});
    await log({ status: "ok", format: feed.format, properties: props.length, added, changed, returned, withdrawn: missing.length, totals: counts });
    console.log(`valid ${feed.format} feed: ${props.length} listings; new ${added}, changed ${changed}, back ${returned}, withdrawn ${missing.length}. Catalogue: ${JSON.stringify(counts)}`);
  } catch (e) {
    const reason = e instanceof FeedRejected ? e.message : `unexpected error: ${(e as Error).message}`;
    if (existsSync(incoming)) {
      await rename(incoming, path.join(files.failed, `failed-${stamp}.xml`));
      const failed = (await readdir(files.failed)).sort().reverse();
      for (const f of failed.slice(3)) await rm(path.join(files.failed, f));
    }
    await log({ status: "failed", reason });
    console.error(`feed rejected, nothing changed: ${reason}`);
    process.exitCode = 1;
  }
}

async function runStatus() {
  const c = await readJson<Catalogue>(files.catalogue, { provider, entries: {} });
  const counts = Object.values(c.entries).reduce<Record<string, number>>((a, e) => ((a[`${e.status}/${e.marketing}`] = (a[`${e.status}/${e.marketing}`] ?? 0) + 1), a), {});
  const runs = existsSync(files.runs) ? (await readFile(files.runs, "utf8")).trim().split("\n").slice(-5).map((l) => JSON.parse(l)) : [];
  console.log(JSON.stringify({ lastValidRun: c.lastValidRun, lastValidCount: c.lastValidCount, format: c.lastValidFeedFormat, counts, approvals: Object.keys(await readJson(files.approvals, {})).length, selected: await readJson(files.selected, []), lastRuns: runs.map((r) => ({ at: r.at, status: r.status, reason: r.reason, properties: r.properties })) }, null, 2));
}

async function runSelect() {
  const sel = new Set(await readJson<string[]>(files.selected, []));
  for (const r of args.ref ?? []) sel.add(r);
  await writeJson(files.selected, [...sel]);
  console.log(`selected for the private preview: ${[...sel].join(", ")} (run "sync run" to fetch their data and photos)`);
}

async function runApprove(revoke = false) {
  const approvals = await readJson<Record<string, Approval>>(files.approvals, {});
  const c = await readJson<Catalogue>(files.catalogue, { provider, entries: {} });
  for (const ref of args.ref ?? []) {
    if (revoke) {
      delete approvals[ref];
      console.log(`approval revoked: ${ref}`);
      continue;
    }
    const e = c.entries[ref];
    if (!e) throw new Error(`${ref} is not in the catalogue`);
    if (!one("by")) throw new Error("--by <name> is required");
    approvals[ref] = { ref, approvedBy: one("by")!, approvedAt: now(), factsHash: e.factsHash };
    console.log(`approved ${ref} by ${one("by")} (lapses if the supplier facts change)`);
  }
  await writeJson(files.approvals, approvals);
}

async function runConfirmSold() {
  const c = await readJson<Catalogue>(files.catalogue, { provider, entries: {} });
  for (const ref of args.ref ?? []) {
    const e = c.entries[ref];
    if (!e) throw new Error(`${ref} is not in the catalogue`);
    if (!one("by") || !one("note")) throw new Error("--by and --note are required (who confirmed the sale, and how)");
    e.status = "sold";
    e.soldConfirmed = { by: one("by")!, at: now(), note: one("note")! };
    e.history.push({ at: now(), event: `sale confirmed by ${one("by")}: ${one("note")}` });
    console.log(`${ref} marked sold (confirmed by ${one("by")})`);
  }
  await writeJson(files.catalogue, c);
}

if (command === "run") await runSync();
else if (command === "status") await runStatus();
else if (command === "select") await runSelect();
else if (command === "approve") await runApprove();
else if (command === "revoke") await runApprove(true);
else if (command === "confirm-sold") await runConfirmSold();
else {
  console.error("usage: sync.mts run|status|select|approve|revoke|confirm-sold [--provider redsp|mlscosta] …");
  process.exitCode = 1;
}
