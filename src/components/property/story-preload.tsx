"use client";

import { useEffect } from "react";

/**
 * Photographs of a listing story load ahead of the reader (owner, 2026-12-11: images available
 * before they enter view; fast scrolling never leaves blank sections).
 *
 * Story images keep `loading="lazy"`, so the first screen is not held up. Native lazy loading
 * waits until an image is close to the screen (in some browsers very close), which on a slow
 * connection shows an empty frame. Here every lazy image inside a `.story-motion` section starts
 * loading once it is within about two and a half screens below (or one and a half above, for a
 * jump back from the chapter index): its `loading` becomes "eager", which starts the request.
 * Nothing else changes, and without script the browser's own lazy loading still applies.
 */
export function StoryPreload() {
  useEffect(() => {
    const images = Array.from(document.querySelectorAll<HTMLImageElement>('.story-motion img[loading="lazy"]'));
    if (!images.length) return;
    if (!("IntersectionObserver" in window)) {
      images.forEach((img) => (img.loading = "eager"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const img = e.target as HTMLImageElement;
          img.loading = "eager";
          io.unobserve(img);
        }
      },
      { rootMargin: "150% 0px 250% 0px" },
    );
    images.forEach((img) => io.observe(img));
    return () => io.disconnect();
  }, []);
  return null;
}
