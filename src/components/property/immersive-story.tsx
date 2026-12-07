import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { StoryNav } from "@/components/property/story-nav";
import { StoryGallery, type GalleryItem } from "@/components/property/story-gallery";
import { PicBadge, StorySequence } from "@/components/property/story-sequence";
import { MailIcon, PinIcon, WhatsAppIcon } from "@/components/icons";
import { AreaExplorer } from "@/components/area/area-explorer";
import type { AreaSection } from "@/lib/areas/view";
import type { DescBlock } from "@/components/property/property-story";

/**
 * Immersive property story (direction of 7 Dec 2026).
 *
 * A full-height opening image with a short headline and the price beside it,
 * then a composed sequence of scenes that changes pace: wide photographs,
 * paired images, close details, a sticky image sequence, large figures and the
 * plan, on alternating ivory, beige and forest backgrounds. Every image keeps
 * its label (show home, render, example plan); a legend explains the labels
 * once. Motion is CSS-first (reveals, scroll-linked drift where the browser
 * supports it) and is switched off for reduced motion.
 */

export type ImmersivePicture = {
  src: string;
  alt: string;
  /** Short badge: "Show home", "Render", "Example plan". */
  badge?: string;
  /** One short line under the image. */
  caption?: string;
  unoptimized?: boolean;
};

type Tone = "ivory" | "forest" | "beige";

export type ImmersiveScene = { id?: string; tone: Tone; label?: string } & (
  | { kind: "statement"; text: string; note?: string }
  | { kind: "wide"; image: ImmersivePicture; heading?: string; body?: string; textSide?: "left" | "right" }
  | { kind: "pair"; images: [ImmersivePicture, ImmersivePicture]; heading?: string; body?: string }
  | { kind: "details"; heading?: string; body?: string; items: { image: ImmersivePicture; text: string }[] }
  | { kind: "sequence"; heading?: string; steps: { image: ImmersivePicture; heading: string; body: string }[] }
  | { kind: "figure"; value: string; unit: string; heading: string; body: string; image?: ImmersivePicture }
  | { kind: "plan"; image: ImmersivePicture; heading: string; body: string; rows: [string, string][] }
  | { kind: "area" }
);

export type ImmersiveView = {
  backHref: string;
  backLabel: string;
  name: string;
  eyebrow: string;
  place: string;
  hero: { image: ImmersivePicture; headline: string; lead: string };
  price: string;
  priceLabel: string;
  priceNotes: string[];
  keyFacts: [string, string][];
  energy?: string;
  /** What the image badges mean, shown once under the opening. */
  legend: { title: string; items: [string, string][]; provisional?: string };
  /** Thin notice that this is a private preview. */
  notice?: string;
  scenes: ImmersiveScene[];
  area?: AreaSection;
  facts: {
    title: string;
    heading: string;
    specs: [string, string][];
    features: string[];
    featuresTitle: string;
    featuresNote?: string;
    extra?: { title: string; items: [string, string][]; note: string };
    descriptionTitle: string;
    descriptionSource: string;
    description: DescBlock[];
  };
  contact: {
    title: string;
    body: string;
    whatsappHref: string;
    whatsappLabel: string;
    emailHref: string;
    emailLabel: string;
    notice?: string;
  };
  gallery: {
    title: string;
    lead: string;
    items: GalleryItem[];
    labels: { open: string; close: string; prev: string; next: string; counter: string; illustrative: string };
  };
  labels: { index: string; arrival: string; facts: string; scroll: string; contactShort: string };
};

const TONE: Record<Tone, { bg: string; ink: string; muted: string; eyebrow: string; rule: string }> = {
  ivory: { bg: "bg-ivory-50", ink: "text-forest-900", muted: "text-muted", eyebrow: "text-gold-600", rule: "border-ivory-300" },
  beige: { bg: "bg-brand-beige", ink: "text-forest-900", muted: "text-muted", eyebrow: "text-gold-600", rule: "border-ivory-300" },
  forest: { bg: "bg-brand-forest", ink: "text-ivory-50", muted: "text-ivory-200/85", eyebrow: "text-gold-300", rule: "border-ivory-50/15" },
};

const anchor = "scroll-mt-[8rem] lg:scroll-mt-[8.5rem]";

function Pic({
  p,
  sizes,
  className = "",
  frame,
  muted,
  drift = false,
  priority = false,
}: {
  p: ImmersivePicture;
  sizes: string;
  className?: string;
  frame: string;
  muted: string;
  drift?: boolean;
  priority?: boolean;
}) {
  return (
    <figure data-reveal="mask" className={className}>
      <div className={`relative overflow-hidden ${frame}`}>
        <div className={drift ? "story-drift absolute inset-0" : "absolute inset-0"}>
          <Image src={p.src} alt={p.alt} fill preload={priority} unoptimized={p.unoptimized} sizes={sizes} className="object-cover" />
        </div>
        {p.badge && <PicBadge text={p.badge} />}
      </div>
      {p.caption && <figcaption className={`mt-2.5 text-xs leading-relaxed ${muted}`}>{p.caption}</figcaption>}
    </figure>
  );
}

function Eyebrow({ text, tone }: { text?: string; tone: Tone }) {
  if (!text) return null;
  return <p className={`text-[0.7rem] font-semibold tracking-[0.22em] uppercase ${TONE[tone].eyebrow}`}>{text}</p>;
}

function Scene({ s, area }: { s: ImmersiveScene; area?: ReactNode }) {
  const t = TONE[s.tone];
  const dark = s.tone === "forest";
  const head = (h?: string, extra = "") =>
    h ? <h2 className={`text-4xl leading-[1.05] md:text-5xl ${t.ink} ${extra}`}>{h}</h2> : null;

  switch (s.kind) {
    case "statement":
      return (
        <div className="container-page py-20 md:py-32">
          <div data-reveal className="mx-auto max-w-4xl text-center">
            <Eyebrow text={s.label} tone={s.tone} />
            <p className={`mt-6 font-serif text-3xl leading-[1.2] md:text-[2.75rem] ${t.ink}`}>{s.text}</p>
            {s.note && <p className={`mx-auto mt-6 max-w-xl text-sm ${t.muted}`}>{s.note}</p>}
          </div>
        </div>
      );

    case "wide": {
      const right = s.textSide === "right";
      return (
        <div className="py-16 md:py-24">
          {(s.heading || s.body || s.label) && (
            <div className={`container-page mb-10 grid gap-6 md:mb-14 lg:grid-cols-12 ${right ? "" : ""}`}>
              <div data-reveal className={right ? "lg:col-span-5 lg:col-start-8" : "lg:col-span-5"}>
                <Eyebrow text={s.label} tone={s.tone} />
                {head(s.heading, "mt-4")}
              </div>
              {s.body && (
                <p
                  data-reveal
                  style={{ "--reveal-delay": "0.12s" } as CSSProperties}
                  className={`text-[1.05rem] leading-relaxed lg:self-end ${t.muted} ${right ? "lg:col-span-5 lg:col-start-8 lg:row-start-2" : "lg:col-span-5 lg:col-start-8"}`}
                >
                  {s.body}
                </p>
              )}
            </div>
          )}
          <Pic
            p={s.image}
            sizes="100vw"
            frame="h-[62svh] min-h-[18rem] md:h-[86svh] md:max-h-[56rem]"
            muted={`container-page ${t.muted}`}
            drift
          />
        </div>
      );
    }

    case "pair":
      return (
        <div className="container-page py-16 md:py-28">
          <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-7">
              <Pic p={s.images[0]} sizes="(min-width: 1024px) 700px, 100vw" frame="aspect-[4/3]" muted={t.muted} />
            </div>
            <div className="flex flex-col gap-10 lg:col-span-5 lg:pt-24">
              <div data-reveal>
                <Eyebrow text={s.label} tone={s.tone} />
                {head(s.heading, "mt-4")}
                {s.body && <p className={`mt-5 text-[1.05rem] leading-relaxed ${t.muted}`}>{s.body}</p>}
              </div>
              <Pic
                p={s.images[1]}
                sizes="(min-width: 1024px) 460px, 100vw"
                frame="aspect-[4/5] lg:w-4/5 lg:self-end"
                className="lg:flex lg:flex-col lg:items-end"
                muted={`${t.muted} lg:w-4/5`}
              />
            </div>
          </div>
        </div>
      );

    case "details":
      return (
        <div className="container-page py-16 md:py-24">
          <div data-reveal className="max-w-2xl">
            <Eyebrow text={s.label} tone={s.tone} />
            {head(s.heading, "mt-4")}
            {s.body && <p className={`mt-5 text-[1.05rem] leading-relaxed ${t.muted}`}>{s.body}</p>}
          </div>
          <ul className="no-scrollbar -mx-5 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 md:mx-0 md:mt-14 md:grid md:grid-cols-3 md:gap-8 md:overflow-visible md:px-0">
            {s.items.map((it, i) => (
              <li
                key={i}
                data-reveal
                style={{ "--reveal-delay": `${i * 0.12}s` } as CSSProperties}
                className={`w-[78%] shrink-0 snap-start md:w-auto ${i === 1 ? "md:mt-16" : ""}`}
              >
                <div className="relative aspect-[4/5] overflow-hidden">
                  <Image src={it.image.src} alt={it.image.alt} fill unoptimized={it.image.unoptimized} sizes="(min-width: 768px) 360px, 78vw" className="object-cover" />
                  {it.image.badge && <PicBadge text={it.image.badge} />}
                </div>
                <p className={`mt-4 text-[0.95rem] leading-relaxed ${dark ? "text-ivory-100" : "text-forest-900"}`}>{it.text}</p>
                {it.image.caption && <p className={`mt-1 text-xs ${t.muted}`}>{it.image.caption}</p>}
              </li>
            ))}
          </ul>
        </div>
      );

    case "sequence":
      return (
        <div className="container-page py-16 md:py-24">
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
        <div className="container-page py-16 md:py-28">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
            <div data-reveal className={s.image ? "lg:col-span-5" : "lg:col-span-8 lg:col-start-3 text-center"}>
              <Eyebrow text={s.label} tone={s.tone} />
              <p className={`mt-6 font-serif leading-none ${dark ? "text-gold-300" : "text-gold-500"}`}>
                <span className="text-[5.5rem] md:text-[8rem]">{s.value}</span>
                <span className="ml-2 text-3xl md:text-4xl">{s.unit}</span>
              </p>
              {head(s.heading, "mt-6")}
              <p className={`mt-5 text-[1.05rem] leading-relaxed ${t.muted} ${s.image ? "" : "mx-auto max-w-xl"}`}>{s.body}</p>
            </div>
            {s.image && (
              <div className="lg:col-span-7">
                <Pic p={s.image} sizes="(min-width: 1024px) 700px, 100vw" frame="aspect-[3/2]" muted={t.muted} drift />
              </div>
            )}
          </div>
        </div>
      );

    case "plan":
      return (
        <div className="container-page py-16 md:py-24">
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
            <div data-reveal className="lg:col-span-4">
              <Eyebrow text={s.label} tone={s.tone} />
              {head(s.heading, "mt-4")}
              <p className={`mt-5 text-[1.05rem] leading-relaxed ${t.muted}`}>{s.body}</p>
              <dl className="mt-8 text-sm">
                {s.rows.map(([k, v]) => (
                  <div key={k} className={`flex justify-between gap-4 border-b py-2.5 ${t.rule}`}>
                    <dt className={t.muted}>{k}</dt>
                    <dd className={`font-medium tabular-nums ${t.ink}`}>{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="lg:col-span-8">
              <figure data-reveal="mask">
                <div className="relative overflow-hidden bg-white p-2 md:p-4">
                  <div className="relative aspect-[1.414/1]">
                    <Image src={s.image.src} alt={s.image.alt} fill unoptimized={s.image.unoptimized} sizes="(min-width: 1024px) 800px, 100vw" className="object-contain" />
                  </div>
                  {s.image.badge && <PicBadge text={s.image.badge} />}
                </div>
                {s.image.caption && <figcaption className={`mt-2.5 text-xs leading-relaxed ${t.muted}`}>{s.image.caption}</figcaption>}
              </figure>
            </div>
          </div>
        </div>
      );

    case "area":
      return area ?? null;
  }
}

export function ImmersiveStory({ v }: { v: ImmersiveView }) {
  const sceneId = (s: ImmersiveScene, i: number) => s.id ?? `scene-${i + 1}`;
  const navItems = [
    { id: "arrival", label: v.labels.arrival },
    ...v.scenes.flatMap((s, i) => (s.kind === "area" && v.area ? [{ id: "area", label: v.area.label }] : s.label && s.kind !== "area" ? [{ id: sceneId(s, i), label: s.label }] : [])),
    { id: "facts", label: v.labels.facts },
    { id: "gallery", label: v.gallery.title },
  ];

  const areaBlock = v.area ? (
    <div className="container-page py-16 md:py-24">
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
            <p className="mt-4 leading-relaxed text-muted">{v.area.lead}</p>
          </div>
        }
        footer={<p className="text-xs leading-relaxed text-muted">{v.area.method}</p>}
      />
    </div>
  ) : null;

  return (
    <>
      {/* Opening: the strongest image, large, with the headline and the price beside it. */}
      <section id="arrival" className={`hero-in relative bg-forest-950 ${anchor}`}>
        <div className="relative h-[72svh] min-h-[26rem] overflow-hidden md:h-[calc(100svh-6.75rem)] md:min-h-[36rem] lg:h-[calc(100svh-7.25rem)]">
          <Image
            src={v.hero.image.src}
            alt={v.hero.image.alt}
            fill
            preload
            unoptimized={v.hero.image.unoptimized}
            sizes="100vw"
            className="hero-image object-cover"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-forest-950/90 via-forest-950/30 to-forest-950/5" />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-forest-950/55 via-forest-950/10 to-transparent" />
          {v.hero.image.badge && <PicBadge text={v.hero.image.badge} />}
          <Link
            href={v.backHref}
            className="absolute top-3 right-4 rounded-full bg-forest-950/55 px-3.5 py-1.5 text-xs text-ivory-50 backdrop-blur-sm hover:bg-forest-950/80 md:right-6"
          >
            <span aria-hidden="true">←</span> {v.backLabel}
          </Link>

          <div className="absolute inset-x-0 bottom-0">
            <div className="container-page grid items-end gap-8 pb-8 md:pb-12 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <p className="hero-eyebrow text-[0.7rem] font-semibold tracking-[0.22em] text-gold-300 uppercase">{v.eyebrow}</p>
                <h1 className="mt-4 text-[2.6rem] leading-[0.98] text-ivory-50 md:text-6xl xl:text-7xl">
                  <span className="hero-line">
                    <span>{v.hero.headline}</span>
                  </span>
                </h1>
                <p className="hero-lead mt-5 max-w-xl text-base leading-relaxed text-ivory-100/90 md:text-lg">{v.hero.lead}</p>
                <p className="hero-lead mt-4 flex items-center gap-2 text-sm text-ivory-200/80">
                  <PinIcon className="size-4 text-gold-300" />
                  {v.place}
                </p>
              </div>

              {/* Price and essentials (desktop: over the image). */}
              <div className="hero-search hidden lg:col-span-4 lg:block">
                <PriceCard v={v} glass />
              </div>
            </div>
          </div>
        </div>
        {v.hero.image.caption && (
          <p className="container-page bg-forest-950 py-2.5 text-xs text-ivory-200/70 lg:text-right">{v.hero.image.caption}</p>
        )}
      </section>

      {/* Price and essentials (mobile and tablet: right under the image). */}
      <div className="bg-ivory-50 lg:hidden">
        <div className="container-page py-7">
          <PriceCard v={v} />
        </div>
      </div>

      <StoryNav label={v.labels.index} title={v.name} items={navItems} />

      {/* How to read the images, once. */}
      <div className="border-b border-ivory-200 bg-ivory-50">
        <div className="container-page flex flex-col gap-3 py-5 text-xs md:flex-row md:items-center md:gap-8">
          <p className="font-semibold tracking-[0.16em] text-forest-900 uppercase">{v.legend.title}</p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-muted">
            {v.legend.items.map(([b, text]) => (
              <li key={b} className="flex items-center gap-2">
                <span className="rounded-full bg-forest-950/85 px-2.5 py-0.5 text-[0.6rem] font-semibold tracking-[0.14em] text-ivory-50 uppercase">{b}</span>
                {text}
              </li>
            ))}
          </ul>
          {v.legend.provisional && <p className="text-muted md:ml-auto">{v.legend.provisional}</p>}
        </div>
      </div>

      {v.scenes.map((s, i) => {
        const id = s.kind === "area" ? "area" : sceneId(s, i);
        if (s.kind === "area" && !areaBlock) return null;
        return (
          <section
            key={id}
            id={id}
            aria-label={s.label}
            className={`${TONE[s.tone].bg} ${s.kind === "area" ? "border-t border-ivory-200" : ""} ${anchor}`}
          >
            <Scene s={s} area={areaBlock} />
          </section>
        );
      })}

      {/* The facts and the next step. */}
      <section id="facts" aria-labelledby="facts-h" className={`bg-ivory-100 ${anchor}`}>
        <div className="container-page grid gap-12 py-16 md:py-24 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-7">
            <p className="eyebrow">{v.facts.title}</p>
            <h2 id="facts-h" className="mt-4 text-4xl leading-tight text-forest-900 md:text-5xl">
              {v.facts.heading}
            </h2>
            <FactList items={v.facts.specs} />

            {v.facts.features.length > 0 && (
              <>
                <h3 className="mt-12 text-2xl text-forest-900">{v.facts.featuresTitle}</h3>
                {v.facts.featuresNote && <p className="mt-2 text-xs text-muted">{v.facts.featuresNote}</p>}
                <ul className="mt-4 flex flex-wrap gap-2">
                  {v.facts.features.map((f) => (
                    <li key={f} className="rounded-full border border-ivory-300 bg-ivory-50 px-4 py-2 text-sm text-forest-900">
                      {f}
                    </li>
                  ))}
                </ul>
              </>
            )}

            {v.facts.extra && v.facts.extra.items.length > 0 && (
              <>
                <h3 className="mt-12 text-2xl text-forest-900">{v.facts.extra.title}</h3>
                <p className="mt-2 text-xs text-muted">{v.facts.extra.note}</p>
                <FactList items={v.facts.extra.items} />
              </>
            )}

            <details className="group mt-12 border-t border-ivory-300 pt-6">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-forest-900">
                <span>
                  <span className="block text-2xl">{v.facts.descriptionTitle}</span>
                  <span className="mt-1 block text-[0.7rem] font-semibold tracking-[0.16em] text-gold-600 uppercase">{v.facts.descriptionSource}</span>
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
          </div>

          <aside className="lg:col-span-5">
            <div className="bg-brand-forest p-7 text-ivory-50 md:p-9 lg:sticky lg:top-40">
              <h2 className="text-3xl">{v.contact.title}</h2>
              <span className="gold-rule mt-5" />
              <p className="mt-5 leading-relaxed text-ivory-200/90">{v.contact.body}</p>
              <div className="mt-7 flex flex-col gap-3">
                <a
                  href={v.contact.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2.5 rounded-full bg-gold-400 px-6 py-3.5 text-sm font-semibold text-forest-950 transition-colors hover:bg-gold-300"
                >
                  <WhatsAppIcon /> {v.contact.whatsappLabel}
                </a>
                <a
                  href={v.contact.emailHref}
                  className="inline-flex items-center justify-center gap-2.5 rounded-full border border-ivory-50/30 px-6 py-3.5 text-sm font-semibold text-ivory-50 transition-colors hover:border-ivory-50"
                >
                  <MailIcon /> {v.contact.emailLabel}
                </a>
              </div>
              {v.contact.notice && <p className="mt-6 border-t border-ivory-50/15 pt-5 text-xs leading-relaxed text-ivory-200/75">{v.contact.notice}</p>}
            </div>
          </aside>
        </div>
      </section>

      <section id="gallery" aria-labelledby="gallery-h" className={`bg-ivory-50 ${anchor}`}>
        <div className="container-page py-16 md:py-20">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <h2 id="gallery-h" className="text-4xl text-forest-900 md:text-5xl">
              {v.gallery.title}
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-muted">{v.gallery.lead}</p>
          </div>
          <div className="mt-10">
            <StoryGallery items={v.gallery.items} labels={v.gallery.labels} dense />
          </div>
        </div>
      </section>
    </>
  );
}

function PriceCard({ v, glass = false }: { v: ImmersiveView; glass?: boolean }) {
  const ink = glass ? "text-ivory-50" : "text-forest-900";
  const muted = glass ? "text-ivory-200/80" : "text-muted";
  return (
    <div className={glass ? "border border-ivory-50/15 bg-forest-950/55 p-6 backdrop-blur-md" : ""}>
      <p className={`text-[0.65rem] font-semibold tracking-[0.2em] uppercase ${glass ? "text-gold-300" : "text-gold-600"}`}>{v.priceLabel}</p>
      <p className={`mt-1 font-serif text-4xl md:text-5xl ${ink}`}>{v.price}</p>
      <ul className={`mt-2 space-y-0.5 text-[0.72rem] leading-snug ${muted}`}>
        {v.priceNotes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
      <dl className={`mt-5 grid grid-cols-4 gap-3 border-t pt-4 ${glass ? "border-ivory-50/15" : "border-ivory-300"}`}>
        {v.keyFacts.map(([k, val]) => (
          <div key={k}>
            <dt className={`text-[0.6rem] tracking-[0.08em] uppercase ${muted}`}>{k}</dt>
            <dd className={`mt-1 font-serif text-xl ${ink}`}>{val}</dd>
          </div>
        ))}
      </dl>
      {v.energy && <p className={`mt-3 text-[0.72rem] ${muted}`}>{v.energy}</p>}
      <a
        href="#facts"
        className={`mt-4 inline-flex items-center gap-2 text-sm font-semibold underline decoration-gold-400 underline-offset-[6px] ${ink}`}
      >
        {v.labels.contactShort} <span aria-hidden="true">↓</span>
      </a>
    </div>
  );
}

function FactList({ items }: { items: [string, string][] }) {
  return (
    <dl className="mt-6 grid gap-x-8 text-sm sm:grid-cols-2">
      {items.map(([k, val]) => (
        <div key={k} className="flex justify-between gap-4 border-b border-ivory-300 py-2.5">
          <dt className="text-muted">{k}</dt>
          <dd className="text-right font-medium text-forest-900">{val}</dd>
        </div>
      ))}
    </dl>
  );
}
