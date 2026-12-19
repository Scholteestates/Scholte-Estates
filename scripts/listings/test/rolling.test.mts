/**
 * Rolling completion dates and test-run safeguards (owner, 2026-12-19). Pure
 * tests with invented data: they run everywhere, CI included.
 *
 *   npm run test:listings
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import type { PublicSupplied, SuppliedListing } from "../../../src/lib/listings/types.ts";
import { addMonthsOverflowUtc, addMonthsUtc, isRollingDelivery, monthsFromReservation, rollingDates, sameDelivery, type Delivery } from "../../../src/lib/listings/delivery.mts";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { diffSupplied } from "../lib/public.mts";
import { factsHash } from "../lib/feed.mts";
import { buildStarterFor, reportBanner, TestRunRefused } from "../lib/safeguards.mts";

const ROLL: Delivery = { date: "2028-03-18", monthsAfterReservation: 15, keyReady: false, offPlan: true, showHouse: false };
const READ = "2026-12-18T05:00:00.000Z";
const NEXT = "2026-12-19T05:00:00.000Z";

test("calendar months in UTC: clamped and overflowing month ends, leap years", () => {
  assert.equal(addMonthsUtc("2026-12-18T05:00:00Z", 15).toISOString().slice(0, 10), "2028-03-18");
  assert.equal(addMonthsUtc("2027-01-31T00:00:00Z", 1).toISOString().slice(0, 10), "2027-02-28");
  assert.equal(addMonthsUtc("2027-11-30T23:30:00Z", 3).toISOString().slice(0, 10), "2028-02-29"); // leap year
  assert.equal(addMonthsUtc("2026-11-30T05:00:00Z", 15).toISOString().slice(0, 10), "2028-02-29");
  assert.equal(addMonthsOverflowUtc("2027-01-31T00:00:00Z", 1).toISOString().slice(0, 10), "2027-03-03");
  assert.equal(addMonthsOverflowUtc("2027-12-31T00:00:00Z", 2).toISOString().slice(0, 10), "2028-03-02"); // leap year
  // Either month-end convention the supplier uses is recognised, for exports up to two days old.
  const end = rollingDates("2026-11-30T05:00:00Z", 15);
  for (const d of ["2028-02-29", "2028-03-01", "2028-02-28"]) assert.ok(end.has(d), d);
  assert.ok(!end.has("2028-03-02"));
});

test("rolling means exactly 'export day + N months' for an export of the read day or up to two days before", () => {
  const at = "2026-12-19T05:00:00.000Z";
  for (const d of ["2028-03-19", "2028-03-18", "2028-03-17"]) assert.equal(isRollingDelivery({ ...ROLL, date: d }, at), true, d);
  for (const d of ["2028-03-20", "2028-03-22", "2028-03-24", "2028-03-16", "2028-03-01"]) assert.equal(isRollingDelivery({ ...ROLL, date: d }, at), false, d);
  assert.equal(isRollingDelivery({ ...ROLL, keyReady: true }, READ), false);
  assert.equal(isRollingDelivery({ date: "2028-03-18", keyReady: false }, READ), false);
  assert.equal(isRollingDelivery(ROLL, undefined), false);
  assert.equal(monthsFromReservation(ROLL), 15);
  assert.equal(monthsFromReservation({ ...ROLL, keyReady: true }), undefined);
  assert.equal(monthsFromReservation({ ...ROLL, monthsAfterReservation: 0 }), undefined);
});

test("the daily roll is the same promise; every genuine change is not", () => {
  const next = { ...ROLL, date: "2028-03-19" };
  assert.equal(sameDelivery(ROLL, READ, next, NEXT), true);
  assert.equal(sameDelivery(ROLL, READ, { ...ROLL, date: "2028-03-25" }, "2026-12-25T05:00:00Z"), true); // a week of failed checks
  assert.equal(sameDelivery(ROLL, READ, next, undefined), false); // without reading times, a date change counts
  // Genuine delays of a few days are caught (the reviewer's question, 19 Dec 2026).
  for (const days of [1, 3, 5, 6, 7]) {
    const late = new Date(Date.parse("2028-03-19") + days * 864e5).toISOString().slice(0, 10);
    assert.equal(sameDelivery(ROLL, READ, { ...ROLL, date: late }, NEXT), false, `${days}-day delay`);
  }
  assert.equal(sameDelivery(ROLL, READ, { ...ROLL, date: "2028-05-19" }, NEXT), false); // two months
  // Months from reservation changed.
  assert.equal(sameDelivery(ROLL, READ, { ...next, monthsAfterReservation: 18, date: "2028-06-19" }, NEXT), false);
  assert.equal(sameDelivery(ROLL, READ, { ...next, monthsAfterReservation: 14, date: "2028-02-19" }, NEXT), false);
  // Rolling → fixed: the supplier drops the months (caught at once, whatever the date) …
  assert.equal(sameDelivery(ROLL, READ, { date: "2028-03-19", keyReady: false, offPlan: true, showHouse: false }, NEXT), false);
  // … or keeps the months but freezes a date: caught once the frozen date falls out of the two-day export window.
  const frozen = { ...ROLL, date: "2028-03-19" };
  assert.equal(sameDelivery(ROLL, READ, frozen, NEXT), true); // day 1: indistinguishable from the roll
  assert.equal(sameDelivery(frozen, NEXT, frozen, "2026-12-20T05:00:00Z"), true); // unchanged reading = no change
  assert.equal(sameDelivery(ROLL, READ, frozen, "2026-12-22T05:00:00Z"), false); // three days later: caught
  // A fixed date close to the rolling estimate but outside the export window.
  assert.equal(sameDelivery(ROLL, READ, { ...ROLL, date: "2028-03-21" }, NEXT), false);
  assert.equal(sameDelivery(ROLL, READ, { ...next, keyReady: true }, NEXT), false);
  assert.equal(sameDelivery(ROLL, READ, { ...next, offPlan: false }, NEXT), false);
  assert.equal(sameDelivery(ROLL, READ, { ...next, showHouse: true }, NEXT), false);
  // Fixed dates: any move is a change, a same date is not.
  const fixed: Delivery = { date: "2027-12-01", keyReady: false, offPlan: false, showHouse: false };
  assert.equal(sameDelivery(fixed, READ, { ...fixed }, NEXT), true);
  assert.equal(sameDelivery(fixed, READ, { ...fixed, date: "2027-12-02" }, NEXT), false);
});

test("repeated and late supplier exports: same-day reads, a stale export, a missed day", () => {
  // Afternoon export already in (16:36 UTC, 16 Dec): today + 15; the next morning still that export.
  assert.equal(sameDelivery({ ...ROLL, date: "2028-03-16" }, "2026-12-16T16:36:00Z", { ...ROLL, date: "2028-03-16" }, "2026-12-17T05:00:00Z"), true);
  // Two reads the same day across the export (13:55 and 16:36 UTC).
  assert.equal(sameDelivery({ ...ROLL, date: "2028-03-15" }, "2026-12-16T13:55:00Z", { ...ROLL, date: "2028-03-16" }, "2026-12-16T16:36:00Z"), true);
  // Export missed one day (date two days behind the read day): still the roll.
  assert.equal(sameDelivery({ ...ROLL, date: "2028-03-17" }, "2026-12-18T05:00:00Z", { ...ROLL, date: "2028-03-17" }, "2026-12-19T05:00:00Z"), true);
  // Export three days stale: treated as a change (a review and one build), never silently.
  assert.equal(sameDelivery({ ...ROLL, date: "2028-03-17" }, "2026-12-18T05:00:00Z", { ...ROLL, date: "2028-03-17" }, "2026-12-21T05:00:00Z"), true); // unchanged date: no change
  assert.equal(sameDelivery({ ...ROLL, date: "2028-03-17" }, "2026-12-18T05:00:00Z", { ...ROLL, date: "2028-03-18" }, "2026-12-22T05:00:00Z"), false);
});

/** Our own saved RedSP feeds (private; skipped where they are not, e.g. CI): every listing with months matches. */
const FEEDS = path.resolve(import.meta.dirname, "../../../.private/listings/redsp/feeds");
(existsSync(FEEDS) ? test : test.skip)("every saved RedSP feed: each listing with months from reservation reads as rolling", () => {
  let checked = 0;
  for (const f of readdirSync(FEEDS).filter((n) => /^redsp-v4-\d{8}T\d{6}Z\.xml$/.test(n))) {
    const m = f.match(/(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z/)!;
    const at = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`;
    const xml = readFileSync(path.join(FEEDS, f), "utf8");
    for (const p of xml.split("<property>").slice(1)) {
      const months = Number(p.match(/<months_to_deliver>(\d+)</)?.[1] ?? 0);
      const date = p.match(/<delivery_date>([^<]+)</)?.[1];
      if (!months || !date || /<key_ready>1</.test(p)) continue;
      assert.ok(isRollingDelivery({ date, monthsAfterReservation: months, keyReady: false }, at), `${f}: ${date} with ${months} months`);
      checked++;
    }
  }
  assert.ok(checked > 100, `checked ${checked}`);
});

const supplied = (delivery: Delivery): PublicSupplied =>
  ({ source: { provider: "redsp", providerRef: "X1", updatedAt: "" }, priceEur: 100000, bedrooms: 3, bathrooms: 2, delivery, images: [] }) as unknown as PublicSupplied;

test("the daily comparison ignores the roll only when it knows when each date was read", () => {
  assert.deepEqual(diffSupplied(supplied(ROLL), supplied({ ...ROLL, date: "2028-03-19" }), { before: READ, after: NEXT }), []);
  const blind = diffSupplied(supplied(ROLL), supplied({ ...ROLL, date: "2028-03-19" }));
  assert.equal(blind.length, 1);
  const months = diffSupplied(supplied(ROLL), supplied({ ...ROLL, monthsAfterReservation: 18, date: "2028-06-19" }), { before: READ, after: NEXT });
  assert.deepEqual(months.map((c) => [c.label, c.material]), [["completion", true]]);
});

const listing = (delivery: Delivery, feedReadAt: string) =>
  ({ source: { feedReadAt }, priceEur: 1, typeSupplied: "Villa", town: "T", bedrooms: 1, bathrooms: 1, pool: "none", images: [], delivery }) as unknown as SuppliedListing;

test("an approval survives the daily roll, not a real completion change", () => {
  assert.equal(factsHash(listing(ROLL, READ)), factsHash(listing({ ...ROLL, date: "2028-03-19" }, NEXT)));
  assert.notEqual(factsHash(listing(ROLL, READ)), factsHash(listing({ ...ROLL, monthsAfterReservation: 18, date: "2028-06-19" }, NEXT)));
  assert.notEqual(factsHash(listing(ROLL, READ)), factsHash(listing({ ...ROLL, date: "2028-05-19" }, NEXT)));
});

test("homes without a rolling date keep exactly their old approval fingerprint", () => {
  const fixed: Delivery = { date: "2027-12-01", keyReady: false, offPlan: false, showHouse: false };
  const s = listing(fixed, READ);
  const legacy = createHash("sha256")
    .update(JSON.stringify({ price: 1, priceTo: undefined, type: "Villa", town: "T", beds: 1, baths: 1, built: undefined, useful: undefined, plot: undefined, terrace: undefined, pool: "none", energy: undefined, restrictions: undefined, delivery: fixed, images: 0 }))
    .digest("hex")
    .slice(0, 16);
  assert.equal(factsHash(s), legacy);
});

test("test runs refuse to start a production build; the live run uses the real one", async () => {
  let real = 0;
  const start = async () => void real++;
  for (const target of ["local", "preview"] as const) {
    await assert.rejects(buildStarterFor(target, start)("x"), TestRunRefused);
    assert.match(reportBanner(target), /^TEST RUN .*NOT SENT.*No production build/);
  }
  assert.equal(real, 0);
  await buildStarterFor("live", start)("x");
  assert.equal(real, 1);
  assert.match(reportBanner("live"), /^LIVE CHECK.*NOT SENT/);
});
