/**
 * Network side of the daily check on Netlify: feed downloads, the production
 * build hook and alert e-mails. Secrets come only from Netlify environment
 * variables (docs/listings-setup.md) and are never logged.
 */
import nodemailer from "nodemailer";
import { site } from "../../../src/config/site.ts";
import type { Mail } from "./alerts.mts";

export type Env = (key: string) => string | undefined;

/** Netlify environment variables (functions), falling back to process.env. */
export const netlifyEnv: Env = (key) => (globalThis as { Netlify?: { env: { get(k: string): string | undefined } } }).Netlify?.env.get(key) ?? process.env[key];

/** Downloads a provider's feed; errors never contain the link. */
export async function downloadFeed(provider: string, env: Env): Promise<string> {
  const key = provider === "redsp" ? "REDSP_FEED_URL" : provider === "mlscosta" ? "MLSCOSTA_FEED_URL" : "";
  const url = key ? env(key) : undefined;
  if (!url) throw new Error(`${key || provider} is not set`);
  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(300_000) });
  } catch (e) {
    throw new Error(`download failed (${(e as { cause?: { code?: string } }).cause?.code ?? (e as Error).name})`);
  }
  if (!res.ok) throw new Error(`download failed (HTTP ${res.status})`);
  return res.text();
}

/** One production build through the build hook (LISTINGS_BUILD_HOOK). */
export async function callBuildHook(reason: string, env: Env) {
  const hook = env("LISTINGS_BUILD_HOOK");
  if (!hook) throw new Error("LISTINGS_BUILD_HOOK is not set");
  const res = await fetch(`${hook}?trigger_title=${encodeURIComponent(reason)}`, { method: "POST" });
  if (!res.ok) throw new Error(`build hook answered HTTP ${res.status}`);
}

/**
 * Sends an alert from the agency mailbox to itself (Google Workspace SMTP with
 * an app password). Returns false, after logging the subject, when no password is set.
 */
export async function sendAlert(mail: Mail, env: Env): Promise<boolean> {
  const pass = env("ALERT_SMTP_PASSWORD");
  if (!pass) {
    console.log(`alert not e-mailed (ALERT_SMTP_PASSWORD not set): ${mail.subject}`);
    return false;
  }
  const user = env("ALERT_SMTP_USER") ?? site.contact.email;
  const transport = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass } });
  await transport.sendMail({ from: `"Scholte Estates website" <${user}>`, to: env("ALERT_TO") ?? user, subject: mail.subject, text: mail.text });
  return true;
}
