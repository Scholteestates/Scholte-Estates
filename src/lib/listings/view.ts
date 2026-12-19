import "server-only";
import { placeDetail, townName } from "@/lib/listings/names";
import { mailto, site, tel } from "@/config/site";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { formatPrice } from "@/lib/properties/helpers";
import { areaById, areaForPlace } from "@/lib/areas";
import { buildAreaSection } from "@/lib/areas/view";
import type { DescBlock, KeyFact, RoomLayout, StoryPicture, StoryView } from "@/components/property/property-story";
import type { GalleryItem } from "@/components/property/story-gallery";
import type { HomeOption, ImmersivePicture, ImmersiveScene, ImmersiveView } from "@/components/property/immersive-story";
import type { ViewerItem } from "@/components/property/gallery-viewer";
import type { OverlayScene, PhotoClassification, PublicOverlay, PublicSupplied, Text } from "./types";
import { monthsFromReservation } from "./delivery.mts";

/**
 * One page builder for real listings, shared by the private preview (local dev
 * server, `page.preview.tsx`) and the published page (`/[lang]/properties/[slug]`).
 * The public mode drops every preview badge and notice; the review panel is
 * added by the preview route only. Supplied facts are shown as supplied.
 */

/** Supplied facts and our story: a private preview (BuiltListing) or a published home (PublishedListing). */
export type ListingViewSource = {
  supplied: Omit<PublicSupplied, "images"> & { images: { id: number; file?: string }[] };
  overlay: PublicOverlay;
};

export type ListingViewOptions = {
  /** "preview": private review on the local dev server; "public": the published page. */
  mode: "preview" | "public";
  /** URL of one of this listing's image files. */
  media: (file: string) => string;
  /** Serve the files as they are instead of through the image optimiser. */
  unoptimized: boolean;
  /**
   * Pixel size of one of this listing's image files, when known: lets a plan keep its space before it
   * loads. `blur` is a tiny blurred copy (data URL) shown until a photo has loaded.
   */
  size?: (file: string) => ImageSize | undefined;
  /**
   * When the data was last confirmed (preview: build time; public: the daily check), as an ISO date.
   * Date-dependent wording compares against it instead of the clock, so prerendering stays stable.
   */
  asOf: string;
  /**
   * The listings shown as options of this one (overlay `optionOf` = this listing's reference),
   * each with the URL of its own image files. Only the ones the `options` scene names are used.
   */
  options?: { listing: ListingViewSource; media: (file: string) => string; size?: (file: string) => ImageSize | undefined }[];
};

export type ImageSize = { width: number; height: number; blur?: string };

export type ListingView = { kind: "immersive"; view: ImmersiveView } | { kind: "chapters"; view: StoryView };

const LAYOUT_FOR_KIND: Record<string, RoomLayout> = { living: "a", kitchen: "b", bedroom: "a", bathroom: "c" };

/**
 * Supplied descriptions arrive as plain lines; the wording is kept exactly as
 * supplied, only its structure is restored. Kinds are read from the English
 * text (headings there are in Title Case) and reused for the Spanish text when
 * both have the same lines, since Spanish headings are in sentence case.
 */
type LineKind = "p" | "h" | "li";

function lineKinds(lines: string[]): LineKind[] {
  const kinds: LineKind[] = [];
  lines.forEach((line, i) => {
    const short = line.length <= 90 && !/[.!?:]$/.test(line);
    const words = line.split(/\s+/).filter((w) => w.length > 3);
    const title = words.length > 0 && words.filter((w) => /^[A-Z]/.test(w)).length / words.length >= 0.6;
    const prev = kinds[i - 1];
    if (!short) kinds.push("p");
    else if (/ [–-] /.test(line)) kinds.push("li");
    else if (title) kinds.push("h");
    else if (prev === "li" || (prev === "p" && lines[i - 1].endsWith(":"))) kinds.push("li");
    else kinds.push("h");
  });
  return kinds;
}

function toBlocks(lines: string[], kinds: LineKind[]): DescBlock[] {
  const blocks: DescBlock[] = [];
  lines.forEach((text, i) => {
    const prev = blocks[blocks.length - 1];
    if (kinds[i] === "li") {
      if (prev?.kind === "ul") prev.items.push(text);
      else blocks.push({ kind: "ul", items: [text] });
    } else blocks.push({ kind: kinds[i], text });
  });
  return blocks;
}

export const fill = (tpl: string, v: Record<string, string | number>) => tpl.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

/** Name, one-line summary and cover photo file of a listing, for metadata and cards. */
export function listingBasics(l: ListingViewSource, locale: Locale) {
  const o = l.overlay;
  const coverId = o.hero?.image ?? o.cover;
  return {
    name: o.name[locale],
    summary: o.summary[locale],
    coverFile: l.supplied.images.find((i) => i.id === coverId)?.file ?? l.supplied.images.find((i) => i.id === o.cover)?.file,
    coverAlt: o.classification.photos.find((c) => c.id === coverId)?.alt[locale] ?? o.name[locale],
  };
}

/** Our story with each number kept on one line with its unit ("99 m²", "1,4 km"): no "99 / m²" breaks on phones. */
function keepUnits<T>(x: T): T {
  return JSON.parse(JSON.stringify(x).replace(/(\d) (m²|km|m)(?![\p{L}\d²])/gu, "$1\u00a0$2")) as T;
}

export function buildListingView(l: ListingViewSource, locale: Locale, dict: Dictionary, opts: ListingViewOptions): ListingView | null {
  const preview = opts.mode === "preview";
  const t = dict.properties;
  const L = t.listing;
  const s = t.story;
  const d = l.supplied;
  const o = keepUnits(l.overlay);
  /** MLS Costa homes are resales described by another agency; RedSP homes come from developers. */
  const mls = d.source.provider === "mlscosta";
  const P = {
    photo: mls ? L.photoAgency : L.photo,
    priceSupplied: mls ? L.priceSuppliedAgency : L.priceSupplied,
    priceShort: mls ? L.priceShortAgency : L.priceShort,
    descriptionSource: mls ? L.descriptionSourceAgency : L.descriptionSource,
    featuresNote: mls ? L.featuresNoteAgency : L.featuresNote,
    source: mls ? L.sourceMls : "RedSP",
    descriptionTitle: mls ? L.descriptionTitleAgency : L.descriptionTitle,
    openQuestionsTitle: mls ? L.openQuestionsTitleAgency : L.openQuestionsTitle,
    enquiryBody: mls ? L.enquiryBodyAgency : L.enquiryBody,
    enquiryNote: mls ? L.enquiryNoteAgency : L.enquiryNote,
    galleryLead: mls ? L.galleryLeadAgency : L.galleryLead,
  };
  const num = (n: number) => new Intl.NumberFormat(locale === "es" ? "es-ES" : "en-GB", { maximumFractionDigits: 1 }).format(n);
  const m2 = (n?: number) => (n ? `${num(n)}\u00a0m²` : undefined);
  const tx = (x?: Text) => x?.[locale];

  const photos = new Map(o.classification.photos.map((c) => [c.id, c]));
  /** The image file for this language: our Spanish version (e.g. a plan with Spanish room names) on the Spanish page. */
  const fileOf = (i?: { file?: string; fileEs?: string }) => (locale === "es" && i?.fileEs ? i.fileEs : i?.file);
  const fileFor = (id: number) => fileOf(d.images.find((i) => i.id === id));

  /**
   * Owner's direction (2026-12-10): the page presents the home, never explains
   * it away. Photographs carry no label (show-home and example-plan badges are
   * gone); only a computer visualisation says what it is, in one small badge.
   * Classification details stay in the private review panel.
   */
  const labelFor = (c?: PhotoClassification): { note: string; badge?: string } => {
    if (c?.origin === "render") return { note: L.render, badge: L.renderBadge };
    if (c?.origin === "drawing") return { note: L.floorPlan };
    if (c?.builderHome) return { note: L.builderHome, badge: L.builderHomeBadge };
    return { note: "" };
  };

  const pic = (id: number): StoryPicture | null => {
    const file = fileFor(id);
    const c = photos.get(id);
    if (!file || !c) return null;
    return { src: opts.media(file), alt: c.alt[locale], unoptimized: opts.unoptimized, ...labelFor(c) };
  };

  const cover = pic(o.cover);
  if (!cover) return null;

  /** Only a real grade (A–G) is shown as a rating; codes such as "X" mean the listing does not state one. */
  const grade = (v: string) => (/^[A-G]$/i.test(v.trim()) ? v.trim().toUpperCase() : L.energyNotStated);

  const hide = new Set(o.withheldFacts ?? []);
  /** "over three floors" beside the built area: a villa's floor area next to its plot size has to add up at a glance. */
  const floorsNote = o.floors && o.floors > 1 ? fill(L.overFloors, { n: L.floorWords[o.floors - 2] ?? String(o.floors) }) : undefined;
  const dateFmt = (iso: string) => new Intl.DateTimeFormat(locale === "es" ? "es-ES" : "en-GB", { month: "long", year: "numeric" }).format(new Date(iso));

  /**
   * Price, rooms, sizes, completion and the facts table of one listing: this one, or one of its
   * options (same home type, same story: our withheld facts and floors apply to every option).
   */
  const factsOf = (x: ListingViewSource["supplied"]) => {
    const typeLabel = x.type in t.types ? t.types[x.type as keyof typeof t.types] : x.typeSupplied;
    const terraceM2 = hide.has("terrace") ? undefined : x.terraceM2;
    const builtM2 = hide.has("built") ? undefined : x.builtM2;
    const usefulM2 = hide.has("useful") ? undefined : x.usefulM2;
    const plotM2 = hide.has("plot") ? undefined : x.plotM2;
    const keyFacts: KeyFact[] = [
      [t.specs.beds, String(x.bedrooms)],
      [t.specs.baths, String(x.bathrooms)],
      // The built area, or the living space where the built figure is withheld.
      ...(builtM2 ? ([[t.specs.built, m2(builtM2)!, floorsNote]] as KeyFact[]) : usefulM2 ? ([[L.useful, m2(usefulM2)!]] as KeyFact[]) : []),
      // Without a plot, the terrace takes its place only when it is a real outdoor room: a balcony-size
      // terrace under the price undersells the home (owner's review, 2026-12-10); it stays in the facts table.
      ...(plotM2 ? ([[t.specs.plot, m2(plotM2)!]] as KeyFact[]) : terraceM2 && terraceM2 >= 10 ? ([[t.specs.terrace, m2(terraceM2)!]] as KeyFact[]) : []),
    ];
    const condition = o.conditionLabel?.[locale] ?? t.condition[x.condition];
    /** Key ready when the supplier says so; otherwise the expected completion month. */
    /** A supplier date already in the past says nothing about this home (RedSP fills one for every listing): shown only while it lies ahead. */
    const ahead = x.delivery?.date && x.delivery.date.slice(0, 7) >= opts.asOf.slice(0, 7) ? x.delivery.date : undefined;
    /**
     * Months from reservation (RedSP `months_to_deliver`): the supplier's date is then "today + N
     * months", recalculated daily, so the page states the months as an estimate, never a fixed date
     * (owner, 2026-12-19; src/lib/listings/delivery.mts).
     */
    const months = monthsFromReservation(x.delivery);
    const rolling = months ? fill(L.rolling, { n: String(months) }) : undefined;
    const status = hide.has("completion") ? undefined : x.delivery?.keyReady ? L.keyReady : rolling ?? (ahead ? fill(L.expected, { date: dateFmt(ahead) }) : undefined);
    const completion: [string, string] | undefined =
      mls || hide.has("completion") ? undefined : x.delivery?.keyReady ? [L.keyReady, ""] : rolling ? [L.completionShort, rolling] : ahead ? [L.completionShort, dateFmt(ahead)] : undefined;
    const specs: [string, string][] = [
      [t.specs.price, formatPrice(x.priceEur, locale)],
      [t.specs.type, typeLabel],
      [t.specs.condition, condition],
      [t.specs.location, `${townName(x.town)}, ${x.province}`],
      [t.specs.beds, String(x.bedrooms)],
      [t.specs.baths, String(x.bathrooms)],
      ...([
        [t.specs.built, m2(builtM2)],
        [L.floors, o.floors && o.floors > 1 && builtM2 ? String(o.floors) : undefined],
        [L.useful, m2(usefulM2)],
        [t.specs.plot, m2(plotM2)],
        [t.specs.terrace, m2(terraceM2)],
        [L.parking, x.parkingSpaces ? String(x.parkingSpaces) : undefined],
      ].filter(([, v]) => v) as [string, string][]),
      // "Pool: None" says nothing for the home and can be wrong when a feed spells its pool differently.
      ...(x.pool === "none" || hide.has("pool") ? [] : ([[t.specs.pool, t.specs.poolTypes[x.pool]]] as [string, string][])),
      ...(x.energy ? ([[`${L.energy} · ${L.consumption}`, grade(x.energy.consumption)], [`${L.energy} · ${L.emissions}`, grade(x.energy.emissions)]] as [string, string][]) : []),
      ...(mls || !status ? [] : ([[L.completion, status]] as [string, string][])),
      [t.specs.reference, x.source.providerRef],
    ];
    return { typeLabel, builtM2, plotM2, terraceM2, keyFacts, condition, status, completion, specs };
  };
  const own = factsOf(d);

  /**
   * Several listings of one home type shown as one home (owner, 2026-12-11): the options the
   * `options` scene names that are available, in its order. This listing must be one of them.
   */
  const optionScene = o.scenes?.find((sc) => sc.kind === "options") as Extract<OverlayScene, { kind: "options" }> | undefined;
  type Choice = { item: Extract<OverlayScene, { kind: "options" }>["items"][number]; src: ListingViewSource; media: (file: string) => string; size?: ListingViewOptions["size"] };
  const found: Choice[] = (optionScene?.items ?? []).flatMap((item): Choice[] => {
    if (item.ref === d.source.providerRef) return [{ item, src: l, media: opts.media, size: opts.size }];
    const sib = opts.options?.find((x) => x.listing.supplied.source.providerRef === item.ref && x.listing.overlay.optionOf === d.source.providerRef);
    return sib ? [{ item, src: sib.listing, media: sib.media, size: sib.size }] : [];
  });
  const choices = found.length >= 2 && found.some((c) => c.src === l) ? found : [];
  const multi = choices.length > 0;
  const all = multi ? choices.map((c) => factsOf(c.src.supplied)) : [own];
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  /** The rows every option shares; the ones that differ are shown per option. */
  const shared = <R,>(lists: R[][]): R[] => lists[0].filter((r) => lists.every((rows) => rows.some((x) => same(x, r))));
  const priceText = formatPrice(Math.min(...(multi ? choices.map((c) => c.src.supplied.priceEur) : [d.priceEur])), locale);
  /** "From €314,000" when there is a choice. */
  const priceLine = multi ? fill(L.fromPrice, { price: priceText }) : priceText;
  const ref = multi ? choices.map((c) => c.src.supplied.source.providerRef).join(" · ") : d.source.providerRef;
  const energy = multi && !choices.every((c) => same(c.src.supplied.energy, d.energy)) ? undefined : d.energy;
  const keyFacts = multi ? shared(all.map((f) => f.keyFacts)) : own.keyFacts;
  const completion = all.every((f) => same(f.completion, own.completion)) ? own.completion : undefined;
  const specs: [string, string][] = multi
    ? [[t.specs.price, priceLine], ...shared(all.map((f) => f.specs)).filter(([k]) => k !== t.specs.price && k !== t.specs.reference), [t.specs.reference, ref]]
    : own.specs;
  const { typeLabel, condition } = own;

  const withheld = new Set((o.withheldDistances ?? []).map((w) => w.key));
  const distances: [string, string][] = d.distances
    .filter((x) => !withheld.has(x.key))
    .map((x) => [x.label[locale], x.metres >= 1000 ? `${num(x.metres / 1000)}\u00a0km` : `${num(x.metres)}\u00a0m`]);

  const rooms = o.chapters.flatMap((c) => {
    const image = pic(c.image);
    if (!image) return [];
    return [
      {
        id: c.kind,
        label: L.rooms[c.kind],
        heading: c.heading[locale],
        body: c.body[locale],
        image,
        fullBleed: c.kind === "outdoor",
        layout: LAYOUT_FOR_KIND[c.kind] ?? "a",
      },
    ];
  });

  const gallery: GalleryItem[] = d.images.flatMap((img) => {
    const c = photos.get(img.id);
    const file = fileOf(img);
    if (!file || !c || c.omitReason) return [];
    const { note, badge } = labelFor(c);
    return [
      {
        src: opts.media(file),
        alt: c.alt[locale],
        title: L.rooms[c.room],
        caption: c.caption[locale],
        label: L.rooms[c.room],
        note,
        badge,
        unoptimized: opts.unoptimized,
      },
    ];
  });

  const en = d.description.en ?? [];
  const lines = o.hideSuppliedDescription ? [] : (d.description[locale] ?? en);
  const description = toBlocks(lines, lines.length === en.length ? lineKinds(en) : lineKinds(lines));

  // The overlay's own choice; otherwise the neighbourhood's profile first (e.g. Lomas de Cabo Roig), then the town's.
  const townArea = o.areaProfile ? areaById(o.areaProfile) : areaForPlace(d.locationDetail, d.town);
  const areaScene = o.scenes?.find((s) => s.kind === "area") as Extract<OverlayScene, { kind: "area" }> | undefined;
  const name = o.name[locale];
  const waText = fill(L.whatsappText, { name, ref });
  /** Preview-only: every page says it is a private preview, not an offer. */
  const notice = preview ? L.previewNotice : undefined;

  const view: StoryView = {
    backHref: `/${locale}/properties`,
    backLabel: t.detail.back,
    name,
    eyebrow: `${condition} · ${typeLabel}`,
    place: `${townName(d.town)}, ${d.province}`,
    tagline: o.summary[locale],
    badges: preview ? [L.previewBadge] : [],
    price: priceLine,
    priceNotes: [o.priceNote?.[locale], L.taxesUnknown].filter((x): x is string => Boolean(x)),
    priceFacts: energy ? [[`${L.energy}:`, `${L.consumption} ${grade(energy.consumption)} · ${L.emissions} ${grade(energy.emissions)}`]] : undefined,
    keyFacts,
    notice,
    cover,
    rooms,
    // No illustrative setting for real listings; the area map shows checked places only.
    setting: undefined,
    area: townArea ? buildAreaSection(townArea.area, townArea.approved, dict, locale, o.locationWithheld ? undefined : d.coordinates, { pointWithheld: o.locationWithheld, precision: d.locationPrecision === "exact" ? "exact" : d.locationPrecision === "development" ? "development" : "approximate", story: { heading: areaScene?.heading, body: areaScene?.story } }) : undefined,
    facts: {
      overview: s.overview,
      description,
      descriptionSource: P.descriptionSource,
      featuresTitle: t.detail.features,
      features: (multi ? d.features.filter((f) => choices.every((c) => c.src.supplied.features.some((g) => g.en === f.en))) : d.features).filter((f) => !(o.omitFeatures ?? []).includes(f.en) && !(hide.has("pool") && /\bpool\b/i.test(f.en))).map((f) => f[locale]),
      featuresNote: P.featuresNote,
      detailsTitle: t.detail.details,
      specs,
      extra: { title: L.distancesTitle, items: distances, note: L.distancesNote || undefined },
    },
    contact: {
      notice: preview ? L.previewNotice : undefined,
      title: L.contactTitle,
      body: fill(L.contactBody, { ref }),
      whatsappHref: `${site.contact.whatsappUrl}?text=${encodeURIComponent(waText)}`,
      whatsappLabel: dict.cta.whatsapp,
      emailHref: mailto(`${name} — ${ref}`),
      emailLabel: dict.cta.email,
    },
    gallery: {
      eyebrow: name,
      title: s.gallery,
      lead: fill(L.galleryLead, { n: gallery.length }),
      items: gallery,
      labels: { open: s.open, close: s.close, prev: s.prev, next: s.next, counter: s.counter, illustrative: s.illustrative },
    },
    labels: { index: s.index, arrival: s.arrival, facts: s.facts, scroll: s.scroll },
  };

  if (!o.hero || !o.scenes) return { kind: "chapters", view };

  const src = (id: number) => {
    const file = fileFor(id);
    if (!file || !photos.get(id)) throw new Error(`Image ${id} of ${d.source.providerRef} is missing or not classified`);
    return opts.media(file);
  };
  /** Viewer items in the curated order; omitted images never appear. */
  const order = [...(o.galleryOrder ?? []), ...d.images.map((i) => i.id).filter((id) => !(o.galleryOrder ?? []).includes(id))];
  const ownItems: ViewerItem[] = order.flatMap((id) => {
    const c = photos.get(id);
    const file = fileFor(id);
    if (!file || !c || c.omitReason) return [];
    const { note, badge } = labelFor(c);
    const group: ViewerItem["group"] = c.origin === "drawing" ? "plan" : c.origin === "render" ? "render" : "photo";
    const blur = group === "plan" ? undefined : opts.size?.(file)?.blur;
    return [{ src: opts.media(file), alt: c.alt[locale], label: c.label?.[locale] ?? L.rooms[c.room], caption: c.caption[locale], note, badge, group, unoptimized: opts.unoptimized, blur }];
  });
  /** Each option's own floor plan (a photo of that listing), shown in its option card and in the viewer. */
  const optionPlan = (c: Choice) => {
    const pc = c.item.plan === undefined ? undefined : c.src.overlay.classification.photos.find((p) => p.id === c.item.plan && !p.omitReason);
    const img = pc && c.src.supplied.images.find((i) => i.id === pc.id);
    const file = fileOf(img);
    return pc && file ? { c: pc, src: c.media(file), ...c.size?.(file) } : undefined;
  };
  /** The options' plans that are not already among this listing's own images. */
  const optionItems: ViewerItem[] = choices.flatMap((c) => {
    const p = c.src === l ? undefined : optionPlan(c);
    return p ? [{ src: p.src, alt: p.c.alt[locale], label: c.item.title[locale], caption: "", note: L.floorPlan, group: "plan" as const, unoptimized: opts.unoptimized }] : [];
  });
  const viewerItems: ViewerItem[] = [...ownItems, ...optionItems];
  const optionScene2 = (sc: Extract<OverlayScene, { kind: "options" }>, base: { id?: string; tone: OverlayScene["tone"]; label?: string; nav?: string }): ImmersiveScene[] => {
    if (!multi) return [];
    const items: HomeOption[] = choices.map((c, i) => {
      const x = c.src.supplied;
      const f = all[i];
      const plan = optionPlan(c);
      const rows: [string, string][] = [
        [t.specs.beds, String(x.bedrooms)],
        [t.specs.baths, String(x.bathrooms)],
        ...(f.builtM2 ? ([[t.specs.built, m2(f.builtM2)!]] as [string, string][]) : []),
        ...(f.plotM2 ? ([[t.specs.plot, m2(f.plotM2)!]] as [string, string][]) : []),
        ...(f.terraceM2 ? ([[t.specs.terrace, m2(f.terraceM2)!]] as [string, string][]) : []),
        // A rating shown once for the home when every option has the same; otherwise per option.
        ...(!energy && x.energy ? ([[L.energy, `${grade(x.energy.consumption)} · ${grade(x.energy.emissions)}`]] as [string, string][]) : []),
      ];
      return {
        ref: x.source.providerRef,
        number: fill(L.optionNumber, { n: i + 1 }),
        title: c.item.title[locale],
        text: c.item.text[locale],
        price: formatPrice(x.priceEur, locale),
        priceLabel: mls ? L.priceLabelAgency : L.priceLabel,
        rows,
        status: f.status,
        plan: plan
          ? { src: plan.src, alt: plan.c.alt[locale], unoptimized: opts.unoptimized, width: plan.width, height: plan.height, openLabel: fill(s.open, { n: position(plan.src), total: viewerItems.length, title: plan.c.alt[locale] }) }
          : undefined,
        ask: { label: L.optionAsk, text: fill(L.optionText, { name, option: c.item.title[locale], ref: x.source.providerRef, url: "{url}" }) },
      };
    });
    return [{ ...base, kind: "options", heading: sc.heading[locale], body: sc.body[locale], items }];
  };
  const position = (s2: string) => viewerItems.findIndex((it) => it.src === s2) + 1;
  const ip = (id: number, caption?: Text): ImmersivePicture => {
    const c = photos.get(id)!;
    const s2 = src(id);
    return {
      src: s2,
      ...opts.size?.(fileFor(id)!),
      alt: c.alt[locale],
      badge: labelFor(c).badge,
      caption: caption?.[locale] ?? c.caption[locale],
      unoptimized: opts.unoptimized,
      openLabel: fill(s.open, { n: position(s2), total: viewerItems.length, title: c.alt[locale] }),
    };
  };
  // A scene kind this build does not know is skipped rather than breaking the page.
  const scenes: ImmersiveScene[] = o.scenes.flatMap((sc): ImmersiveScene[] => {
    const base = { id: sc.id, tone: sc.tone, label: tx(sc.label), nav: tx(sc.nav) };
    switch (sc.kind) {
      case "intro": return [{ ...base, kind: "intro", heading: sc.heading[locale], body: sc.body[locale], note: tx(sc.note), reasons: sc.reasons.map((r) => ({ title: r.title[locale], text: r.text[locale] })) }];
      case "spread": return [{ ...base, kind: "spread", image: ip(sc.image), heading: sc.heading[locale], body: sc.body[locale], note: tx(sc.note), supports: sc.supports.map((it) => ({ image: ip(it.image), text: it.text[locale] })), planLink: sc.planLink }];
      case "statement": return [{ ...base, kind: "statement", text: sc.text[locale], note: tx(sc.note), image: sc.image ? ip(sc.image) : undefined }];
      case "bleed": return [{ ...base, kind: "bleed", image: ip(sc.image), heading: sc.heading[locale], body: tx(sc.body), align: sc.align, inset: sc.inset ? ip(sc.inset) : undefined }];
      case "collage": return [{ ...base, kind: "collage", heading: sc.heading[locale], body: tx(sc.body), images: sc.images.map((id) => ip(id)) }];
      case "materials": return [{ ...base, kind: "materials", heading: sc.heading[locale], body: tx(sc.body), note: tx(sc.note), items: sc.items.map((it) => ({ image: ip(it.image), crop: it.crop, text: it.text[locale] })) }];
      case "wide": return [{ ...base, kind: "wide", image: ip(sc.image), heading: tx(sc.heading), body: tx(sc.body), textSide: sc.textSide }];
      case "pair": return [{ ...base, kind: "pair", images: [ip(sc.images[0]), ip(sc.images[1])], heading: tx(sc.heading), body: tx(sc.body) }];
      case "details": return [{ ...base, kind: "details", heading: tx(sc.heading), body: tx(sc.body), items: sc.items.map((it) => ({ image: ip(it.image), title: tx(it.title), text: it.text[locale] })) }];
      case "feature": return [{ ...base, kind: "feature", image: ip(sc.image), heading: sc.heading[locale], body: sc.body[locale], note: tx(sc.note), second: sc.second ? ip(sc.second) : undefined, side: sc.side }];
      case "sequence": return [{ ...base, kind: "sequence", heading: tx(sc.heading), steps: sc.steps.map((st) => ({ image: ip(st.image), heading: st.heading[locale], body: st.body[locale] })) }];
      case "figure": return [{ ...base, kind: "figure", value: sc.value, unit: sc.unit[locale], heading: sc.heading[locale], body: sc.body[locale], image: sc.image ? ip(sc.image, sc.imageCaption) : undefined, imageCrop: sc.imageCrop, planLink: sc.planLink }];
      case "plan": return [{ ...base, kind: "plan", image: ip(sc.image), heading: sc.heading[locale], body: sc.body[locale], rows: sc.rows.map((r) => [r.label[locale], r.value] as [string, string]), note: tx(sc.note) }];
      case "options": return optionScene2(sc, base);
      case "area": return [{ ...base, kind: "area" }];
      default: return [];
    }
  });
  const planId = o.classification.photos.find((c) => c.origin === "drawing" && c.room === "floorplan" && !c.omitReason)?.id;
  const pick = (keys: string[]) => specs.filter(([k]) => keys.includes(k));
  const energyRows = energy
    ? grade(energy.consumption) === L.energyNotStated && grade(energy.emissions) === L.energyNotStated
      ? ([[L.energy, L.energyNotStated]] as [string, string][])
      : ([[`${L.energy} · ${L.consumption}`, grade(energy.consumption)], [`${L.energy} · ${L.emissions}`, grade(energy.emissions)]] as [string, string][])
    : [];
  const subst = (tpl: string) => tpl.replace("{name}", name).replace("{ref}", ref);
  const iv: ImmersiveView = {
    backHref: view.backHref,
    backLabel: view.backLabel,
    eyebrow: view.eyebrow,
    place: [mls ? undefined : placeDetail(d.locationDetail, d.town), townName(d.town), `${L.refShort} ${ref}`].filter(Boolean).join(" · "),
    hero: {
      start: src(o.hero.image),
      headline: o.hero.headline[locale],
      lead: tx(o.hero.lead),
      layout: o.hero.layout,
      viewing: mls ? L.requestViewing : undefined,
      mosaic: o.hero.layout === "mosaic" ? (o.hero.images ?? [o.hero.image]).map((id) => ({ src: src(id), alt: photos.get(id)!.alt[locale], badge: labelFor(photos.get(id)).badge, unoptimized: opts.unoptimized })) : undefined,
      film: o.film
        ? {
            src: opts.media(fileOf(o.film)!),
            poster: opts.media(o.film.poster),
            length: `${Math.floor(o.film.seconds / 60)}:${String(Math.round(o.film.seconds % 60)).padStart(2, "0")}`,
            labels: { watch: L.watchFilm, note: o.film.kind === "drone" ? L.filmNoteDrone : L.filmNote, again: L.watchAgain, close: s.close, contact: mls ? L.requestViewing : L.askAboutHome, title: fill(L.filmTitle, { name }) },
            sound: o.film.kind === "drone",
            section: o.film.section
              ? {
                  eyebrow: o.film.section.eyebrow[locale],
                  title: o.film.section.title[locale].split("\n"),
                  lead: tx(o.film.section.lead),
                  length: `${Math.floor(o.film.seconds / 60)}:${String(Math.round(o.film.seconds % 60)).padStart(2, "0")}${o.film.kind === "drone" ? ` · ${L.withSound}` : ""}`,
                  play: L.watchFilm,
                }
              : undefined,
          }
        : undefined,
    },
    planSrc: planId ? src(planId) : undefined,
    price: multi ? priceText : view.price,
    priceLabel: multi ? L.fromLabel : mls ? L.priceLabelAgency : L.priceLabel,
    priceShort: o.priceNote?.[locale] ?? P.priceShort,
    keyFacts,
    completion,
    scenes,
    area: view.area,
    why: o.why?.reasons.length
      ? { eyebrow: L.whyEyebrow, heading: L.whyHeading, intro: L.whyIntro, reasons: o.why.reasons.map((r) => ({ title: r.title[locale], text: r.text[locale] })), name: site.contact.name, role: dict.footer.role }
      : undefined,
    viewer: {
      items: viewerItems,
      labels: { open: s.open, close: s.close, prev: s.prev, next: s.next, counter: s.counter, filterAll: L.filterAll, filterPhotos: L.filterPhotos, filterRenders: L.filterRenders, filterPlans: L.filterPlans, zoomIn: L.zoomIn, zoomOut: L.zoomOut, thumbnails: L.thumbnails },
    },
    facts: {
      title: view.labels.facts,
      heading: L.factsHeading,
      groups: ([
        { title: L.groupProperty, items: [...pick([t.specs.type, t.specs.condition, t.specs.location, t.specs.beds, t.specs.baths, t.specs.built, L.floors, L.useful, t.specs.plot, L.parking]), ...energyRows] },
        { title: mls ? L.groupOutdoorAgency : L.groupOutdoor, items: pick([t.specs.pool, t.specs.terrace]) },
        // Price, the completion of a new build and the reference: "Availability: Available" said nothing (every home shown is available).
        {
          title: pick([L.completion]).length ? L.groupPriceCompletion : L.groupPrice,
          items: [
            [t.specs.price, view.price],
            ...pick([L.completion]),
            [t.specs.reference, ref],
          ],
        },
        // A group without a single row (e.g. no pool and no terrace figure) would leave a bare heading.
      ] satisfies { title: string; items: [string, string][] }[]).filter((g) => g.items.length > 0),
      questions: o.openQuestions?.length ? { title: P.openQuestionsTitle, items: o.openQuestions.map((q) => q[locale]) } : undefined,
      particulars: tx(o.particulars),
      features: view.facts.features,
      featuresTitle: L.specTitle,
      featuresNote: view.facts.featuresNote,
      extra: view.facts.extra,
      descriptionTitle: P.descriptionTitle,
      descriptionSource: P.descriptionSource,
      description,
    },
    contact: {
      title: mls ? L.enquiryTitleAgency : L.enquiryTitle,
      body: fill(mls ? L.enquiryBodyAgency2 : P.enquiryBody, { ref }),
      note: fill(mls ? L.enquiryNoteAgency2 : P.enquiryNote, { ref }),
      notice: preview ? L.previewNotice : undefined,
      whatsappBase: site.contact.whatsappUrl,
      email: site.contact.email,
      phoneHref: tel,
      subject: `${name} — ${ref}`,
      labels: { availability: mls ? L.requestViewing : L.checkAvailability, question: mls ? L.askAboutHome : L.askQuestion, call: fill(L.callUs, { phone: site.contact.phoneDisplay }) },
      texts: { availability: subst(mls ? L.viewingText : L.availabilityText), question: subst(L.questionText) },
    },
    gallery: { large: o.galleryLarge, title: view.gallery.title, lead: fill(P.galleryLead, { n: viewerItems.length }) },
    labels: {
      index: s.index,
      facts: s.facts,
      photos: L.photosShort,
      viewPhotos: L.viewPhotos,
      viewPlan: L.viewPlan,
      explore: L.explore,
      prev: L.prevPhoto,
      next: L.nextPhoto,
      count: L.photoCount,
      priceDetails: L.priceDetails,
      openPlan: L.openPlan,
    },
  };
  return { kind: "immersive", view: iv };
}
