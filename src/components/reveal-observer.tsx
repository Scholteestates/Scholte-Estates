"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Reveals every [data-reveal] element once (never re-hides on reverse).
 *
 * - Marks <html> with .motion-ready first; reveal styles only apply then,
 *   so content stays visible if this script never runs.
 * - Reveals an element when it is 12% into view, and also anything the
 *   visitor has already scrolled past (fast scroll, End key, jump links),
 *   so no blank states are left behind.
 * - Inside a listing story (`.story-motion`) an element starts as soon as it
 *   enters the screen: its entrance is short and small (globals.css), so it
 *   has finished by the time it is read.
 */
export function RevealObserver() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("motion-ready");
    const pending = new Set(document.querySelectorAll<HTMLElement>("[data-reveal]:not(.is-revealed)"));
    if (!pending.size) return;

    const reveal = (el: Element) => {
      el.classList.add("is-revealed");
      pending.delete(el as HTMLElement);
    };

    if (!("IntersectionObserver" in window)) {
      pending.forEach(reveal);
      return;
    }

    const early = (el: Element) => el.closest(".story-motion") !== null;
    const onEnter = (entries: IntersectionObserverEntry[], observer: IntersectionObserver) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          reveal(e.target);
          observer.unobserve(e.target);
        }
      }
    };
    const io = new IntersectionObserver(onEnter, { rootMargin: "0px 0px -12% 0px", threshold: 0 });
    const ioEarly = new IntersectionObserver(onEnter, { rootMargin: "0px", threshold: 0 });
    const observerOf = (el: Element) => (early(el) ? ioEarly : io);
    pending.forEach((el) => observerOf(el).observe(el));

    let frame = 0;
    const sweep = () => {
      frame = 0;
      const h = window.innerHeight;
      pending.forEach((el) => {
        if (el.getBoundingClientRect().top < (early(el) ? h : h * 0.88)) {
          reveal(el);
          observerOf(el).unobserve(el);
        }
      });
      if (!pending.size) window.removeEventListener("scroll", onScroll);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(sweep);
    };
    sweep();
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      io.disconnect();
      ioEarly.disconnect();
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [pathname]);

  return null;
}
