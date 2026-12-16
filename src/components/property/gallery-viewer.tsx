"use client";

import Image from "next/image";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

/**
 * One shared full-screen image viewer for a property story.
 *
 * Every entry point opens the same viewer at the right image: the opening
 * photo's "View all photos", "View floor plan", any story image, the sticky
 * "Photos" action and the gallery grid. The viewer uses the native <dialog>
 * (focus containment, Escape), supports arrow keys, swipe, a thumbnail strip,
 * filters by kind and a zoom for plans. Closing returns focus to the control
 * that opened it and restores the exact scroll position.
 */

export type ViewerItem = {
  src: string;
  alt: string;
  /** Short room label, e.g. "Kitchen". */
  label: string;
  caption: string;
  /** Visible note on what the image is (show home, render, example plan). */
  note?: string;
  badge?: string;
  /** Filter group. */
  group: "photo" | "render" | "plan";
  unoptimized?: boolean;
  /** Tiny blurred copy (data URL) shown in the grid until the photo has loaded. */
  blur?: string;
};

export type ViewerLabels = {
  open: string;
  close: string;
  prev: string;
  next: string;
  counter: string;
  filterAll: string;
  filterPhotos: string;
  filterRenders: string;
  filterPlans: string;
  zoomIn: string;
  zoomOut: string;
  thumbnails: string;
};

type Ctx = { items: ViewerItem[]; labels: ViewerLabels; open: (src: string, opener?: HTMLElement | null) => void };
const ViewerContext = createContext<Ctx | null>(null);

export function useViewer() {
  const c = useContext(ViewerContext);
  if (!c) throw new Error("useViewer outside GalleryViewer");
  return c;
}

const fill = (tpl: string, v: Record<string, string | number>) => tpl.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

export function GalleryViewer({ items, labels, children }: { items: ViewerItem[]; labels: ViewerLabels; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const scrollY = useRef(0);
  const touchX = useRef<number | null>(null);
  const strip = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(false);
  const total = items.length;

  const go = useCallback(
    (d: number) => {
      setZoom(false);
      setIndex((i) => (i + d + total) % total);
    },
    [total],
  );

  const open = useCallback(
    (src: string, el?: HTMLElement | null) => {
      const i = Math.max(0, items.findIndex((it) => it.src === src));
      opener.current = el ?? (document.activeElement as HTMLElement | null);
      scrollY.current = window.scrollY;
      setZoom(false);
      setIndex(i);
      dialog.current?.showModal();
    },
    [items],
  );

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    const onClose = () => {
      opener.current?.focus({ preventScroll: true });
      window.scrollTo({ top: scrollY.current, behavior: "instant" });
    };
    d.addEventListener("close", onClose);
    return () => d.removeEventListener("close", onClose);
  }, []);

  // Keep the current thumbnail in view inside the strip (not the page).
  useEffect(() => {
    const ul = strip.current;
    const li = ul?.querySelector<HTMLElement>(`[data-i="${index}"]`);
    if (!ul || !li) return;
    ul.scrollTo({ left: li.offsetLeft - ul.clientWidth / 2 + li.offsetWidth / 2 });
  }, [index]);

  const item = items[index];
  const ctx = useMemo(() => ({ items, labels, open }), [items, labels, open]);
  const groups: [ViewerItem["group"] | "all", string][] = [
    ["all", labels.filterAll],
    ["photo", labels.filterPhotos],
    ["render", labels.filterRenders],
    ["plan", labels.filterPlans],
  ];
  const firstOf = (g: ViewerItem["group"]) => items.findIndex((it) => it.group === g);

  return (
    <ViewerContext.Provider value={ctx}>
      {children}
      <dialog
        ref={dialog}
        aria-label={item ? `${item.label} · ${fill(labels.counter, { n: index + 1, total })}` : undefined}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-forest-950 p-0 text-ivory-50 backdrop:bg-forest-950/80"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(1);
          if (e.key === "ArrowLeft") go(-1);
        }}
      >
        {item && (
          <div className="flex h-full flex-col">
            <div className="container-page flex flex-wrap items-center justify-between gap-3 py-3 md:py-4">
              <p className="text-xs tracking-[0.16em] text-ivory-200 uppercase tabular-nums" aria-live="polite">
                {fill(labels.counter, { n: index + 1, total })} · {item.label}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setZoom((z) => !z)}
                  aria-pressed={zoom}
                  className="rounded-full border border-ivory-50/25 px-4 py-2 text-sm hover:border-ivory-50/60"
                >
                  {zoom ? labels.zoomOut : labels.zoomIn}
                </button>
                <button
                  type="button"
                  onClick={() => dialog.current?.close()}
                  className="rounded-full border border-ivory-50/25 px-4 py-2 text-sm hover:border-ivory-50/60"
                  autoFocus
                >
                  {labels.close} <span aria-hidden="true">✕</span>
                </button>
              </div>
            </div>

            <div
              className={`relative min-h-0 flex-1 ${zoom ? "overflow-auto" : ""} ${item.group === "plan" ? "bg-white" : ""}`}
              onTouchStart={(e) => (touchX.current = zoom ? null : e.touches[0].clientX)}
              onTouchEnd={(e) => {
                if (touchX.current === null) return;
                const dx = e.changedTouches[0].clientX - touchX.current;
                if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
                touchX.current = null;
              }}
            >
              {zoom ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.src} alt={item.alt} className="block h-auto max-w-none" style={{ width: "max(200%, 1800px)" }} />
              ) : (
                <Image key={item.src} src={item.src} alt={item.alt} fill unoptimized={item.unoptimized} sizes="100vw" className="swap-in object-contain" />
              )}
              {item.badge && (
                <span className="absolute top-3 left-3 rounded-full bg-forest-950/80 px-3 py-1 text-[0.62rem] font-semibold tracking-[0.16em] text-ivory-50 uppercase md:left-6">
                  {item.badge}
                </span>
              )}
              {!zoom && (
                <>
                  <button
                    type="button"
                    onClick={() => go(-1)}
                    aria-label={labels.prev}
                    className="absolute top-1/2 left-3 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-forest-950/70 text-xl text-ivory-50 hover:bg-forest-900 md:left-6"
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    onClick={() => go(1)}
                    aria-label={labels.next}
                    className="absolute top-1/2 right-3 grid size-12 -translate-y-1/2 place-items-center rounded-full bg-forest-950/70 text-xl text-ivory-50 hover:bg-forest-900 md:right-6"
                  >
                    →
                  </button>
                </>
              )}
            </div>

            <div className="container-page pt-3 pb-2 md:pt-4">
              <p className="max-w-3xl text-sm leading-relaxed text-ivory-100">{item.caption}</p>
              {item.note && <p className="mt-1 max-w-3xl text-xs leading-relaxed text-gold-300">{item.note}</p>}
            </div>

            <div className="container-page flex flex-wrap gap-1.5 pb-2" role="group" aria-label={labels.thumbnails}>
              {groups.map(([g, text]) => {
                const target = g === "all" ? 0 : firstOf(g);
                if (target < 0) return null;
                const on = g !== "all" && item.group === g;
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      setZoom(false);
                      setIndex(target);
                    }}
                    className={`rounded-full px-3 py-1 text-xs ${on ? "bg-ivory-50 text-forest-950" : "border border-ivory-50/25 text-ivory-100 hover:border-ivory-50/60"}`}
                  >
                    {text}
                  </button>
                );
              })}
            </div>
            <ul ref={strip} className="no-scrollbar flex gap-1.5 overflow-x-auto px-4 pb-4 md:px-6">
              {items.map((it, i) => (
                <li key={it.src} data-i={i} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(false);
                      setIndex(i);
                    }}
                    aria-label={fill(labels.open, { n: i + 1, total, title: it.label })}
                    aria-current={i === index ? "true" : undefined}
                    className={`relative block h-12 w-[4.5rem] overflow-hidden outline-offset-2 md:h-14 md:w-20 ${i === index ? "ring-2 ring-gold-400" : "opacity-60 hover:opacity-100"}`}
                  >
                    <Image src={it.src} alt="" fill unoptimized={it.unoptimized} sizes="80px" loading="lazy" className="object-cover" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </dialog>
    </ViewerContext.Provider>
  );
}

/** Makes any story image (or other content) open the shared viewer at that image. */
export function OpenInViewer({ src, label, className = "", children }: { src: string; label: string; className?: string; children: ReactNode }) {
  const { open } = useViewer();
  return (
    <button type="button" onClick={(e) => open(src, e.currentTarget)} aria-label={label} className={`block w-full cursor-zoom-in text-left ${className}`}>
      {children}
    </button>
  );
}

/** A labelled button that opens the viewer at a given image (e.g. "View floor plan"). */
export function ViewerButton({ src, className, children }: { src?: string; className: string; children: ReactNode }) {
  const { open, items } = useViewer();
  return (
    <button type="button" onClick={(e) => open(src ?? items[0]?.src ?? "", e.currentTarget)} className={className}>
      {children}
    </button>
  );
}

/** The gallery grid with filters by kind; each thumbnail opens the shared viewer. */
export function GalleryGrid({ large = false }: { large?: boolean }) {
  const { items, labels, open } = useViewer();
  const [filter, setFilter] = useState<"all" | ViewerItem["group"]>("all");
  const shown = items.map((it, i) => ({ it, i })).filter(({ it }) => filter === "all" || it.group === filter);
  const count = (g: ViewerItem["group"]) => items.filter((it) => it.group === g).length;
  const filters: ["all" | ViewerItem["group"], string, number][] = (
    [
      ["all", labels.filterAll, items.length],
      ["photo", labels.filterPhotos, count("photo")],
      ["render", labels.filterRenders, count("render")],
      ["plan", labels.filterPlans, count("plan")],
    ] as ["all" | ViewerItem["group"], string, number][]
  ).filter(([, , n]) => n > 0);

  return (
    <>
      {/* A single image type needs no filter: "All" and "Photographs" would be the same set. */}
      <div className={`flex flex-wrap gap-2 ${filters.length > 2 ? "" : "hidden"}`} role="group">
        {filters.map(([g, text, n]) => (
          <button
            key={g}
            type="button"
            aria-pressed={filter === g}
            onClick={() => setFilter(g)}
            className={`rounded-full px-4 py-2 text-sm ${filter === g ? "bg-forest-900 text-ivory-50" : "border border-ivory-300 text-forest-900 hover:border-forest-900"}`}
          >
            {text} <span className="tabular-nums opacity-70">{n}</span>
          </button>
        ))}
      </div>
      <ul className={`grid ${filters.length > 2 ? "mt-6" : ""} ${large ? "grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4 lg:gap-5" : "grid-cols-3 gap-2 md:grid-cols-4 md:gap-3 lg:grid-cols-6"}`}>
        {shown.map(({ it, i }) => (
          <li key={it.src}>
            <button type="button" onClick={(e) => open(it.src, e.currentTarget)} aria-label={fill(labels.open, { n: i + 1, total: items.length, title: it.label })} className="group block w-full text-left">
              <span className={`relative block aspect-[3/2] overflow-hidden ${it.group === "plan" ? "bg-white" : "bg-ivory-200"}`}>
                <Image src={it.src} alt="" fill unoptimized={it.unoptimized} placeholder={it.blur ? "blur" : "empty"} blurDataURL={it.blur} sizes={large ? "(min-width: 1024px) 300px, 50vw" : "(min-width: 1024px) 200px, 33vw"} className={`${it.group === "plan" ? "object-contain" : "object-cover"} transition-transform duration-700 ease-out group-hover:scale-[1.03]`} />
                {it.badge && (
                  <span className="absolute top-1.5 left-1.5 rounded-full bg-forest-900/80 px-1.5 py-0.5 text-[0.5rem] font-semibold tracking-[0.1em] text-ivory-50 uppercase">{it.badge}</span>
                )}
              </span>
              <span className={`mt-1.5 flex items-baseline gap-2 ${large ? "text-sm" : "text-[0.7rem]"}`}>
                <span className="font-serif text-gold-600 tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                <span className="text-forest-900 group-hover:underline group-hover:decoration-gold-400 group-hover:underline-offset-4">{it.label}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
