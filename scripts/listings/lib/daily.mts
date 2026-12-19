/**
 * Daily check of the homes on the website against the providers' feeds.
 *
 * Runs unattended on Netlify every morning (netlify/functions/listings-check.mts),
 * or from the Mac (`publish.mts check-now`). Policy (docs/listings-publishing.md):
 *
 * - Only listings that are published (or were withdrawn in the last 30 days) are
 *   looked at; a provider without any is not downloaded at all.
 * - A failed, empty, invalid or suspiciously small feed changes NOTHING (lib/validate.mts).
 * - Missing from a valid feed → taken off the site at once ("withdrawn", never "sold").
 *   If more than 30% of one provider's published homes (and more than one) vanish
 *   at once, nothing is taken down: a person checks first (alert).
 * - A rule that now forbids the home (RedSP website or contract restriction, a new
 *   build in MLS, no usable energy rating, no price) → taken off at once.
 * - Supplier changes are applied as supplied (we never show outdated prices or
 *   facts): price, text and features quietly; rooms, sizes, type, place, pool,
 *   rating or completion also mark the home "needs review" for a person. A completion
 *   date the supplier recalculates daily ("today + N months from reservation") is not
 *   a change (src/lib/listings/delivery.mts); other months, a fixed date, a delay or
 *   key ready are.
 * - Contact details appearing in a supplied description → that text is hidden.
 * - Our photos and story are never changed here.
 * - A home withdrawn for being missing returns by itself if it is back within
 *   30 days with the same material facts; after 30 days its photos are deleted.
 * - At most one rebuild per run, and only when something visible changed.
 */
import type { Provider, PublishedListing } from "../../../src/lib/listings/types.ts";
import { normalise, txt } from "./feed.mts";
import { contactDetails } from "./review.mts";
import { diffSupplied, liveBlockers, recordProblems, TEXT_ONLY, toPublicSupplied, withClearances, type FactChange } from "./public.mts";
import { FeedRejected, validateFeed } from "./validate.mts";
import { keys, type Channel, type ListingStore, type WithdrawnEntry } from "./store.mts";

export const PROVIDERS: Provider[] = ["redsp", "mlscosta"];
export const PROVIDER_NAME: Record<string, string> = { redsp: "RedSP", mlscosta: "MLS Costa" };

/** Text-only changes wait at most this long for a rebuild (each production build costs credits). */
const TEXT_BATCH_DAYS = 7;
/** Above this share of one provider's published homes vanishing at once, nothing is taken down automatically. */
const MAX_AUTO_WITHDRAW_RATIO = 0.3;
const RESTORE_DAYS = 30;
const KEEP_RUNS_DAYS = 120;

export interface CheckState {
  lastRunAt?: string;
  /** Last run in which every provider with published homes was checked against a valid feed. */
  lastOkAt?: string;
  lastDigestAt?: string;
  /** Last "the check did not complete" alert (sent at most once a day). */
  lastWatchdogAt?: string;
  providers: Partial<Record<Provider, { lastValidAt?: string; lastValidCount?: number; lastError?: string; lastErrorAt?: string }>>;
  builds: { at: string; reason: string; ok: boolean }[];
  /** Text-only supplier changes saved in the store but not yet built (batched, at most a week). */
  pendingTextSince?: string;
}

export interface RunReport {
  at: string;
  channel: Channel;
  ok: boolean;
  published: number;
  providers: { provider: Provider; status: "ok" | "failed" | "skipped"; detail: string }[];
  unpublished: { slug: string; ref: string; reason: string }[];
  restored: { slug: string; ref: string }[];
  /** urgent: the site is wrong until rebuilt (price or facts); otherwise text-only, batched. */
  updated: { slug: string; ref: string; changes: FactChange[]; needsReview: boolean; urgent: boolean }[];
  held: { provider: Provider; refs: string[]; reason: string }[];
  invalid: { key: string; problems: string[] }[];
  needsReview: { slug: string; ref: string; since: string; changes: string[] }[];
  build: "triggered" | "not needed" | "failed" | "skipped (preview)" | "deferred (text only)";
  notes: string[];
}

export interface DailyDeps {
  store: ListingStore;
  channel: Channel;
  /** Downloads a provider's feed; throws (never logs the link) when it cannot. */
  fetchFeed: (provider: Provider) => Promise<string>;
  /** Starts one production build (build hook); only called on the live channel. */
  triggerBuild: (reason: string) => Promise<void>;
  now?: () => Date;
  log?: (message: string) => void;
}

const days = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 864e5;

export async function readState(store: ListingStore): Promise<CheckState> {
  const s = (await store.get(keys.state, { type: "json" })) as CheckState | null;
  return { providers: {}, builds: [], ...(s ?? {}) };
}

export async function readPublished(store: ListingStore) {
  const records: PublishedListing[] = [];
  const invalid: RunReport["invalid"] = [];
  for (const { key } of (await store.list({ prefix: "live/" })).blobs) {
    if (!key.endsWith(".json")) continue;
    const r = await store.get(key, { type: "json" });
    const problems = recordProblems(r);
    if (problems.length) invalid.push({ key, problems });
    else records.push(r as PublishedListing);
  }
  return { records, invalid };
}

export async function deleteMedia(store: ListingStore, slug: string) {
  for (const { key } of (await store.list({ prefix: `media/${slug}/` })).blobs) await store.delete(key);
}

export async function runDailyCheck(deps: DailyDeps): Promise<RunReport> {
  const { store, channel } = deps;
  const log = deps.log ?? (() => {});
  const at = (deps.now?.() ?? new Date()).toISOString();
  const state = await readState(store);
  const { records, invalid } = await readPublished(store);
  const report: RunReport = {
    at,
    channel,
    ok: true,
    published: records.length,
    providers: [],
    unpublished: [],
    restored: [],
    updated: [],
    held: [],
    invalid,
    needsReview: [],
    build: "not needed",
    notes: [],
  };
  /** Something the site shows wrongly until rebuilt: a withdrawal, a return, a price or a fact. */
  let urgent = false;
  /** Only supplied wording changed: batched into the next rebuild, at most TEXT_BATCH_DAYS later. */
  let textOnly = false;

  // Recently withdrawn homes: candidates to return; older ones lose their photos.
  const withdrawn: WithdrawnEntry[] = [];
  for (const { key } of (await store.list({ prefix: "withdrawn/" })).blobs) {
    const w = (await store.get(key, { type: "json" })) as WithdrawnEntry | null;
    if (!w?.record?.slug) continue;
    if (days(w.withdrawnAt, at) <= RESTORE_DAYS) withdrawn.push(w);
    else if (!w.mediaDeleted && !(await store.get(keys.live(w.record.slug), { type: "json" }))) {
      await deleteMedia(store, w.record.slug);
      await store.setJSON(key, { ...w, mediaDeleted: true });
      log(`photos of ${w.record.slug} deleted (withdrawn ${w.withdrawnAt.slice(0, 10)})`);
    }
  }

  const withdraw = async (r: PublishedListing, reason: string, kind: WithdrawnEntry["kind"]) => {
    const entry: WithdrawnEntry = { record: r, withdrawnAt: at, reason, kind, by: "daily check" };
    await store.setJSON(keys.withdrawn(r.slug), entry); // first, so a crash never loses the record
    await store.delete(keys.live(r.slug));
    report.unpublished.push({ slug: r.slug, ref: r.ref, reason });
    urgent = true;
    log(`${r.ref}: taken off the site (${reason})`);
  };

  for (const provider of PROVIDERS) {
    const mine = records.filter((r) => r.provider === provider);
    const back = withdrawn.filter((w) => w.record.provider === provider && w.kind === "missing" && !w.mediaDeleted);
    if (!mine.length && !back.length) {
      report.providers.push({ provider, status: "skipped", detail: "no published homes" });
      continue;
    }
    const name = PROVIDER_NAME[provider];
    let feed: ReturnType<typeof validateFeed>;
    try {
      feed = validateFeed(await deps.fetchFeed(provider), state.providers[provider]?.lastValidCount);
    } catch (e) {
      const reason = e instanceof FeedRejected ? `feed rejected: ${e.message}` : `feed not available: ${(e as Error).message}`;
      report.providers.push({ provider, status: "failed", detail: `${reason}. Nothing was changed for ${name} homes.` });
      state.providers[provider] = { ...state.providers[provider], lastError: reason, lastErrorAt: at };
      report.ok = false;
      log(`${name}: ${reason}`);
      continue;
    }
    state.providers[provider] = { lastValidAt: at, lastValidCount: feed.properties.length };
    report.providers.push({ provider, status: "ok", detail: `valid ${feed.format} feed with ${feed.properties.length} listings` });
    const byRef = new Map(feed.properties.map((p) => [txt(p, "ref"), p]));
    const feedName = `${name} feed (${feed.format})`;

    const missing = mine.filter((r) => !byRef.has(r.ref));
    const holdMissing = missing.length > 1 && missing.length > mine.length * MAX_AUTO_WITHDRAW_RATIO;
    if (holdMissing)
      report.held.push({
        provider,
        refs: missing.map((r) => r.ref),
        reason: `${missing.length} of ${mine.length} published ${name} homes are missing from today's feed at once. Nothing was taken down: check with ${name}, then unpublish the ones that are gone.`,
      });

    for (const r of mine) {
      const node = byRef.get(r.ref);
      if (!node) {
        if (!holdMissing) await withdraw(r, `no longer in the ${name} feed (withdrawn from marketing or sold; not marked sold)`, "missing");
        continue;
      }
      const s = withClearances(normalise(node, feed.format, feedName, at, provider), r.clearances);
      const blockers = liveBlockers(s, r.clearances);
      if (blockers.length) {
        await withdraw(r, blockers.join("; "), "blocked");
        continue;
      }
      // Contact details or web addresses newly in the supplied text: hide that text from now on.
      const contacts = r.overlay.hideSuppliedDescription ? [] : contactDetails(s);
      const hide = Boolean(r.overlay.hideSuppliedDescription) || contacts.length > 0;
      const next = toPublicSupplied(s, r.supplied.images, { hideDescription: hide });
      const changes = diffSupplied(r.supplied, next, { before: r.checkedAt, after: at });
      if (contacts.length) changes.push({ label: "supplied description", from: "shown", to: `hidden: it now contains contact details or web addresses (${contacts.join(", ")})`, material: true });
      const updated: PublishedListing = { ...r, supplied: next, overlay: { ...r.overlay, hideSuppliedDescription: hide }, checkedAt: at };
      if (changes.length) {
        updated.updatedAt = at;
        const material = changes.filter((c) => c.material);
        if (material.length)
          updated.needsReview = { since: r.needsReview?.since ?? at, changes: [...(r.needsReview?.changes ?? []), ...material.map((c) => `${at.slice(0, 10)} ${c.label}: ${c.from} → ${c.to}`)] };
        const isUrgent = changes.some((c) => !TEXT_ONLY.has(c.label) || c.material);
        report.updated.push({ slug: r.slug, ref: r.ref, changes, needsReview: material.length > 0, urgent: isUrgent });
        if (isUrgent) urgent = true;
        else textOnly = true;
        log(`${r.ref}: ${changes.map((c) => c.label).join(", ")} changed`);
      }
      await store.setJSON(keys.live(r.slug), updated);
      if (updated.needsReview) report.needsReview.push({ slug: r.slug, ref: r.ref, since: updated.needsReview.since, changes: updated.needsReview.changes });
    }

    for (const w of back) {
      const node = byRef.get(w.record.ref);
      if (!node || (await store.get(keys.live(w.record.slug), { type: "json" }))) continue;
      const s = withClearances(normalise(node, feed.format, feedName, at, provider), w.record.clearances);
      if (liveBlockers(s, w.record.clearances).length) continue;
      const next = toPublicSupplied(s, w.record.supplied.images, { hideDescription: w.record.overlay.hideSuppliedDescription });
      const changes = diffSupplied(w.record.supplied, next, { before: w.record.checkedAt, after: at });
      if (changes.some((c) => c.material) || contactDetails(s).length) {
        report.notes.push(`${w.record.ref} is back in the ${name} feed with changed facts or text: publish it again by hand after a review if it is still wanted.`);
        continue;
      }
      await store.setJSON(keys.live(w.record.slug), { ...w.record, supplied: next, updatedAt: at, checkedAt: at });
      await store.delete(keys.withdrawn(w.record.slug));
      report.restored.push({ slug: w.record.slug, ref: w.record.ref });
      urgent = true;
      log(`${w.record.ref}: back in the feed, restored`);
    }
  }

  if (textOnly && !state.pendingTextSince) state.pendingTextSince = at;
  const textDue = Boolean(state.pendingTextSince) && days(state.pendingTextSince!, at) >= TEXT_BATCH_DAYS;
  if (!urgent && !textDue && state.pendingTextSince) report.build = "deferred (text only)";
  if (urgent || textDue) {
    if (channel !== "live") report.build = "skipped (preview)";
    else {
      const n = report.unpublished.length + report.updated.length + report.restored.length;
      const reason = `Listings daily check: ${n} change${n === 1 ? "" : "s"}`;
      try {
        await deps.triggerBuild(reason);
        report.build = "triggered";
        state.builds = [...state.builds, { at, reason, ok: true }].slice(-60);
        delete state.pendingTextSince; // this build carries every saved text change too
      } catch (e) {
        report.build = "failed";
        report.ok = false;
        report.notes.push(`The rebuild could not be started (${(e as Error).message}); the website still shows yesterday's data.`);
        state.builds = [...state.builds, { at, reason, ok: false }].slice(-60);
      }
    }
  }
  if (invalid.length) report.ok = false;

  state.lastRunAt = at;
  if (report.ok) state.lastOkAt = at;
  await store.setJSON(keys.state, state);
  await store.setJSON(keys.run(at), report);
  for (const { key } of (await store.list({ prefix: "runs/" })).blobs) {
    const stamp = key.slice(5, 15);
    if (/^\d{4}-\d{2}-\d{2}$/.test(stamp) && days(`${stamp}T00:00:00Z`, at) > KEEP_RUNS_DAYS) await store.delete(key);
  }
  return report;
}
