/**
 * Safeguards for test runs (owner, 2026-12-19): a run against the local test
 * store or the Deploy Preview store must never start a paid production build,
 * send a real e-mail, or touch the live publication records or website.
 *
 * - The store is chosen by `--to` (local by default); only `--to live --yes`
 *   opens the website's store ("listings").
 * - Off live, the build starter handed to the daily check refuses outright
 *   (the check also skips builds off live: two independent locks).
 * - `check-now` never e-mails; its printed report says so, and off live it is
 *   headed as a test.
 */
import type { Channel } from "./store.mts";

export type Target = "local" | Channel;

/** Raised when anything tries to start a production build from a test run. */
export class TestRunRefused extends Error {}

/** The build starter for a run: the real one only for the website's own store. */
export function buildStarterFor(target: Target, real: (reason: string) => Promise<void>): (reason: string) => Promise<void> {
  if (target === "live") return real;
  return async (reason) => {
    throw new TestRunRefused(`test run (${target}): production build NOT started (${reason})`);
  };
}

/** Heading printed above every check-now report. */
export function reportBanner(target: Target): string {
  const sent = "NOT SENT: this report is printed here only; no e-mail was sent.";
  if (target === "live") return `LIVE CHECK of the website's store. ${sent}`;
  const store = target === "local" ? "the local test store (.private/listings/store-local)" : 'the Deploy Preview store ("listings-preview")';
  return `TEST RUN against ${store}. ${sent} No production build was started and the live website and its records were not touched.`;
}
