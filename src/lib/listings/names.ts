/**
 * Display names for feed place names. Feeds drop accents ("Almoradi") and use generic zone words
 * ("Pueblo" = the town itself). Lookups (area profiles, sync) keep the raw feed value.
 */
const TOWN_NAMES: Record<string, string> = {
  Almoradi: "Almoradí",
  Benijofar: "Benijófar",
  "Alfas del Pi": "L'Alfàs del Pi",
  Denia: "Dénia",
  Villamartin: "Villamartín",
};
/** Location details that name no place of their own. */
const GENERIC_DETAILS = new Set(["pueblo", "centro", "casco urbano", "costa blanca"]);

/** District names as the supplier's own description writes them (the feed field drops the article). */
const DETAIL_NAMES: Record<string, string> = { Heredades: "Las Heredades" };
export const townName = (town: string) => TOWN_NAMES[town] ?? town;

/** The supplied location detail when it names a development or zone ("Lomas de Cabo Roig"), without a repeated town. */
export function placeDetail(detail: string | undefined, town: string): string | undefined {
  const d = detail?.split(",")[0].replace(` (${town})`, "").trim();
  return d && !GENERIC_DETAILS.has(d.toLowerCase()) && d !== town ? (DETAIL_NAMES[d] ?? d) : undefined;
}
