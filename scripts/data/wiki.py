"""Small cached MediaWiki client for the four Fandom wikis."""
import hashlib
import json
import os
import time

import requests

CACHE = os.path.join(os.path.dirname(__file__), ".cache")
os.makedirs(CACHE, exist_ok=True)

WIKIS = {
    "naruto-en": "https://naruto.fandom.com/api.php",
    "naruto-fr": "https://naruto.fandom.com/fr/api.php",
    "onepiece-en": "https://onepiece.fandom.com/api.php",
    "onepiece-fr": "https://onepiece.fandom.com/fr/api.php",
}

S = requests.Session()
S.headers["User-Agent"] = "Mozilla/5.0 (compatible; dle-data-check/1.0)"


def _get(wiki, params):
    params = {**params, "format": "json", "formatversion": "2"}
    key = hashlib.sha1((wiki + json.dumps(params, sort_keys=True)).encode()).hexdigest()
    path = os.path.join(CACHE, f"{wiki}-{key}.json")
    if os.path.exists(path):
        with open(path) as f:
            return json.load(f)
    for attempt in range(5):
        try:
            r = S.get(WIKIS[wiki], params=params, timeout=60)
            r.raise_for_status()
            data = r.json()
            break
        except Exception as e:  # noqa: BLE001
            if attempt == 4:
                raise
            time.sleep(2 + attempt * 3)
    time.sleep(0.3)
    with open(path, "w") as f:
        json.dump(data, f)
    return data


def chunks(seq, n):
    for i in range(0, len(seq), n):
        yield seq[i : i + n]


def pages(wiki, titles, props="revisions|categories|pageimages|langlinks", extra=None):
    """Return {requested title: page dict} following redirects/normalisation."""
    out = {}
    for batch in chunks(list(dict.fromkeys(titles)), 50):
        params = {
            "action": "query",
            "titles": "|".join(batch),
            "prop": props,
            "redirects": "1",
        }
        if "revisions" in props:
            params.update(rvprop="content", rvslots="main")
        if "categories" in props:
            params.update(cllimit="max", clshow="!hidden")
        if "pageimages" in props:
            params.update(piprop="original|name", pilicense="any")
        if "langlinks" in props:
            params.update(lllimit="max")
        if extra:
            params.update(extra)
        # revisions with multiple titles is capped; continue until done
        cont = {}
        merged = {}
        mapping = {}
        while True:
            data = _get(wiki, {**params, **cont})
            q = data.get("query", {})
            for n in q.get("normalized", []):
                mapping[n["from"]] = n["to"]
            for r in q.get("redirects", []):
                mapping[r["from"]] = r["to"]
            for p in q.get("pages", []):
                cur = merged.setdefault(p["title"], {})
                for k, v in p.items():
                    if isinstance(v, list) and isinstance(cur.get(k), list):
                        cur[k] = cur[k] + v
                    else:
                        cur.setdefault(k, v)
            if "continue" in data:
                cont = {k: v for k, v in data["continue"].items()}
            else:
                break
        for t in batch:
            final = t
            seen = set()
            while final in mapping and final not in seen:
                seen.add(final)
                final = mapping[final]
            out[t] = merged.get(final, {"title": final, "missing": True})
    return out


def wikitext(page):
    revs = page.get("revisions") or []
    if not revs:
        return ""
    return revs[0]["slots"]["main"]["content"]


def categories(page):
    return [c["title"].split(":", 1)[1] for c in page.get("categories", [])]


def langlink(page, lang="fr"):
    for ll in page.get("langlinks", []):
        if ll["lang"] == lang:
            return ll["title"]
    return None


def category_members(wiki, cat, ns=0):
    out = []
    cont = {}
    while True:
        data = _get(
            wiki,
            {"action": "query", "list": "categorymembers", "cmtitle": "Category:" + cat,
             "cmlimit": "max", "cmnamespace": str(ns), **cont},
        )
        out += [m["title"] for m in data["query"]["categorymembers"]]
        if "continue" in data:
            cont = data["continue"]
        else:
            break
    return out


def parse(wiki, title, prop="wikitext|properties"):
    return _get(wiki, {"action": "parse", "page": title, "prop": prop})


def expand(wiki, text, title="API"):
    data = _get(wiki, {"action": "expandtemplates", "text": text, "prop": "wikitext", "title": title})
    return data["expandtemplates"]["wikitext"]
