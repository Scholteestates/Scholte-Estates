import "server-only";
import { mailto, site, tel } from "@/config/site";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { formatPrice } from "@/lib/properties/helpers";
import { areaForPlace } from "@/lib/areas";
import { buildAreaSection } from "@/lib/areas/view";
import type { DescBlock, RoomLayout, StoryPicture, StoryView } from "@/components/property/property-story";
import type { GalleryItem } from "@/components/property/story-gallery";
import type { ImmersivePicture, ImmersiveScene, ImmersiveView } from "@/components/property/immersive-story";
import type { ViewerItem } from "@/components/property/gallery-viewer";
import type { PhotoClassification, PublicOverlay, PublicSupplied, Text } from "./types";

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
};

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

export function buildListingView(l: ListingViewSource, locale: Locale, dict: Dictionary, opts: ListingViewOptions): ListingView | null {
  const preview = opts.mode === "preview";
  const t = dict.properties;
  const L = t.listing;
  const s = t.story;
  const { supplied: d, overlay: o } = l;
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
  const m2 = (n?: number) => (n ? `${num(n)} m²` : undefined);
  const tx = (x?: Text) => x?.[locale];

  const photos = new Map(o.classification.photos.map((c) => [c.id, c]));
  const fileFor = (id: number) => d.images.find((i) => i.id === id)?.file;

  /** Label every image for what it is: render, floor plan, show-home photo or photo. */
  const unreviewed = o.classification.reviewedBy === null;
  const baseLabel = (c?: PhotoClassification): { note: string; badge?: string } => {
    if (!c) return { note: P.photo };
    if (c.origin === "render") return { note: L.render, badge: L.renderBadge };
    if (c.origin === "drawing" && c.example) return { note: L.floorPlanExample, badge: L.floorPlanExampleBadge };
    if (c.origin === "drawing") return { note: L.floorPlan, badge: L.floorPlanBadge };
    if (c.builderHome) return { note: L.builderHome, badge: L.builderHomeBadge };
    if (c.otherUnit) return { note: L.showHome, badge: L.showHomeBadge };
    return { note: P.photo };
  };
  /** Until a person has checked the classification, every label says it is provisional. */
  const labelFor = (c?: PhotoClassification) => {
    const b = baseLabel(c);
    return unreviewed ? { ...b, note: `${b.note} ${L.provisional}` } : b;
  };

  const pic = (id: number): StoryPicture | null => {
    const file = fileFor(id);
    const c = photos.get(id);
    if (!file || !c) return null;
    return { src: opts.media(file), alt: c.alt[locale], unoptimized: opts.unoptimized, ...labelFor(c) };
  };

  const cover = pic(o.cover);
  if (!cover) return null;

  const typeLabel = d.type in t.types ? t.types[d.type as keyof typeof t.types] : d.typeSupplied;
  const pool = t.specs.poolTypes[d.pool];
  const energy = d.energy;
  /** Only a real grade (A–G) is shown as a rating; codes such as "X" mean the listing does not state one. */
  const grade = (v: string) => (/^[A-G]$/i.test(v.trim()) ? v.trim().toUpperCase() : L.energyNotStated);

  const keyFacts: [string, string][] = [
    [t.specs.beds, String(d.bedrooms)],
    [t.specs.baths, String(d.bathrooms)],
    ...(d.builtM2 ? ([[t.specs.built, m2(d.builtM2)!]] as [string, string][]) : []),
    ...(d.plotM2 ? ([[t.specs.plot, m2(d.plotM2)!]] as [string, string][]) : d.terraceM2 ? ([[t.specs.terrace, m2(d.terraceM2)!]] as [string, string][]) : []),
  ];

  const specs: [string, string][] = [
    [t.specs.price, formatPrice(d.priceEur, locale)],
    [t.specs.type, typeLabel],
    [t.specs.condition, t.condition[d.condition]],
    [t.specs.location, `${d.town}, ${d.province}`],
    [t.specs.beds, String(d.bedrooms)],
    [t.specs.baths, String(d.bathrooms)],
    ...([
      [t.specs.built, m2(d.builtM2)],
      [L.useful, m2(d.usefulM2)],
      [t.specs.plot, m2(d.plotM2)],
      [t.specs.terrace, m2(d.terraceM2)],
      [L.parking, d.parkingSpaces ? String(d.parkingSpaces) : undefined],
    ].filter(([, v]) => v) as [string, string][]),
    [t.specs.pool, pool],
    ...(energy ? ([[`${L.energy} · ${L.consumption}`, grade(energy.consumption)], [`${L.energy} · ${L.emissions}`, grade(energy.emissions)]] as [string, string][]) : []),
    [L.availability, L.toConfirm],
    ...(mls
      ? []
      : ([
          [
            L.completion,
            d.delivery?.date
              ? fill(L.completionSupplied, { date: new Intl.DateTimeFormat(locale === "es" ? "es-ES" : "en-GB", { month: "long", year: "numeric" }).format(new Date(d.delivery.date)) })
              : L.toConfirm,
          ],
        ] as [string, string][])),
    ...(d.delivery?.keyReady ? ([[L.availability, L.keyReadySome]] as [string, string][]) : []),
    [t.specs.reference, d.source.providerRef],
    [L.source, `${P.source} · ${fill(L.updated, { date: d.source.updatedAt.slice(0, 10) })}`],
  ];

  const withheld = new Set((o.withheldDistances ?? []).map((w) => w.key));
  const distances: [string, string][] = d.distances
    .filter((x) => !withheld.has(x.key))
    .map((x) => [x.label[locale], x.metres >= 1000 ? `${num(x.metres / 1000)} km` : `${num(x.metres)} m`]);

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
    if (!img.file || !c || c.omitReason) return [];
    const { note, badge } = labelFor(c);
    return [
      {
        src: opts.media(img.file),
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

  const townArea = areaForPlace(d.town);
  const name = o.name[locale];
  const waText = fill(L.whatsappText, { name, ref: d.source.providerRef });
  /** Preview-only: every page says it is a private preview, not an offer. */
  const notice = preview ? (unreviewed ? `${L.previewNotice} ${L.labelsProvisional}` : L.previewNotice) : unreviewed ? L.labelsProvisional : undefined;

  const view: StoryView = {
    backHref: `/${locale}/properties`,
    backLabel: t.detail.back,
    name,
    eyebrow: `${t.condition[d.condition]} · ${typeLabel}`,
    place: `${d.town}, ${d.province}`,
    tagline: o.summary[locale],
    badges: preview ? [L.previewBadge] : [],
    price: formatPrice(d.priceEur, locale),
    priceNotes: [P.priceSupplied, o.priceNote?.[locale] ?? L.priceFrom, L.taxesUnknown],
    priceFacts: energy ? [[`${L.energy}:`, `${L.consumption} ${grade(energy.consumption)} · ${L.emissions} ${grade(energy.emissions)}`]] : undefined,
    keyFacts,
    notice,
    cover,
    rooms,
    // No illustrative setting for real listings; the area map shows checked places only.
    setting: undefined,
    area: townArea ? buildAreaSection(townArea.area, townArea.approved, dict, locale, d.coordinates, { precision: d.locationPrecision === "exact" ? "exact" : "development" }) : undefined,
    facts: {
      overview: s.overview,
      description,
      descriptionSource: P.descriptionSource,
      featuresTitle: t.detail.features,
      features: d.features.map((f) => f[locale]),
      featuresNote: P.featuresNote,
      detailsTitle: t.detail.details,
      specs,
      extra: { title: L.distancesTitle, items: distances, note: L.distancesNote },
    },
    contact: {
      notice: preview ? L.previewNotice : undefined,
      title: L.contactTitle,
      body: fill(L.contactBody, { ref: d.source.providerRef }),
      whatsappHref: `${site.contact.whatsappUrl}?text=${encodeURIComponent(waText)}`,
      whatsappLabel: dict.cta.whatsapp,
      emailHref: mailto(`${name} — ${d.source.providerRef}`),
      emailLabel: dict.cta.email,
    },
    gallery: {
      eyebrow: name,
      title: s.gallery,
      lead: unreviewed ? `${fill(L.galleryLead, { n: gallery.length })} ${L.labelsProvisional}` : fill(L.galleryLead, { n: gallery.length }),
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
  const viewerItems: ViewerItem[] = order.flatMap((id) => {
    const c = photos.get(id);
    const file = fileFor(id);
    if (!file || !c || c.omitReason) return [];
    const { note, badge } = labelFor(c);
    const group: ViewerItem["group"] = c.origin === "drawing" ? "plan" : c.origin === "render" ? "render" : "photo";
    return [{ src: opts.media(file), alt: c.alt[locale], label: c.label?.[locale] ?? L.rooms[c.room], caption: c.caption[locale], note, badge, group, unoptimized: opts.unoptimized }];
  });
  const position = (s2: string) => viewerItems.findIndex((it) => it.src === s2) + 1;
  const ip = (id: number, caption?: Text): ImmersivePicture => {
    const c = photos.get(id)!;
    const s2 = src(id);
    return {
      src: s2,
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
      case "area": return [{ ...base, kind: "area" }];
      default: return [];
    }
  });
  const planId = o.classification.photos.find((c) => c.origin === "drawing" && c.room === "floorplan" && !c.omitReason)?.id;
  const dateFmt = (iso: string) => new Intl.DateTimeFormat(locale === "es" ? "es-ES" : "en-GB", { month: "long", year: "numeric" }).format(new Date(iso));
  const pick = (keys: string[]) => specs.filter(([k]) => keys.includes(k));
  const energyRows = energy
    ? grade(energy.consumption) === L.energyNotStated && grade(energy.emissions) === L.energyNotStated
      ? ([[L.energy, L.energyNotStated]] as [string, string][])
      : ([[`${L.energy} · ${L.consumption}`, grade(energy.consumption)], [`${L.energy} · ${L.emissions}`, grade(energy.emissions)]] as [string, string][])
    : [];
  const subst = (tpl: string) => tpl.replace("{name}", name).replace("{ref}", d.source.providerRef);
  const iv: ImmersiveView = {
    backHref: view.backHref,
    backLabel: view.backLabel,
    eyebrow: view.eyebrow,
    place: [mls ? undefined : d.locationDetail?.split(",")[0], d.town, `${L.refShort} ${d.source.providerRef}`].filter(Boolean).join(" · "),
    hero: { start: src(o.hero.image), headline: o.hero.headline[locale], lead: tx(o.hero.lead), layout: o.hero.layout, viewing: mls ? L.requestViewing : undefined },
    planSrc: planId ? src(planId) : undefined,
    price: view.price,
    priceLabel: mls ? L.priceLabelAgency : L.priceLabel,
    priceShort: o.priceNote?.[locale] ?? P.priceShort,
    keyFacts,
    completion: d.delivery?.date ? [L.completionShort, fill(L.completionEstimate, { date: dateFmt(d.delivery.date) })] : undefined,
    legend: {
      // Explain only the labels this home actually uses; a home of photographs only gets a plain note.
      title: viewerItems.some((it) => it.badge) ? L.legendTitle : L.legendPhotosTitle,
      items: (
        [
          [L.showHomeBadge, L.legendShowHome],
          [L.renderBadge, L.legendRender],
          [L.floorPlanExampleBadge, L.legendPlan],
        ] as [string, string][]
      ).filter(([b]) => viewerItems.some((it) => it.badge === b)),
      note: mls ? L.legendAgency : undefined,
      provisional: unreviewed ? L.labelsProvisional : undefined,
    },
    scenes,
    area: view.area,
    viewer: {
      items: viewerItems,
      labels: { open: s.open, close: s.close, prev: s.prev, next: s.next, counter: s.counter, filterAll: L.filterAll, filterPhotos: L.filterPhotos, filterRenders: L.filterRenders, filterPlans: L.filterPlans, zoomIn: L.zoomIn, zoomOut: L.zoomOut, thumbnails: L.thumbnails },
    },
    facts: {
      title: view.labels.facts,
      heading: L.factsHeading,
      groups: [
        { title: L.groupProperty, items: [...pick([t.specs.type, t.specs.condition, t.specs.location, t.specs.beds, t.specs.baths, t.specs.built, L.useful, t.specs.plot, L.parking]), ...energyRows] },
        { title: mls ? L.groupOutdoorAgency : L.groupOutdoor, items: pick([t.specs.pool, t.specs.terrace]) },
        {
          title: L.groupAvailability,
          items: [
            [t.specs.price, `${view.price} · ${P.priceSupplied}`],
            ...pick([L.availability, L.completion]),
            [t.specs.reference, d.source.providerRef],
            [L.source, `${P.source} · ${fill(L.updated, { date: d.source.updatedAt.slice(0, 10) })}`],
          ],
        },
      ],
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
      body: fill(mls ? L.enquiryBodyAgency2 : P.enquiryBody, { ref: d.source.providerRef }),
      note: fill(mls ? L.enquiryNoteAgency2 : P.enquiryNote, { ref: d.source.providerRef }),
      notice: preview ? L.previewNotice : undefined,
      whatsappBase: site.contact.whatsappUrl,
      email: site.contact.email,
      phoneHref: tel,
      subject: `${name} — ${d.source.providerRef}`,
      labels: { availability: mls ? L.requestViewing : L.checkAvailability, question: mls ? L.askAboutHome : L.askQuestion, call: fill(L.callUs, { phone: site.contact.phoneDisplay }) },
      texts: { availability: subst(mls ? L.viewingText : L.availabilityText), question: subst(L.questionText) },
    },
    gallery: { large: o.galleryLarge, title: view.gallery.title, lead: unreviewed ? `${fill(P.galleryLead, { n: viewerItems.length })} ${L.labelsProvisional}` : fill(P.galleryLead, { n: viewerItems.length }) },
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
