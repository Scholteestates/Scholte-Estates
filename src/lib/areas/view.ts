import "server-only";
import type { AreaExplorerLabels, PlaceView } from "@/components/area/area-explorer";
import type { Dictionary } from "@/i18n/dictionaries/en";
import type { AreaProfile } from "./types";
import { distanceM } from "./index";

export type AreaSection = {
  label: string;
  heading: string;
  lead: string;
  /** Our text about life in the area (profile `story`, or the listing's own), in place of the lead. */
  story?: string[];
  notice?: string;
  method: string;
  centre: { lat: number; lng: number };
  home?: { lat: number; lng: number };
  pinLabel?: string;
  google?: { embedUrl: string; openUrl: string };
  places: PlaceView[];
  lang: "en" | "es";
  labels: AreaExplorerLabels;
};

/**
 * Google Maps for the same spot: the embed loads only after the visitor clicks
 * (see AreaExplorer), the link opens Google Maps in a new tab. Real listings
 * point at the home; demo homes at the town (no real address exists).
 */
function googleView(at: { lat: number; lng: number }, town: string | undefined, locale: "en" | "es") {
  const q = town ? `${town}, Alicante, España` : `${at.lat},${at.lng}`;
  return {
    embedUrl: `https://www.google.com/maps?q=${encodeURIComponent(q)}&z=${town ? 14 : 16}&hl=${locale}&t=h&output=embed`,
    openUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`,
  };
}

const fill = (tpl: string, v: Record<string, string>) => tpl.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? "");

/**
 * Builds the area section. With `home` (a real listing) places get a
 * straight-line distance from the home; without it (demo homes, or a real
 * listing whose map point is withheld: `pointWithheld`) the map shows the town
 * only and no distances.
 */
export function buildAreaSection(
  area: AreaProfile,
  approved: boolean,
  dict: Dictionary,
  locale: "en" | "es",
  home?: { lat: number; lng: number },
  opts: { examplePin?: boolean; pointWithheld?: boolean; precision?: "exact" | "development" | "approximate"; story?: { heading?: { en: string; es: string }; body?: { en: string[]; es: string[] } } } = {},
): AreaSection {
  const t = dict.properties.areaMap;
  // RedSP gives one map point per development, not per home: say so on the pin, heading and distances.
  // MLS (Kyero) points carry no stated precision: they are shown as an approximate location.
  const dev = opts.precision === "development";
  const approx = opts.precision === "approximate";
  const nf = new Intl.NumberFormat(locale === "es" ? "es-ES" : "en-GB", { maximumFractionDigits: 1 });
  const dist = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${nf.format(m / 1000)} km`);
  const checked = area.places.map((p) => p.verifiedAt).sort().at(-1) ?? "";
  const date = checked
    ? new Intl.DateTimeFormat(locale === "es" ? "es-ES" : "en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date(checked))
    : "";

  const places = area.places
    .map((p, i) => ({ p, i, d: home ? distanceM(home, p) : undefined }))
    .sort((a, b) => (a.d ?? 0) - (b.d ?? 0))
    .map(({ p, i, d }) => ({
      id: `${area.id}-${i}`,
      name: p.name,
      category: p.category,
      categoryLabel: t.categories[p.category],
      lat: p.lat,
      lng: p.lng,
      note: p.note[locale],
      distance: d === undefined ? undefined : dist(d),
      sourceUrl: p.sourceUrl,
      sourceLabel: new URL(p.sourceUrl).hostname.replace(/^www\./, ""),
    }));

  // Real listings tell the story of the area (the listing's own text first, then the profile's).
  const listing = Boolean(home) || Boolean(opts.pointWithheld);
  const storyHeading = listing ? (opts.story?.heading ?? area.story?.heading)?.[locale] : undefined;
  const storyBody = listing ? (opts.story?.body ?? area.story?.body)?.[locale] : undefined;

  return {
    label: t.label,
    heading: storyHeading ?? (home ? (dev || approx ? t.headingDevelopment : t.headingListing) : fill(t.headingTown, { town: area.name })),
    lead: home ? (dev || approx ? t.leadDevelopment : t.leadListing) : fill(opts.pointWithheld ? t.leadArea : t.leadTown, { town: area.name }),
    story: storyBody?.length ? storyBody : undefined,
    notice: approved ? undefined : t.awaiting,
    method: fill(home ? (dev ? t.methodDevelopment : approx ? t.methodApproximate : t.method) : opts.pointWithheld ? t.methodArea : t.methodTown, { date }),
    centre: { lat: area.centre.lat, lng: area.centre.lng },
    // Demo homes are fictional: an optional, clearly labelled example pin at the town centre.
    home: home ?? (opts.examplePin ? { lat: area.centre.lat, lng: area.centre.lng } : undefined),
    pinLabel: home && dev ? t.developmentLocation : home && approx ? t.approximateLocation : !home && opts.examplePin ? t.exampleLocation : undefined,
    google: googleView(home ?? area.centre, home ? undefined : area.name, locale),
    places,
    lang: locale,
    labels: {
      all: t.all,
      groups: t.groups,
      home: t.home,
      mapLabel: fill(t.mapLabel, { town: area.name }),
      listTitle: t.listTitle,
      loading: t.loading,
      source: t.source,
      prev: t.prev,
      next: t.next,
      mapCaption: t.mapCaption,
      viewOurs: t.viewOurs,
      viewGoogle: t.viewGoogle,
      googleLoad: t.googleLoad,
      googleNotice: t.googleNotice,
      googleOpen: t.googleOpen,
      gestures: t.gestures,
    },
  };
}
