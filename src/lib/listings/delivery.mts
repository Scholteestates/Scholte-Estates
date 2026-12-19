/**
 * Completion dates that a supplier calculates afresh every day.
 *
 * RedSP v4 gives some off-plan homes `months_to_deliver` (e.g. 15) and fills
 * `delivery_date` with "today + that many months", so the date moves forward
 * by a day every day although nothing about the home changed (N8544, December
 * 2026: seven needless production builds). Such a home has no fixed completion
 * date: the page says "approximately N months from reservation" and the daily
 * check ignores the moving date, while every real change still counts: other
 * months, a fixed date, a delay, key ready, off plan or show house.
 *
 * Shared by the website (src/lib/listings/view.ts) and the publishing scripts
 * (scripts/listings/lib/public.mts). No runtime imports: Node runs this file
 * directly in the scripts.
 */
import type { PublicSupplied } from "./types.ts";

export type Delivery = NonNullable<PublicSupplied["delivery"]>;

/**
 * How many days old the supplier's export may be when we read it. RedSP recalculates the date once
 * a day (seen between about 14:00 and 16:30 UTC, Dec 2026), so a 05:00 UTC read sees yesterday's
 * export: "day read − 1 + N months". One more day allows for a missed export. An older export, or
 * any other day, counts as a change (a review and a rebuild): the safe side.
 */
export const ROLLING_EXPORT_LAG_DAYS = 2;

const DAY = 864e5;

/** Calendar months added in UTC; the day is clamped to the month's last day (31 Jan + 1 month = 28/29 Feb). */
export function addMonthsUtc(iso: string, months: number): Date {
  const d = new Date(iso);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + months;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(d.getUTCDate(), last)));
}

/** The same, the way PHP's "+N months" and JavaScript's setMonth do it: 31 Jan + 1 month = 3 Mar (2 Mar in a leap year). */
export function addMonthsOverflowUtc(iso: string, months: number): Date {
  const d = new Date(iso);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, d.getUTCDate()));
}

const day = (d: Date) => d.toISOString().slice(0, 10);

/** Months from reservation, when the supplier gives them for a home that is not ready yet. */
export function monthsFromReservation(d?: Delivery): number | undefined {
  const n = d?.monthsAfterReservation;
  return !d?.keyReady && typeof n === "number" && Number.isFinite(n) && n > 0 ? n : undefined;
}

/** Every date a supplier export of the last ROLLING_EXPORT_LAG_DAYS + 1 days could carry for "export day + N months". */
export function rollingDates(observedAt: string, months: number): Set<string> {
  const out = new Set<string>();
  const t = Date.parse(observedAt);
  for (let k = 0; k <= ROLLING_EXPORT_LAG_DAYS; k++) {
    const exportDay = new Date(t - k * DAY).toISOString();
    out.add(day(addMonthsUtc(exportDay, months)));
    out.add(day(addMonthsOverflowUtc(exportDay, months)));
  }
  return out;
}

/**
 * True when the supplier's date is exactly "export day + N months from reservation" for an export
 * of the day it was read or up to two days before: a calculated estimate, not a commitment.
 * Exact days only, no tolerance: a date one day later than any of them (a delay) is not rolling.
 */
export function isRollingDelivery(d: Delivery | undefined, observedAt: string | undefined): boolean {
  const n = monthsFromReservation(d);
  if (!n || !d?.date || !observedAt || Number.isNaN(Date.parse(d.date)) || Number.isNaN(Date.parse(observedAt))) return false;
  return rollingDates(observedAt, n).has(d.date.slice(0, 10));
}

/**
 * The same completion promise, read at two moments. A date that only rolled forward with the
 * calendar is no change; anything else (other months, a fixed date, a delay, key ready, off plan,
 * show house) is.
 */
export function sameDelivery(before: Delivery | undefined, beforeAt: string | undefined, after: Delivery | undefined, afterAt: string | undefined): boolean {
  const flags = (d?: Delivery) => JSON.stringify([d?.monthsAfterReservation ?? null, Boolean(d?.keyReady), Boolean(d?.offPlan), Boolean(d?.showHouse)]);
  if (flags(before) !== flags(after)) return false;
  if ((before?.date ?? null) === (after?.date ?? null)) return true;
  return isRollingDelivery(before, beforeAt) && isRollingDelivery(after, afterAt);
}
