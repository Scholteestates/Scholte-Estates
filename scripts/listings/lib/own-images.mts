/**
 * Our own versions of supplied images (overlay `ownImages`, owner's review
 * 2026-12-10): the same subject edited or re-cropped by the agency, stored
 * privately beside the feed photos (images/<ref>/own-NN.jpg). The preview and
 * the publication use them in place of the feed file; the supplied record and
 * its facts hash stay exactly as the feed gave them.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import type { ListingOverlay, SuppliedListing } from "../../../src/lib/listings/types.ts";

export function withOwnImages<T extends Pick<SuppliedListing, "images">>(s: T, o: Pick<ListingOverlay, "ownImages"> | null | undefined, base: string): T {
  const own = new Map((o?.ownImages ?? []).map((x) => [x.id, x]));
  if (!own.size) return s;
  return {
    ...s,
    images: s.images.map((img) => {
      const x = own.get(img.id);
      if (!x) return img;
      for (const f of [x.file, x.fileEs]) if (f && !existsSync(path.join(base, f))) throw new Error(`own image ${f} for image ${img.id} is missing`);
      return { ...img, file: x.file, ...(x.fileEs ? { fileEs: x.fileEs } : {}) };
    }),
  };
}
