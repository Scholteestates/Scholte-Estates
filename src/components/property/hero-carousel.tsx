"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useViewer } from "@/components/property/gallery-viewer";
import { PinIcon } from "@/components/icons";
import { PicBadge } from "@/components/property/story-sequence";
import { FilmTrigger, type HomeFilm } from "@/components/property/film-dialog";

const fill = (tpl: string, v: Record<string, string | number>) => tpl.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

/**
 * The opening photograph with manual Previous / Next (no autoplay). The page
 * never moves when the photo changes; each photo keeps its own label and
 * caption. "View all photos" and "View floor plan" open the shared viewer.
 * The text sits on a local gradient so the photo keeps its natural light.
 */
export function HeroCarousel({
  start,
  headline,
  place,
  eyebrow,
  backHref,
  backLabel,
  planSrc,
  layout = "full",
  mosaic,
  lead,
  viewing,
  film,
  labels,
}: {
  start: string;
  headline: string;
  place: string;
  eyebrow: string;
  backHref: string;
  backLabel: string;
  planSrc?: string;
  /** "framed": small supplied photos shown near their own size beside the text instead of full-bleed. "mosaic": a collage of `mosaic`. */
  layout?: "full" | "framed" | "cover" | "editorial" | "mosaic";
  /** Mosaic opening: 2–5 photos, the first shown large; each opens the shared viewer. */
  mosaic?: { src: string; alt: string; badge?: string; unoptimized?: boolean }[];
  /** One supporting line under the headline (editorial layout). */
  lead?: string;
  /** Label of a "request a private viewing" link to the enquiry panel. */
  viewing?: string;
  /** Our film of the home: a "Watch the film" button on the opening photo. */
  film?: HomeFilm;
  labels: { prev: string; next: string; count: string; viewPhotos: string; viewPlan: string; explore: string };
}) {
  const { items, open } = useViewer();
  const total = items.length;
  const [i, setI] = useState(() => Math.max(0, items.findIndex((it) => it.src === start)));
  const it = items[i];
  const go = (d: number) => setI((n) => (n + d + total) % total);
  const plan = it.group === "plan";

  const btn = "inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold transition-colors";
  const startIndex = items.findIndex((x) => x.src === start);
  /** "\n" in the headline breaks it into lines that rise one after another. */
  const lines = headline.split("\n");
  const controls = (
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => go(-1)} aria-label={labels.prev} className="grid size-11 place-items-center rounded-full bg-forest-950/65 text-lg text-ivory-50 backdrop-blur-sm hover:bg-forest-950">
        ←
      </button>
      <p className="min-w-[4.5rem] rounded-full bg-forest-950/65 px-3 py-2 text-center text-sm text-ivory-50 tabular-nums backdrop-blur-sm" aria-live="polite">
        {fill(labels.count, { n: i + 1, total })}
      </p>
      <button type="button" onClick={() => go(1)} aria-label={labels.next} className="grid size-11 place-items-center rounded-full bg-forest-950/65 text-lg text-ivory-50 backdrop-blur-sm hover:bg-forest-950">
        →
      </button>
    </div>
  );

  if (layout === "mosaic" && mosaic && mosaic.length > 1) {
    /*
     * A collage of the home's best rooms (owner's review 2026-12-10): one large
     * photo and two to four beside it, like a visit seen at a glance. Every tile
     * opens the shared viewer at that photo; "View all photos" stays on the collage.
     */
    const [first, ...rest] = mosaic.slice(0, 5);
    const allPhotos = "absolute right-3 bottom-3 items-center gap-2 rounded-full bg-ivory-50/95 px-4 py-2 text-sm font-semibold text-forest-900 shadow-sm backdrop-blur-sm hover:bg-white";
    const tile: Record<number, string[]> = {
      1: ["col-span-6 aspect-[4/3] md:col-span-2 md:row-span-2"],
      2: ["col-span-3 aspect-[4/3] md:col-span-2", "col-span-3 aspect-[4/3] md:col-span-2"],
      3: ["col-span-2 aspect-square md:col-span-2", "col-span-2 aspect-square md:col-span-1", "col-span-2 aspect-square md:col-span-1"],
      4: ["col-span-3 aspect-[4/3] md:col-span-1", "col-span-3 aspect-[4/3] md:col-span-1", "col-span-3 aspect-[4/3] md:col-span-1", "col-span-3 aspect-[4/3] md:col-span-1"],
    };
    return (
      <div className="bg-ivory-50">
        <div className="container-page pt-3 md:pt-5">
          <div className="mb-3 flex justify-end">
            <Link href={backHref} className="rounded-full border border-ivory-300 px-3.5 py-1.5 text-xs text-forest-900 hover:border-forest-900">
              <span aria-hidden="true">←</span> {backLabel}
            </Link>
          </div>
          <div className="relative grid grid-cols-6 gap-1.5 md:h-[min(66svh,640px)] md:grid-cols-4 md:grid-rows-2 md:gap-2">
            <div className="relative col-span-6 aspect-[4/3] md:col-span-2 md:row-span-2 md:aspect-auto">
              <button type="button" onClick={(e) => open(first.src, e.currentTarget)} aria-label={first.alt} className="group absolute inset-0 overflow-hidden bg-ivory-200">
                <Image src={first.src} alt={first.alt} fill preload unoptimized={first.unoptimized} sizes="(min-width: 768px) 50vw, 100vw" className="hero-image object-cover transition-transform duration-700 group-hover:scale-[1.02]" />
                {first.badge && <PicBadge text={first.badge} />}
              </button>
              {/* The film waits on the main photo, where the eye lands first; it never plays by itself. */}
              <FilmTrigger film={film} variant="tile" className="absolute top-3 left-3 z-10 md:top-auto md:bottom-3" />
              {/* On phones the button sits on the large photo, leaving the small ones uncovered. */}
              <button type="button" onClick={(e) => open(first.src, e.currentTarget)} className={`${allPhotos} inline-flex md:hidden`}>
                {labels.viewPhotos} <span className="font-normal tabular-nums opacity-70">{total}</span>
              </button>
            </div>
            {rest.map((p, n) => (
              <button
                key={p.src}
                type="button"
                onClick={(e) => open(p.src, e.currentTarget)}
                aria-label={p.alt}
                className={`group relative overflow-hidden bg-ivory-200 md:aspect-auto ${tile[rest.length][n]}`}
              >
                <Image src={p.src} alt={p.alt} fill unoptimized={p.unoptimized} sizes="(min-width: 768px) 25vw, 50vw" className="swap-in object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
                {p.badge && <PicBadge text={p.badge} compact />}
              </button>
            ))}
            <button type="button" onClick={(e) => open(first.src, e.currentTarget)} className={`${allPhotos} hidden md:inline-flex`}>
              {labels.viewPhotos} <span className="font-normal tabular-nums opacity-70">{total}</span>
            </button>
          </div>
          <div className="hero-in grid gap-6 pt-7 pb-8 md:pt-9 lg:grid-cols-12 lg:items-end lg:gap-10">
            <div className="lg:col-span-7">
              <p className="hero-eyebrow text-[0.7rem] font-semibold tracking-[0.22em] text-gold-600 uppercase">{eyebrow}</p>
              <h1 className="mt-3 text-[2.4rem] leading-[1.04] text-forest-900 md:text-[3.5rem] xl:text-[4rem]">
                {lines.map((ln, n) => (
                  <span key={n} className="hero-line block overflow-hidden pb-[0.06em]">
                    <span>{ln}</span>
                  </span>
                ))}
              </h1>
              {lead && <p className="hero-lead mt-3 max-w-xl text-lg leading-relaxed text-forest-900/80">{lead}</p>}
              <p className="hero-lead mt-3 flex items-center gap-2 text-sm text-muted">
                <PinIcon className="size-4 shrink-0 text-gold-500" />
                {place}
              </p>
            </div>
            <div className="hero-search flex flex-wrap gap-2.5 lg:col-span-5 lg:justify-end">
              {viewing && (
                <a href="#facts" className={`${btn} bg-gold-400 text-forest-950 hover:bg-gold-300`}>
                  {viewing}
                </a>
              )}
              {planSrc && (
                <button type="button" onClick={(e) => open(planSrc, e.currentTarget)} className={`${btn} border border-forest-900/30 text-forest-900 hover:border-forest-900`}>
                  {labels.viewPlan}
                </button>
              )}
              <a href="#overview" className={`${btn} text-forest-900 underline decoration-gold-400 underline-offset-[6px]`}>
                {labels.explore} <span aria-hidden="true">↓</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (layout === "editorial") {
    /* The photograph at its own proportions, never wider than the screen height allows (small supplied photos stay sharp), with identity and actions on ivory below: nothing covers the house. */
    const width = "mx-auto w-full max-w-[calc(68svh*800/515)]";
    return (
      <div className="bg-ivory-50">
        <div className="container-page pt-3 md:pt-5">
          <div className={width}>
            <div className="mb-3 flex justify-end">
              <Link href={backHref} className="rounded-full border border-ivory-300 px-3.5 py-1.5 text-xs text-forest-900 hover:border-forest-900">
                <span aria-hidden="true">←</span> {backLabel}
              </Link>
            </div>
            <div className={`relative aspect-[800/515] overflow-hidden ${plan ? "bg-white" : "bg-ivory-200"}`}>
              <Image
                key={it.src}
                src={it.src}
                alt={it.alt}
                fill
                preload={it.src === start}
                unoptimized={it.unoptimized}
                sizes="(min-width: 1280px) 1000px, 100vw"
                className={`${i === startIndex ? "hero-image" : "swap-in"} ${plan ? "object-contain" : "object-cover"}`}
              />
              {it.badge && <span className="absolute top-3 left-3 rounded-full bg-forest-950/80 px-3 py-1 text-[0.62rem] font-semibold tracking-[0.16em] text-ivory-50 uppercase backdrop-blur-sm">{it.badge}</span>}
              <div className="absolute right-3 bottom-3">{controls}</div>
            </div>
            <div className="hero-in grid gap-6 pt-7 pb-8 md:pt-9 lg:grid-cols-12 lg:items-end lg:gap-10">
              <div className="lg:col-span-7">
                <p className="hero-eyebrow text-[0.7rem] font-semibold tracking-[0.22em] text-gold-600 uppercase">{eyebrow}</p>
                <h1 className="mt-3 text-[2.4rem] leading-[1.04] text-forest-900 md:text-[3.5rem] xl:text-[4rem]">
                  {lines.map((ln, n) => (
                    <span key={n} className="hero-line block overflow-hidden pb-[0.06em]">
                      <span>{ln}</span>
                    </span>
                  ))}
                </h1>
                {lead && <p className="hero-lead mt-3 max-w-xl text-lg leading-relaxed text-forest-900/80">{lead}</p>}
                <p className="hero-lead mt-3 flex items-center gap-2 text-sm text-muted">
                  <PinIcon className="size-4 shrink-0 text-gold-500" />
                  {place}
                </p>
              </div>
              <div className="hero-search flex flex-wrap gap-2.5 lg:col-span-5 lg:justify-end">
                <button type="button" onClick={(e) => open(it.src, e.currentTarget)} className={`${btn} bg-forest-900 text-ivory-50 hover:bg-forest-800`}>
                  {labels.viewPhotos} <span className="font-normal tabular-nums opacity-70">{total}</span>
                </button>
                {viewing && (
                  <a href="#facts" className={`${btn} bg-gold-400 text-forest-950 hover:bg-gold-300`}>
                    {viewing}
                  </a>
                )}
                {planSrc && (
                  <button type="button" onClick={(e) => open(planSrc, e.currentTarget)} className={`${btn} border border-forest-900/30 text-forest-900 hover:border-forest-900`}>
                    {labels.viewPlan}
                  </button>
                )}
                <a href="#overview" className={`${btn} text-forest-900 underline decoration-gold-400 underline-offset-[6px]`}>
                  {labels.explore} <span aria-hidden="true">↓</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (layout === "framed") {
    return (
      <div className="bg-forest-950 text-ivory-50">
        <div className="container-page grid gap-6 pt-3 pb-7 md:pt-5 lg:grid-cols-12 lg:items-center lg:gap-12 lg:py-10">
          <div className="flex justify-end lg:hidden">
            <Link href={backHref} className="rounded-full bg-ivory-50/10 px-3.5 py-1.5 text-xs text-ivory-50 hover:bg-ivory-50/20">
              <span aria-hidden="true">←</span> {backLabel}
            </Link>
          </div>
          {/* The photo near its own size (supplied photos are small), never stretched full-width. */}
          <figure className="lg:order-2 lg:col-span-7">
            <div className={`relative aspect-[800/515] overflow-hidden ${plan ? "bg-white" : "bg-forest-900"}`}>
              <Image
                key={it.src}
                src={it.src}
                alt={it.alt}
                fill
                preload={it.src === start}
                unoptimized={it.unoptimized}
                sizes="(min-width: 1024px) 720px, 100vw"
                className={`${i === startIndex ? "hero-image" : "swap-in"} ${plan ? "object-contain" : "object-cover"}`}
              />
              {it.badge && <span className="absolute top-3 left-3 rounded-full bg-forest-950/80 px-3 py-1 text-[0.62rem] font-semibold tracking-[0.16em] uppercase backdrop-blur-sm">{it.badge}</span>}
              <div className="absolute right-3 bottom-3">{controls}</div>
            </div>
            <figcaption className="mt-2.5 text-xs text-ivory-200/80">{it.caption}</figcaption>
          </figure>
          <div className="hero-in lg:order-1 lg:col-span-5">
            <Link href={backHref} className="mb-8 hidden w-fit rounded-full bg-ivory-50/10 px-3.5 py-1.5 text-xs text-ivory-50 hover:bg-ivory-50/20 lg:inline-block">
              <span aria-hidden="true">←</span> {backLabel}
            </Link>
            <p className="hero-eyebrow text-[0.7rem] font-semibold tracking-[0.22em] text-gold-300 uppercase">{eyebrow}</p>
            <h1 className="mt-3 text-[2.4rem] leading-[1.02] text-ivory-50 md:text-5xl xl:text-[3.6rem]">
              <span className="hero-line">
                <span>{headline}</span>
              </span>
            </h1>
            <p className="hero-lead mt-4 flex items-center gap-2 text-sm text-ivory-100 md:text-base">
              <PinIcon className="size-4 shrink-0 text-gold-300" />
              {place}
            </p>
            <div className="hero-search mt-6 flex flex-wrap gap-2.5">
              <button type="button" onClick={(e) => open(it.src, e.currentTarget)} className={`${btn} bg-ivory-50 text-forest-950 hover:bg-white`}>
                {labels.viewPhotos} <span className="font-normal tabular-nums text-forest-900/70">{total}</span>
              </button>
              {planSrc && (
                <button type="button" onClick={(e) => open(planSrc, e.currentTarget)} className={`${btn} border border-ivory-50/50 text-ivory-50 hover:border-ivory-50`}>
                  {labels.viewPlan}
                </button>
              )}
              <a href="#overview" className={`${btn} text-ivory-50 underline decoration-gold-400 underline-offset-[6px]`}>
                {labels.explore} <span aria-hidden="true">↓</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const cover = layout === "cover";
  return (
    <div
      className={`relative overflow-hidden bg-forest-950 ${
        cover
          ? "h-[calc(100svh-4.5rem)] min-h-[30rem] md:h-[calc(100svh-6.75rem)] md:min-h-[34rem] lg:h-[calc(100svh-7.25rem)]"
          : "h-[60svh] min-h-[24rem] md:h-[calc(100svh-6.75rem-11rem)] md:min-h-[28rem] lg:h-[calc(100svh-7.25rem-9.5rem)]"
      }`}
    >
      <div className={`absolute inset-0 ${plan ? "bg-white" : ""}`}>
        <Image
          key={it.src}
          src={it.src}
          alt={it.alt}
          fill
          preload={it.src === start}
          unoptimized={it.unoptimized}
          sizes="100vw"
          className={`${i === startIndex ? "hero-image" : "swap-in"} ${plan ? "object-contain" : cover ? "object-cover object-[50%_60%]" : "object-cover object-[50%_72%]"}`}
        />
      </div>
      {/* Local gradients: under the text (bottom left) and the top bar only. */}
      <div
        aria-hidden="true"
        className={`absolute inset-x-0 bottom-0 ${
          cover
            ? "h-[80%] bg-[linear-gradient(to_top,rgb(16_32_24/0.92),rgb(16_32_24/0.62)_35%,rgb(16_32_24/0.2)_70%,transparent)]"
            : "h-[62%] bg-gradient-to-t from-forest-950/80 via-forest-950/35 to-transparent md:bg-[radial-gradient(ellipse_75%_110%_at_0%_100%,rgb(16_32_24/0.88),rgb(16_32_24/0.55)_45%,transparent_80%)]"
        }`}
      />
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-forest-950/45 to-transparent" />

      {/* Top bar: what this image is, and the way back. */}
      <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 md:p-5">
        <p className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-ivory-50">
          {it.badge && <span className="rounded-full bg-forest-950/80 px-3 py-1 text-[0.62rem] font-semibold tracking-[0.16em] uppercase backdrop-blur-sm">{it.badge}</span>}
          <span className="hidden truncate drop-shadow md:inline">{it.caption}</span>
        </p>
        <Link href={backHref} className="shrink-0 rounded-full bg-forest-950/60 px-3.5 py-1.5 text-xs text-ivory-50 backdrop-blur-sm hover:bg-forest-950/85">
          <span aria-hidden="true">←</span> {backLabel}
        </Link>
      </div>

      <div className="absolute inset-x-0 bottom-0">
        <div className="container-page flex flex-col gap-5 pb-6 md:flex-row md:items-end md:justify-between md:pb-9">
          <div className={`hero-in ${cover ? "max-w-4xl" : "max-w-2xl"}`}>
            <p className="hero-eyebrow text-[0.7rem] font-semibold tracking-[0.22em] text-ivory-100 uppercase drop-shadow">{eyebrow}</p>
            <h1 className={`mt-3 text-ivory-50 ${cover ? "text-[2.9rem] leading-[0.95] md:text-7xl xl:text-[6.5rem] xl:leading-[0.9]" : "text-[2.4rem] leading-[1] md:text-6xl xl:text-[4.25rem]"}`}>
              {lines.map((ln, n) => (
                <span key={n} className="hero-line block overflow-hidden pb-[0.06em]">
                  <span>{ln}</span>
                </span>
              ))}
            </h1>
            <p className="hero-lead mt-3 flex items-center gap-2 text-sm text-ivory-100 md:text-base">
              <PinIcon className="size-4 shrink-0 text-gold-300" />
              {place}
            </p>
            <div className="hero-search mt-5 flex flex-wrap gap-2.5">
              <button type="button" onClick={(e) => open(it.src, e.currentTarget)} className={`${btn} bg-ivory-50 text-forest-950 hover:bg-white`}>
                {labels.viewPhotos} <span className="font-normal tabular-nums text-forest-900/70">{total}</span>
              </button>
              {planSrc && (
                <button type="button" onClick={(e) => open(planSrc, e.currentTarget)} className={`${btn} border border-ivory-50/50 bg-forest-950/40 text-ivory-50 backdrop-blur-sm hover:border-ivory-50`}>
                  {labels.viewPlan}
                </button>
              )}
              <a href="#overview" className={`${btn} text-ivory-50 underline decoration-gold-400 underline-offset-[6px]`}>
                {labels.explore} <span aria-hidden="true">↓</span>
              </a>
            </div>
          </div>

          {/* Manual photo controls. */}
          <div className="self-start md:self-end">{controls}</div>
        </div>
      </div>
    </div>
  );
}

/**
 * Enquiry links that carry the reference and the page link. The link is added
 * when pressed (from the address bar), so it is correct wherever the page runs.
 */
/** "Ask about this option": a WhatsApp message naming one option of the home, with the page address added on click. */
export function OptionAsk({ whatsappBase, text, label, dark }: { whatsappBase: string; text: string; label: string; dark?: boolean }) {
  const wa = (u: string) => `${whatsappBase}?text=${encodeURIComponent(fill(text, { url: u }).trim())}`;
  return (
    <a
      href={wa("")}
      onClick={(e) => (e.currentTarget.href = wa(typeof window === "undefined" ? "" : window.location.href.split("#")[0]))}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex w-full items-center justify-center gap-2.5 rounded-full border px-6 py-3 text-sm font-semibold transition-colors ${
        dark ? "border-ivory-50/40 text-ivory-50 hover:border-ivory-50" : "border-forest-900/30 text-forest-900 hover:border-forest-900 hover:bg-forest-900 hover:text-ivory-50"
      }`}
    >
      {label}
    </a>
  );
}

export function EnquiryActions({
  whatsappBase,
  email,
  phoneHref,
  subject,
  labels,
  texts,
}: {
  whatsappBase: string;
  email: string;
  phoneHref: string;
  subject: string;
  labels: { availability: string; question: string; call: string };
  texts: { availability: string; question: string };
}) {
  const url = () => (typeof window === "undefined" ? "" : window.location.href.split("#")[0]);
  const wa = (u: string) => `${whatsappBase}?text=${encodeURIComponent(fill(texts.availability, { url: u }).trim())}`;
  const mail = (u: string) => `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(fill(texts.question, { url: u }).trim())}`;
  return (
    <div className="mt-7 flex flex-col gap-3">
      <a
        href={wa("")}
        onClick={(e) => (e.currentTarget.href = wa(url()))}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center justify-center gap-2.5 rounded-full bg-gold-400 px-6 py-3.5 text-sm font-semibold text-forest-950 transition-colors hover:bg-gold-300"
      >
        {labels.availability}
      </a>
      <a
        href={mail("")}
        onClick={(e) => (e.currentTarget.href = mail(url()))}
        className="inline-flex items-center justify-center gap-2.5 rounded-full border border-ivory-50/30 px-6 py-3.5 text-sm font-semibold text-ivory-50 transition-colors hover:border-ivory-50"
      >
        {labels.question}
      </a>
      <a href={phoneHref} className="text-center text-sm text-ivory-200 underline decoration-ivory-50/30 underline-offset-4 hover:text-ivory-50">
        {labels.call}
      </a>
    </div>
  );
}
