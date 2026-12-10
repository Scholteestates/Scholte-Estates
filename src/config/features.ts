/**
 * Demo listings switch.
 *
 * `true`  — show the ten fictional, clearly labelled demo properties.
 * `false` — remove every demo fixture from the site: hero image, featured
 *           and new-build carousels, the property browser and detail pages.
 *
 * Switched off on 2026-12-11 with the first real homes (owner: "replace the
 * fake listings"). The home page now shows the real homes' showcase photos
 * (overlay `showcase`, docs/listings-publishing.md).
 */
export const demoListings = {
  enabled: false,
} as const;

/**
 * Real provider listings (RedSP, MLS Costa) on the public site. Switched on
 * 2026-12-09: Christian confirmed the agency has every permission it needs to
 * publish. Each home still needs a manual approval, must pass every gate in
 * scripts/listings/lib/review.mts (restrictions, energy rating, active in feed)
 * and is published from the private store with scripts/listings/publish.mts
 * (docs/listings-publishing.md). Off = no real listing renders anywhere.
 */
export const realListings = {
  publish: true,
} as const;
