/**
 * Alert e-mails from the daily check (plain text, English), sent to the
 * agency mailbox. One e-mail per run at most; a weekly summary on Mondays
 * proves the check is alive even when nothing changed.
 */
import type { CheckState, RunReport } from "./daily.mts";
import { PROVIDER_NAME } from "./daily.mts";

export type Mail = { subject: string; text: string };

export const SITE_URL = "https://scholteestates.com";
const page = (slug: string) => `${SITE_URL}/en/properties/${slug}`;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The e-mail for one run, or null when there is nothing to say and no summary is due. */
export function reportMail(r: RunReport, opts: { digest: boolean }): Mail | null {
  const failed = r.providers.filter((p) => p.status === "failed");
  const action = failed.length > 0 || r.held.length > 0 || r.invalid.length > 0 || r.build === "failed";
  // Text-only supplier updates are batched quietly (they appear in the next e-mail that goes out).
  const changed = r.unpublished.length + r.updated.filter((u) => u.urgent).length + r.restored.length;
  if (!action && !changed && !opts.digest) return null;

  const tag = r.channel === "live" ? "" : " [test store]";
  const subject = action
    ? `Action needed: ${failed.length ? `${failed.map((p) => PROVIDER_NAME[p.provider]).join(" and ")} feed problem` : r.held.length ? "homes missing from a feed" : r.invalid.length ? "unreadable listing record" : "website rebuild failed"}`
    : r.unpublished.length
      ? `${plural(r.unpublished.length, "home")} taken off the website`
      : r.updated.some((u) => u.urgent)
        ? `${plural(r.updated.filter((u) => u.urgent).length, "home")} updated from the feed`
        : r.restored.length
          ? `${plural(r.restored.length, "home")} back on the website`
          : `Weekly summary: ${plural(r.published, "home")} on the website, checks OK`;

  const lines: string[] = [`Daily check of the homes on scholteestates.com, ${r.at.slice(0, 16).replace("T", " ")} UTC.`, ""];
  if (failed.length) {
    lines.push("FEED PROBLEMS (nothing was changed for these homes):");
    for (const p of failed) lines.push(`- ${PROVIDER_NAME[p.provider]}: ${p.detail}`);
    lines.push("If this repeats tomorrow, check the feed in the provider's platform.", "");
  }
  for (const h of r.held) lines.push("HELD, PLEASE CHECK:", `- ${h.reason}`, `  References: ${h.refs.join(", ")}`, "");
  if (r.invalid.length) {
    lines.push("UNREADABLE RECORDS (left off the website):");
    for (const i of r.invalid) lines.push(`- ${i.key}: ${i.problems.join(", ")}`);
    lines.push("");
  }
  if (r.unpublished.length) {
    lines.push("TAKEN OFF THE WEBSITE:");
    for (const u of r.unpublished) lines.push(`- ${u.ref} (${u.slug}): ${u.reason}`);
    lines.push("A home that is back in the feed within 30 days with the same facts returns by itself.", "");
  }
  if (r.restored.length) {
    lines.push("BACK ON THE WEBSITE (returned to the feed with the same facts):");
    for (const x of r.restored) lines.push(`- ${x.ref}: ${page(x.slug)}`);
    lines.push("");
  }
  if (r.updated.length) {
    lines.push("UPDATED FROM THE FEED (shown as supplied):");
    for (const u of r.updated) {
      lines.push(`- ${u.ref}: ${page(u.slug)}${u.needsReview ? "  (please re-read the story)" : ""}`);
      for (const c of u.changes) lines.push(`    ${c.label}: ${c.from} → ${c.to}`);
    }
    lines.push("");
  }
  if (r.needsReview.length && (opts.digest || r.updated.some((u) => u.needsReview))) {
    lines.push("STORIES TO RE-READ (supplier facts changed after approval):");
    for (const n of r.needsReview) lines.push(`- ${n.ref} since ${n.since.slice(0, 10)}: ${page(n.slug)}`);
    lines.push("Ask Claude to review and re-approve them.", "");
  }
  for (const n of r.notes) lines.push(`Note: ${n}`);
  if (r.notes.length) lines.push("");
  lines.push(
    `Homes on the website: ${r.published - r.unpublished.length + r.restored.length}.`,
    `Rebuild: ${r.build}.`,
    ...r.providers.map((p) => `${PROVIDER_NAME[p.provider]}: ${p.status} (${p.detail}).`),
    "",
    "This e-mail was sent by the website's daily listings check. Nothing here was sent to anyone else.",
  );
  return { subject: `[Scholte listings]${tag} ${subject}`, text: lines.join("\n") };
}

/** Sent by the scheduler when the previous check never finished (crash, timeout or not started). */
export function watchdogMail(state: CheckState, published: number): Mail {
  return {
    subject: "[Scholte listings] Action needed: the daily check did not complete",
    text: [
      `The daily check of the ${plural(published, "home")} on scholteestates.com has not completed since ${state.lastRunAt ? state.lastRunAt.slice(0, 16).replace("T", " ") + " UTC" : "it was set up"}.`,
      `Last fully successful check: ${state.lastOkAt ? state.lastOkAt.slice(0, 16).replace("T", " ") + " UTC" : "none yet"}.`,
      "",
      "Until it runs again, a home that is sold or withdrawn will stay on the website. Ask Claude to look at the Netlify function logs (listings-check), or run the check from the Mac with:",
      "  node scripts/listings/publish.mts check-now",
    ].join("\n"),
  };
}
