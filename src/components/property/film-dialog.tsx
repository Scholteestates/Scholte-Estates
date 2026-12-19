"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

/** Our film of a home: a 16:9 MP4 without sound, its poster frame, and the words around it. */
export type HomeFilm = {
  src: string;
  poster: string;
  /** "0:42". */
  length: string;
  labels: { watch: string; again: string; close: string; note: string; contact: string; title: string };
  /** Real footage with its own soundtrack (our drone film): plays with sound. */
  sound?: boolean;
  /** Shown as its own section under the opening, with the player inline. */
  section?: { eyebrow: string; title: string[]; lead?: string; length: string; play: string };
};

const OpenFilm = createContext<((from: HTMLElement) => void) | null>(null);

/**
 * The film is never autoplayed on the page: it waits behind "Watch the film"
 * buttons and opens in a calm full-screen player (owner's request 2026-12-10).
 * One player per page; any FilmTrigger inside opens it. Native <dialog>: Esc
 * closes, focus stays inside and returns to the button that opened it.
 */
export function FilmProvider({ film, children }: { film?: HomeFilm; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [ended, setEnded] = useState(false);

  const open = useCallback((from: HTMLElement) => {
    opener.current = from;
    setEnded(false);
    dialog.current?.showModal();
    document.documentElement.style.overflow = "hidden";
    const v = video.current;
    if (v) {
      if (v.ended) v.currentTime = 0;
      v.play().catch(() => {}); // the visitor asked for it; if the browser refuses, the controls are there
    }
  }, []);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    const onClose = () => {
      video.current?.pause();
      document.documentElement.style.overflow = "";
      opener.current?.focus();
    };
    d.addEventListener("close", onClose);
    return () => d.removeEventListener("close", onClose);
  }, []);

  if (!film) return <>{children}</>;
  const L = film.labels;
  const replay = () => {
    const v = video.current;
    if (!v) return;
    setEnded(false);
    v.currentTime = 0;
    v.play().catch(() => {});
  };

  return (
    <OpenFilm.Provider value={open}>
      {children}
      <dialog
        ref={dialog}
        aria-label={L.title}
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
        className="film-dialog fixed inset-0 m-0 h-full max-h-none w-full max-w-none bg-forest-950 p-0 text-ivory-50 backdrop:bg-transparent"
      >
        <div className="flex h-full flex-col items-center justify-center gap-4 px-4 py-5 md:gap-5 md:px-10" onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}>
          <div className="flex w-full max-w-[min(100%,calc((100svh-10rem)*16/9))] items-center justify-between gap-4">
            <p className="truncate text-[0.7rem] font-semibold tracking-[0.22em] text-gold-300 uppercase">{L.title}</p>
            <button type="button" onClick={() => dialog.current?.close()} className="shrink-0 rounded-full border border-ivory-50/30 px-4 py-1.5 text-sm hover:border-ivory-50">
              {L.close} <span aria-hidden="true">✕</span>
            </button>
          </div>
          <div className="relative aspect-video w-full max-w-[min(100%,calc((100svh-10rem)*16/9))] overflow-hidden rounded-sm bg-black shadow-2xl">
            <video
              ref={video}
              src={film.src}
              poster={film.poster}
              controls
              playsInline
              muted={!film.sound}
              preload="none"
              onEnded={() => setEnded(true)}
              onPlay={() => setEnded(false)}
              className="size-full object-cover"
            />
          </div>
          {/* Under the player, so the film's own closing card stays clear; the actions arrive when it ends. */}
          <div className="flex min-h-11 w-full max-w-[min(100%,calc((100svh-10rem)*16/9))] flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-ivory-50/60">{L.note}</p>
            {ended && (
              <div className="film-end flex flex-wrap items-center gap-2.5">
                <button type="button" onClick={replay} className="rounded-full border border-ivory-50/40 px-5 py-2.5 text-sm font-semibold hover:border-ivory-50">
                  {L.again} <span aria-hidden="true">↺</span>
                </button>
                <a href="#facts" onClick={() => dialog.current?.close()} className="rounded-full bg-gold-400 px-5 py-2.5 text-sm font-semibold text-forest-950 hover:bg-gold-300">
                  {L.contact}
                </a>
              </div>
            )}
          </div>
        </div>
      </dialog>
    </OpenFilm.Provider>
  );
}

const Play = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
    <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />
  </svg>
);

/**
 * "Watch the film" buttons. `tile`: a quiet pill on the large opening photo,
 * arriving just after the headline. `nav`: a small play button beside
 * "Photos" in the sticky bar, so the film stays one tap away further down.
 */
export function FilmTrigger({ film, variant, className = "" }: { film?: HomeFilm; variant: "tile" | "nav"; className?: string }) {
  const open = useContext(OpenFilm);
  if (!film || !open) return null;
  if (variant === "nav") {
    return (
      <button
        type="button"
        onClick={(e) => open(e.currentTarget)}
        className={`inline-flex items-center gap-1.5 rounded-full border border-forest-900/25 py-1 pr-3.5 pl-1 text-[0.8rem] font-semibold text-forest-900 hover:border-forest-900 ${className}`}
      >
        <span className="grid size-6 place-items-center rounded-full bg-forest-900 text-ivory-50">
          <Play className="ml-px size-3" />
        </span>
        {film.labels.watch}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={(e) => open(e.currentTarget)}
      className={`film-tile group inline-flex items-center gap-3 rounded-full bg-forest-950/70 py-1.5 pr-4 pl-1.5 text-sm text-ivory-50 shadow-sm backdrop-blur-md hover:bg-forest-950/85 ${className}`}
    >
      <span className="film-ring relative grid size-9 place-items-center rounded-full bg-ivory-50 text-forest-900 transition-transform duration-300 group-hover:scale-110">
        <Play className="ml-0.5 size-4" />
      </span>
      <span className="font-semibold">{film.labels.watch}</span>
      <span className="tabular-nums opacity-70">{film.length}</span>
    </button>
  );
}
