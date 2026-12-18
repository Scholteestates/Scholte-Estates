import Image from "next/image";
import { FilmProvider, FilmTrigger, type HomeFilm } from "@/components/property/film-dialog";
import type { CSSProperties, ReactNode } from "react";
import { StoryNav } from "@/components/property/story-nav";
import { StoryPreload } from "@/components/property/story-preload";
import { GalleryGrid, GalleryViewer, OpenInViewer, ViewerButton, type ViewerItem, type ViewerLabels } from "@/components/property/gallery-viewer";
import { EnquiryActions, HeroCarousel, OptionAsk } from "@/components/property/hero-carousel";
import { InlineFilm } from "@/components/inline-film";
import { PicBadge, StorySequence } from "@/components/property/story-sequence";
import { AreaExplorer } from "@/components/area/area-explorer";
import type { AreaSection } from "@/lib/areas/view";
import type { DescBlock, KeyFact } from "@/components/property/property-story";

/**
 * Immersive property story (direction of 7 Dec 2026, refined after the
 * owner's visual review the same day).
 *
 * The page follows a visit: arrive (a bright opening photo with manual photo
 * controls, price and essentials right below), the promise (three short
 * reasons), outdoors, indoors (one living chapter: a wide orientation image,
 * one passage, two supporting images), the household, the roof, the plan, the
 * location and finally the facts with useful enquiry actions. Every image keeps
 * its label and opens the one shared full-screen viewer at that image. Motion
 * stays CSS-first and is switched off for reduced motion.
 */

export type ImmersivePicture = {
  src: string;
  alt: string;
  /** Short badge, only for a computer visualisation (owner's direction 2026-12-10: photographs carry no label). */
  badge?: string;
  /** One short line under the image. */
  caption?: string;
  unoptimized?: boolean;
  /** Accessible name of the control that opens this image in the viewer. */
  openLabel?: string;
  /** Pixel size of the file, when known (plans keep their space before they load). */
  width?: number;
  height?: number;
  /** Tiny blurred copy (data URL): shown until the photo has loaded, so a slow connection never shows an empty frame. */
  blur?: string;
};

type Tone = "ivory" | "forest" | "beige";
type Crop = { x: number; y: number; w: number; h: number };

export type ImmersiveScene = { id?: string; tone: Tone; label?: string; nav?: string } & (
  | { kind: "intro"; heading: string; body: string; note?: string; reasons: { title: string; text: string }[] }
  | { kind: "spread"; image: ImmersivePicture; heading: string; body: string; note?: string; supports: { image: ImmersivePicture; text: string }[]; planLink?: boolean }
  | { kind: "statement"; text: string; note?: string; image?: ImmersivePicture }
  | { kind: "bleed"; image: ImmersivePicture; heading: string; body?: string; align?: "left" | "right"; inset?: ImmersivePicture }
  | { kind: "collage"; heading: string; body?: string; images: ImmersivePicture[] }
  | { kind: "materials"; heading: string; body?: string; note?: string; items: { image: ImmersivePicture; crop: Crop; text: string }[] }
  | { kind: "wide"; image: ImmersivePicture; heading?: string; body?: string; textSide?: "left" | "right" }
  | { kind: "pair"; images: [ImmersivePicture, ImmersivePicture]; heading?: string; body?: string }
  | { kind: "details"; heading?: string; body?: string; items: { image: ImmersivePicture; title?: string; text: string }[] }
  | { kind: "feature"; image: ImmersivePicture; heading: string; body: string; note?: string; second?: ImmersivePicture; side?: "left" | "right" }
  | { kind: "sequence"; heading?: string; steps: { image: ImmersivePicture; heading: string; body: string }[] }
  | { kind: "figure"; value: string; unit: string; heading: string; body: string; image?: ImmersivePicture; imageCrop?: Crop; planLink?: boolean }
  | { kind: "plan"; image: ImmersivePicture; heading: string; body: string; rows: [string, string][]; note?: string }
  | { kind: "options"; heading: string; body: string; items: HomeOption[] }
  | { kind: "area" }
);

/** One of several listings of the same home type, shown side by side (e.g. ground floor or top floor). */
export type HomeOption = {
  ref: string;
  /** "Option 1". */
  number: string;
  title: string;
  text: string;
  price: string;
  priceLabel: string;
  rows: [string, string][];
  /** "Completion March 2028" or "Key ready". */
  status?: string;
  plan?: ImmersivePicture;
  /** WhatsApp message about this option ("{url}" is replaced with the page address on click). */
  ask: { label: string; text: string };
};

export type ImmersiveView = {
  backHref: string;
  backLabel: string;
  eyebrow: string;
  /** "Lo Marabú · Ciudad Quesada · Ref N8544". */
  place: string;
  hero: {
    start: string;
    headline: string;
    lead?: string;
    layout?: "full" | "framed" | "cover" | "editorial" | "mosaic";
    /** Label of a "request a viewing" action that jumps to the enquiry panel. */
    viewing?: string;
    /** Mosaic opening: the photos of the collage, the first shown large. */
    mosaic?: { src: string; alt: string; badge?: string; unoptimized?: boolean }[];
    /** Our film of the home, behind a "Watch the film" button. */
    film?: HomeFilm;
  };
  planSrc?: string;
  price: string;
  priceLabel: string;
  priceShort: string;
  keyFacts: KeyFact[];
  /** Status beside the price: ["Key ready", ""] or ["Completion", "December 2026"]. */
  completion?: [string, string];
  scenes: ImmersiveScene[];
  area?: AreaSection;
  /** Why this home made our selection: our reasons, signed, before the facts. */
  why?: { eyebrow: string; heading: string; intro: string; reasons: { title: string; text: string }[]; name: string; role: string };
  viewer: { items: ViewerItem[]; labels: ViewerLabels };
  facts: {
    title: string;
    heading: string;
    groups: { title: string; items: [string, string][] }[];
    questions?: { title: string; items: string[] };
    /** One plain public note on the particulars. */
    particulars?: string;
    features: string[];
    featuresTitle: string;
    featuresNote?: string;
    extra?: { title: string; items: [string, string][]; note?: string };
    descriptionTitle: string;
    descriptionSource: string;
    description: DescBlock[];
  };
  contact: {
    title: string;
    body: string;
    note?: string;
    notice?: string;
    whatsappBase: string;
    email: string;
    phoneHref: string;
    subject: string;
    labels: { availability: string; question: string; call: string };
    texts: { availability: string; question: string };
  };
  gallery: { title: string; lead: string; large?: boolean };
  labels: {
    index: string;
    facts: string;
    photos: string;
    viewPhotos: string;
    viewPlan: string;
    explore: string;
    prev: string;
    next: string;
    count: string;
    priceDetails: string;
    openPlan: string;
  };
};

const TONE: Record<Tone, { bg: string; ink: string; muted: string; eyebrow: string; rule: string }> = {
  ivory: { bg: "bg-ivory-50", ink: "text-forest-900", muted: "text-muted", eyebrow: "text-gold-600", rule: "border-ivory-300" },
  beige: { bg: "bg-brand-beige", ink: "text-forest-900", muted: "text-muted", eyebrow: "text-gold-600", rule: "border-ivory-300" },
  forest: { bg: "bg-brand-forest", ink: "text-ivory-50", muted: "text-ivory-200/85", eyebrow: "text-gold-300", rule: "border-ivory-50/15" },
};

/** Header (4.5 / 5 rem) + chapter bar (~3 rem) + a little air. */
const anchor = "scroll-mt-[8.25rem] lg:scroll-mt-[8.75rem]";

function Pic({
  p,
  sizes,
  className = "",
  frame,
  muted,
  drift = false,
}: {
  p: ImmersivePicture;
  sizes: string;
  className?: string;
  frame: string;
  muted: string;
  drift?: boolean;
}) {
  const img = (
    <div className={`story-frame relative overflow-hidden ${frame}`}>
      <div className={drift ? "story-drift absolute inset-0" : "absolute inset-0"}>
        <Image src={p.src} alt={p.alt} fill unoptimized={p.unoptimized} placeholder={p.blur ? "blur" : "empty"} blurDataURL={p.blur} sizes={sizes} className="object-cover" />
      </div>
      {p.badge && <PicBadge text={p.badge} />}
    </div>
  );
  return (
    <figure data-reveal="mask" className={className}>
      {p.openLabel ? (
        <OpenInViewer src={p.src} label={p.openLabel}>
          {img}
        </OpenInViewer>
      ) : (
        img
      )}
      {p.caption && <figcaption className={`mt-2.5 text-xs leading-relaxed ${muted}`}>{p.caption}</figcaption>}
    </figure>
  );
}

/**
 * A plan at its own proportions, as large as the screen allows (no empty sheet around a small plan).
 * With the file's pixel size known, its box has the right size before the drawing loads, so the
 * page does not move under the reader (e.g. after a jump from the chapter index).
 */
function PlanImage({ p, tall = false }: { p: ImmersivePicture; tall?: boolean }) {
  if (p.width && p.height)
    return (
      <div className="mx-auto" style={{ aspectRatio: `${p.width} / ${p.height}`, width: `min(100%, calc(${tall ? 72 : 62}svh * ${p.width} / ${p.height}))` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={p.src} alt={p.alt} loading="lazy" width={p.width} height={p.height} className="block h-full w-full" />
      </div>
    );
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={p.src} alt={p.alt} loading="lazy" className={`mx-auto block w-auto max-w-full ${tall ? "max-h-[72svh]" : "max-h-[62svh]"}`} />
  );
}

/** Part of a drawing (e.g. the roof on a plan sheet); the full sheet opens in the viewer. */
function CroppedPic({ p, crop, muted, aspect }: { p: ImmersivePicture; crop: Crop; muted: string; aspect: number }) {
  const inner = (
    <div className="relative overflow-hidden bg-white" style={{ aspectRatio: `${(crop.w * aspect) / crop.h}` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={p.src}
        alt={p.alt}
        loading="lazy"
        className="absolute max-w-none"
        style={{ width: `${100 / crop.w}%`, left: `${(-crop.x / crop.w) * 100}%`, top: `${(-crop.y / crop.h) * 100}%` }}
      />
      {p.badge && <PicBadge text={p.badge} />}
    </div>
  );
  return (
    <figure data-reveal="mask">
      {p.openLabel ? (
        <OpenInViewer src={p.src} label={p.openLabel}>
          {inner}
        </OpenInViewer>
      ) : (
        inner
      )}
      {p.caption && <figcaption className={`mt-2.5 text-xs leading-relaxed ${muted}`}>{p.caption}</figcaption>}
    </figure>
  );
}

function Eyebrow({ text, tone }: { text?: string; tone: Tone }) {
  if (!text) return null;
  return <p className={`text-[0.7rem] font-semibold tracking-[0.22em] uppercase ${TONE[tone].eyebrow}`}>{text}</p>;
}

function PlanButton({ src, label, dark }: { src?: string; label: string; dark: boolean }) {
  if (!src) return null;
  return (
    <ViewerButton
      src={src}
      className={`mt-6 inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-semibold transition-colors ${
        dark ? "border-ivory-50/40 text-ivory-50 hover:border-ivory-50" : "border-forest-900/30 text-forest-900 hover:border-forest-900"
      }`}
    >
      {label} <span aria-hidden="true">↗</span>
    </ViewerButton>
  );
}

function Scene({ s, area, v }: { s: ImmersiveScene; area?: ReactNode; v: ImmersiveView }) {
  const t = TONE[s.tone];
  const dark = s.tone === "forest";
  const head = (h?: string, extra = "") => (h ? <h2 className={`text-4xl leading-[1.05] md:text-5xl ${t.ink} ${extra}`}>{h}</h2> : null);

  switch (s.kind) {
    case "intro":
      return (
        <div className="container-page py-14 md:py-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
            <div data-reveal className="lg:col-span-6">
              <Eyebrow text={s.label} tone={s.tone} />
              {head(s.heading, "mt-4")}
              <p className={`mt-5 max-w-xl text-[1.05rem] leading-relaxed ${t.muted}`}>{s.body}</p>
              {s.note && <p className={`mt-4 max-w-xl text-xs leading-relaxed ${t.muted}`}>{s.note}</p>}
            </div>
            <ol className="grid gap-px self-end overflow-hidden border border-ivory-300 bg-ivory-300 sm:grid-cols-3 lg:col-span-6">
              {s.reasons.map((r, i) => (
                <li key={r.title} data-reveal style={{ "--reveal-delay": `${i * 0.1}s` } as CSSProperties} className="bg-ivory-50 p-5 md:p-6">
                  <p className="font-serif text-lg text-gold-500 tabular-nums">{String(i + 1).padStart(2, "0")}</p>
                  <p className={`mt-2 font-serif text-2xl leading-tight ${t.ink}`}>{r.title}</p>
                  <p className={`mt-2 text-sm leading-relaxed ${t.muted}`}>{r.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      );

    case "spread":
      return (
        <div className="py-14 md:py-20">
          <div className="container-page">
            <Pic p={s.image} sizes="(min-width: 1280px) 1200px, 100vw" frame="aspect-[4/3] md:aspect-[16/8]" muted={t.muted} />
            <div className="mt-10 grid gap-8 lg:mt-14 lg:grid-cols-12 lg:gap-12">
              <div data-reveal className="lg:col-span-5">
                <Eyebrow text={s.label} tone={s.tone} />
                {head(s.heading, "mt-4")}
              </div>
              <div data-reveal style={{ "--reveal-delay": "0.1s" } as CSSProperties} className="lg:col-span-6 lg:col-start-7">
                <p className={`text-[1.05rem] leading-relaxed ${t.muted}`}>{s.body}</p>
                {s.note && <p className={`mt-4 text-sm leading-relaxed ${t.muted}`}>{s.note}</p>}
                {s.planLink && <PlanButton src={v.planSrc} label={v.labels.viewPlan} dark={dark} />}
              </div>
            </div>
            <div className="mt-10 grid gap-6 md:mt-14 md:grid-cols-2 md:gap-8">
              {s.supports.map((it, i) => (
                <div key={i}>
                  <Pic p={{ ...it.image, caption: undefined }} sizes="(min-width: 768px) 600px, 100vw" frame="aspect-[3/2]" muted={t.muted} />
                  <p className={`mt-3 font-serif text-xl ${t.ink}`}>{it.text}</p>
                  {it.image.caption && <p className={`mt-1 text-xs ${t.muted}`}>{it.image.caption}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
      );

    case "statement": {
      const parts = s.text.split("{img}");
      return (
        <div className="container-page py-16 md:py-28">
          <div data-reveal className="mx-auto max-w-5xl text-center">
            <Eyebrow text={s.label} tone={s.tone} />
            <p className={`mt-6 font-serif text-3xl leading-[1.2] md:text-[3.4rem] md:leading-[1.12] ${t.ink}`}>
              {parts.map((part, i) => (
                <span key={i}>
                  {part}
                  {s.image && i < parts.length - 1 && (
                    <span aria-hidden="true" className="relative mx-1.5 inline-block h-[0.82em] w-[2em] translate-y-[0.08em] overflow-hidden rounded-full align-baseline md:mx-3">
                      <Image src={s.image.src} alt="" fill unoptimized={s.image.unoptimized} sizes="160px" className="object-cover" />
                    </span>
                  )}
                </span>
              ))}
            </p>
            {s.note && <p className={`mx-auto mt-6 max-w-xl text-sm ${t.muted}`}>{s.note}</p>}
          </div>
        </div>
      );
    }

    case "bleed": {
      const right = s.align === "right";
      const main = (
        <div className="absolute inset-0">
          <div className="story-drift absolute inset-0">
            <Image src={s.image.src} alt={s.image.alt} fill unoptimized={s.image.unoptimized} sizes="100vw" className="object-cover" />
          </div>
        </div>
      );
      const inset = s.inset && (
        <figure data-reveal="mask" suppressHydrationWarning>
          <OpenInViewer src={s.inset.src} label={s.inset.openLabel ?? s.inset.alt}>
            <div className="relative aspect-[4/3] overflow-hidden ring-1 ring-ivory-50/40">
              <Image src={s.inset.src} alt={s.inset.alt} fill unoptimized={s.inset.unoptimized} sizes="(min-width: 1024px) 380px, 80vw" className="object-cover" />
              {s.inset.badge && <PicBadge text={s.inset.badge} />}
            </div>
          </OpenInViewer>
          {s.inset.caption && <figcaption className={`mt-2 text-xs leading-relaxed text-ivory-100/90 ${dark ? "" : "max-lg:text-muted"}`}>{s.inset.caption}</figcaption>}
        </figure>
      );
      return (
        <div>
          <div className="relative h-[82svh] min-h-[26rem] overflow-hidden bg-forest-950 text-ivory-50 lg:h-[calc(100svh-8.75rem)] lg:min-h-[36rem]">
            {s.image.openLabel ? (
              <OpenInViewer src={s.image.src} label={s.image.openLabel}>
                {main}
              </OpenInViewer>
            ) : (
              main
            )}
            {s.image.badge && <PicBadge text={s.image.badge} />}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 bg-gradient-to-t from-forest-950/85 via-forest-950/25 to-transparent ${
                right
                  ? "lg:bg-[radial-gradient(ellipse_80%_110%_at_100%_100%,rgb(16_32_24/0.92),rgb(16_32_24/0.62)_45%,transparent_82%)]"
                  : "lg:bg-[radial-gradient(ellipse_80%_110%_at_0%_100%,rgb(16_32_24/0.92),rgb(16_32_24/0.62)_45%,transparent_82%)]"
              }`}
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0">
              <div className={`container-page flex items-end gap-10 pb-8 md:pb-12 ${right ? "lg:flex-row-reverse" : ""}`}>
                <div data-reveal className={`max-w-2xl ${right ? "lg:text-right" : ""}`}>
                  <p className="text-[0.7rem] font-semibold tracking-[0.22em] text-gold-300 uppercase">{s.label}</p>
                  <h2 className="mt-4 text-[2.6rem] leading-[0.98] text-ivory-50 md:text-6xl xl:text-[5rem]">{s.heading}</h2>
                  {s.body && <p className={`mt-5 hidden max-w-xl text-[1.05rem] leading-relaxed text-ivory-100 lg:block ${right ? "lg:ml-auto" : ""}`}>{s.body}</p>}
                </div>
                {inset && <div className="pointer-events-auto ml-auto hidden w-[clamp(15rem,24vw,23rem)] shrink-0 lg:block" style={right ? { marginLeft: 0, marginRight: "auto" } : undefined}>{inset}</div>}
              </div>
            </div>
            {s.image.caption && <p className="pointer-events-none absolute top-4 right-5 hidden max-w-xs text-right text-xs text-ivory-50/85 drop-shadow lg:block">{s.image.caption}</p>}
          </div>
          {(s.body || inset) && (
            <div className="container-page grid gap-8 py-10 lg:hidden">
              {s.body && <p className={`text-[1.05rem] leading-relaxed ${t.muted}`}>{s.body}</p>}
              {s.image.caption && <p className={`-mt-4 text-xs ${t.muted}`}>{s.image.caption}</p>}
              {inset && <div className="w-4/5">{inset}</div>}
            </div>
          )}
        </div>
      );
    }

    case "collage": {
      /** Desktop slots: photos float at different sizes and heights around the heading. */
      const slots = [
        "lg:col-start-1 lg:col-span-7 lg:row-start-2",
        "lg:col-start-9 lg:col-span-4 lg:row-start-2 lg:mt-28",
        "lg:col-start-2 lg:col-span-4 lg:row-start-3 lg:-mt-6",
        "lg:col-start-7 lg:col-span-6 lg:row-start-3 lg:mt-16",
        "lg:col-start-1 lg:col-span-4 lg:row-start-4 lg:mt-10",
        "lg:col-start-6 lg:col-span-4 lg:row-start-4 lg:mt-24",
      ];
      const frames = ["aspect-[3/2]", "aspect-[4/5]", "aspect-[4/5]", "aspect-[3/2]", "aspect-[1/1]", "aspect-[4/5]"];
      return (
        <div className="container-page py-16 md:py-24">
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-12 lg:gap-x-8 lg:gap-y-10">
            <div data-reveal className="col-span-2 text-center lg:col-span-10 lg:col-start-2 lg:row-start-1 lg:pb-16">
              <Eyebrow text={s.label} tone={s.tone} />
              <h2 className={`mt-4 text-[2.6rem] leading-[1] md:text-6xl xl:text-[5.25rem] ${t.ink}`}>{s.heading}</h2>
              {s.body && <p className={`mx-auto mt-6 max-w-xl text-[1.05rem] leading-relaxed ${t.muted}`}>{s.body}</p>}
            </div>
            {s.images.slice(0, 6).map((p, i) => (
              <div key={i} className={`${slots[i]} ${i % 2 ? "max-lg:mt-10" : ""}`} style={{ "--reveal-delay": `${(i % 2) * 0.12}s` } as CSSProperties}>
                <Pic p={p} sizes="(min-width: 1024px) 520px, 50vw" frame={frames[i]} muted={t.muted} />
              </div>
            ))}
          </div>
        </div>
      );
    }

    case "materials":
      return (
        <div className="container-page py-16 md:py-24">
          <div className="grid gap-6 lg:grid-cols-12 lg:items-end lg:gap-12">
            <div data-reveal className="lg:col-span-6">
              <Eyebrow text={s.label} tone={s.tone} />
              {head(s.heading, "mt-4 md:text-6xl")}
            </div>
            <div data-reveal style={{ "--reveal-delay": "0.1s" } as CSSProperties} className="lg:col-span-5 lg:col-start-8">
              {s.body && <p className={`text-[1.05rem] leading-relaxed ${t.muted}`}>{s.body}</p>}
              {s.note && <p className={`mt-3 text-xs leading-relaxed ${t.muted}`}>{s.note}</p>}
            </div>
          </div>
          <ol className={`mt-12 grid grid-cols-2 gap-x-4 gap-y-8 md:mt-16 md:gap-x-6 ${s.items.length >= 5 ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}>
            {s.items.map((it, i) => (
              <li key={i} style={{ "--reveal-delay": `${i * 0.08}s` } as CSSProperties} className={i % 2 ? "lg:mt-12" : ""}>
                <CroppedPic p={{ ...it.image, caption: undefined }} crop={it.crop} muted={t.muted} aspect={800 / 515} />
                <p className="mt-4 font-serif text-lg text-gold-500 tabular-nums">{String(i + 1).padStart(2, "0")}</p>
                <p className={`mt-1 text-[0.95rem] leading-snug ${t.ink}`}>{it.text}</p>
              </li>
            ))}
          </ol>
        </div>
      );

    case "wide":
      return (
        <div className="py-14 md:py-20">
          {(s.heading || s.body || s.label) && (
            <div className="container-page mb-10 grid gap-6 md:mb-12 lg:grid-cols-12">
              <div data-reveal className="lg:col-span-5">
                <Eyebrow text={s.label} tone={s.tone} />
                {head(s.heading, "mt-4")}
              </div>
              {s.body && (
                <p data-reveal style={{ "--reveal-delay": "0.12s" } as CSSProperties} className={`text-[1.05rem] leading-relaxed lg:col-span-5 lg:col-start-8 lg:self-end ${t.muted}`}>
                  {s.body}
                </p>
              )}
            </div>
          )}
          <Pic p={s.image} sizes="100vw" frame="h-[56svh] min-h-[18rem] md:h-[72svh] md:max-h-[46rem]" muted={`container-page ${t.muted}`} drift />
        </div>
      );

    case "pair":
      return (
        <div className="container-page py-14 md:py-20">
          <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-7">
              <Pic p={s.images[0]} sizes="(min-width: 1024px) 700px, 100vw" frame="aspect-[4/3]" muted={t.muted} />
            </div>
            <div className="flex flex-col gap-10 lg:col-span-5 lg:pt-10">
              <div data-reveal>
                <Eyebrow text={s.label} tone={s.tone} />
                {head(s.heading, "mt-4")}
                {s.body && <p className={`mt-5 text-[1.05rem] leading-relaxed ${t.muted}`}>{s.body}</p>}
              </div>
              <Pic p={s.images[1]} sizes="(min-width: 1024px) 460px, 100vw" frame="aspect-[3/2]" muted={t.muted} />
            </div>
          </div>
        </div>
      );

    case "details":
      return (
        <div className="container-page py-14 md:py-20">
          <div data-reveal className="max-w-2xl">
            <Eyebrow text={s.label} tone={s.tone} />
            {head(s.heading, "mt-4")}
            {s.body && <p className={`mt-5 text-[1.05rem] leading-relaxed ${t.muted}`}>{s.body}</p>}
          </div>
          <ul className={`mt-10 grid gap-x-6 gap-y-10 md:mt-12 md:gap-x-8 ${s.items.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3"}`}>
            {s.items.map((it, i) => (
              <li key={i} data-reveal style={{ "--reveal-delay": `${i * 0.1}s` } as CSSProperties}>
                {/* Titled items keep close to the photo's own proportions; untitled ones keep the original crops. */}
                <Pic
                  p={{ ...it.image, caption: undefined }}
                  sizes="(min-width: 768px) 560px, 100vw"
                  frame={it.title ? "aspect-[3/2]" : s.items.length === 2 ? "aspect-[4/3]" : "aspect-[4/5]"}
                  muted={t.muted}
                />
                {it.title && <h3 className={`mt-5 font-serif text-2xl leading-tight ${t.ink}`}>{it.title}</h3>}
                <p className={`${it.title ? "mt-2" : "mt-4"} text-[0.95rem] leading-relaxed ${it.title ? t.muted : dark ? "text-ivory-100" : "text-forest-900"}`}>{it.text}</p>
                {!it.title && it.image.caption && <p className={`mt-1 text-xs ${t.muted}`}>{it.image.caption}</p>}
              </li>
            ))}
          </ul>
        </div>
      );

    case "feature": {
      const right = s.side === "right";
      return (
        <div className="container-page py-14 md:py-20">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-start lg:gap-12">
            <div className={`lg:col-span-8 ${right ? "lg:order-2" : ""}`}>
              {/* The photograph at its own proportions, never cropped or covered. */}
              <Pic p={s.image} sizes="(min-width: 1280px) 820px, (min-width: 1024px) 66vw, 100vw" frame="aspect-[800/515]" muted={t.muted} />
            </div>
            <div className={`lg:col-span-4 ${right ? "lg:order-1" : ""} lg:pt-2`}>
              <div data-reveal>
                <Eyebrow text={s.label} tone={s.tone} />
                {head(s.heading, "mt-4 md:text-[2.6rem]")}
                <p className={`mt-5 text-[1.05rem] leading-relaxed ${t.muted}`}>{s.body}</p>
                {s.note && <p className={`mt-4 text-xs leading-relaxed ${t.muted}`}>{s.note}</p>}
              </div>
              {s.second && (
                <div className="mt-8">
                  <Pic p={s.second} sizes="(min-width: 1024px) 380px, 100vw" frame="aspect-[800/515]" muted={t.muted} />
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    case "sequence":
      return (
        <div className="container-page py-14 md:py-20">
          {(s.heading || s.label) && (
            <div data-reveal className="mb-10 max-w-2xl md:mb-16">
              <Eyebrow text={s.label} tone={s.tone} />
              {head(s.heading, "mt-4")}
            </div>
          )}
          <StorySequence steps={s.steps} dark={dark} />
        </div>
      );

    case "figure":
      return (
        <div className="container-page py-14 md:py-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
            <div data-reveal className={s.image ? "lg:col-span-5" : "text-center lg:col-span-8 lg:col-start-3"}>
              <Eyebrow text={s.label} tone={s.tone} />
              <p className={`mt-5 font-serif leading-none ${dark ? "text-gold-300" : "text-gold-500"}`}>
                <span className="text-[4.5rem] md:text-[6.5rem]">{s.value}</span>
                <span className="ml-2 text-3xl md:text-4xl">{s.unit}</span>
              </p>
              {head(s.heading, "mt-5")}
              <p className={`mt-5 text-[1.05rem] leading-relaxed ${t.muted} ${s.image ? "" : "mx-auto max-w-xl"}`}>{s.body}</p>
              {s.planLink && <PlanButton src={v.planSrc} label={v.labels.openPlan} dark={dark} />}
            </div>
            {s.image && (
              <div className="lg:col-span-7">
                {s.imageCrop ? (
                  <CroppedPic p={s.image} crop={s.imageCrop} muted={t.muted} aspect={1920 / 1358} />
                ) : (
                  <Pic p={s.image} sizes="(min-width: 1024px) 700px, 100vw" frame="aspect-[3/2]" muted={t.muted} drift />
                )}
              </div>
            )}
          </div>
        </div>
      );

    case "plan":
      return (
        <div className="container-page py-14 md:py-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
            <div data-reveal className="lg:col-span-4">
              <Eyebrow text={s.label} tone={s.tone} />
              {head(s.heading, "mt-4")}
              <p className={`mt-5 text-[1.05rem] leading-relaxed ${t.muted}`}>{s.body}</p>
              <dl className="mt-8 text-sm">
                {s.rows.map(([k, val]) => (
                  <div key={k} className={`flex justify-between gap-4 border-b py-2.5 ${t.rule}`}>
                    <dt className={t.muted}>{k}</dt>
                    <dd className={`text-right font-medium tabular-nums ${t.ink}`}>{val}</dd>
                  </div>
                ))}
              </dl>
              {s.note && <p className={`mt-5 text-xs leading-relaxed ${t.muted}`}>{s.note}</p>}
            </div>
            <div className="lg:col-span-8">
              <figure data-reveal="mask">
                <OpenInViewer src={s.image.src} label={s.image.openLabel ?? s.image.alt}>
                  {/* The drawing at its own proportions, as large as the screen allows: no empty sheet around a small plan. */}
                  <div className="relative overflow-hidden bg-white p-3 md:p-6">
                    <PlanImage p={s.image} tall />
                  </div>
                </OpenInViewer>
                {s.image.caption && <figcaption className={`mt-2.5 text-xs leading-relaxed ${t.muted}`}>{s.image.caption}</figcaption>}
              </figure>
              <PlanButton src={s.image.src} label={v.labels.openPlan} dark={dark} />
            </div>
          </div>
        </div>
      );

    case "options":
      return (
        <div className="container-page py-14 md:py-20">
          <div data-reveal className="max-w-2xl">
            <Eyebrow text={s.label} tone={s.tone} />
            {head(s.heading, "mt-4")}
            <p className={`mt-5 text-[1.05rem] leading-relaxed ${t.muted}`}>{s.body}</p>
          </div>
          <ul className={`mt-10 grid gap-6 md:mt-12 md:gap-8 ${s.items.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3"}`}>
            {s.items.map((it, i) => (
              <li
                key={it.ref}
                data-reveal
                style={{ "--reveal-delay": `${i * 0.1}s` } as CSSProperties}
                className={`flex flex-col border p-6 md:p-8 ${dark ? "border-ivory-50/20" : "border-ivory-300 bg-ivory-50"}`}
              >
                <p className={`font-serif text-lg tabular-nums ${dark ? "text-gold-300" : "text-gold-500"}`}>{it.number}</p>
                <h3 className={`mt-2 font-serif text-3xl leading-tight ${t.ink}`}>{it.title}</h3>
                <p className={`mt-3 text-[0.95rem] leading-relaxed ${t.muted}`}>{it.text}</p>
                {it.plan && (
                  <figure className="mt-6">
                    <OpenInViewer src={it.plan.src} label={it.plan.openLabel ?? it.plan.alt}>
                      {/* The plan at its own proportions on white, like the plan chapter. */}
                      <div className="relative overflow-hidden bg-white p-3 md:p-4">
                        <PlanImage p={it.plan} />
                      </div>
                    </OpenInViewer>
                    {/* A visible cue on phones, where the plan is small: the viewer shows it full screen. */}
                    <ViewerButton src={it.plan.src} className={`mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold underline-offset-4 hover:underline ${dark ? "text-ivory-50" : "text-forest-900"}`}>
                      {v.labels.openPlan} <span aria-hidden="true">↗</span>
                    </ViewerButton>
                  </figure>
                )}
                <dl className="mt-6 text-sm">
                  <div className={`flex items-baseline justify-between gap-4 border-b pb-3 ${t.rule}`}>
                    <dt className={`text-[0.65rem] font-semibold tracking-[0.2em] uppercase ${dark ? "text-gold-300" : "text-gold-600"}`}>{it.priceLabel}</dt>
                    <dd className={`font-serif text-3xl leading-none tabular-nums ${t.ink}`}>{it.price}</dd>
                  </div>
                  {it.rows.map(([k, val]) => (
                    <div key={k} className={`flex justify-between gap-4 border-b py-2.5 ${t.rule}`}>
                      <dt className={t.muted}>{k}</dt>
                      <dd className={`text-right font-medium tabular-nums ${t.ink}`}>{val}</dd>
                    </div>
                  ))}
                </dl>
                {it.status && <p className={`mt-4 text-xs font-semibold tracking-[0.12em] uppercase ${t.ink}`}>{it.status}</p>}
                <div className="mt-auto pt-6">
                  <OptionAsk whatsappBase={v.contact.whatsappBase} text={it.ask.text} label={it.ask.label} dark={dark} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      );

    case "area":
      return area ?? null;
  }
}

export function ImmersiveStory({ v }: { v: ImmersiveView }) {
  const sceneId = (s: ImmersiveScene, i: number) => s.id ?? (s.kind === "area" ? "area" : `scene-${i + 1}`);
  const navItems = [
    ...v.scenes.flatMap((s, i) => (s.nav && !(s.kind === "area" && !v.area) ? [{ id: sceneId(s, i), label: s.nav }] : [])),
    { id: "facts", label: v.labels.facts },
  ];

  const areaBlock = v.area ? (
    <div className="container-page py-14 md:py-20">
      <AreaExplorer
        places={v.area.places}
        centre={v.area.centre}
        home={v.area.home}
        pinLabel={v.area.pinLabel}
        google={v.area.google}
        lang={v.area.lang}
        labels={v.area.labels}
        intro={
          <div data-reveal>
            <p className="text-[0.7rem] font-semibold tracking-[0.22em] text-gold-600 uppercase">{v.area.label}</p>
            <h2 id="area-h" className="mt-4 text-4xl leading-[1.05] text-forest-900 md:text-5xl">
              {v.area.heading}
            </h2>
            {v.area.story ? (
              v.area.story.map((p, i) => (
                <p key={i} className="mt-4 leading-relaxed text-muted">
                  {p}
                </p>
              ))
            ) : (
              <p className="mt-4 leading-relaxed text-muted">{v.area.lead}</p>
            )}
          </div>
        }
        footer={<p className="text-xs leading-relaxed text-muted">{v.area.method}</p>}
      />
    </div>
  ) : null;

  return (
    <GalleryViewer items={v.viewer.items} labels={v.viewer.labels}>
      <FilmProvider film={v.hero.film}>
      {/* Arrive: a bright opening photo with manual controls. */}
      <section id="arrival" aria-label={v.hero.headline} className={`relative ${anchor}`}>
        <HeroCarousel
          start={v.hero.start}
          headline={v.hero.headline}
          place={v.place}
          eyebrow={v.eyebrow}
          backHref={v.backHref}
          backLabel={v.backLabel}
          planSrc={v.planSrc}
          layout={v.hero.layout}
          mosaic={v.hero.mosaic}
          lead={v.hero.lead}
          viewing={v.hero.viewing}
          film={v.hero.film}
          labels={{ prev: v.labels.prev, next: v.labels.next, count: v.labels.count, viewPhotos: v.labels.viewPhotos, viewPlan: v.labels.viewPlan, explore: v.labels.explore }}
        />

        {/* Price and essentials, right under the photo on every screen size. */}
        <div className="border-b border-ivory-300 bg-ivory-50">
          {/* With the editorial opening, the facts line up with the photograph above. */}
          <div className="container-page">
          <div className={`grid gap-4 py-4 md:grid-cols-12 md:items-center md:gap-8 ${v.hero.layout === "editorial" ? "mx-auto w-full max-w-[calc(68svh*800/515)]" : ""}`}>
            <div className="md:col-span-5 lg:col-span-4">
              <p className="text-[0.65rem] font-semibold tracking-[0.2em] text-gold-600 uppercase">{v.priceLabel}</p>
              <p className="font-serif text-4xl leading-tight text-forest-900">{v.price}</p>
              <p className="mt-1 max-w-sm text-xs leading-snug text-muted">
                {v.priceShort}{" "}
                <a href="#facts" className="whitespace-nowrap text-forest-900 underline decoration-gold-400 underline-offset-4">
                  {v.labels.priceDetails}
                </a>
              </p>
            </div>
            <dl className="grid grid-cols-4 gap-x-3 gap-y-3 max-sm:grid-cols-2 max-sm:pr-14 md:col-span-7 lg:col-span-5">
              {v.keyFacts.map(([k, val, note]) => (
                <div key={k}>
                  <dt className="text-[0.6rem] tracking-[0.08em] text-muted uppercase">{k}</dt>
                  <dd className="mt-1 font-serif text-xl text-forest-900 md:text-2xl">{val}</dd>
                  {note && <dd className="mt-0.5 text-xs text-muted">{note}</dd>}
                </div>
              ))}
            </dl>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm md:col-span-12 lg:col-span-3 lg:flex-col lg:items-end">
              {v.completion && (
                <p className="text-xs text-muted lg:text-right">
                  <span className="font-semibold tracking-[0.12em] text-forest-900 uppercase">{v.completion[0]}</span> {v.completion[1]}
                </p>
              )}
              {v.planSrc && (
                <ViewerButton src={v.planSrc} className="font-semibold text-forest-900 underline decoration-gold-400 underline-offset-[6px]">
                  {v.labels.viewPlan} ↗
                </ViewerButton>
              )}
            </div>
          </div>
          </div>
        </div>
      </section>

      <StoryNav
        label={v.labels.index}
        items={navItems}
        numbered={false}
        action={
          <span className="ml-2 flex items-center gap-2">
          <FilmTrigger film={v.hero.film} variant="nav" className="max-sm:hidden" />
          <ViewerButton className="inline-flex items-center gap-2 rounded-full bg-forest-900 px-4 py-1.5 text-[0.8rem] font-semibold text-ivory-50 hover:bg-forest-800">
            {v.labels.photos} <span className="tabular-nums opacity-70">{v.viewer.items.length}</span>
          </ViewerButton>
          </span>
        }
      />

      {/* Our drone film in its own section right under the opening (owner, 2026-12-18). */}
      {v.hero.film?.section && (
        <section id="film" aria-label={v.hero.film.section.title.join(" ")} className={`bg-forest-950 py-14 md:py-20 ${anchor}`}>
          <div className="container-page">
            <div className="grid gap-5 lg:grid-cols-12 lg:items-end lg:gap-16">
              <div className="lg:col-span-7">
                <p className="eyebrow !text-gold-300">{v.hero.film.section.eyebrow}</p>
                <h2 className="mt-4 text-4xl leading-[1.04] text-ivory-50 md:text-[2.9rem]">
                  {v.hero.film.section.title.map((line, i) => (
                    <span key={line} className={`block ${i === 1 ? "italic text-gold-300" : ""}`}>{line}</span>
                  ))}
                </h2>
              </div>
              {v.hero.film.section.lead && <p className="text-lg leading-relaxed text-ivory-50/75 lg:col-span-5">{v.hero.film.section.lead}</p>}
            </div>
            <div className="mt-8 md:mt-12">
              <InlineFilm src={v.hero.film.src} poster={v.hero.film.poster} playLabel={v.hero.film.section.play} lengthLabel={v.hero.film.section.length} title={v.hero.film.labels.title} muted={!v.hero.film.sound} />
            </div>
          </div>
        </section>
      )}

      {v.scenes.map((s, i) => {
        const id = sceneId(s, i);
        if (s.kind === "area" && !areaBlock) return null;
        return (
          <section key={id} id={id} aria-label={s.nav ?? s.label} className={`story-motion ${TONE[s.tone].bg} ${s.kind === "area" ? "border-t border-ivory-200" : ""} ${anchor}`}>
            <Scene s={s} area={areaBlock} v={v} />
          </section>
        );
      })}

      {v.why && <WhySection w={v.why} />}
      <StoryPreload />

      {/* Decide what to ask: the facts by buyer question, then the enquiry. */}
      <section id="facts" aria-labelledby="facts-h" className={`story-motion bg-ivory-100 ${anchor}`}>
        <div className="container-page grid gap-12 py-14 md:py-20 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-7">
            <p className="eyebrow">{v.facts.title}</p>
            <h2 id="facts-h" className="mt-4 text-4xl leading-tight text-forest-900 md:text-5xl">
              {v.facts.heading}
            </h2>

            {v.facts.groups.map((g) => (
              <div key={g.title} className="mt-10">
                <h3 className="text-2xl text-forest-900">{g.title}</h3>
                <FactList items={g.items} />
              </div>
            ))}

            {v.facts.particulars && <p className="mt-8 max-w-2xl border-l-2 border-gold-400 pl-4 text-sm leading-relaxed text-muted">{v.facts.particulars}</p>}

            {v.facts.questions && v.facts.questions.items.length > 0 && (
              <div className="mt-10 border-l-2 border-gold-400 bg-ivory-50 p-6">
                <h3 className="text-2xl text-forest-900">{v.facts.questions.title}</h3>
                <ul className="mt-4 space-y-2 text-sm leading-relaxed text-muted">
                  {v.facts.questions.items.map((q) => (
                    <li key={q} className="flex gap-3">
                      <span aria-hidden="true" className="mt-[0.7em] block h-px w-3 shrink-0 bg-gold-500" />
                      {q}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {v.facts.features.length > 0 && (
              <div className="mt-10">
                <h3 className="text-2xl text-forest-900">{v.facts.featuresTitle}</h3>
                {v.facts.featuresNote && <p className="mt-2 text-xs text-muted">{v.facts.featuresNote}</p>}
                <ul className="mt-4 flex flex-wrap gap-2">
                  {v.facts.features.map((f) => (
                    <li key={f} className="rounded-full border border-ivory-300 bg-ivory-50 px-4 py-2 text-sm text-forest-900">
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {v.facts.extra && v.facts.extra.items.length > 0 && (
              <div className="mt-10">
                <h3 className="text-2xl text-forest-900">{v.facts.extra.title}</h3>
                {v.facts.extra.note && <p className="mt-2 text-xs text-muted">{v.facts.extra.note}</p>}
                <FactList items={v.facts.extra.items} />
              </div>
            )}

            {v.facts.description.length > 0 && (
              <details className="group mt-12 border-t border-ivory-300 pt-6">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-forest-900">
                  <span>
                    <span className="block text-2xl">{v.facts.descriptionTitle}</span>
                    {v.facts.descriptionSource && <span className="mt-1 block text-[0.7rem] font-semibold tracking-[0.16em] text-gold-600 uppercase">{v.facts.descriptionSource}</span>}
                  </span>
                  <span aria-hidden="true" className="text-2xl text-gold-500 transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <div className="mt-5 space-y-3 leading-relaxed text-muted">
                  {v.facts.description.map((b, i) =>
                    b.kind === "h" ? (
                      <h4 key={i} className="pt-3 font-serif text-xl text-forest-900">
                        {b.text}
                      </h4>
                    ) : b.kind === "ul" ? (
                      <ul key={i} className="space-y-1.5">
                        {b.items.map((it) => (
                          <li key={it} className="flex gap-3">
                            <span aria-hidden="true" className="mt-[0.7em] block h-px w-3 shrink-0 bg-gold-500" />
                            {it}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p key={i}>{b.text}</p>
                    ),
                  )}
                </div>
              </details>
            )}
          </div>

          <aside className="lg:col-span-5">
            <div className="bg-brand-forest p-7 text-ivory-50 md:p-9 lg:sticky lg:top-40">
              <h2 className="text-3xl">{v.contact.title}</h2>
              <span className="gold-rule mt-5" />
              <p className="mt-5 leading-relaxed text-ivory-200/90">{v.contact.body}</p>
              <EnquiryActions
                whatsappBase={v.contact.whatsappBase}
                email={v.contact.email}
                phoneHref={v.contact.phoneHref}
                subject={v.contact.subject}
                labels={v.contact.labels}
                texts={v.contact.texts}
              />
              {v.contact.note && <p className="mt-6 text-xs leading-relaxed text-ivory-200/80">{v.contact.note}</p>}
              {v.contact.notice && <p className="mt-4 border-t border-ivory-50/15 pt-4 text-xs leading-relaxed text-ivory-200/70">{v.contact.notice}</p>}
            </div>
          </aside>
        </div>
      </section>

      <section id="gallery" aria-labelledby="gallery-h" className={`story-motion bg-ivory-50 ${anchor}`}>
        <div className="container-page py-14 md:py-20">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <h2 id="gallery-h" className="text-4xl text-forest-900 md:text-5xl">
              {v.gallery.title}
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-muted">{v.gallery.lead}</p>
          </div>
          <div className="mt-8">
            <GalleryGrid large={v.gallery.large} />
          </div>
        </div>
      </section>
      </FilmProvider>
    </GalleryViewer>
  );
}

/** Our reasons for choosing the home, in our own voice and signed: the last word before the facts and the enquiry. */
function WhySection({ w }: { w: NonNullable<ImmersiveView["why"]> }) {
  return (
    <section id="why" aria-labelledby="why-h" className={`story-motion bg-brand-forest ${anchor}`}>
      <div className="container-page grid gap-10 py-16 md:py-24 lg:grid-cols-12 lg:gap-16">
        <div data-reveal className="lg:col-span-5">
          <p className="text-[0.7rem] font-semibold tracking-[0.22em] text-gold-300 uppercase">{w.eyebrow}</p>
          <h2 id="why-h" className="mt-4 text-4xl leading-[1.05] text-ivory-50 md:text-5xl">
            {w.heading}
          </h2>
          <p className="mt-5 max-w-md leading-relaxed text-ivory-200/85">{w.intro}</p>
          <p className="mt-8 font-serif text-2xl text-gold-300 italic">{w.name}</p>
          <p className="mt-1 text-[0.7rem] tracking-[0.16em] text-ivory-200/70 uppercase">{w.role}</p>
        </div>
        <ul className="grid content-start gap-8 lg:col-span-7 lg:pt-3">
          {w.reasons.map((r, i) => (
            <li key={r.title} data-reveal style={{ "--reveal-delay": `${i * 0.1}s` } as CSSProperties} className="border-t border-ivory-50/15 pt-6">
              <p className="flex items-center gap-4 font-serif text-2xl leading-tight text-ivory-50 md:text-[1.75rem]">
                <span aria-hidden="true" className="h-px w-8 shrink-0 bg-gold-400" />
                {r.title}
              </p>
              <p className="mt-3 max-w-xl leading-relaxed text-ivory-200/85 sm:pl-12">{r.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function FactList({ items }: { items: [string, string][] }) {
  return (
    <dl className="mt-4 grid gap-x-8 text-sm sm:grid-cols-2">
      {items.map(([k, val], i) => (
        <div key={`${k}-${i}`} className="flex justify-between gap-4 border-b border-ivory-300 py-2.5">
          <dt className="text-muted">{k}</dt>
          <dd className="text-right font-medium text-forest-900">{val}</dd>
        </div>
      ))}
    </dl>
  );
}
