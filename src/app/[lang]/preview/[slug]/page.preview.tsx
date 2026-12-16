import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { resolveLocale } from "@/i18n/page-params";
import { getPreviewListing, getPreviewListings, previewMediaUrl } from "@/lib/listings/preview-source";
import { buildListingView } from "@/lib/listings/view";
import { ReviewPanel } from "@/components/property/review-panel";
import { ImmersiveStory } from "@/components/property/immersive-story";
import { PropertyStory } from "@/components/property/property-story";

/**
 * PRIVATE PREVIEW of a real-listing story built from a provider feed.
 * The `.preview.tsx` extension keeps this route on the local dev server only
 * (next.config.ts). Data and photos come from the git-ignored /.private folder.
 * The page itself is built by src/lib/listings/view.ts, the same builder as
 * the published page (/[lang]/properties/[slug]); only the review panel and the
 * preview notices are added here.
 */
export const instant = false;

type Props = { params: Promise<{ lang: string; slug: string }> };

export function generateStaticParams() {
  const slugs = getPreviewListings().map((l) => ({ slug: l.slug }));
  return slugs.length ? slugs : [{ slug: "none" }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await resolveLocale(params);
  const l = getPreviewListing((await params).slug);
  return { title: l ? `${l.overlay.name[locale]} · Preview` : "Preview", robots: { index: false, follow: false } };
}

export default async function ListingPreviewPage({ params }: Props) {
  const { locale, dict } = await resolveLocale(params);
  const l = getPreviewListing((await params).slug);
  if (!l) notFound();
  const all = getPreviewListings().filter((x) => x.dataset === l.dataset);
  // A listing shown as an option of another one has no page of its own: open that listing's page.
  const lead = l.overlay.optionOf ? all.find((x) => x.supplied.source.providerRef === l.overlay.optionOf) : undefined;
  if (lead) redirect(`/${locale}/preview/${lead.slug}`);
  const options = all.filter((x) => x.overlay.optionOf === l.supplied.source.providerRef).map((x) => ({ listing: x, media: (file: string) => previewMediaUrl(x.dataset, file), size: (file: string) => x.imageSizes?.[file] }));
  const built = buildListingView(l, locale, dict, { mode: "preview", media: (file) => previewMediaUrl(l.dataset, file), size: (file) => l.imageSizes?.[file], unoptimized: true, asOf: l.builtAt, options });
  if (!built) notFound();
  return (
    <>
      <ReviewPanel listing={l} />
      {options.map((x) => (
        <ReviewPanel key={x.listing.slug} listing={x.listing} />
      ))}
      {built.kind === "immersive" ? <ImmersiveStory v={built.view} /> : <PropertyStory v={built.view} />}
    </>
  );
}
