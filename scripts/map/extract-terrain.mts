/**
 * Relief shading for the area maps (owner, 2026-12-10: hills and valleys "like Google Maps, terrain
 * wise"). Copies elevation tiles once into public/map/terrain, so visitors load them from our own
 * site only: no third-party map service.
 *
 * Source: Mapzen/Tilezen terrain tiles ("terrarium" encoding) on AWS Open Data. At zoom 12 the land
 * comes from SRTM (courtesy of the U.S. Geological Survey) and the sea from NOAA ETOPO1; the sea is
 * flattened to 0 m here, so only land is shaded. The area map never zooms out past 12, and MapLibre's
 * hillshade layer over-zooms these tiles for zoom 13-17. Coverage: the detail boxes of
 * scripts/map/regions.json (the same areas as the street tiles).
 *
 *   node scripts/map/extract-terrain.mts
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const SOURCE = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium";
const Z = 12;
/** Elevation kept to a quarter metre: plenty for shading, and the tiles compress far better. */
const STEP = 0.25;
const OUT = path.join(process.cwd(), "public", "map", "terrain");

type Regions = { detail: { detailRadiusKm: number; centres: { id: string; lat: number; lng: number; radiusKm?: number }[] } };
const regions = JSON.parse(readFileSync(path.join(process.cwd(), "scripts", "map", "regions.json"), "utf8")) as Regions;

const lon2x = (lon: number, z: number) => Math.floor(((lon + 180) / 360) * 2 ** z);
const lat2y = (lat: number, z: number) => {
  const r = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z);
};

const wanted = new Set<string>();
for (const c of regions.detail.centres) {
  const r = c.radiusKm ?? regions.detail.detailRadiusKm;
  const dLat = r / 111.32;
  const dLng = r / (111.32 * Math.cos((c.lat * Math.PI) / 180));
  for (let x = lon2x(c.lng - dLng, Z); x <= lon2x(c.lng + dLng, Z); x++)
    for (let y = lat2y(c.lat + dLat, Z); y <= lat2y(c.lat - dLat, Z); y++) wanted.add(`${x}/${y}`);
}

rmSync(OUT, { recursive: true, force: true });
let bytes = 0;
const queue = [...wanted];
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let key = queue.shift(); key; key = queue.shift()) {
      const res = await fetch(`${SOURCE}/${Z}/${key}.png`);
      if (!res.ok) throw new Error(`${key}: HTTP ${res.status}`);
      const { data, info } = await sharp(Buffer.from(await res.arrayBuffer())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      for (let i = 0; i < data.length; i += 3) {
        const metres = Math.max(0, data[i] * 256 + data[i + 1] + data[i + 2] / 256 - 32768);
        const v = Math.round(metres / STEP) * STEP + 32768;
        data[i] = Math.floor(v / 256);
        data[i + 1] = Math.floor(v) % 256;
        data[i + 2] = Math.round((v % 1) * 256);
      }
      const webp = await sharp(data, { raw: { width: info.width, height: info.height, channels: 3 } }).webp({ lossless: true, effort: 6 }).toBuffer();
      const file = path.join(OUT, String(Z), `${key}.webp`);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, webp);
      bytes += webp.byteLength;
    }
  }),
);

writeFileSync(
  path.join(OUT, "source.json"),
  JSON.stringify(
    {
      source: `${SOURCE}/{z}/{x}/{y}.png`,
      zoom: Z,
      encoding: "terrarium",
      stepMetres: STEP,
      seaFlattened: true,
      attribution: "Terrain: SRTM data courtesy of the U.S. Geological Survey; ETOPO1 (NOAA); Mapzen terrain tiles",
      extractedAt: new Date().toISOString().slice(0, 10),
    },
    null,
    2,
  ) + "\n",
);
console.log(`terrain: ${wanted.size} tiles at zoom ${Z}, ${(bytes / 1024 / 1024).toFixed(1)} MB in public/map/terrain`);
