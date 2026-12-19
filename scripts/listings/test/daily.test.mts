/**
 * Daily check rules, tested against the real provider feeds kept privately in
 * .private/listings (skipped when they are not there, e.g. in CI). Records are
 * built in a temporary folder store; nothing real is touched.
 *
 *   npm run test:listings
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { ListingOverlay, PublicClearances, PublishedListing } from "../../../src/lib/listings/types.ts";
import { normalise, readFeed, txt } from "../lib/feed.mts";
import { publicSlug, recordProblems, toPublicOverlay, toPublicSupplied, withClearances } from "../lib/public.mts";
import { FsStore, keys, type WithdrawnEntry } from "../lib/store.mts";
import { runDailyCheck } from "../lib/daily.mts";
import { reportMail } from "../lib/alerts.mts";

const root = path.resolve(import.meta.dirname, "../../..");
const priv = path.join(root, ".private", "listings");
const latest = (p: string) => {
  const d = path.join(priv, p, "feeds");
  return existsSync(d) ? readdirSync(d).filter((f) => f.endsWith(".xml")).sort().map((f) => path.join(d, f)).pop() : undefined;
};
const FEEDS = { redsp: latest("redsp"), mlscosta: latest("mlscosta") };
const haveData = Boolean(FEEDS.redsp && FEEDS.mlscosta && existsSync(path.join(priv, "redsp/overlays/N8544.json")) && existsSync(path.join(priv, "mlscosta/overlays/MLSC9184673.json")));
const XML = haveData ? { redsp: readFileSync(FEEDS.redsp!, "utf8"), mlscosta: readFileSync(FEEDS.mlscosta!, "utf8") } : { redsp: "", mlscosta: "" };

const T0 = "2026-12-01T00:00:00.000Z";
const DAY2 = new Date("2026-12-10T05:00:00Z");

/** A published record built from today's feed, so an unchanged feed means "no change". */
function record(provider: "redsp" | "mlscosta", ref: string, overlayRef = ref, clearances?: PublicClearances, showDescription = false): PublishedListing {
  const feed = readFeed(XML[provider]);
  const node = feed.properties.find((p) => txt(p, "ref") === ref)!;
  const s = withClearances(normalise(node, feed.format!, "test", T0, provider), clearances);
  const o: ListingOverlay = JSON.parse(readFileSync(path.join(priv, provider, "overlays", `${overlayRef}.json`), "utf8"));
  // Rules about the supplied text need a home that shows it, whatever the real overlay says today.
  if (showDescription) o.hideSuppliedDescription = false;
  const keep = new Set(o.classification.photos.filter((c) => !c.omitReason).map((c) => c.id));
  const images = s.images.filter((i) => keep.has(i.id)).map((i) => ({ id: i.id, file: `${String(i.id).padStart(2, "0")}-test.jpg` }));
  return {
    schema: 1,
    slug: publicSlug(s, ref === overlayRef ? o : {}),
    provider,
    ref,
    publishedAt: T0,
    approvedBy: "TEST",
    approvedAt: T0,
    approvedFactsHash: "test",
    updatedAt: T0,
    checkedAt: T0,
    clearances,
    supplied: toPublicSupplied(s, images, { hideDescription: o.hideSuppliedDescription }),
    overlay: toPublicOverlay(o, keep),
    media: images.map((i) => ({ id: i.id, file: i.file, width: 1, height: 1, bytes: 1, sha256: "0".repeat(64) })),
  };
}

/** Edits the <property> block of one reference in a feed (null removes it). */
function edit(xml: string, ref: string, fn: (block: string) => string | null) {
  const i = xml.indexOf(`<ref>${ref}</ref>`);
  assert.ok(i > 0, `${ref} in feed`);
  const s = xml.lastIndexOf("<property>", i);
  const e = xml.indexOf("</property>", i) + "</property>".length;
  return xml.slice(0, s) + (fn(xml.slice(s, e)) ?? "") + xml.slice(e);
}

const MLS_ENERGY: PublicClearances = { energy: { consumption: "E", emissions: "E", at: T0 } };

async function setup(records: PublishedListing[]) {
  const store = new FsStore(await mkdtemp(path.join(os.tmpdir(), "listings-test-")));
  for (const r of records) await store.setJSON(keys.live(r.slug), r);
  return store;
}

async function run(store: FsStore, feeds: Partial<Record<"redsp" | "mlscosta", string>> = {}, at = DAY2) {
  const builds: string[] = [];
  const report = await runDailyCheck({
    store,
    channel: "live",
    now: () => at,
    fetchFeed: async (p) => (feeds as Record<string, string>)[p] ?? (XML as Record<string, string>)[p],
    triggerBuild: async (reason) => void builds.push(reason),
  });
  return { report, builds };
}

const t = haveData ? test : test.skip;

t("records built for publication pass the shape check and hold no private fields", () => {
  for (const r of [record("redsp", "N8544"), record("mlscosta", "MLSC9184673", undefined, MLS_ENERGY)]) {
    assert.deepEqual(recordProblems(r), []);
    const json = JSON.stringify(r);
    for (const secret of ["listingAgency", "privateChecks", "flagsCleared", "omitReason", "Medland", "AI19770", "apinmo", "notes\":"]) assert.ok(!json.includes(secret), `${r.ref} contains ${secret}`);
  }
});

t("unchanged feeds change nothing and start no build", async () => {
  const store = await setup([record("redsp", "N8544"), record("mlscosta", "MLSC9184673", undefined, MLS_ENERGY)]);
  const { report, builds } = await run(store);
  assert.equal(report.ok, true);
  assert.deepEqual([report.unpublished.length, report.updated.length, builds.length], [0, 0, 0]);
  assert.equal(reportMail(report, { digest: false }), null);
  assert.match(reportMail(report, { digest: true })!.subject, /Weekly summary: 2 homes/);
});

t("a price change is shown as supplied, without a review, and rebuilds once", async () => {
  const store = await setup([record("redsp", "N8544"), record("mlscosta", "MLSC9184673", undefined, MLS_ENERGY)]);
  const feed = edit(XML.redsp, "N8544", (b) => b!.replace("<price>574000</price>", "<price>559000</price>"));
  const { report, builds } = await run(store, { redsp: feed });
  assert.equal(report.updated.length, 1);
  assert.equal(report.updated[0].needsReview, false);
  assert.deepEqual(builds.length, 1);
  const r = (await store.get(keys.live(record("redsp", "N8544").slug), { type: "json" })) as PublishedListing;
  assert.equal(r.supplied.priceEur, 559000);
  assert.equal(r.needsReview, undefined);
  assert.match(reportMail(report, { digest: false })!.subject, /1 home updated/);
});

t("a change of bedrooms keeps the home up but marks it for review", async () => {
  const mls = record("mlscosta", "MLSC9184673", undefined, MLS_ENERGY);
  const store = await setup([mls]);
  const feed = edit(XML.mlscosta, "MLSC9184673", (b) => b!.replace("<beds>5</beds>", "<beds>4</beds>"));
  const { report } = await run(store, { mlscosta: feed });
  const r = (await store.get(keys.live(mls.slug), { type: "json" })) as PublishedListing;
  assert.equal(r.supplied.bedrooms, 4);
  assert.ok(r.needsReview?.changes.some((c) => c.includes("bedrooms: 5 → 4")));
  assert.equal(report.needsReview.length, 1);
});

t("missing from a valid feed: taken off at once, back by itself when it returns unchanged", async () => {
  const n = record("redsp", "N8544");
  const store = await setup([n, record("mlscosta", "MLSC9184673", undefined, MLS_ENERGY)]);
  const gone = edit(XML.redsp, "N8544", () => null);
  const first = await run(store, { redsp: gone });
  assert.equal(first.report.unpublished.length, 1);
  assert.equal(await store.get(keys.live(n.slug), { type: "json" }), null);
  assert.equal(((await store.get(keys.withdrawn(n.slug), { type: "json" })) as WithdrawnEntry).kind, "missing");
  const second = await run(store, {}, new Date("2026-12-11T05:00:00Z"));
  assert.deepEqual(second.report.restored.map((x) => x.ref), ["N8544"]);
  assert.ok(await store.get(keys.live(n.slug), { type: "json" }));
});

t("a new developer restriction or an MLS new build takes the home off", async () => {
  const store = await setup([record("redsp", "N8544"), record("mlscosta", "MLSC9184673", undefined, MLS_ENERGY)]);
  const redsp = edit(XML.redsp, "N8544", (b) => b!.replace("<website>0</website>", "<website>1</website>"));
  const mlscosta = edit(XML.mlscosta, "MLSC9184673", (b) => b!.replace("<new_build>0</new_build>", "<new_build>1</new_build>"));
  const { report } = await run(store, { redsp, mlscosta });
  assert.deepEqual(report.unpublished.map((u) => u.ref).sort(), ["MLSC9184673", "N8544"]);
  assert.ok(report.unpublished.find((u) => u.ref === "N8544")!.reason.includes("agency websites"));
  assert.ok(report.unpublished.find((u) => u.ref === "MLSC9184673")!.reason.includes("new build"));
});

t("without a usable energy rating (and no written confirmation) the home comes off", async () => {
  const store = await setup([record("mlscosta", "MLSC9184673")]);
  const { report } = await run(store);
  assert.equal(report.unpublished.length, 1);
  assert.match(report.unpublished[0].reason, /energy rating/);
});

t("many homes missing at once: nothing is taken down, a person is asked", async () => {
  const store = await setup([record("redsp", "N8544"), record("redsp", "N10037", "N8544")]);
  const gone = edit(edit(XML.redsp, "N8544", () => null), "N10037", () => null);
  const { report, builds } = await run(store, { redsp: gone });
  assert.equal(report.unpublished.length, 0);
  assert.equal(report.held.length, 1);
  assert.equal(builds.length, 0);
  assert.equal(report.ok, true); // held is not a failure, but it is an action e-mail
  assert.match(reportMail(report, { digest: false })!.subject, /Action needed: homes missing/);
});

t("a broken feed changes nothing for that provider", async () => {
  const store = await setup([record("redsp", "N8544"), record("mlscosta", "MLSC9184673", undefined, MLS_ENERGY)]);
  const { report, builds } = await run(store, { redsp: XML.redsp.slice(0, 200_000) });
  assert.equal(report.providers.find((p) => p.provider === "redsp")!.status, "failed");
  assert.equal(report.providers.find((p) => p.provider === "mlscosta")!.status, "ok");
  assert.equal(report.unpublished.length + report.updated.length + builds.length, 0);
  assert.equal(report.ok, false);
  assert.match(reportMail(report, { digest: false })!.subject, /Action needed: RedSP feed problem/);
});

t("contact details appearing in a supplied description hide that text", async () => {
  const n = record("redsp", "N8544", undefined, undefined, true);
  const store = await setup([n]);
  const feed = edit(XML.redsp, "N8544", (b) => b!.replace("<en><![CDATA[", "<en><![CDATA[Call us on +34 600 123 456 today. "));
  const { report } = await run(store, { redsp: feed });
  const r = (await store.get(keys.live(n.slug), { type: "json" })) as PublishedListing;
  assert.equal(r.overlay.hideSuppliedDescription, true);
  assert.deepEqual(r.supplied.description, {});
  assert.ok(r.needsReview);
  assert.ok(report.updated[0].changes.some((c) => c.to.startsWith("hidden")));
  // The next day the hidden text is not reported again.
  const again = await run(store, { redsp: feed }, new Date("2026-12-11T05:00:00Z"));
  assert.equal(again.report.updated.length, 0);
});

t("photos of a home withdrawn more than 30 days ago are deleted", async () => {
  const n = record("redsp", "N8544");
  const store = await setup([]);
  await store.setJSON(keys.withdrawn(n.slug), { record: n, withdrawnAt: "2026-10-01T00:00:00.000Z", reason: "test", kind: "manual", by: "TEST" } satisfies WithdrawnEntry);
  await store.set(keys.media(n.slug, n.media[0].file), "x");
  await run(store);
  assert.equal((await store.list({ prefix: `media/${n.slug}/` })).blobs.length, 0);
  assert.equal(((await store.get(keys.withdrawn(n.slug), { type: "json" })) as WithdrawnEntry).mediaDeleted, true);
});

t("a text-only change waits for the next rebuild (at most 7 days) and sends no e-mail", async () => {
  const n = record("redsp", "N8544", undefined, undefined, true);
  const store = await setup([n]);
  const feed = edit(XML.redsp, "N8544", (b) => b!.replace("<en><![CDATA[", "<en><![CDATA[Newly worded opening line. "));
  const first = await run(store, { redsp: feed });
  assert.equal(first.report.updated.length, 1);
  assert.equal(first.report.updated[0].urgent, false);
  assert.equal(first.report.build, "deferred (text only)");
  assert.equal(first.builds.length, 0);
  assert.equal(reportMail(first.report, { digest: false }), null);
  const r = (await store.get(keys.live(n.slug), { type: "json" })) as PublishedListing;
  assert.ok(r.supplied.description.en?.[0].startsWith("Newly worded"));
  const later = await run(store, { redsp: feed }, new Date("2026-12-17T05:00:00Z"));
  assert.equal(later.report.updated.length, 0);
  assert.equal(later.builds.length, 1); // a week later the saved text goes live
  const after = await run(store, { redsp: feed }, new Date("2026-12-18T05:00:00Z"));
  assert.equal(after.builds.length, 0);
});

// ---------------------------------------------------------------- rolling completion dates (N8544, December 2026)

/** N8544 as published the day before `at`: RedSP's date was then "that day + 15 months". */
function rollingN8544(dayBefore: string, date: string) {
  const r = record("redsp", "N8544");
  return { ...r, checkedAt: dayBefore, supplied: { ...r.supplied, delivery: { ...r.supplied.delivery, date } } } as PublishedListing;
}
const feedWith = (fn: (block: string) => string) => edit(XML.redsp, "N8544", (b) => fn(b!));
const setDate = (b: string, d: string) => b.replace(/<delivery_date>[^<]*<\/delivery_date>/, `<delivery_date>${d}</delivery_date>`);

t("a completion date that only rolls forward with the calendar changes nothing, seven days running", async () => {
  // The real pattern of 12-19 Dec 2026: one day later every day, months 15, off plan, not key ready.
  const store = await setup([rollingN8544("2026-12-02T05:00:00.000Z", "2028-03-02")]);
  for (let day = 3; day <= 9; day++) {
    const at = new Date(`2026-12-${String(day).padStart(2, "0")}T05:00:00Z`);
    const { report, builds } = await run(store, { redsp: feedWith((b) => setDate(b, `2028-03-${String(day).padStart(2, "0")}`)) }, at);
    assert.deepEqual([report.updated.length, report.needsReview.length, builds.length, report.build], [0, 0, 0, "not needed"], `day ${day}`);
  }
  const r = (await store.get(keys.live(record("redsp", "N8544").slug), { type: "json" })) as PublishedListing;
  assert.equal(r.supplied.delivery?.date, "2028-03-09"); // the record follows the supplier quietly
  assert.equal(r.needsReview, undefined);
});

for (const [name, change] of [
  ["other months from reservation (15 → 18)", (b: string) => setDate(b, "2028-06-10").replace("<months_to_deliver>15<", "<months_to_deliver>18<")],
  ["a fixed completion date instead of months", (b: string) => setDate(b, "2027-11-30").replace(/<months_to_deliver>15<\/months_to_deliver>/, "")],
  ["a delay beyond the calendar roll (two months)", (b: string) => setDate(b, "2028-05-10")],
  ["key ready", (b: string) => b.replace("<key_ready>0<", "<key_ready>1<")],
  ["no longer off plan", (b: string) => b.replace("<off_plan>1<", "<off_plan>0<")],
] as const)
  t(`a genuine completion change is still caught: ${name}`, async () => {
    const store = await setup([rollingN8544("2026-12-09T05:00:00.000Z", "2028-03-09")]);
    const { report, builds } = await run(store, { redsp: feedWith((b) => change(setDate(b, "2028-03-10"))) });
    assert.equal(report.updated.length, 1);
    assert.ok(report.updated[0].changes.some((c) => c.label === "completion" && c.material));
    assert.equal(report.needsReview.length, 1);
    assert.equal(builds.length, 1);
  });

t("test runs never start a production build, even with an urgent change", async () => {
  const { buildStarterFor } = await import("../lib/safeguards.mts");
  const store = await setup([record("redsp", "N8544")]);
  let realBuilds = 0;
  const report = await runDailyCheck({
    store,
    channel: "preview",
    now: () => DAY2,
    fetchFeed: async () => edit(XML.redsp, "N8544", (b) => b!.replace("<price>574000</price>", "<price>559000</price>")),
    triggerBuild: buildStarterFor("local", async () => void realBuilds++),
  });
  assert.equal(report.updated.length, 1);
  assert.equal(report.build, "skipped (preview)");
  assert.equal(realBuilds, 0);
  assert.match(reportMail(report, { digest: false })!.subject, /\[test store\]/);
});
