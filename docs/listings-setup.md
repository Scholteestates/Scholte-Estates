# Set-up for publishing real homes

**Done on 2026-12-10** (Christian, with Claude guiding). This page records what
exists, and how to renew or replace each item. Runbook:
[`listings-publishing.md`](listings-publishing.md).

Claude never types passwords, tokens or feed links into a website. Christian
pastes them; Claude only puts a value from `.env.local` on the clipboard and
checks the result without displaying it.

## What exists

| Item | Where it lives | Notes |
|---|---|---|
| Netlify access token "Scholte listings publishing (Mac)" | `.env.local` → `NETLIFY_AUTH_TOKEN` | **Expires 2027-12-10**: renew before then (below). Full access to the Netlify account; `.env.local` is readable only by Christian's user (`chmod 600`). |
| Netlify project ID | `.env.local` → `NETLIFY_SITE_ID` | Not secret. |
| Build hook "Listings daily check" (branch `main`) | Netlify → Manage → Build and deploy → Hooks; also `.env.local` → `LISTINGS_BUILD_HOOK` | Anyone with the address can start a production build (15 credits), so it is kept secret. |
| Netlify keys `REDSP_FEED_URL`, `MLSCOSTA_FEED_URL`, `LISTINGS_BUILD_HOOK`, `ALERT_SMTP_PASSWORD` | Netlify → Manage → **Keys and secrets** | All marked "Contains secret values". The real value is set for **Live app (Production)** only. Previews, Branches and Agent runs hold a placeholder (the words "set only in production" joined by hyphens), so previews and Netlify's AI agent never receive the real values. "Your computer" is not set. |
| 2-Step Verification for christian@scholteestates.com | Google account | Turned on 2026-12-10 (needed for app passwords). |
| Google app password "Scholte website alerts" | Only in Netlify (`ALERT_SMTP_PASSWORD`), never stored on the Mac | Login checked 2026-12-10 without sending mail. |
| Deploys from forks | Netlify → Keys and secrets → Policies: "Ask before building them" | Default; checked 2026-12-10. Strangers' pull requests never build without approval. |

The Netlify team is on the **Personal** plan. There, a key's scopes can't be
narrowed: every key reaches Builds, Functions and Runtime. That is acceptable:
- nothing in the build reads these keys;
- Netlify hides secret values in logs and fails a build that would publish
  one;
- only the daily check (a production function) uses them.

## Renewing or replacing

- **Netlify token (before 2027-12-10).** Netlify → avatar → User settings →
  Applications → Personal access tokens → New access token:
  - Expiration: Custom, one year ahead.
  - Generate, then Copy.

  Claude saves it from the clipboard as `NETLIFY_AUTH_TOKEN` in `.env.local`
  and checks it with `publish.mts status --to live`. Then delete the old token
  on the same page.
- **A provider changes a feed link.** Update `.env.local` and the Netlify key.
  In Keys and secrets, open the key's menu (…) → Edit, and paste the new value
  under Live app only. Claude can put the new value on the clipboard.
- **New build hook.** Create it, delete the old one, and update both
  `.env.local` and the Netlify key `LISTINGS_BUILD_HOOK`.
- **New Google app password** (lost, or 2-Step Verification reset). Delete the
  old one at <https://myaccount.google.com/apppasswords>, create a new one,
  and replace the Netlify key `ALERT_SMTP_PASSWORD`.
- **Adding a key the same way.** Keys and secrets → Add a key:
  1. Type the name and tick "Contains secret values".
  2. Paste the real value under Live app.
  3. Under Previews, Branches and Agent runs, type the placeholder: the words
     "set only in production" joined by hyphens.
  4. Add key.

  Never write the joined placeholder in any file of this repository, this page
  included. Netlify scans the code and output of every build for secret
  values, so a preview build would fail.

## Checks

These are run from the Mac and never print a value:

```bash
node scripts/listings/publish.mts status --to live
```

- The token and the live store: `publish.mts status --to live` shows the homes
  and the last daily check.
- The Netlify keys: names, the secret flag and contexts are listed through the
  Netlify API (Claude's helper prints names only).

After the first release with this system:
- Netlify → Logs → Functions lists `listings-check` with its next run
  (05:00 UTC daily).
- E-mails start once at least one home is published.
