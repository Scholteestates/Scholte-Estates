/**
 * Where published listings live: a private Netlify Blobs store (never Git).
 *
 * Store names: "listings" holds the live website's homes; "listings-preview"
 * holds test copies that only Deploy Previews read. Keys:
 *   live/<slug>.json            PublishedListing (src/lib/listings/types.ts)
 *   media/<slug>/<file>         our re-encoded photo copies
 *   withdrawn/<slug>.json       taken off the site: { record, withdrawnAt, reason, kind, by }
 *   state/check.json            daily check state (last runs, last valid feed counts, builds)
 *   state/run-token.json        one-time token that starts the background check
 *   runs/<timestamp>.json       daily check reports (kept 120 days)
 *
 * The Blobs client and the file-system store below share one small interface,
 * so the same code runs on Netlify, on the Mac and in local tests.
 */
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

export type Channel = "live" | "preview";

export const STORE_NAME: Record<Channel, string> = { live: "listings", preview: "listings-preview" };

/** Production deploys use the live store; every other deploy context the preview store. */
export const channelFor = (deployContext: string | undefined): Channel => (deployContext === "production" ? "live" : "preview");

export interface ListingStore {
  get(key: string, opts: { type: "json" }): Promise<unknown>;
  get(key: string, opts: { type: "arrayBuffer" }): Promise<ArrayBuffer | null>;
  set(key: string, value: Blob | string, opts?: { metadata?: Record<string, unknown> }): Promise<unknown>;
  setJSON(key: string, value: unknown): Promise<unknown>;
  delete(key: string): Promise<void>;
  list(opts: { prefix: string }): Promise<{ blobs: { key: string }[] }>;
}

export const keys = {
  live: (slug: string) => `live/${slug}.json`,
  media: (slug: string, file: string) => `media/${slug}/${file}`,
  withdrawn: (slug: string) => `withdrawn/${slug}.json`,
  state: "state/check.json",
  token: "state/run-token.json",
  run: (at: string) => `runs/${at.replace(/[:.]/g, "-")}.json`,
};

export interface WithdrawnEntry {
  record: import("../../../src/lib/listings/types.ts").PublishedListing;
  withdrawnAt: string;
  reason: string;
  /** missing = gone from a valid feed (may return); blocked = a rule now forbids it; manual = a person unpublished it. */
  kind: "missing" | "blocked" | "manual";
  by: string;
  mediaDeleted?: boolean;
}

/** A store in a local folder (tests and local staging). Same behaviour as the Blobs client for the calls we use. */
export class FsStore implements ListingStore {
  private root: string;
  constructor(root: string) {
    this.root = root;
  }

  private file(key: string) {
    if (!key || key.startsWith("/") || key.split("/").some((p) => p === ".." || p === "")) throw new Error(`bad key ${key}`);
    return path.join(this.root, ...key.split("/"));
  }

  get(key: string, opts: { type: "json" }): Promise<unknown>;
  get(key: string, opts: { type: "arrayBuffer" }): Promise<ArrayBuffer | null>;
  async get(key: string, opts: { type: "json" | "arrayBuffer" }): Promise<unknown> {
    const f = this.file(key);
    if (!existsSync(f)) return null;
    const buf = await readFile(f);
    return opts.type === "json" ? JSON.parse(buf.toString("utf8")) : buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  }

  async set(key: string, value: Blob | string) {
    const f = this.file(key);
    await mkdir(path.dirname(f), { recursive: true });
    await writeFile(f, typeof value === "string" ? value : Buffer.from(await value.arrayBuffer()));
  }

  async setJSON(key: string, value: unknown) {
    await this.set(key, JSON.stringify(value));
  }

  async delete(key: string) {
    await rm(this.file(key), { force: true });
  }

  async list({ prefix }: { prefix: string }) {
    const out: { key: string }[] = [];
    const walk = async (dir: string, rel: string) => {
      if (!existsSync(dir)) return;
      for (const e of await readdir(dir, { withFileTypes: true })) {
        const k = rel ? `${rel}/${e.name}` : e.name;
        if (e.isDirectory()) await walk(path.join(dir, e.name), k);
        else if (k.startsWith(prefix)) out.push({ key: k });
      }
    };
    await walk(this.root, "");
    return { blobs: out.sort((a, b) => a.key.localeCompare(b.key)) };
  }
}
