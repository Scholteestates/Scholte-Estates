/**
 * Shared feed reading for provider listings (RedSP, later MLS Costa).
 *
 * - parseXml: a small dependency-free XML reader (the feeds are plain XML).
 * - normaliseKyero: Kyero v3 property → SuppliedListing (what RedSP sends today).
 * - normaliseRedspV4: RedSP v4 property → SuppliedListing, written from RedSP's
 *   published spec (xml.redsp.net/specification/redsp_v4_import_spec.txt, V4.3).
 *   Not yet run against a real v4 feed: switch the feed format in the RedSP
 *   platform first, then verify field by field.
 * - factsHash: the supplier facts we would publish; a change suspends approval.
 *
 * Only Node built-ins. Never logs feed URLs (they are private credentials).
 */
import { createHash } from "node:crypto";
import type { ListingRestrictions, Provider, SuppliedDistance, SuppliedListing, Text } from "../../../src/lib/listings/types.ts";
import { isRollingDelivery } from "../../../src/lib/listings/delivery.mts";

// ---------------------------------------------------------------- XML

export type XNode = { tag: string; attrs: Record<string, string>; children: XNode[]; text: string };

export const decode = (s: string) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");

export function parseXml(xml: string): XNode {
  const root: XNode = { tag: "#root", attrs: {}, children: [], text: "" };
  const stack = [root];
  const re = /<!\[CDATA\[([\s\S]*?)\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<(\/?)([\w:.-]+)([^>]*?)(\/?)>|([^<]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    const top = stack[stack.length - 1];
    if (m[1] !== undefined) top.text += m[1];
    else if (m[6] !== undefined) top.text += decode(m[6]);
    else if (m[3]) {
      if (m[2] === "/") {
        if (stack.length > 1) stack.pop();
      } else {
        const attrs: Record<string, string> = {};
        for (const a of m[4].matchAll(/([\w:.-]+)="([^"]*)"/g)) attrs[a[1]] = decode(a[2]);
        const node: XNode = { tag: m[3], attrs, children: [], text: "" };
        top.children.push(node);
        if (m[5] !== "/") stack.push(node);
      }
    }
  }
  return root;
}

export const child = (n: XNode | undefined, tag: string) => n?.children.find((c) => c.tag === tag);
export const all = (n: XNode | undefined, tag: string) => n?.children.filter((c) => c.tag === tag) ?? [];
export const txt = (n: XNode | undefined, tag: string) => child(n, tag)?.text.trim() ?? "";
const num = (n: XNode | undefined, tag: string) => {
  const v = Number(txt(n, tag));
  return Number.isFinite(v) && v > 0 ? v : undefined;
};
const flag = (n: XNode | undefined, tag: string) => txt(n, tag) === "1";

/** The feed's root element (<root>) and its properties, plus the declared format. */
export function readFeed(xml: string) {
  const doc = parseXml(xml);
  const root = child(doc, "root");
  const format: SuppliedListing["feedFormat"] | undefined = child(root, "kyero")
    ? "kyero-v3"
    : txt(child(root, "redsp"), "feed_version") === "4"
      ? "redsp-v4"
      : child(root, "redsp")
        ? "redsp-v3"
        : undefined;
  return { root, format, properties: all(root, "property") };
}

// ---------------------------------------------------------------- vocabulary

const TYPES: Record<string, string> = {
  apartment: "apartment",
  "ground floor apartment": "apartment",
  studio: "apartment",
  penthouse: "penthouse",
  "semi penthouse": "penthouse",
  "duplex penthouse": "penthouse",
  duplex: "townhouse",
  triplex: "townhouse",
  bungalow: "bungalow",
  "ground floor bungalow": "bungalow",
  "top floor bungalow": "bungalow",
  villa: "villa",
  semidetached: "villa",
  "semidetached villa": "villa",
  "semi detached": "villa",
  "penthouse penthouse": "penthouse",
  "country house": "country-house",
  finca: "country-house",
  "quad villa": "townhouse",
  land: "plot",
  "town house": "townhouse",
  townhouse: "townhouse",
  quad: "townhouse",
  "quad house": "townhouse",
  plot: "plot",
};

/** Kyero feature strings we can label in both languages. */
export const FEATURES: Record<string, Text> = {
  "Communal Pool": { en: "Communal pool", es: "Piscina comunitaria" },
  "Private Pool": { en: "Private pool", es: "Piscina privada" },
  Gated: { en: "Gated community", es: "Urbanización cerrada" },
  Garden: { en: "Garden", es: "Jardín" },
  BBQ: { en: "Barbecue", es: "Barbacoa" },
  Gym: { en: "Gym", es: "Gimnasio" },
  Jacuzzi: { en: "Jacuzzi", es: "Jacuzzi" },
  "Laundry Room": { en: "Laundry room", es: "Lavadero" },
  "Elevator/Lift": { en: "Lift", es: "Ascensor" },
  "Storage / Trastero": { en: "Storage room", es: "Trastero" },
  "Key Ready": { en: "Some units of this type ready to move in", es: "Algunas unidades de este tipo llave en mano" },
  "Parking - Space": { en: "Parking space", es: "Plaza de aparcamiento" },
  "Parking - Space - Garage - Double Garage": { en: "Double garage", es: "Garaje doble" },
  "Air Conditioning: Pre-Installed": { en: "Air conditioning pre-installed", es: "Preinstalación de aire acondicionado" },
  "Air Conditioning: Yes": { en: "Air conditioning", es: "Aire acondicionado" },
  "Air Conditioning": { en: "Air conditioning", es: "Aire acondicionado" },
  "Heating: Yes": { en: "Heating", es: "Calefacción" },
  Solarium: { en: "Solarium", es: "Solárium" },
  "Solarium: Yes": { en: "Solarium", es: "Solárium" },
  "Views: Sea": { en: "Sea views", es: "Vistas al mar" },
  "Near Schools": { en: "Near schools", es: "Cerca de colegios" },
  "Near Bus Route": { en: "Near a bus route", es: "Cerca de una línea de autobús" },
  "Near Childrens Parks": { en: "Near children's parks", es: "Cerca de parques infantiles" },
  "Near Commercial Center": { en: "Near a shopping centre", es: "Cerca de un centro comercial" },
  "Near Golf / Golf Resort Property": { en: "Near golf", es: "Cerca de golf" },
  "Near Train Station": { en: "Near a train station", es: "Cerca de una estación de tren" },
  "Near Tram Stop": { en: "Near a tram stop", es: "Cerca de una parada de tranvía" },
  "Near Trees": { en: "Near trees", es: "Cerca de zonas arboladas" },
  "Location: Rural, Urbanisation": { en: "Rural setting, residential development", es: "Entorno rural, urbanización" },
  "Location: Coastal, Urbanisation": { en: "Coastal setting, residential development", es: "Entorno costero, urbanización" },
  // MLS Costa (free-form, matched case-insensitively)
  "A/C Air Conditioning": { en: "Air conditioning", es: "Aire acondicionado" },
  Basement: { en: "Basement", es: "Sótano" },
  Fireplace: { en: "Fireplace", es: "Chimenea" },
  Golf: { en: "Golf", es: "Golf" },
  Heating: { en: "Heating", es: "Calefacción" },
  "Independent kitchen": { en: "Separate kitchen", es: "Cocina independiente" },
  Parking: { en: "Parking", es: "Aparcamiento" },
  Storage: { en: "Storage", es: "Trastero" },
  "Pool-Communal": { en: "Communal pool", es: "Piscina comunitaria" },
  "Pool-Private": { en: "Private pool", es: "Piscina privada" },
  /** Pool of unstated type: dropped when the feed also says communal or private (see dedupeFeatures). */
  "Swimming pool": { en: "Swimming pool", es: "Piscina" },
  Lift: { en: "Lift", es: "Ascensor" },
  Terrace: { en: "Terrace", es: "Terraza" },
  Furnished: { en: "Furnished", es: "Amueblado" },
  "Home appliances": { en: "Appliances", es: "Electrodomésticos" },
  Intercom: { en: "Intercom", es: "Portero automático" },
};

/** One chip per feature: feeds repeat themselves ("Lift" and "Elevator/Lift", "Swimming pool" next to "Pool-Communal"). */
export function dedupeFeatures(features: Text[]): Text[] {
  const typedPool = features.some((f) => f.en === "Private pool" || f.en === "Communal pool");
  const seen = new Set<string>();
  return features.filter((f) => {
    if ((typedPool && f.en === "Swimming pool") || seen.has(f.en)) return false;
    seen.add(f.en);
    return true;
  });
}
const FEATURES_LOWER: Record<string, Text> = Object.fromEntries(Object.entries(FEATURES).map(([k, v]) => [k.toLowerCase(), v]));
/** Marketing words, not features: never shown. */
const IGNORED_FEATURES = new Set(["luxurious", "luxury", "exclusive"]);

const DISTANCE_LABELS: Record<string, Text> = {
  beach: { en: "Beach", es: "Playa" },
  shops: { en: "Shops", es: "Tiendas" },
  airport: { en: "Airport", es: "Aeropuerto" },
  golf: { en: "Golf", es: "Golf" },
  amenities: { en: "Amenities and shops", es: "Servicios y tiendas" },
};

export function paragraphs(raw: string): string[] {
  return decode(raw)
    .replace(/\r\n?/g, "\n")
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean)
    // RedSP appends the agency account number as a bare "(1223)" line: not part of the description.
    .filter((l) => !/^\(\d{3,6}\)$/.test(l));
}

const marketingOf = (ref: string) => (/^SP/i.test(ref) ? "special" : "general") as "general" | "special";

/** What publication of MLS Costa listings rests on: their agency instructions (received 2026-12-07). */
export const MLSCOSTA_LICENCE = {
  clause:
    "MLS Costa instructions for agencies with an XML feed (received 07-12-2026), §1 and §3.2: shared resales may be published on member agencies' websites; the export feed is for import into the agency's own CRM and from there its website; never send it directly to portals and never share it with another agency.",
  checkedAt: "2026-12-07",
  conditions: [
    "Resales only: a new build in the feed must not be published (report it to MLS Costa).",
    "Never share the feed link and never send these listings directly to property portals.",
    "No other agency's contact details or branding in descriptions or photos.",
    "Confirm availability, price and the commission shared with the listing agency (its Agents Ref) before sending a home to a client.",
    "Publication permissions: confirmed by Christian Scholte on 2026-12-09 ('I have all permissions I need'). Our private catalogue is the agency's own system (§3.2); publication goes from there to our website only.",
  ],
};

/** The contract clause on which publication of RedSP listings rests (read 2026-12-07). */
export const REDSP_LICENCE = {
  clause:
    "REDSP Plan BASIC AGENCIA, signed 07-12-2026: §1 the agency may advertise REDSP new-build products to its potential clients; §4 no redistribution (feed links must not be shared, no duplication to other agencies) and no modification of published prices or characteristics.",
  checkedAt: "2026-12-07",
  conditions: [
    "Keep supplied prices and characteristics unchanged; our text adds context only.",
    "Never share the feed link or let other agencies copy the listings.",
    "SP (Special) references carry developer restrictions; check each before publishing.",
    "Publication permissions: confirmed by Christian Scholte on 2026-12-09 ('I have all permissions I need'). Per-home developer restrictions (website, mandatory contract) still apply and are checked daily.",
  ],
};

// ---------------------------------------------------------------- Kyero v3

export function normaliseKyero(p: XNode, feedName: string, readAt: string, provider: Provider = "redsp"): SuppliedListing {
  const ref = txt(p, "ref");
  const features: Text[] = [];
  const untranslated: string[] = [];
  const distances: SuppliedDistance[] = [];
  let terraceM2: number | undefined;
  let usefulM2: number | undefined;
  let parkingSpaces: number | undefined;
  let keyReady = false;

  for (const f of all(child(p, "features"), "feature").map((n) => n.text.trim())) {
    let m: RegExpMatchArray | null;
    if ((m = f.match(/^(\w+): ([\d.]+) Meters$/))) {
      const key = m[1].toLowerCase();
      distances.push({ key, label: DISTANCE_LABELS[key] ?? { en: m[1], es: m[1] }, metres: Number(m[2]) });
    } else if ((m = f.match(/^Terrace: ([\d.]+) Msq\.$/))) terraceM2 = Number(m[1]);
    else if ((m = f.match(/^Useable Build Space: ([\d.]+) Msq\.$/))) usefulM2 = Number(m[1]);
    else if ((m = f.match(/^Number of Parking Spaces: (\d+)$/))) parkingSpaces = Number(m[1]);
    else if (/^(Double Bedrooms|Toilet): \d+$/.test(f)) continue; // covered by beds/baths
    else {
      if (f === "Key Ready") keyReady = true;
      const known = FEATURES[f] ?? FEATURES_LOWER[f.toLowerCase()];
      if (known) features.push(known);
      else if (!IGNORED_FEATURES.has(f.toLowerCase())) untranslated.push(f);
    }
  }

  const description: SuppliedListing["description"] = {};
  for (const lang of ["en", "es"] as const) {
    const raw = txt(child(p, "desc"), lang);
    if (raw) description[lang] = paragraphs(raw);
  }

  const typeSupplied = txt(p, "type");
  features.splice(0, features.length, ...dedupeFeatures(features));
  const pool = features.some((f) => f.en === "Private pool")
    ? "private"
    : features.some((f) => f.en === "Communal pool") || txt(p, "pool") === "1"
      ? "communal"
      : "none";
  const lat = Number(txt(child(p, "location"), "latitude"));
  const lng = Number(txt(child(p, "location"), "longitude"));
  const consumption = txt(child(p, "energy_rating"), "consumption");
  const emissions = txt(child(p, "energy_rating"), "emissions");

  return {
    source: {
      provider,
      providerRef: ref,
      providerId: txt(p, "id"),
      updatedAt: txt(p, "date"),
      feedReadAt: readAt,
      feedName,
      licence: provider === "mlscosta" ? MLSCOSTA_LICENCE : REDSP_LICENCE,
    },
    condition: txt(p, "new_build") === "1" ? "new-build" : "resale",
    type: TYPES[typeSupplied.toLowerCase()] ?? "other",
    typeSupplied,
    town: txt(p, "town"),
    province: txt(p, "province"),
    locationDetail: txt(p, "location_detail") || undefined,
    coordinates: Number.isFinite(lat) && Number.isFinite(lng) && lat && lng ? { lat, lng } : undefined,
    locationPrecision: "unknown",
    priceEur: Number(txt(p, "price")),
    bedrooms: Number(txt(p, "beds")),
    bathrooms: Number(txt(p, "baths")),
    builtM2: num(child(p, "surface_area"), "built"),
    plotM2: num(child(p, "surface_area"), "plot"),
    usefulM2,
    terraceM2,
    pool,
    parkingSpaces,
    energy: consumption || emissions ? { consumption, emissions } : undefined,
    description,
    features,
    untranslatedFeatures: untranslated,
    distances,
    images: all(child(p, "images"), "image").map((img, i) => ({
      id: Number(img.attrs.id ?? i + 1),
      url: txt(img, "url"),
      tags: txt(img, "tags") ? txt(img, "tags").split(/[,\s]+/).filter(Boolean) : [],
    })),
    // Kyero v3 has no fields for these; they must come from the provider or the v4 feed.
    // MLS Costa homes are resales: no development, unit or completion date to miss; what is missing is the
    // listing agency (only its System Ref is in the feed), the year built and the resale taxes.
    notSupplied:
      provider === "mlscosta"
        ? ["listingAgency", "yearBuilt"]
        : ["vatIncluded", "completionDate", "unitAvailability", "developmentName", "floorLevel", "publicationRestrictions"],
    feedFormat: "kyero-v3",
    marketing: marketingOf(ref),
    restrictions: null,
    delivery: keyReady ? { keyReady: true } : undefined,
  };
}

// ---------------------------------------------------------------- RedSP v4 (from the published spec; verify on first real v4 feed)

export function normaliseRedspV4(p: XNode, feedName: string, readAt: string): SuppliedListing {
  const ref = txt(p, "ref");
  const addr = child(p, "address");
  const sa = child(p, "surface_area");
  const dist = child(p, "distances");
  const pools = child(p, "pools");
  const feats = child(p, "features");
  const r = child(p, "restrictions");
  const lat = Number(txt(child(p, "location"), "latitude"));
  const lng = Number(txt(child(p, "location"), "longitude"));
  const typeSupplied = txt(p, "type");

  const featureMap: Record<string, Text> = {
    Air_Conditioning: FEATURES["Air Conditioning"],
    garden: FEATURES.Garden,
    gated: FEATURES.Gated,
    gym: FEATURES.Gym,
    jacuzzi: FEATURES.Jacuzzi,
    laundry_room: FEATURES["Laundry Room"],
    lift: FEATURES["Elevator/Lift"],
    solarium: FEATURES.Solarium,
    storage: FEATURES["Storage / Trastero"],
    bbq: FEATURES.BBQ,
  };
  const features = Object.entries(featureMap)
    .filter(([tag]) => flag(feats, tag))
    .map(([, t]) => t);
  if (flag(pools, "private_pool")) features.push(FEATURES["Private Pool"]);
  if (flag(pools, "communal_pool")) features.push(FEATURES["Communal Pool"]);

  const distances: SuppliedDistance[] = (
    [
      ["beach", "distance_to_beach_m"],
      ["airport", "distance_airport_m"],
      ["golf", "distance_golf_m"],
      ["amenities", "distance_amenities_m"],
    ] as const
  ).flatMap(([key, tag]) => {
    const metres = num(dist, tag);
    return metres ? [{ key, label: DISTANCE_LABELS[key], metres }] : [];
  });

  const restrictions: ListingRestrictions | null = r
    ? {
        mandatoryContract: flag(r, "mandatory_contract"),
        website: flag(r, "website"),
        nationalPortals: flag(r, "national_portals"),
        internationalPortals: flag(r, "international_portals"),
        socialNetworks: flag(r, "social_networks"),
        onlyInternationalClients: flag(r, "only_intl_clients"),
      }
    : null;

  const description: SuppliedListing["description"] = {};
  for (const lang of ["en", "es"] as const) {
    const raw = txt(child(p, "desc"), lang);
    if (raw) description[lang] = paragraphs(raw);
  }
  const floor = txt(p, "floor");

  return {
    source: { provider: "redsp", providerRef: ref, providerId: txt(p, "id"), updatedAt: txt(p, "date"), feedReadAt: readAt, feedName, licence: REDSP_LICENCE },
    condition: "new-build",
    type: TYPES[typeSupplied.toLowerCase()] ?? "other",
    typeSupplied,
    town: txt(addr, "town"),
    province: txt(addr, "province"),
    locationDetail: [txt(p, "location_detail_1"), txt(p, "location_detail_2")].filter(Boolean).join(", ") || undefined,
    coordinates: Number.isFinite(lat) && Number.isFinite(lng) && lat && lng ? { lat, lng } : undefined,
    // Checked on the live v4 feed (7 Dec 2026): all 308 developments with more than one
    // listing share a single point, so the point marks the development, not the home.
    locationPrecision: "development",
    address: {
      street: txt(addr, "address_detail") || undefined,
      number: /^s\/?n$/i.test(txt(addr, "address_number")) ? undefined : txt(addr, "address_number") || undefined,
      postalCode: txt(addr, "postal_code") || undefined,
    },
    priceEur: Number(txt(p, "price")),
    priceToEur: num(p, "price_to"),
    bedrooms: Number(txt(p, "beds")),
    bathrooms: Number(txt(p, "baths")),
    builtM2: num(sa, "built_m2"),
    usefulM2: num(sa, "usable_living_area_m2"),
    plotM2: num(sa, "plot_m2"),
    terraceM2: num(sa, "terrace_m2"),
    pool: flag(pools, "private_pool") ? "private" : flag(pools, "communal_pool") || flag(pools, "pool") ? "communal" : "none",
    parkingSpaces: num(child(p, "parking"), "number_of_parking_spaces"),
    energy: txt(child(p, "energy_rating"), "consumption") ? { consumption: txt(child(p, "energy_rating"), "consumption"), emissions: txt(child(p, "energy_rating"), "emissions") } : undefined,
    description,
    features,
    untranslatedFeatures: all(child(p, "extra_features"), "feature").map((n) => n.text.trim()).filter(Boolean),
    distances,
    images: all(child(p, "images"), "image").map((img, i) => ({ id: Number(img.attrs.id ?? i + 1), url: txt(img, "url"), tags: [] })),
    // v4 still has no VAT flag and no exact-unit availability (price is "from" for the type).
    notSupplied: ["vatIncluded", "unitAvailability", ...(floor ? [] : ["floorLevel"])],
    feedFormat: "redsp-v4",
    marketing: marketingOf(ref),
    restrictions,
    delivery: {
      date: txt(p, "delivery_date") || undefined,
      monthsAfterReservation: num(p, "months_to_deliver"),
      keyReady: flag(p, "key_ready"),
      offPlan: flag(p, "off_plan"),
      showHouse: flag(p, "show_house"),
    },
    developmentRef: txt(p, "development_ref") || undefined,
  };
}

export function normalise(p: XNode, format: SuppliedListing["feedFormat"], feedName: string, readAt: string, provider: Provider = "redsp"): SuppliedListing {
  return format === "redsp-v4" ? normaliseRedspV4(p, feedName, readAt) : normaliseKyero(p, feedName, readAt, provider);
}

// ---------------------------------------------------------------- facts hash

/** The supplier facts we publish. Any change suspends a listing's approval until re-reviewed (a daily recalculated completion date excepted). */
export function factsHash(s: SuppliedListing): string {
  const facts = {
    price: s.priceEur,
    priceTo: s.priceToEur,
    type: s.typeSupplied,
    town: s.town,
    beds: s.bedrooms,
    baths: s.bathrooms,
    built: s.builtM2,
    useful: s.usefulM2,
    plot: s.plotM2,
    terrace: s.terraceM2,
    pool: s.pool,
    energy: s.energy,
    restrictions: s.restrictions,
    // A date the supplier recalculates daily ("today + N months") would suspend the approval every
    // day; the months, key ready and the other flags still count (src/lib/listings/delivery.mts).
    delivery: s.delivery && isRollingDelivery(s.delivery, s.source.feedReadAt) ? { ...s.delivery, date: "rolling" } : s.delivery,
    images: s.images.length,
  };
  return createHash("sha256").update(JSON.stringify(facts)).digest("hex").slice(0, 16);
}
