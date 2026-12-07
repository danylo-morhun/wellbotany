"""Smaller copies of the homepage packshots in public/images/home.

The image loader (src/lib/image-loader.ts) sends local /images/home/<name>.webp
requests for width <= 384 to /images/home/w<width>/<name>.webp instead of the
original. Run after adding or replacing a packshot:

    python3 scripts/images/home-variants.py

A unit test (tests/unit/image-loader.test.ts) fails when a variant is missing.
"""

from pathlib import Path

from PIL import Image

HOME = Path(__file__).resolve().parents[2] / "public/images/home"
# Keep in sync with HOME_VARIANT_WIDTHS in src/lib/image-loader.ts
WIDTHS = (256, 384)

for src in sorted(HOME.glob("*.webp")):
    with Image.open(src) as im:
        for w in WIDTHS:
            out = HOME / f"w{w}" / src.name
            out.parent.mkdir(exist_ok=True)
            # Never upscale: a narrower original is re-encoded at its own size
            h = round(im.height * min(w, im.width) / im.width)
            im.resize((min(w, im.width), h), Image.LANCZOS).save(out, "WEBP", quality=80, method=6)
            print(f"{out.relative_to(HOME)}  {out.stat().st_size // 1024} KB")
