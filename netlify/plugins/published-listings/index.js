/**
 * Netlify build plugin (local): copies the published real homes from the
 * private Netlify Blobs store into this build, before `next build` runs.
 *
 *   production deploys → store "listings"   (the live website)
 *   every other deploy → empty listing snapshot, no store access or listing media
 *
 * Writes `.published/listings.json` (records) and `public/listing-media/<slug>/`
 * (our photo copies, checked against their SHA-256). Both are git-ignored.
 * See docs/listings-publishing.md. Plain CommonJS on purpose: it runs before
 * anything is compiled.
 *
 * Safety: when `realListings.publish` is on and a production build cannot read
 * the store, or a published home's photo is missing or corrupt, the build
 * fails, so the live site keeps its last good deploy (Netlify e-mails a failed
 * deploy). A record that fails the shape check is left out (the daily check
 * reports it).
 */
const { mkdir, readFile, rm, writeFile } = require("node:fs/promises");
const { createHash } = require("node:crypto");
const path = require("node:path");

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FILE_RE = /^[a-z0-9-]+\.(?:jpg|webp|png|mp4)$/;
const SHA_RE = /^[0-9a-f]{64}$/;

const usable = (r) =>
  r &&
  r.schema === 1 &&
  typeof r.slug === "string" &&
  SLUG_RE.test(r.slug) &&
  r.slug.length <= 90 &&
  Array.isArray(r.media) &&
  r.media.length > 0 &&
  r.media.every((m) => m && FILE_RE.test(m.file) && SHA_RE.test(m.sha256));

async function openStore(name) {
  const { getStore } = await import("@netlify/blobs");
  // Strong consistency when the build environment offers it (a home published
  // seconds before the build is then always seen); otherwise the default.
  try {
    const store = getStore({ name, consistency: "strong" });
    await store.list({ prefix: "live/" });
    return store;
  } catch (e) {
    if (!/consisten/i.test(String(e && e.message))) throw e;
    return getStore(name);
  }
}

async function pool(items, size, fn) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) await fn(items[next++]);
    }),
  );
}

module.exports = {
  async onPreBuild({ utils }) {
    const root = process.cwd();
    const context = process.env.CONTEXT || "dev";
    const storeName = context === "production" ? "listings" : "listings-preview";
    const outDir = path.join(root, ".published");
    const mediaRoot = path.join(root, "public", "listing-media");
    await rm(outDir, { recursive: true, force: true });
    await rm(mediaRoot, { recursive: true, force: true });
    await mkdir(outDir, { recursive: true });
    const write = (listings) =>
      writeFile(path.join(outDir, "listings.json"), JSON.stringify({ fetchedAt: new Date().toISOString(), store: storeName, context, listings }));

    if (context !== "production") {
      console.log("Published listings intentionally omitted from this non-production build. No listing store was read.");
      return write([]);
    }

    const features = await readFile(path.join(root, "src", "config", "features.ts"), "utf8").catch(() => "");
    const publishOn = /realListings\s*=\s*\{\s*publish:\s*true/.test(features);
    const strict = publishOn && context === "production";

    let store;
    let keys;
    try {
      store = await openStore(storeName);
      keys = (await store.list({ prefix: "live/" })).blobs.map((b) => b.key).filter((k) => k.endsWith(".json"));
    } catch (e) {
      const msg = `Published listings: the "${storeName}" store could not be read (${e && e.message}).`;
      if (strict) return utils.build.failBuild(`${msg} The live site keeps its last deploy.`);
      console.warn(`${msg} Building without real homes.`);
      return write([]);
    }

    const listings = [];
    for (const key of keys) {
      const r = await store.get(key, { type: "json" });
      if (usable(r)) listings.push(r);
      else console.warn(`Published listings: ${key} is not a usable record; left out.`);
    }

    const problems = [];
    await pool(
      listings.flatMap((r) => r.media.map((m) => ({ r, m }))),
      6,
      async ({ r, m }) => {
        const buf = await store.get(`media/${r.slug}/${m.file}`, { type: "arrayBuffer" });
        if (!buf) return problems.push(`${r.slug}/${m.file} missing`);
        const data = Buffer.from(buf);
        if (createHash("sha256").update(data).digest("hex") !== m.sha256) return problems.push(`${r.slug}/${m.file} does not match its checksum`);
        const dir = path.join(mediaRoot, r.slug);
        await mkdir(dir, { recursive: true });
        await writeFile(path.join(dir, m.file), data);
      },
    );
    if (problems.length) {
      const msg = `Published listings: ${problems.length} photo problem(s): ${problems.slice(0, 5).join("; ")}.`;
      if (strict) return utils.build.failBuild(`${msg} The live site keeps its last deploy; republish or unpublish the home.`);
      console.warn(msg);
      const bad = new Set(problems.map((p) => p.split("/")[0]));
      listings.splice(0, listings.length, ...listings.filter((r) => !bad.has(r.slug)));
    }

    await write(listings);
    const photos = listings.reduce((n, r) => n + r.media.length, 0);
    console.log(`Published listings: ${listings.length} home(s), ${photos} photo(s) from the "${storeName}" store${publishOn ? "" : " (realListings.publish is off: they will not render)"}.`);
    utils.status.show({ title: "Published listings", summary: `${listings.length} home(s) from the "${storeName}" store.` });
  },
};
