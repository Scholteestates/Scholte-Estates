import sharp from "sharp";

/**
 * A tiny blurred copy of a photo: a 16-pixel WebP as a data URL, a few hundred bytes. The listing
 * page shows it in the photo's frame until the photo itself has loaded, so fast scrolling on a slow
 * connection never leaves an empty frame (owner, 2026-12-11). The image component smooths it.
 */
export async function blurPlaceholder(input: string | Buffer): Promise<string> {
  const data = await sharp(input).rotate().resize(16, 16, { fit: "inside" }).webp({ quality: 40 }).toBuffer();
  return `data:image/webp;base64,${data.toString("base64")}`;
}
