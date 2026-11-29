"""Download wiki images into public/images/<universe>/ as webp (gif kept as gif)."""
import io
import os
import re
import time
import unicodedata

import requests
from PIL import Image

S = requests.Session()
S.headers["User-Agent"] = "Mozilla/5.0 (compatible; dle-data-check/1.0)"

PUBLIC = os.path.join(os.path.dirname(__file__), "..", "..", "public")


def slug(name):
    s = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    s = re.sub(r"[^a-zA-Z0-9]+", "-", s).strip("-").lower()
    return s


def scaled(url, width):
    if "static.wikia.nocookie.net" not in url or "/revision/latest" not in url:
        return url
    base, _, query = url.partition("?")
    base = re.sub(r"/revision/latest.*$", "/revision/latest", base)
    return f"{base}/scale-to-width-down/{width}" + (f"?{query}" if query else "")


def fetch(url, width=None):
    if width:
        url = scaled(url, width)
    for attempt in range(4):
        try:
            r = S.get(url, timeout=60)
            r.raise_for_status()
            return r.content
        except Exception:  # noqa: BLE001
            if attempt == 3:
                raise
            time.sleep(2 + attempt * 2)


def save(url, universe, name, *, folder="", width=600, crop_top=None, max_side=900):
    """Save an image and return its public path (/images/...)."""
    rel_dir = os.path.join("images", universe, folder) if folder else os.path.join("images", universe)
    out_dir = os.path.join(PUBLIC, rel_dir)
    os.makedirs(out_dir, exist_ok=True)
    data = fetch(url, width)
    img = Image.open(io.BytesIO(data))
    if getattr(img, "is_animated", False) or url.lower().split("?")[0].endswith(".gif"):
        path = os.path.join(out_dir, name + ".gif")
        with open(path, "wb") as f:
            f.write(data)
        return "/" + os.path.relpath(path, PUBLIC)
    img = img.convert("RGBA") if img.mode in ("P", "LA", "RGBA") else img.convert("RGB")
    if crop_top:
        # keep the head-and-shoulders top part of a full-body render
        w, h = img.size
        target_h = min(h, int(w * crop_top))
        img = img.crop((0, 0, w, target_h))
    w, h = img.size
    scale = min(1.0, max_side / max(w, h))
    if scale < 1:
        img = img.resize((round(w * scale), round(h * scale)), Image.LANCZOS)
    path = os.path.join(out_dir, name + ".webp")
    img.save(path, "WEBP", quality=82, method=6)
    return "/" + os.path.relpath(path, PUBLIC)
