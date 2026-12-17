import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/en";
import type { Property } from "@/lib/properties/types";
import { formatPrice } from "@/lib/properties/helpers";
import { BathIcon, BedIcon, AreaIcon, DoorIcon, PinIcon } from "../icons";
import { DemoBadge } from "./demo-badge";

export type CardLabels = Pick<Dictionary["properties"], "demoBadge" | "examplePrice" | "priceForType" | "askingPrice" | "priceFromOptions" | "types" | "condition" | "specs"> & {
  /** Badge for a cover that is a computer-generated visualisation. */
  render: string;
  /** Status facts over the photo (key ready / completion, show home, rooms, energy). */
  facts: Dictionary["properties"]["cardFacts"];
};

export function PropertyCard({
  property: p,
  locale,
  labels,
  sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 90vw",
}: {
  property: Property;
  locale: Locale;
  labels: CardLabels;
  sizes?: string;
}) {
  const img = p.images[0];
  /** A listing offered as options (e.g. ground floor or penthouse) shows its opening collage (owner, 2026-12-11). */
  const collage = p.optionCount && p.images.length >= 3 ? p.images.slice(0, 3) : null;
  const f = labels.facts;
  const readyDate = p.buildStatus?.readyBy
    ? new Intl.DateTimeFormat(locale === "es" ? "es-ES" : "en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(p.buildStatus.readyBy))
    : null;
  /** Key ready, or the completion month while the home is still being built (supplied by the developer). */
  const statusText = p.buildStatus?.keyReady ? f.keyReady : readyDate ? f.readyBy.replace("{date}", readyDate) : null;
  const showHouse = Boolean(p.buildStatus?.showHouse);
  const glance = [
    p.bedrooms ? { key: "beds", value: f.beds.replace("{n}", String(p.bedrooms)) } : null,
    p.builtAreaM2 ? { key: "built", value: `${p.builtAreaM2} m²` } : null,
  ].filter((x): x is { key: string; value: string } => x !== null);
  const priceCaption = p.isDemo ? labels.examplePrice : p.priceKind === "from" ? labels.priceFromOptions.replace("{n}", String(p.optionCount ?? 2)) : p.priceKind === "type" ? labels.priceForType : p.priceKind === "asking" ? labels.askingPrice : null;
  return (
    <article className="property-card group relative flex h-full flex-col bg-ivory-50">
      <div className="relative aspect-[3/2] overflow-hidden bg-ivory-200">
        {collage ? (
          <div className="grid h-full grid-cols-3 grid-rows-2 gap-1 bg-ivory-50">
            {collage.map((c, i) => (
              <div key={c.src} className={i === 0 ? "relative col-span-2 row-span-2 overflow-hidden" : "relative overflow-hidden"}>
                <Image
                  src={c.src}
                  alt={c.alt[locale]}
                  fill
                  sizes={i === 0 ? sizes : "(min-width: 1024px) 11vw, (min-width: 640px) 17vw, 30vw"}
                  className="object-cover transition-transform duration-[1.2s] ease-out group-hover:scale-[1.05]"
                />
              </div>
            ))}
          </div>
        ) : (
          img && (
            <Image
              src={img.src}
              alt={img.alt[locale]}
              fill
              sizes={sizes}
              className="object-cover transition-transform duration-[1.2s] ease-out group-hover:scale-[1.05]"
            />
          )
        )}
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-forest-950/35 to-transparent" />
        <div className="absolute top-4 left-4 flex gap-2">
          {p.isDemo && <DemoBadge label={labels.demoBadge} />}
          <span className="rounded-full bg-ivory-50/95 px-3 py-1 text-[0.65rem] font-semibold tracking-[0.16em] text-forest-900 uppercase">
            {labels.condition[p.condition]}
          </span>
        </div>
        {img?.isRender && (
          <span className="absolute right-4 bottom-3 rounded-full bg-forest-950/60 px-2.5 py-0.5 text-[0.6rem] font-semibold tracking-[0.14em] text-ivory-50 uppercase backdrop-blur-sm">
            {labels.render}
          </span>
        )}

        {/* Always visible (phones have no hover): the home's status as frosted chips on the photo. */}
        {(statusText || showHouse) && (
          <ul className="card-chips absolute bottom-3 left-3 flex max-w-[calc(100%-1.5rem)] flex-wrap gap-1.5" aria-label={f.label}>
            {statusText && (
              <li className="card-chip">
                <span aria-hidden="true" className={p.buildStatus?.keyReady ? "status-dot is-ready" : "status-dot"} />
                {statusText}
              </li>
            )}
            {showHouse && (
              <li className="card-chip">
                <DoorIcon className="size-3.5 text-gold-300" />
                {f.showHouse}
              </li>
            )}
          </ul>
        )}

        {/* Hover (and keyboard focus) on devices with a precise pointer: the photo darkens and the facts come up. */}
        <div className="card-facts pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="absolute inset-0 bg-gradient-to-t from-forest-950/90 via-forest-950/60 to-forest-950/35" />
          <span className="facts-corner top-3 left-3 border-t border-l" />
          <span className="facts-corner top-3 right-3 border-t border-r" />
          <span className="facts-corner bottom-3 left-3 border-b border-l" />
          <span className="facts-corner right-3 bottom-3 border-r border-b" />
          <div className="absolute inset-x-6 bottom-6 text-ivory-50">
            {statusText && (
              <p data-fact style={{ "--i": 0 } as CSSProperties} className="flex items-center gap-2.5 text-[0.7rem] font-semibold tracking-[0.22em] uppercase">
                <span className={p.buildStatus?.keyReady ? "status-dot is-ready" : "status-dot"} />
                {statusText}
              </p>
            )}
            {showHouse && (
              <p data-fact style={{ "--i": 1 } as CSSProperties} className="mt-2 flex items-center gap-2.5 text-[0.7rem] font-semibold tracking-[0.22em] text-gold-300 uppercase">
                <DoorIcon className="size-3.5" />
                {f.showHouse}
              </p>
            )}
            <span className="facts-rule mt-4 block h-px bg-gold-300/60" />
            <div className="mt-4 flex items-end gap-6">
              {glance.map((g, i) => (
                <p key={g.key} data-fact style={{ "--i": i + 2 } as CSSProperties} className="font-serif text-[1.6rem] leading-none tabular-nums">
                  {g.value}
                </p>
              ))}
              {p.energy && (
                <p data-fact style={{ "--i": glance.length + 2 } as CSSProperties} className="ml-auto flex items-center gap-2 text-[0.65rem] font-semibold tracking-[0.2em] text-ivory-100 uppercase">
                  {f.energy}
                  <span className="energy-letter">{p.energy}</span>
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col border border-t-0 border-ivory-200 px-5 pt-5 pb-4 transition-colors group-hover:border-gold-300">
        <p className="flex items-center gap-1.5 text-[0.7rem] font-semibold tracking-[0.18em] text-gold-600 uppercase">
          <PinIcon className="size-3.5" />
          {p.town} · {labels.types[p.type]}
        </p>
        <h3 className="mt-3 text-[1.75rem] leading-tight text-forest-900">
          <Link href={`/${locale}/properties/${p.slug}`} className="after:absolute after:inset-0">
            {p.localName?.[locale] ?? p.name}
          </Link>
        </h3>
        <p className="mt-1.5 line-clamp-2 min-h-[2.6em] text-[0.92rem] leading-snug text-muted">{p.title[locale]}</p>

        <dl className="mt-4 flex gap-5 border-y border-ivory-200 py-3 text-sm text-forest-900">
          <div className="flex items-center gap-1.5">
            <dt><BedIcon className="size-4 text-gold-500" /><span className="sr-only">{labels.specs.beds}</span></dt>
            <dd>{p.bedrooms}</dd>
          </div>
          <div className="flex items-center gap-1.5">
            <dt><BathIcon className="size-4 text-gold-500" /><span className="sr-only">{labels.specs.baths}</span></dt>
            <dd>{p.bathrooms}</dd>
          </div>
          {p.builtAreaM2 && (
            <div className="flex items-center gap-1.5">
              <dt><AreaIcon className="size-4 text-gold-500" /><span className="sr-only">{labels.specs.built}</span></dt>
              <dd>{p.builtAreaM2} m²</dd>
            </div>
          )}
          {p.energy && (
            <div className="ml-auto flex items-center gap-1.5">
              <dt className="text-[0.65rem] font-semibold tracking-[0.16em] text-muted uppercase">{f.energy}</dt>
              <dd className="energy-letter is-light">{p.energy}</dd>
            </div>
          )}
        </dl>

        <div className="mt-3 flex items-end justify-between gap-3">
          <p>
            <span className="block font-serif text-2xl text-forest-900">{formatPrice(p.priceEur, locale)}</span>
            {priceCaption && <span className="text-[0.7rem] tracking-wide text-muted">{priceCaption}</span>}
          </p>
          <span aria-hidden="true" className="mb-1 inline-flex size-9 items-center justify-center rounded-full border border-gold-400 text-gold-600 transition-colors group-hover:bg-forest-800 group-hover:text-ivory-50">
            →
          </span>
        </div>
      </div>
    </article>
  );
}
