"""Pair EN and FR Narutopedia quotes by (chapter, page) reference."""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mwparserfromhell as mwp  # noqa: E402

import wiki  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = json.load(open(os.path.join(HERE, ".cache/naruto_raw.json")))


def section(text, names):
    for name in names:
        m = re.search(r"^==\s*" + name + r"\s*==\s*$", text, flags=re.M)
        if m:
            rest = text[m.end():]
            n = re.search(r"^==[^=]", rest, flags=re.M)
            return rest[: n.start()] if n else rest
    return ""


def plain(text):
    text = re.sub(r"<ref[^>/]*/>", "", text)
    text = re.sub(r"<ref[^>]*>.*?</ref>", "", text, flags=re.S)
    code = mwp.parse(text)
    for t in code.filter_templates(recursive=False):
        if str(t.name).strip().lower() == "translation" and t.has(1):
            code.replace(t, str(t.get(1).value))
    s = code.strip_code().replace("&nbsp;", " ")
    s = re.sub(r"\s+", " ", s).strip()
    return s.strip('"“”« »').strip()


def refs(text, word):
    out = set()
    for m in re.finditer(word + r"\s+(\d+),\s*pages?\s+(\d+)", text):
        out.add((int(m.group(1)), int(m.group(2))))
    return out


def en_quotes(text):
    out = []
    for line in section(text, ["Quotes"]).splitlines():
        if not line.startswith("*"):
            continue
        body = line.lstrip("* ")
        r = refs(body, "chapter")
        body = re.sub(r"^\([^)]*\)\s*", "", body)
        q = plain(body)
        out.append({"text": q, "refs": r})
    return out


def fr_quotes(text):
    out = []
    sec = section(text, ["Citations"])
    for t in mwp.parse(sec).filter_templates():
        if str(t.name).strip().lower() != "citation":
            continue
        if not t.has("Paroles"):
            continue
        ref = str(t.get("Référence").value) if t.has("Référence") else ""
        out.append({"text": plain(str(t.get("Paroles").value)), "refs": refs(ref, "chapitre")})
    return out


def main():
    titles = [v["title"] for v in RAW["data"].values()]
    en = wiki.pages("naruto-en", titles, props="revisions")
    result = {}
    for req, raw in RAW["data"].items():
        e = en_quotes(wiki.wikitext(en[raw["title"]]))
        f = fr_quotes(raw.get("fr_wikitext", ""))
        pairs = []
        used = set()
        for qe in e:
            for i, qf in enumerate(f):
                if i not in used and qe["refs"] & qf["refs"]:
                    used.add(i)
                    pairs.append({"en": qe["text"], "fr": qf["text"], "ref": sorted(qe["refs"] & qf["refs"])[0], "match": "page"})
                    break
        # chapter-only match when the chapter is unique on both sides
        def chapters(q):
            return {c for c, _ in q["refs"]}
        for qe in e:
            if any(p["en"] == qe["text"] for p in pairs):
                continue
            for ch in chapters(qe):
                en_same = [x for x in e if ch in chapters(x)]
                fr_same = [i for i, x in enumerate(f) if ch in chapters(x) and i not in used]
                if len(en_same) == 1 and len(fr_same) == 1:
                    used.add(fr_same[0])
                    pairs.append({"en": qe["text"], "fr": f[fr_same[0]]["text"], "ref": (ch, 0), "match": "chapter"})
                    break
        result[req] = {"pairs": pairs, "en_count": len(e), "fr_count": len(f)}
    json.dump(result, open(os.path.join(HERE, ".cache/naruto_quotes.json"), "w"), ensure_ascii=False, indent=1)
    have = sum(1 for v in result.values() if v["pairs"])
    print(f"{have}/{len(result)} characters with at least one EN/FR pair")


if __name__ == "__main__":
    main()
