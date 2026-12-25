"""Render the ten class blocks to web/public/tiles.

    python render_tiles.py [--samples 170] [Class ...]
"""
import argparse
import os
import tempfile
from pathlib import Path

from PIL import Image

import scene as S
import tiles as TL

OUT = Path(__file__).resolve().parents[2] / 'web/public/tiles'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('classes', nargs='*', default=TL.CLASSES)
    ap.add_argument('--samples', type=int, default=170)
    ap.add_argument('--out', type=Path, default=OUT)
    args = ap.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    for cls in args.classes or TL.CLASSES:
        S.reset()
        S.add_tile(cls)
        S.light()
        S.camera((32, 32, 1.0), 216, 38, ortho=93.5)
        with tempfile.TemporaryDirectory() as tmp:
            png = os.path.join(tmp, 'tile.png')
            S.render(png, 1000, 780, args.samples)
            image = Image.open(png).convert('RGBA')
            for width, quality in ((960, 82), (480, 84)):
                size = (width, round(width * image.height / image.width))
                image.resize(size, Image.LANCZOS).save(args.out / f'{cls}-{width}.webp', quality=quality, method=6, alpha_quality=90)
        print(cls, 'done', flush=True)


if __name__ == '__main__':
    main()
