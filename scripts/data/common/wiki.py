"""MediaWiki client for the Fandom wikis (English and French editions of each universe)."""
import html
import json
import re
from urllib.parse import unquote

from .net import Progress


def _chunks(seq, n):
    for i in range(0, len(seq), n):
        yield seq[i : i + n]


class Wiki:
    def __init__(self, http, base, lang):
        """`base` is the wiki root, e.g. https://onepiece.fandom.com; `lang` is "en" or "fr"."""
        self.http = http
        self.lang = lang
        self.base = base + ("" if lang == "en" else "/" + lang)
        self.api = self.base + "/api.php"

    def __repr__(self):
        return f"Wiki({self.base})"

    def call(self, **params):
        params = {**params, "format": "json", "formatversion": "2"}
        data = self.http.get_json(self.api, params)
        if "error" in data:
            raise RuntimeError(f"{self.api}: {data['error']}")
        return data

    # ---- pages -------------------------------------------------------------------------------

    def pages(self, titles, prop, label=None, **extra):
        """{requested title: page}, following normalisation and redirects; continuation merged.

        A page the wiki does not have comes back as {"title": ..., "missing": True}.
        """
        titles = list(dict.fromkeys(t for t in titles if t))
        out = {}
        progress = Progress(label, len(titles)) if label else None
        for batch in _chunks(titles, 50):
            params = {"action": "query", "titles": "|".join(batch), "prop": prop, "redirects": "1", **extra}
            merged, mapping, cont = {}, {}, {}
            while True:
                data = self.call(**params, **cont)
                q = data.get("query", {})
                for n in q.get("normalized", []) + q.get("redirects", []):
                    mapping[n["from"]] = n["to"]
                for p in q.get("pages", []):
                    cur = merged.setdefault(p["title"], {})
                    for k, v in p.items():
                        if isinstance(v, list) and isinstance(cur.get(k), list):
                            cur[k] = cur[k] + v
                        elif isinstance(v, dict) and isinstance(cur.get(k), dict):
                            cur[k] = {**cur[k], **v}
                        else:
                            cur.setdefault(k, v)
                if "continue" not in data:
                    break
                cont = data["continue"]
            for t in batch:
                final, seen = t, set()
                while final in mapping and final not in seen:
                    seen.add(final)
                    final = mapping[final]
                out[t] = merged.get(final, {"title": final, "missing": True})
                if progress:
                    progress.step(t)
        if progress:
            progress.end()
        return out

    def resolve(self, titles):
        """{requested title: the page it lands on, or None when the wiki has no such page}."""
        return {t: (None if p.get("missing") else p["title"]) for t, p in self.pages(titles, "info").items()}

    def info(self, titles, label=None):
        """{title: {"title", "length", "image", "langlinks": {lang: title}, "categories": [..]}} for existing pages."""
        pages = self.pages(
            titles, "info|pageimages|langlinks|categories", label=label,
            piprop="original|name", pilicense="any", lllimit="max", cllimit="max", clshow="!hidden",
        )
        out = {}
        for t, p in pages.items():
            if p.get("missing"):
                continue
            out[t] = {
                "title": p["title"],
                "length": p.get("length", 0),
                "image": (p.get("original") or {}).get("source"),
                "langlinks": {ll["lang"]: ll["title"] for ll in p.get("langlinks", [])},
                "categories": sorted(c["title"].split(":", 1)[1] for c in p.get("categories", [])),
            }
        return out

    def wikitext(self, titles, label=None):
        """{title: wikitext} (empty string for a missing page)."""
        pages = self.pages(titles, "revisions", label=label, rvprop="content", rvslots="main")
        out = {}
        for t, p in pages.items():
            revs = p.get("revisions") or []
            out[t] = revs[0]["slots"]["main"]["content"] if revs else ""
        return out

    def file_urls(self, names, label=None):
        """{file name ("Rasengan.png"): URL of the original}; files the wiki lacks are left out."""
        names = sorted({n for n in names if n})
        pages = self.pages(["File:" + n for n in names], "imageinfo", label=label, iiprop="url")
        out = {}
        for n in names:
            info = (pages.get("File:" + n) or {}).get("imageinfo") or []
            if info and info[0].get("url"):
                out[n] = info[0]["url"]
        return out

    def redirects(self, titles, label=None):
        """{title: [titles that redirect to it]} (main namespace only)."""
        pages = self.pages(titles, "redirects", label=label, rdlimit="max", rdnamespace="0", rdprop="title")
        return {t: sorted(r["title"] for r in p.get("redirects", [])) for t, p in pages.items() if not p.get("missing")}

    def backlinks(self, title):
        """How many articles link to `title`, directly or through one of its redirects."""
        count, cont = 0, {}
        while True:
            data = self.call(action="query", list="backlinks", bltitle=title, blnamespace="0",
                             bllimit="max", blredirect="1", **cont)
            for bl in data["query"]["backlinks"]:
                if bl.get("redirect"):
                    count += len(bl.get("redirlinks", []))
                else:
                    count += 1 + len(bl.get("redirlinks", []))
            if "continue" not in data:
                return count
            cont = data["continue"]

    def category_members(self, category, ns=0):
        out, cont = [], {}
        while True:
            data = self.call(action="query", list="categorymembers", cmtitle="Category:" + category,
                             cmlimit="max", cmnamespace=str(ns), **cont)
            out += [m["title"] for m in data["query"]["categorymembers"]]
            if "continue" not in data:
                return sorted(set(out))
            cont = data["continue"]

    def ask(self, query):
        """Semantic MediaWiki query, every result page merged: {page title: printouts}."""
        out, offset = {}, 0
        while True:
            data = self.call(action="ask", query=f"{query}|offset={offset}")
            results = data.get("query", {}).get("results") or {}
            for title, row in results.items():
                out[title] = row["printouts"]
            if "query-continue-offset" not in data:
                return out
            offset = data["query-continue-offset"]

    # ---- portable infoboxes (One Piece, Tower of God) ----------------------------------------

    def infoboxes(self, titles, label=None):
        """{requested title: ({source: raw HTML value}, [images])} for every page's portable infobox.

        Read from the stored page properties, 50 pages a request (a parse per page costs seconds).
        The first infobox wins for a field that several infoboxes give.
        """
        pages = self.pages(titles, "pageprops", label=label, ppprop="infoboxes")
        return {t: parse_infoboxes((p.get("pageprops") or {}).get("infoboxes")) for t, p in pages.items()}


def parse_infoboxes(raw):
    if not raw:
        return {}, []
    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError:
        try:
            parsed = json.loads(re.sub(r'\\(?!["\\/bfnrtu])', r"\\\\", raw))
        except json.JSONDecodeError:
            parsed = salvage_infoboxes(raw)
    fields, images = {}, []

    def walk(node):
        if isinstance(node, dict):
            if node.get("type") == "data" and isinstance(node.get("data"), dict):
                src = node["data"].get("source")
                if src and src not in fields:
                    fields[src] = node["data"].get("value") or ""
            if node.get("type") == "image" and isinstance(node.get("data"), list):
                for im in node["data"]:
                    images.append({"name": im.get("name"), "caption": im.get("caption"), "url": im.get("url")})
            for v in node.values():
                walk(v)
        elif isinstance(node, list):
            for v in node:
                walk(v)

    walk(parsed)
    return fields, images


def salvage_infoboxes(raw):
    """The data and image nodes still whole in a page property Fandom cut short (it stores 64 KiB at
    most: Bleach's longest infoboxes lose their tail)."""
    decoder, nodes = json.JSONDecoder(), []
    for m in re.finditer(r'\{"type":"(?:data|image)"', raw):
        try:
            node, _ = decoder.raw_decode(raw, m.start())
        except json.JSONDecodeError:
            continue
        nodes.append(node)
    return nodes


# ---- text helpers ------------------------------------------------------------------------------

_BLOCK = re.compile(r"<(?:br\s*/?|/li|li[^>]*|/p|p|/div|div[^>]*|/ul|ul[^>]*|/ol|ol[^>]*)>", re.I)


def html_items(raw):
    """A portable-infobox HTML value as plain-text entries (refs and struck-through values dropped)."""
    raw = re.sub(r"<sup[^>]*>.*?</sup>", "", raw or "", flags=re.S)
    raw = re.sub(r"<s>.*?</s>", "", raw, flags=re.S)
    raw = _BLOCK.sub("\n", raw)
    raw = re.sub(r"<[^>]+>", "", raw)
    out = []
    for part in re.split(r"[\n;]", html.unescape(raw).replace("\xa0", " ")):
        part = re.sub(r"\s+", " ", part.replace("✎", "")).strip(" ,")
        if not part or re.match(r"^Add \w+ ＋$", part) or part in ("N/A", "To Be Added", "?", "-", "—"):
            continue
        if re.fullmatch(r"\(.*\)", part):  # only a note, its value struck through
            continue
        out.append(part)
    return out


def html_links(raw):
    """[(link target title, text)] of the internal links in a portable-infobox HTML value."""
    raw = re.sub(r"<sup[^>]*>.*?</sup>", "", raw or "", flags=re.S)
    raw = re.sub(r"<s>.*?</s>", "", raw, flags=re.S)
    out = []
    for m in re.finditer(r'<a [^>]*href="/(?:[a-z]{2}/)?wiki/([^"#?]+)[^"]*"[^>]*>(.*?)</a>', raw, re.S):
        target = unquote(m.group(1)).replace("_", " ")
        text = html.unescape(re.sub(r"<[^>]+>", "", m.group(2))).strip()
        out.append((target, text))
    return out


def thumb(url, width):
    """The wiki's own scaled thumbnail for an original image URL."""
    if not url:
        return None
    url = re.sub(r"/revision/latest/scale-to-width-down/\d+", "/revision/latest", url)
    return re.sub(r"/revision/latest(?=\?|$)", f"/revision/latest/scale-to-width-down/{width}", url)
