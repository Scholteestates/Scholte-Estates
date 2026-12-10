"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { ImmersivePicture } from "@/components/property/immersive-story";

/**
 * Sticky image sequence for the immersive story.
 *
 * Desktop: the image column stays in view while short passages scroll past;
 * the passage nearest the middle of the screen picks the image, which
 * cross-fades. Scrolling stays native (no scroll hijacking), so backwards,
 * fast jumps and keyboard all work. Mobile: each passage shows its own image
 * inline, so nothing sticks on small screens. Without JavaScript the first
 * image stays on desktop and every passage is still readable.
 */
export function StorySequence({
  steps,
  dark,
}: {
  steps: { image: ImmersivePicture; heading: string; body: string }[];
  dark: boolean;
}) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const els = refs.current.filter((el): el is HTMLElement => Boolean(el));
    if (!("IntersectionObserver" in window) || !els.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.step));
      },
      { rootMargin: "-45% 0px -45% 0px", threshold: 0 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const muted = dark ? "text-ivory-200/85" : "text-muted";
  const ink = dark ? "text-ivory-50" : "text-forest-900";

  return (
    <div className="lg:grid lg:grid-cols-12 lg:gap-12">
      {/* Sticky stage (desktop only). */}
      <div className="hidden lg:col-span-7 lg:block">
        <div className="sticky top-[calc(5rem+3.5rem+1.5rem)] h-[calc(100svh-5rem-3.5rem-3rem)] max-h-[44rem]">
          <div className="relative h-full overflow-hidden">
            {steps.map((s, i) => (
              <figure key={i} data-active={i === active} className="story-photo absolute inset-0" aria-hidden={i !== active}>
                <Image src={s.image.src} alt={s.image.alt} fill unoptimized={s.image.unoptimized} sizes="(min-width: 1216px) 700px, 58vw" className="object-cover" />
                {s.image.badge && <PicBadge text={s.image.badge} />}
              </figure>
            ))}
          </div>
          <p className={`mt-2.5 text-xs ${muted}`}>{steps[active]?.image.caption}</p>
          <div className="absolute top-0 -left-6 hidden h-full w-px bg-current/15 xl:block" aria-hidden="true">
            <span className="block w-px bg-gold-400 transition-[height] duration-700" style={{ height: `${((active + 1) / steps.length) * 100}%` }} />
          </div>
        </div>
      </div>

      {/* Passages. */}
      <ol className="lg:col-span-5">
        {steps.map((s, i) => (
          <li
            key={i}
            data-step={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            className="py-8 first:pt-0 lg:flex lg:min-h-[78svh] lg:flex-col lg:justify-center lg:py-0"
          >
            <figure data-reveal="mask" className="mb-6 lg:hidden" suppressHydrationWarning>
              <div className="relative aspect-[4/3] overflow-hidden">
                <Image src={s.image.src} alt={s.image.alt} fill unoptimized={s.image.unoptimized} sizes="100vw" className="object-cover" />
                {s.image.badge && <PicBadge text={s.image.badge} />}
              </div>
              {s.image.caption && <figcaption className={`mt-2 text-xs ${muted}`}>{s.image.caption}</figcaption>}
            </figure>
            <div data-reveal suppressHydrationWarning>
              <p className="font-serif text-lg text-gold-500 tabular-nums">
                {String(i + 1).padStart(2, "0")} <span className="text-gold-500/50">/ {String(steps.length).padStart(2, "0")}</span>
              </p>
              <h3 className={`mt-3 text-3xl leading-tight md:text-[2.1rem] ${ink}`}>{s.heading}</h3>
              <p className={`mt-4 max-w-md text-[1.05rem] leading-relaxed ${muted}`}>{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Image tag ("Visualisation"). `compact`: smaller on phones, for small tiles such as the opening collage. */
export function PicBadge({ text, compact }: { text: string; compact?: boolean }) {
  const size = compact
    ? "top-1.5 left-1.5 px-1.5 py-0.5 text-[0.5rem] tracking-[0.06em] md:top-3 md:left-3 md:px-3 md:py-1 md:text-[0.62rem] md:tracking-[0.16em]"
    : "top-3 left-3 px-3 py-1 text-[0.62rem] tracking-[0.16em]";
  return (
    <span className={`absolute z-[1] rounded-full bg-forest-950/80 font-semibold whitespace-nowrap text-ivory-50 uppercase backdrop-blur-sm ${size}`}>
      {text}
    </span>
  );
}
