import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * A home that became an option of another listing (overlay `optionOf`, owner 2026-12-11) has no
 * page of its own any more: its old address moves permanently to that listing's page. The
 * published homes are fetched into .published/ before the build (netlify/plugins/published-listings),
 * so the list matches the deploy; without the file there is nothing to redirect.
 */
function optionRedirects() {
  type Rec = { slug?: string; ref?: string; provider?: string; overlay?: { optionOf?: string } };
  let list: Rec[] = [];
  try {
    const raw = JSON.parse(readFileSync(path.join(process.cwd(), ".published", "listings.json"), "utf8")) as { listings?: unknown };
    list = Array.isArray(raw.listings) ? (raw.listings as Rec[]) : [];
  } catch {
    return [];
  }
  return list.flatMap((l) => {
    const lead = l.overlay?.optionOf ? list.find((x) => x.ref === l.overlay?.optionOf && x.provider === l.provider && !x.overlay?.optionOf) : undefined;
    return l.slug && lead?.slug && lead.slug !== l.slug
      ? [{ source: `/:lang([a-z]{2})/properties/${l.slug}`, destination: `/:lang/properties/${lead.slug}`, permanent: true }]
      : [];
  });
}

const nextConfig = (phase: string): NextConfig => ({
  // Private listing previews (`page.preview.tsx`, `route.preview.ts`) exist only
  // on the local dev server; production builds never contain them.
  pageExtensions: phase === PHASE_DEVELOPMENT_SERVER ? ["tsx", "ts", "preview.tsx", "preview.ts"] : ["tsx", "ts"],
  cacheComponents: true,
  partialPrefetching: true,
  // No "N" badge on the local dev server, so private previews look like the
  // live page (owner's request, 2026-12-10). Errors still show; production
  // never has the badge.
  devIndicators: false,
  redirects: async () => optionRedirects(),
  // Published real homes (fetched before the build into the git-ignored
  // .published folder) are read by server code; ship the file with every
  // server route so a page rendered on request sees the same homes.
  outputFileTracingIncludes: {
    "/**": ["./.published/listings.json"],
  },
  experimental: {
    // A single branded 404 for every unmatched URL (root layout is under [lang]).
    globalNotFound: true,
  },
  images: {
    // 90 is used for the logo so its fine lettering stays crisp.
    qualities: [75, 90],
    // A short list of widths keeps the number of image variants (and the
    // hosting image-transformation allowance) small; the source files are
    // 1672 px wide, so nothing larger is ever needed.
    deviceSizes: [640, 828, 1080, 1440, 1920],
    imageSizes: [96, 256, 384],
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 31536000,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
});

export default nextConfig;
