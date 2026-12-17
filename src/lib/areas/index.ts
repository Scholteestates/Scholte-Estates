import "server-only";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import type { AreaProfile } from "./types";

const AREAS_DIR = path.join(process.cwd(), "src", "data", "areas");

/** Town / neighbourhood names (as used in listings) → area profile id. */
const AREA_FOR_PLACE: Record<string, string> = {
  "San Fulgencio": "san-fulgencio",
  "Ciudad Quesada": "ciudad-quesada",
  "Golf La Marquesa (Ciudad Quesada)": "ciudad-quesada",
  // Lo Marabú is a district of Ciudad Quesada (Rojales); RedSP gives the municipality as the town.
  "Lo Marabú": "ciudad-quesada",
  "Lo Marabu": "ciudad-quesada",
  Rojales: "rojales",
  "Benijófar": "benijofar",
  Benijofar: "benijofar",
  Guardamar: "guardamar",
  "Guardamar del Segura": "guardamar",
  "Los Balcones": "los-balcones",
  "La Mata": "la-mata",
  "Playa Flamenca": "playa-flamenca",
  Campoamor: "campoamor",
  Finestrat: "finestrat",
  Altea: "altea",
  "Lomas de Cabo Roig": "cabo-roig",
  "Cabo Roig": "cabo-roig",
  "La Zenia": "la-zenia",
  Villamartin: "villamartin",
  "Villamartín": "villamartin",
  "Villa Martin": "villamartin",
  "San Miguel de Salinas": "san-miguel-de-salinas",
  Torrevieja: "torrevieja",
  Almoradi: "almoradi",
  "Almoradí": "almoradi",
  Algorfa: "algorfa",
  "La Finca Golf": "algorfa",
  "Alfas del Pi": "alfas-del-pi",
  "L'Alfàs del Pi": "alfas-del-pi",
  "El Albir": "alfas-del-pi",
  Polop: "polop",
  Denia: "denia",
  "Dénia": "denia",
  "Pilar de la Horadada": "pilar-de-la-horadada",
};

export function getArea(id: string): AreaProfile | undefined {
  const file = path.join(AREAS_DIR, `${id}.json`);
  if (!existsSync(file)) return undefined;
  return JSON.parse(readFileSync(file, "utf8")) as AreaProfile;
}

export const getAreas = (): AreaProfile[] =>
  existsSync(AREAS_DIR)
    ? readdirSync(AREAS_DIR)
        .filter((f) => f.endsWith(".json"))
        .map((f) => getArea(f.replace(/\.json$/, "")))
        .filter((a): a is AreaProfile => Boolean(a))
    : [];

type UsableArea = { area: AreaProfile; approved: boolean };

/** A profile with places, or nothing; unapproved profiles only on the local dev server. */
function usable(area: AreaProfile | undefined): UsableArea | null | undefined {
  if (!area || area.places.length === 0) return undefined;
  const approved = Boolean(area.approval.approvedBy);
  if (!approved && process.env.NODE_ENV === "production") return null;
  return { area, approved };
}

/**
 * The profile for a listing: tries the neighbourhood first, then the town.
 * Unapproved profiles are returned only on the local dev server.
 */
export function areaForPlace(...names: (string | undefined)[]): UsableArea | undefined {
  for (const name of names) {
    const found = usable(name && AREA_FOR_PLACE[name] ? getArea(AREA_FOR_PLACE[name]) : undefined);
    if (found === null) return undefined;
    if (found) return found;
  }
  return undefined;
}

/** The profile a listing's overlay names (`areaProfile`), under the same approval rule. */
export const areaById = (id: string): UsableArea | undefined => (/^[a-z0-9-]+$/.test(id) ? usable(getArea(id)) : undefined) ?? undefined;

/** Straight-line distance in metres (haversine). */
export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
