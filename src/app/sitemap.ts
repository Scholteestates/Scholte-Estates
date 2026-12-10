import type { MetadataRoute } from "next";
import { site } from "@/config/site";
import { locales } from "@/i18n/config";
import { getPublishedListings } from "@/lib/listings/published";

/**
 * Genuine business pages and published real homes, in both languages with
 * hreflang alternates. Fictional demo property pages are deliberately
 * excluded (they are noindex).
 */
const PAGES = ["", "/properties", "/services", "/costa-blanca", "/how-we-help", "/contact", "/legal-notice", "/privacy"];

type Entry = { path: string; priority: number; changeFrequency: "daily" | "monthly"; lastModified?: string };

export default function sitemap(): MetadataRoute.Sitemap {
  const entries: Entry[] = [
    ...PAGES.map((path) => ({
      path,
      changeFrequency: "monthly" as const,
      priority: path === "" ? 1 : path === "/legal-notice" || path === "/privacy" ? 0.3 : 0.7,
    })),
    ...getPublishedListings().map((l) => ({ path: `/properties/${l.slug}`, changeFrequency: "daily" as const, priority: 0.8, lastModified: l.updatedAt })),
  ];
  return entries.flatMap(({ path, ...rest }) =>
    locales.map((locale) => ({
      url: `${site.url}/${locale}${path}`,
      ...rest,
      alternates: {
        languages: Object.fromEntries([
          ...locales.map((l) => [l, `${site.url}/${l}${path}`]),
          ["x-default", `${site.url}/en${path}`],
        ]),
      },
    })),
  );
}
