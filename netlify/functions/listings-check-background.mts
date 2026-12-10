/**
 * The daily check of the homes on the website (scripts/listings/lib/daily.mts),
 * started by listings-check with a one-time token: any other request does
 * nothing. Runs only on the production deploy, against the live store. At
 * most one e-mail per run; a weekly summary on Mondays. Errors are e-mailed,
 * never retried blindly (the token is spent).
 */
import type { Config, Context } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { timingSafeEqual } from "node:crypto";
import { keys, STORE_NAME, channelFor, type ListingStore } from "../../scripts/listings/lib/store.mts";
import { runDailyCheck } from "../../scripts/listings/lib/daily.mts";
import { reportMail } from "../../scripts/listings/lib/alerts.mts";
import { callBuildHook, downloadFeed, netlifyEnv, sendAlert } from "../../scripts/listings/lib/remote.mts";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

const dailyCheck = async (req: Request, context: Context) => {
  if (channelFor(context.deploy?.context) !== "live") return; // never on previews or branch deploys
  const store = getStore(STORE_NAME.live) as unknown as ListingStore;
  const given = req.headers.get("x-run-token") ?? "";
  const saved = (await store.get(keys.token, { type: "json" })) as { token?: string; expiresAt?: string } | null;
  if (!saved?.token || !saved.expiresAt || Date.parse(saved.expiresAt) < Date.now() || !same(given, saved.token)) {
    console.log("listings check: not started (no valid run token)");
    return;
  }
  await store.delete(keys.token);
  try {
    const report = await runDailyCheck({
      store,
      channel: "live",
      fetchFeed: (provider) => downloadFeed(provider, netlifyEnv),
      triggerBuild: (reason) => callBuildHook(reason, netlifyEnv),
      log: (m) => console.log(m),
    });
    const mail = reportMail(report, { digest: new Date(report.at).getUTCDay() === 1 });
    if (mail) await sendAlert(mail, netlifyEnv);
    console.log(`listings check done: ${report.ok ? "ok" : "needs attention"}; ${report.unpublished.length} off, ${report.updated.length} updated, build ${report.build}`);
  } catch (e) {
    const message = (e as Error).message;
    console.log(`listings check failed: ${message}`);
    await sendAlert(
      { subject: "[Scholte listings] Action needed: the daily check failed", text: `The daily check stopped with an error:\n\n${message}\n\nNothing after the error was changed. Ask Claude to look at the Netlify function log (listings-check-background), or run the check from the Mac:\n  node scripts/listings/publish.mts check-now --to live --yes` },
      netlifyEnv,
    ).catch(() => {});
  }
};

export default dailyCheck;

export const config: Config = { background: true };
