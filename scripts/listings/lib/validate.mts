/**
 * Feed validation shared by the private sync on the Mac (sync.mts) and the
 * unattended daily check of published listings (daily.mts). A feed that fails
 * any check changes NOTHING: the caller keeps the last valid state.
 */
import { child, readFeed, txt } from "./feed.mts";

export class FeedRejected extends Error {}

export const FEED_LIMITS = {
  MIN_BYTES: 100_000,
  MIN_PROPERTIES: 100,
  /** A feed with fewer than 70% of the last valid count is suspicious. */
  MIN_RATIO_OF_LAST: 0.7,
  /** More than 5% of listings without reference, price or photos. */
  MAX_INCOMPLETE_RATIO: 0.05,
};

/** Parses and checks a downloaded feed; throws FeedRejected with a plain reason. */
export function validateFeed(xml: string, lastValidCount?: number) {
  const size = Buffer.byteLength(xml, "utf8");
  if (size < FEED_LIMITS.MIN_BYTES) throw new FeedRejected(`feed too small (${size} bytes)`);
  if (!/^\s*<\?xml|^\s*<root/.test(xml)) throw new FeedRejected("not an XML feed");
  const feed = readFeed(xml);
  if (!feed.format) throw new FeedRejected("unknown feed format");
  const props = feed.properties;
  if (props.length < FEED_LIMITS.MIN_PROPERTIES) throw new FeedRejected(`only ${props.length} properties (minimum ${FEED_LIMITS.MIN_PROPERTIES})`);
  if (lastValidCount && props.length < lastValidCount * FEED_LIMITS.MIN_RATIO_OF_LAST)
    throw new FeedRejected(`only ${props.length} properties, under ${Math.round(FEED_LIMITS.MIN_RATIO_OF_LAST * 100)}% of the last valid feed (${lastValidCount})`);
  const refs = props.map((p) => txt(p, "ref"));
  const incomplete = props.filter((p) => !txt(p, "ref") || !Number(txt(p, "price")) || !child(p, "images")).length;
  if (incomplete > props.length * FEED_LIMITS.MAX_INCOMPLETE_RATIO) throw new FeedRejected(`${incomplete} properties without reference, price or photos`);
  if (new Set(refs).size !== refs.length) throw new FeedRejected("duplicate references in the feed");
  return { ...feed, format: feed.format, refs };
}
