"""Subset Fusion Pixel Font (zh_hans, 12px monospaced) to the CJK characters the site uses.

The Chinese pages use it for CJK glyphs inside pixel/terminal text (bubble labels,
greeting, retro headings, mono meta). Latin glyphs keep their own fonts. Re-run after
adding UI strings, new data days or new weeks, so no character falls back to a system font:

    python3 scripts/subset-pixel-font.py <path/to/fusion-pixel-12px-monospaced-zh_hans.otf>

Source font: https://github.com/TakWolf/fusion-pixel-font (release 2026.09.25), SIL OFL 1.1.
It is Ark Pixel Font with its gaps filled from other OFL pixel fonts (Ark Pixel alone
lacks some common characters, e.g. 热 and 然).
Needs fonttools with brotli (pip install fonttools brotli); not a site dependency.
The OFL licence text ships next to the font: app/fonts/fusion-pixel-OFL.txt.
"""

import pathlib
import re
import sys

from fontTools import subset

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "app/fonts/fusion-pixel-12px-zh_hans-subset.woff2"
SOURCES = [ROOT / "lib/i18n.ts", *sorted((ROOT / "data").glob("*.json")), *sorted((ROOT / "data/week").glob("*.json"))]

# CJK ideographs, CJK symbols and punctuation, full-width forms, and the wave dash.
CJK = re.compile(r"[　-〿㐀-䶿一-鿿＀-￯〜]")


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    chars = set()
    for path in SOURCES:
        chars.update(CJK.findall(path.read_text(encoding="utf-8")))
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.layout_features = ["*"]
    opts.name_IDs = ["*"]
    font = subset.load_font(sys.argv[1], opts)
    missing = sorted(c for c in chars if ord(c) not in font.getBestCmap())
    if missing:
        print(f"warning: the source font has no glyph for {''.join(missing)}; these would fall back")
    sub = subset.Subsetter(opts)
    sub.populate(text="".join(sorted(chars)))
    sub.subset(font)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    subset.save_font(font, str(OUT), opts)
    print(f"{len(chars)} characters -> {OUT.relative_to(ROOT)} ({OUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
