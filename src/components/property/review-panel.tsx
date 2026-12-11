import type { BuiltListing } from "@/lib/listings/types";

/**
 * Private review panel for a provider listing (local preview only, English).
 * Shows where every fact comes from, the catalogue state, why publication is
 * blocked, the review flags and everything still missing, so a person can
 * review the story before anything is published.
 */
const AREA_LABEL: Record<string, string> = {
  licence: "Licence",
  facts: "Facts missing from the feed",
  photos: "Photos",
  chapters: "Chapters",
  area: "Area",
  text: "Text",
  consistency: "Inconsistencies and notes",
};

export function ReviewPanel({ listing }: { listing: BuiltListing }) {
  const s = listing.supplied;
  const e = listing.eligibility;
  const c = listing.catalogue;
  const r = s.restrictions;
  const groups = Object.keys(AREA_LABEL)
    .map((area) => ({ area, items: listing.gaps.filter((g) => g.area === area) }))
    .filter((g) => g.items.length);

  return (
    <details aria-label="Private review" className="group border-b border-gold-400/40 bg-ivory-100">
      <summary className="container-page flex cursor-pointer list-none items-center gap-3 py-2.5 text-xs text-muted">
        <span className="font-semibold tracking-[0.18em] text-gold-600 uppercase">Private review · not public</span>
        <span>{s.source.providerRef} · Publication {e?.publishable ? "allowed" : "blocked"} · {listing.gaps.length} notes</span>
        <span className="ml-auto font-semibold text-forest-900 group-open:hidden">Open review panel +</span>
        <span className="ml-auto hidden font-semibold text-forest-900 group-open:inline">Close −</span>
      </summary>
      <div className="container-page pb-8 text-sm">
        <div className="mt-2 grid gap-6 lg:grid-cols-3">
          <div>
            <h2 className="font-sans text-xs font-semibold tracking-[0.16em] text-forest-900 uppercase">Source</h2>
            <dl className="mt-2 space-y-1 text-muted">
              <div><dt className="inline font-medium text-ink">Feed: </dt><dd className="inline">{s.source.feedName}</dd></div>
              {s.source.provider === "mlscosta" ? (
                <>
                  <div><dt className="inline font-medium text-ink">Reference: </dt><dd className="inline">{s.source.providerRef} (MLS Costa System Ref)</dd></div>
                  <div>
                    <dt className="inline font-medium text-ink">Listing agency: </dt>
                    <dd className="inline">
                      {listing.overlay.listingAgency
                        ? `${listing.overlay.listingAgency.name}${listing.overlay.listingAgency.agentRef ? `, Agents Ref ${listing.overlay.listingAgency.agentRef}` : ""} (recorded by us; not in the feed; never shown publicly)`
                        : "not recorded (the feed carries neither the agency nor its Agents Ref)"}
                    </dd>
                  </div>
                </>
              ) : (
                <div><dt className="inline font-medium text-ink">Reference: </dt><dd className="inline">{s.source.providerRef} · {s.marketing === "special" ? "SP (Special, developer restrictions)" : "N (general marketing)"}</dd></div>
              )}
              {s.developmentRef && <div><dt className="inline font-medium text-ink">Development: </dt><dd className="inline">{s.developmentRef}</dd></div>}
              <div><dt className="inline font-medium text-ink">Map point: </dt><dd className="inline">{s.locationPrecision === "exact" ? "the home" : s.locationPrecision === "development" ? "the development (one point per development), not the home" : "unknown precision"}</dd></div>
              <div><dt className="inline font-medium text-ink">Supplier update: </dt><dd className="inline">{s.source.updatedAt}</dd></div>
              <div><dt className="inline font-medium text-ink">Read: </dt><dd className="inline">{s.source.feedReadAt.slice(0, 16).replace("T", " ")} UTC</dd></div>
              <div><dt className="inline font-medium text-ink">Status: </dt><dd className="inline">{c ? `${c.status} (first seen ${c.firstSeen.slice(0, 10)}, last seen ${c.lastSeen.slice(0, 10)})` : "not in the catalogue"}</dd></div>
              <div>
                <dt className="inline font-medium text-ink">Restrictions: </dt>
                <dd className="inline">
                  {r === null || r === undefined
                    ? "unknown (not in this feed format)"
                    : [r.website && "no website", r.mandatoryContract && "developer contract required", r.nationalPortals && "no national portals", r.internationalPortals && "no international portals", r.socialNetworks && "no social media", r.onlyInternationalClients && "international clients only"].filter(Boolean).join(", ") || "none"}
                </dd>
              </div>
              <div><dt className="inline font-medium text-ink">Labels on the page: </dt><dd className="inline">supplied facts are stated plainly, without attribution (owner&apos;s direction, 10 Dec 2026); renders carry a small &quot;Visualisation&quot; badge; photographs, same-type show-home photos included, carry no label; plans show the layout without a unit number; caveats stay in this panel; distances to checked places are ours.</dd></div>
              <div><dt className="inline font-medium text-ink">Photo classification: </dt><dd className="inline">{listing.overlay.classification.reviewedBy ? `reviewed by ${listing.overlay.classification.reviewedBy}` : "not reviewed yet (approval marks it reviewed)"}</dd></div>
              {listing.overlay.ownImages && listing.overlay.ownImages.length > 0 && (
                <div>
                  <dt className="font-medium text-ink">Our own images (replace the feed file): </dt>
                  <dd>
                    <ul className="mt-1 list-disc space-y-1 pl-4">
                      {listing.overlay.ownImages.map((o) => <li key={o.id}>Image {o.id}: {o.note} ({o.by}, {o.at})</li>)}
                    </ul>
                  </dd>
                </div>
              )}
            </dl>
          </div>

          <div>
            <h2 className="font-sans text-xs font-semibold tracking-[0.16em] text-forest-900 uppercase">
              Publication: {e?.publishable ? "allowed" : "blocked"}
            </h2>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-muted">
              {(e?.blockers ?? ["Not evaluated."]).map((b) => <li key={b}>{b}</li>)}
              {(e?.reminders ?? []).map((r) => <li key={r}>Reminder: {r}</li>)}
            </ul>
            {listing.reviewFlags && listing.reviewFlags.length > 0 && (
              <>
                <h2 className="mt-4 font-sans text-xs font-semibold tracking-[0.16em] text-forest-900 uppercase">Review flags</h2>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-muted">
                  {listing.reviewFlags.map((f) => <li key={f.message}>{f.message}</li>)}
                </ul>
              </>
            )}
            {listing.approval && (
              <p className="mt-3 text-muted">Approved by {listing.approval.approvedBy} on {listing.approval.approvedAt.slice(0, 10)}.</p>
            )}
          </div>

          <div>
            <h2 className="font-sans text-xs font-semibold tracking-[0.16em] text-forest-900 uppercase">Missing or to check</h2>
            <div className="mt-2 max-h-80 space-y-3 overflow-y-auto pr-2 text-muted">
              {listing.overlay.privateChecks && listing.overlay.privateChecks.length > 0 && (
                <div>
                  <p className="font-medium text-ink">To confirm with the {s.source.provider === "mlscosta" ? "listing agency" : "developer"} (private)</p>
                  <ul className="mt-1 list-disc space-y-1 pl-4">
                    {listing.overlay.privateChecks.map((q) => <li key={q.en}>{q.en}</li>)}
                  </ul>
                </div>
              )}
              {groups.map((g) => (
                <div key={g.area}>
                  <p className="font-medium text-ink">{AREA_LABEL[g.area]}</p>
                  <ul className="mt-1 list-disc space-y-1 pl-4">
                    {g.items.map((i) => <li key={i.message}>{i.message}</li>)}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </details>
  );
}
