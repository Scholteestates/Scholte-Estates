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
 * Real provider listings (RedSP, MLS Costa) on the public site. Off until the
 * agency registration is complete and Christian switches it on; even then each
 * listing also needs a manual approval and must pass every gate in
 * scripts/listings/lib/review.mts (restrictions, energy rating, active in feed).
 */
export const realListings = {
  publish: false,
} as const;
