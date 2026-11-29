"""Fetch raw Narutopedia (EN + FR) data for every Naruto character we track."""
import json
import sys
import re
import sys

import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mwparserfromhell as mwp

import wiki

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/data/naruto/characters.json")
OUT = sys.argv[1] if len(sys.argv) > 1 else None

# Wiki titles for current names that do not resolve on their own
TITLE_FIX = {
    "Kaguya Otsutsuki": "Kaguya Ōtsutsuki",
    "Indra Otsutsuki": "Indra Ōtsutsuki",
    "Asura Otsutsuki": "Asura Ōtsutsuki",
    "Hagoromo Otsutsuki": "Hagoromo Ōtsutsuki",
    "Hinata Hyuga": "Hinata Hyūga",
    "Neji Hyuga": "Neji Hyūga",
    "Hiashi Hyuga": "Hiashi Hyūga",
    "Gyuki": "Gyūki",
    "Jugo": "Jūgo",
    "Onoki": "Ōnoki",
    "Chojuro": "Chōjūrō",
    "Choji Akimichi": "Chōji Akimichi",
    "Choza Akimichi": "Chōza Akimichi",
    "Danzo Shimura": "Danzō Shimura",
    "Hayate Gekko": "Hayate Gekkō",
    "Suigetsu Hozuki": "Suigetsu Hōzuki",
    "Gengetsu Hozuki": "Gengetsu Hōzuki",
    "Kurenai Yuhi": "Kurenai Yūhi",
    "Hanzo": "Hanzō",
    "Kankuro": "Kankurō",
}

NEW = [
    # Konoha
    "Anko Mitarashi", "Ibiki Morino", "Kotetsu Hagane", "Izumo Kamizuki", "Hanabi Hyūga",
    "Hizashi Hyūga", "Tsume Inuzuka", "Shibi Aburame", "Mizuki", "Ayame", "Udon", "Moegi",
    "Dan Katō", "Nawaki", "Torune Aburame", "Fū Yamanaka", "Yūgao Uzuki", "Raidō Namiashi",
    "Aoba Yamashiro", "Tonton", "Kagami Uchiha", "Hiruzen Sarutobi",
    # Land of Waves
    "Tazuna", "Inari", "Gatō",
    # Sound
    "Kidōmaru", "Jirōbō", "Sakon and Ukon", "Dosu Kinuta", "Zaku Abumi", "Kin Tsuchi",
    # Suna
    "Yashamaru", "Rasa", "Ebizō", "Third Kazekage", "Pakura",
    # Tailed beasts and jinchūriki
    "Shukaku", "Matatabi", "Isobu", "Son Gokū", "Kokuō", "Saiken", "Chōmei",
    "Rōshi", "Han", "Fū",
    # Ōtsutsuki / Zetsu
    "White Zetsu", "Hamura Ōtsutsuki",
    # Kumo
    "Kinkaku", "Ginkaku", "C", "A (Third Raikage)", "Atsui", "Motoi",
    # Kiri
    "Mangetsu Hōzuki", "Kushimaru Kuriarare", "Jinin Akebino", "Jinpachi Munashi",
    "Ameyuri Ringo", "Fuguki Suikazan", "Raiga Kurosuki",
    # Iwa
    "Kurotsuchi", "Akatsuchi", "Kitsuchi",
    # Summons
    "Manda", "Enma", "Aoda", "Gamaken",
    # Misc
    "Hashirama Senju",
]


def clean(text):
    """Strip refs, templates and links from an infobox value."""
    text = re.sub(r"<ref[^>/]*/>", "", text)
    text = re.sub(r"<ref[^>]*>.*?</ref>", "", text, flags=re.S)
    text = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    code = mwp.parse(text)
    for t in code.filter_templates(recursive=False):
        name = str(t.name).strip().lower()
        if name == "translation" and t.has(1):
            code.replace(t, str(t.get(1).value))
        else:
            try:
                code.remove(t)
            except ValueError:
                pass
    out = code.strip_code(normalize=True, collapse=True)
    return out.strip()


def split_items(value):
    """'A~~note, B, C~x~y' -> [(A, note), (B, ''), (C, '')]"""
    items = []
    for raw in re.split(r",\s*(?![^\[]*\])", value):
        raw = raw.strip()
        if not raw:
            continue
        note = ""
        if "~~" in raw:
            raw, note = raw.split("~~", 1)
        raw = raw.split("~")[0].strip()
        raw = re.sub(r"^\[\[(?:[^|\]]*\|)?([^\]]*)\]\]$", r"\1", raw)
        items.append((clean(raw), note.strip()))
    return items


def infobox_fields(text):
    code = mwp.parse(text)
    for t in code.filter_templates():
        if str(t.name).strip().startswith("Infobox/Naruto/Character"):
            return {str(p.name).strip(): str(p.value).strip() for p in t.params}
    return {}


def main():
    current = json.load(open(DATA))
    names = [c["name"] for c in current]
    titles = [TITLE_FIX.get(n, n) for n in names] + [n for n in NEW]
    titles = list(dict.fromkeys(titles))

    main_pages = wiki.pages("naruto-en", titles, props="pageimages|langlinks|info")
    resolved = {t: p["title"] for t, p in main_pages.items() if not p.get("missing")}
    missing = [t for t, p in main_pages.items() if p.get("missing")]
    print("missing", missing, file=sys.stderr)

    ib_titles = ["Infobox:" + v for v in resolved.values()]
    ib = wiki.pages("naruto-en", ib_titles, props="revisions")

    fr_titles = [wiki.langlink(main_pages[t]) for t in resolved]
    fr_pages = wiki.pages("naruto-fr", [t for t in fr_titles if t], props="revisions|pageimages")

    out = {}
    for req, title in resolved.items():
        page = main_pages[req]
        fields = infobox_fields(wiki.wikitext(ib["Infobox:" + title]))
        # jutsu through SMW
        jutsu = {}
        off = 0
        while True:
            q = f"[[User tech::{title}]]|?Jutsu classification|?Jutsu type|limit=500|offset={off}"
            d = wiki._get("naruto-en", {"action": "ask", "query": q})
            res = d["query"]["results"] or {}
            for name, v in res.items():
                jutsu[name] = {
                    "classification": [x["fulltext"] for x in v["printouts"]["Jutsu classification"]],
                    "type": [x["fulltext"] for x in v["printouts"]["Jutsu type"]],
                }
            if "query-continue-offset" in d:
                off = d["query-continue-offset"]
            else:
                break
        fr_title = wiki.langlink(page)
        fr = fr_pages.get(fr_title) if fr_title else None
        out[req] = {
            "title": title,
            "fields": fields,
            "jutsu": jutsu,
            "image": (page.get("original") or {}).get("source"),
            "pageimage": page.get("pageimage"),
            "fr_title": fr["title"] if fr and not fr.get("missing") else fr_title,
            "fr_image": ((fr or {}).get("original") or {}).get("source"),
            "fr_wikitext": wiki.wikitext(fr) if fr else "",
        }
        print(req, "->", title, len(fields), "fields", len(jutsu), "jutsu", file=sys.stderr)
    json.dump({"names": names, "titles": titles, "resolved": resolved, "data": out},
              open(OUT, "w"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
