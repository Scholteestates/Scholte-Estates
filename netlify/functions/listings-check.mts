/**
 * Every morning (05:00 UTC): starts the daily check of the homes on the
 * website and watches that the previous check completed. Scheduled functions
 * run only on the published production deploy and have 30 seconds, so the
 * check itself runs in listings-check-background (15 minutes), started with
 * a one-time token kept in the store. "Run now" in the Netlify UI (Functions →
 * listings-check) starts a check by hand. docs/listings-publishing.md
 */
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { randomBytes } from "node:crypto";
import { keys, STORE_NAME, type ListingStore } from "../../scripts/listings/lib/store.mts";
import { readPublished, readState } from "../../scripts/listings/lib/daily.mts";
import { watchdogMail } from "../../scripts/listings/lib/alerts.mts";
import { netlifyEnv, sendAlert } from "../../scripts/listings/lib/remote.mts";

const HOURS = 36e5;

const startCheck = async () => {
  const store = getStore(STORE_NAME.live) as unknown as ListingStore;
  const state = await readState(store);
  const { records } = await readPublished(store);
  const now = Date.now();
  if (!records.length) {
    console.log("listings check: no published homes, nothing to check");
    return;
  }
  if (state.lastRunAt && now - Date.parse(state.lastRunAt) > 30 * HOURS && !(state.lastWatchdogAt && now - Date.parse(state.lastWatchdogAt) < 20 * HOURS)) {
    await sendAlert(watchdogMail(state, records.length), netlifyEnv).catch((e) => console.log(`watchdog alert failed: ${(e as Error).message}`));
    await store.setJSON(keys.state, { ...state, lastWatchdogAt: new Date(now).toISOString() });
  }
  const token = randomBytes(32).toString("hex");
  await store.setJSON(keys.token, { token, expiresAt: new Date(now + 10 * 60_000).toISOString() });
  const res = await fetch(`${netlifyEnv("URL")}/.netlify/functions/listings-check-background`, { method: "POST", headers: { "x-run-token": token } });
  console.log(`listings check: background run requested (HTTP ${res.status}) for ${records.length} home(s)`);
};

export default startCheck;

export const config: Config = { schedule: "0 5 * * *" };
