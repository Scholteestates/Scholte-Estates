/**
 * Demo listings switch.
 *
 * `true`  — show the ten fictional, clearly labelled demo properties
 *           (authorised for the local preview only).
 * `false` — remove every demo fixture from the site: hero image, featured
 *           and new-build carousels, the property browser and detail pages.
 *
 * Set this to false (or replace the data source) before any public launch.
 */
export const demoListings = {
  enabled: true,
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
