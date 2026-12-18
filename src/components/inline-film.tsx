"use client";

import { useRef, useState } from "react";

/**
 * A film inline on the page (our drone films), self-hosted. Nothing but the poster loads until the
 * visitor presses play (preload="none"), so the page stays light and no
 * third party is involved; then the native controls take over, with sound.
 */
export function InlineFilm({ src, poster, playLabel, lengthLabel, title, muted = false }: { src: string; poster: string; playLabel: string; lengthLabel: string; title: string; muted?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);

  const start = () => {
    setStarted(true);
    void ref.current?.play();
  };

  return (
    <div className="group relative aspect-video w-full overflow-hidden rounded-sm bg-forest-950 shadow-2xl ring-1 ring-ivory-50/10">
      <video
        ref={ref}
        className="absolute inset-0 size-full object-cover"
        src={src}
        poster={poster}
        preload="none"
        playsInline
        muted={muted}
        controls={started}
        aria-label={title}
      />
      {!started && (
        <button
          type="button"
          onClick={start}
          className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-gradient-to-t from-forest-950/55 via-forest-950/10 to-transparent text-ivory-50 transition-colors hover:from-forest-950/65"
        >
          <span className="flex size-16 items-center justify-center rounded-full border border-ivory-50/70 bg-forest-950/35 backdrop-blur-sm transition-transform duration-500 group-hover:scale-110 md:size-24">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="ml-1 size-6 fill-gold-300 md:size-8">
              <path d="M7 4.5v15l12.5-7.5z" />
            </svg>
          </span>
          <span className="text-[0.72rem] font-semibold tracking-[0.2em] uppercase [text-shadow:0_1px_10px_rgba(0,0,0,0.5)]">{playLabel}</span>
          <span className="absolute bottom-4 left-5 text-[0.7rem] tracking-wide text-ivory-50/80 md:bottom-5 md:left-6">{lengthLabel}</span>
        </button>
      )}
    </div>
  );
}
