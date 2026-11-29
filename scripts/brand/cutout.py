#!/usr/bin/env python3
"""Turn a logo drawn on flat black into a transparent PNG.

    python3 scripts/brand/cutout.py brand/naruto.png out.png

Flood-fills the background from the image border, so black *inside* the art
(Luffy's hair, the ink outlines) is kept: only black connected to the edge
through near-black pixels goes. The cut edge is feathered by one pixel.
"""

import sys
from collections import deque

from PIL import Image, ImageFilter

THRESHOLD = 6  # max channel value still counted as background


def cutout(src: str, dst: str) -> None:
    image = Image.open(src).convert("RGB")
    w, h = image.size
    px = image.load()
    bg = bytearray(w * h)
    queue = deque()
    for x in range(w):
        queue.extend(((x, 0), (x, h - 1)))
    for y in range(h):
        queue.extend(((0, y), (w - 1, y)))
    while queue:
        x, y = queue.popleft()
        i = y * w + x
        if bg[i] or max(px[x, y]) > THRESHOLD:
            continue
        bg[i] = 1
        if x > 0: queue.append((x - 1, y))
        if x < w - 1: queue.append((x + 1, y))
        if y > 0: queue.append((x, y - 1))
        if y < h - 1: queue.append((x, y + 1))
    alpha = Image.frombytes("L", (w, h), bytes(0 if b else 255 for b in bg))
    alpha = alpha.filter(ImageFilter.GaussianBlur(0.8))
    out = image.convert("RGBA")
    out.putalpha(alpha)
    out.save(dst, optimize=True)


if __name__ == "__main__":
    cutout(sys.argv[1], sys.argv[2])
