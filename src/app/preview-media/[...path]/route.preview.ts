import { readFile } from "node:fs/promises";
import path from "node:path";
import { PRIVATE_LISTINGS_DIR } from "@/lib/listings/preview-source";

/**
 * Serves privately stored listing photos to the local preview.
 * The `.preview.ts` extension means this route only exists on the local dev
 * server (next.config.ts); it is never part of a production build.
 */
const TYPES: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".mp4": "video/mp4" };

export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const parts = (await params).path;
  const file = path.resolve(PRIVATE_LISTINGS_DIR, ...parts);
  const type = TYPES[path.extname(file).toLowerCase()];
  if (!type || !file.startsWith(PRIVATE_LISTINGS_DIR + path.sep) || !parts.includes("images")) {
    return new Response("Not found", { status: 404 });
  }
  try {
    const body = await readFile(file);
    const headers = { "content-type": type, "cache-control": "no-store", "x-robots-tag": "noindex", "accept-ranges": "bytes" };
    // Video players ask for byte ranges.
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
    if (range) {
      const start = range[1] ? Number(range[1]) : Math.max(0, body.length - Number(range[2]));
      const end = range[1] && range[2] ? Math.min(Number(range[2]), body.length - 1) : body.length - 1;
      if (start >= body.length || start > end) return new Response(null, { status: 416, headers: { "content-range": `bytes */${body.length}` } });
      return new Response(new Uint8Array(body.subarray(start, end + 1)), {
        status: 206,
        headers: { ...headers, "content-range": `bytes ${start}-${end}/${body.length}`, "content-length": String(end - start + 1) },
      });
    }
    return new Response(new Uint8Array(body), { headers: { ...headers, "content-length": String(body.length) } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
