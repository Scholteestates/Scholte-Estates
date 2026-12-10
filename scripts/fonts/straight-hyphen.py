"""Build the "Scholte Hyphen" fonts: a straight hyphen for the Cormorant Garamond headings.

Cormorant Garamond draws its hyphen as a rising calligraphic stroke, which the
owner found crooked in headings (2026-12-10). Its en dash is straight. This
script takes the en dash of each heading weight, narrows it to the hyphen's
own width and height, and saves it as a tiny font that covers only the hyphen
code points (U+002D, U+2010, U+2011). `globals.css` puts it first in the serif
font stack with a matching `unicode-range`, so every other character still
comes from Cormorant.

Cormorant Garamond is licensed under the SIL Open Font License 1.1; the derived
fonts keep its copyright and licence records and use their own family name.

Usage (Python with `pip install fonttools brotli`), after `next dev` or
`next build` has downloaded the font into .next/static/media:

    python scripts/fonts/straight-hyphen.py .next/static/media public/fonts
"""

import os
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

HYPHENS = (0x2D, 0x2010, 0x2011)
EN_DASH = 0x2013
WEIGHTS = (400, 500, 600)
FAMILY = "Scholte Hyphen"


def find_source(media_dir: str) -> str:
    """The variable Cormorant Garamond file that contains the basic Latin hyphen."""
    for name in sorted(os.listdir(media_dir)):
        if not name.endswith(".woff2"):
            continue
        font = TTFont(os.path.join(media_dir, name))
        family = font["name"].getDebugName(1) or ""
        if "Cormorant" in family and "fvar" in font and 0x2D in font.getBestCmap():
            return os.path.join(media_dir, name)
    raise SystemExit(f"no variable Cormorant Garamond with a hyphen in {media_dir}")


def bounds(font: TTFont, glyph: str):
    g = font["glyf"][glyph]
    g.recalcBounds(font["glyf"])
    return g.xMin, g.xMax, g.yMin, g.yMax


def build(source: str, weight: int, out_dir: str) -> str:
    font = instancer.instantiateVariableFont(TTFont(source), {"wght": weight})
    cmap = font.getBestCmap()
    hyphen, dash = cmap[0x2D], cmap[EN_DASH]
    hx0, hx1, hy0, hy1 = bounds(font, hyphen)
    dx0, dx1, dy0, dy1 = bounds(font, dash)
    advance = font["hmtx"][hyphen][0]

    opts = subset.Options()
    opts.layout_features = []
    opts.name_IDs = ["*"]
    opts.name_languages = ["*"]
    opts.notdef_outline = True
    opts.glyph_names = True
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=[EN_DASH])
    sub.subset(font)

    # Narrow the en dash to the hyphen's width and centre it on the hyphen's height.
    scale = (hx1 - hx0) / (dx1 - dx0)
    lift = (hy0 + hy1) / 2 - (dy0 + dy1) / 2
    glyph = font["glyf"][dash]
    glyph.coordinates.transform(((scale, 0), (0, 1)))
    glyph.coordinates.translate((hx0 - dx0 * scale, lift))
    glyph.recalcBounds(font["glyf"])
    font["hmtx"][dash] = (advance, glyph.xMin)

    for table in font["cmap"].tables:
        table.cmap = {cp: dash for cp in HYPHENS}

    names = font["name"]
    for name_id, value in ((1, FAMILY), (2, "Regular"), (3, f"{FAMILY} {weight}"), (4, f"{FAMILY} {weight}"), (6, f"ScholteHyphen-{weight}"), (16, FAMILY), (17, "Regular")):
        names.setName(value, name_id, 3, 1, 0x409)
    font["OS/2"].usWeightClass = weight

    font.flavor = "woff2"
    path = os.path.join(out_dir, f"scholte-hyphen-{weight}.woff2")
    font.save(path)
    return path


def main() -> None:
    media_dir, out_dir = sys.argv[1], sys.argv[2]
    source = find_source(media_dir)
    for weight in WEIGHTS:
        path = build(source, weight, out_dir)
        print(f"{path}: {os.path.getsize(path)} bytes")


if __name__ == "__main__":
    main()
