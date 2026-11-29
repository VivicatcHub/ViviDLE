"""Normalise raw One Piece wiki data into the game's schema + diff report."""
import html
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import wiki  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = json.load(open(os.path.join(HERE, ".cache/op_raw.json")))
CURRENT = {c["name"]: c for c in json.load(open(os.path.join(HERE, "../../public/data/onepiece/characters.json")))}

SAGAS = [(1, 100, "East Blue"), (101, 217, "Alabasta"), (218, 302, "Sky Island"), (303, 441, "Water 7"),
         (442, 489, "Thriller Bark"), (490, 597, "Summit War"), (598, 653, "Fish-Man Island"),
         (654, 801, "Dressrosa"), (802, 908, "Whole Cake Island"), (909, 1057, "Wano Country"),
         (1058, 9999, "Final Saga")]

# Names the game keeps (VIZ/common spelling) where the wiki title moved on
NAME = {"Kaidou": "Kaido", "Polo Marco": "Marco", "Kouzuki Oden": "Kozuki Oden", "Izou": "Izo",
        "Nerona Imu": "Imu", "Krieg": "Don Krieg", "Kouzuki Momonosuke": "Kozuki Momonosuke",
        "Kouzuki Hiyori": "Kozuki Hiyori", "Kouzuki Toki": "Kozuki Toki", "Kurozumi Tama": "Tama",
        "Crocodile": "Sir Crocodile", "Shimotsuki Kuina": "Kuina"}

# Main group shown in the "crew" column, when the first listed affiliation is not it
CREW = {
    "Rob Lucci": "Cipher Pol", "Kaku": "Cipher Pol", "Kalifa": "Cipher Pol", "Spandam": "Cipher Pol",
    "Jabra": "Cipher Pol", "Kozuki Oden": "Kozuki Family", "Izo": "Whitebeard Pirates",
    "Enel": "God's Army", "Nefertari Vivi": "Alabasta Kingdom", "Nefertari Cobra": "Alabasta Kingdom",
    "Pell": "Alabasta Kingdom", "Shirahoshi": "Ryugu Kingdom", "Neptune": "Ryugu Kingdom",
    "Otohime": "Ryugu Kingdom", "Bartholomew Kuma": "Revolutionary Army", "Jaygarcia Saturn": "World Government",
    "Imu": "World Government", "Vegapunk": "World Government", "Yamato": "Beasts Pirates",
    "Ulti": "Beasts Pirates", "Page One": "Beasts Pirates", "Charlotte Katakuri": "Big Mom Pirates",
    "Charlotte Smoothie": "Big Mom Pirates", "Charlotte Cracker": "Big Mom Pirates",
    "Charlotte Perospero": "Big Mom Pirates", "Charlotte Pudding": "Big Mom Pirates",
    "X Drake": "Marines", "Koby": "Marines", "Helmeppo": "Marines", "Morgan": "Marines",
    "Monkey D. Garp": "Marines", "Sengoku": "Marines", "Smoker": "Marines", "Tashigi": "Marines",
    "Hina": "Marines", "Kozuki Momonosuke": "Kozuki Family", "Kozuki Hiyori": "Kozuki Family",
    "Kozuki Toki": "Kozuki Family", "Kin'emon": "Kozuki Family", "Kikunojo": "Kozuki Family",
    "Kawamatsu": "Kozuki Family", "Denjiro": "Kozuki Family", "Raizo": "Kozuki Family",
    "Inuarashi": "Kozuki Family", "Nekomamushi": "Kozuki Family", "Kurozumi Kanjuro": "Kurozumi Family",
    "Kurozumi Orochi": "Kurozumi Family", "Shinobu": "Kozuki Family", "Tama": "Wano Country",
    "Vinsmoke Judge": "Germa 66", "Vinsmoke Reiju": "Germa 66", "Vinsmoke Ichiji": "Germa 66",
    "Vinsmoke Niji": "Germa 66", "Vinsmoke Yonji": "Germa 66",
    "Pedro": "Mokomo Dukedom", "Carrot": "Mokomo Dukedom",
    "Gecko Moria": "Thriller Bark Pirates", "Perona": "Thriller Bark Pirates", "Absalom": "Thriller Bark Pirates",
    "Silvers Rayleigh": "Roger Pirates", "Scopper Gaban": "Roger Pirates", "Crocus": "Roger Pirates",
    "Shakuyaku": "Rocks Pirates", "Rocks D. Xebec": "Rocks Pirates",
    "Laboon": "Rumbar Pirates", "Hiriluk": "Drum Kingdom", "Kureha": "Drum Kingdom", "Wapol": "Drum Kingdom",
    "Gan Fall": "Skypiea", "Wyper": "Shandia", "Montblanc Noland": "Lvneel Kingdom",
    "Montblanc Cricket": "Saruyama Alliance", "Bellamy": "Donquixote Pirates",
    "Iceburg": "Galley-La Company", "Paulie": "Galley-La Company",
    "Magellan": "Impel Down", "Emporio Ivankov": "Revolutionary Army", "Inazuma": "Revolutionary Army",
    "Koala": "Revolutionary Army", "Belo Betty": "Revolutionary Army",
    "Fisher Tiger": "Sun Pirates", "Hody Jones": "New Fish-Man Pirates", "Camie": "Mermaid Cafe",
    "Hatchan": "Arlong Pirates", "Nojiko": "Cocoyasi Village", "Bell-mère": "Marines",
    "Kaya": "Syrup Village", "Makino": "Foosha Village", "Curly Dadan": "Dadan Family",
    "Kuina": "Isshin Dojo", "Zeff": "Baratie", "Gin": "Krieg Pirates", "Kuro": "Black Cat Pirates",
    "Don Krieg": "Krieg Pirates", "Alvida": "Cross Guild",
    "Bentham": "Baroque Works", "Daz Bonez": "Cross Guild", "Galdino": "Cross Guild",
    "Caesar Clown": "MADS", "Monet": "Donquixote Pirates", "Donquixote Rosinante": "Marines",
    "Trebol": "Donquixote Pirates", "Sugar": "Donquixote Pirates", "Bartolomeo": "Barto Club",
    "Cavendish": "Beautiful Pirates", "Rebecca": "Riku Family", "Kyros": "Riku Family", "Viola": "Riku Family",
    "Pekoms": "Big Mom Pirates", "Dorry": "Giant Warrior Pirates", "Brogy": "Giant Warrior Pirates",
    "Foxy": "Foxy Pirates", "Tsuru": "Marines", "Issho": "Marines", "Aramaki": "Marines",
}

GENERIC = {"Four Emperors", "Clan of D.", "Straw Hat Grand Fleet", "Seven Warlords of the Sea",
           "Worst Generation", "Super Rookies", "Ninja-Pirate-Mink-Samurai Alliance", "Charlotte Family",
           "World Nobles", "Five Elders", "Underworld", "Impel Down"}

HAIR = {}  # filled from op_curated.py


def raw_infobox(title, wiki_id="onepiece-en"):
    d = wiki.parse(wiki_id, title, prop="properties")
    raw = d["parse"]["properties"].get("infoboxes")
    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError:
        parsed = json.loads(re.sub(r'\\(?!["\\/bfnrtu])', r"\\\\", raw))
    out = {}

    def walk(n):
        if isinstance(n, dict):
            if n.get("type") == "data" and isinstance(n.get("data"), dict):
                src = n["data"].get("source")
                if src and src not in out:
                    out[src] = n["data"].get("value") or ""
            for x in n.values():
                walk(x)
        elif isinstance(n, list):
            for x in n:
                walk(x)

    walk(parsed)
    return out


def plain(v):
    v = re.sub(r"<sup[^>]*>.*?</sup>", "", v or "", flags=re.S)
    v = re.sub(r"<br\s*/?>", "\n", v)
    v = re.sub(r"<[^>]+>", "", v)
    return html.unescape(v).replace("\xa0", " ").strip()


def bounty(raw_html):
    if not raw_html:
        return None
    segs = re.split(r"<br\s*/?>|</p>|<p>", raw_html)
    live, struck = [], []
    for seg in segs:
        txt = plain(seg)
        if not txt or "★" in txt or "At least" in txt or txt.startswith("("):
            continue
        m = re.search(r"\d{1,3}(?:[,.]\d{3})+|\d+", txt)
        if not m:
            continue
        n = int(re.sub(r"[,.]", "", m.group()))
        (struck if "<s>" in seg else live).append(n)
    n = live[0] if live else (struck[0] if struck else None)
    if n is None:
        return None
    m = n / 1_000_000
    return int(m) if m == int(m) else round(m, 4)


def first_chapter(first):
    entries = [e for e in re.split(r"[\n/]|;\s*(?=Chapter)", first or "") if "Chapter" in e]
    if not entries:
        return None
    pick = entries[0]
    if re.search(r"silhouette|shadowed", pick) and len(entries) > 1:
        pick = entries[1]
    m = re.search(r"Chapter (\d+)", pick)
    return int(m.group(1)) if m else None


def fr_first_chapter(first):
    m = re.search(r"Chapitre (\d+)", first or "")
    return int(m.group(1)) if m else None


def saga(ch):
    if ch is None:
        return None
    for a, b, s in SAGAS:
        if a <= ch <= b:
            return s
    return None


def age(ib):
    for key in ("age", "age2"):
        txt = plain(ib.get(key, ""))
        if not txt or "Over" in txt:
            continue
        best = None
        for part in re.split(r"[\n/;]", txt):
            if re.search(r"estimated|appearance|first death|apparent", part):
                continue
            nums = re.findall(r"\d+", part)
            if nums:
                best = int(nums[-1])
        if best is not None:
            return best
    return None


def origin(ib):
    o = plain(ib.get("origin", "")).split("(")[0].strip()
    o = {"Sky Island": "Sky Islands", "New World": "Grand Line", "Paradise": "Grand Line"}.get(o, o)
    return o or "—"


def fruit(ib):
    t = plain(ib.get("dftype", ""))
    if not t:
        return "None"
    for k in ("Zoan", "Logia", "Paramecia"):
        if k in t.split("\n")[0]:
            return "Zoan" if "Zoan" in t else k
    if "Zoan" in t:
        return "Zoan"
    return t.split("\n")[0]


def crew(name, ib):
    if name in CREW:
        return CREW[name]
    entries = [e.strip() for e in re.split(r"[;\n]", plain(ib.get("affiliation", ""))) if e.strip()]
    clean = []
    for e in entries:
        base = re.sub(r"\s*\(.*?\)", "", e).strip()
        former = re.search(r"\((?:[^)]*)(former|disbanded|defected|resigned|retired)", e)
        clean.append((base, bool(former)))
    for base, former in clean:
        if not former and base not in GENERIC:
            return base
    for base, former in clean:
        if base not in GENERIC:
            return base
    return clean[0][0] if clean else None


def epithet(ib, name_tokens):
    e = plain(ib.get("epithet", ""))
    if not e:
        return None
    first = e.split("\n")[0]
    first = re.split(r"\s*\(", first)[0]
    first = first.strip(' ;"“”')
    words = [w for w in first.replace('"', "").split() if w.strip(",").lower() not in name_tokens]
    out = " ".join(words).strip(" ,")
    return out or None


def fr_epithet(fr_ib):
    e = plain(fr_ib.get("épithète", ""))
    if not e:
        return None
    first = re.split(r"\s*\(|;|\n", e)[0]
    return first.strip(' ;"“”«»') or None


def fr_name(fr_ib):
    n = plain(fr_ib.get("nomf", ""))
    n = re.sub(r"\[\d+\]", "", n).split("\n")[0].strip()
    return n or None


def haki(cats):
    out = []
    if "Observation Haki Users" in cats:
        out.append("Observation")
    if "Armament Haki Users" in cats:
        out.append("Armament")
    if "Supreme King Haki Users" in cats:
        out.append("Conqueror's")
    return out


def gender(cats):
    if "Male Characters" in cats:
        return "Male"
    if "Female Characters" in cats:
        return "Female"
    return None


def build():
    built = {}
    for req, v in RAW.items():
        title = v["title"]
        name = NAME.get(title, req if req in CURRENT else title)
        ib = raw_infobox(title)
        tokens = {t.lower().strip(".") for t in re.split(r"[\s.]+", name + " " + title) if len(t) > 1}
        tokens |= {"d", "the"} & set()
        ch = first_chapter(plain(ib.get("first", "")))
        built[req] = {
            "name": name,
            "wiki_title": title,
            "gender": gender(v["cats"]),
            "crew": crew(name, ib),
            "origin": origin(ib),
            "fruitType": fruit(ib),
            "haki": haki(v["cats"]),
            "debut_chapter": ch,
            "fr_debut_chapter": fr_first_chapter(plain(v["fr_ib"].get("première", ""))),
            "debutSaga": saga(ch),
            "bounty": bounty(ib.get("bounty")),
            "age": age(ib),
            "title": epithet(ib, tokens),
            "fr_title": fr_epithet(v["fr_ib"]),
            "fr_name": fr_name(v["fr_ib"]),
            "fr_page": v["fr_title"],
            "status": plain(ib.get("status", "")).split("\n")[0] or None,
            "images": v["imgs"],
        }
    json.dump(built, open(os.path.join(HERE, ".cache/op_built.json"), "w"), ensure_ascii=False, indent=1)
    return built


if __name__ == "__main__":
    b = build()
    fields = ["gender", "crew", "origin", "fruitType", "haki", "debutSaga", "bounty", "age"]
    n = 0
    for req, w in b.items():
        cur = CURRENT.get(req)
        if not cur:
            continue
        diffs = []
        for f in fields:
            a, c = cur.get(f), w.get(f)
            if isinstance(a, list):
                a, c = sorted(a), sorted(c or [])
            if (a if a not in ("", None) else None) != (c if c not in ("", None) else None):
                diffs.append(f"{f}: {cur.get(f)} -> {w.get(f)}")
        diffs.append(f"title: {cur.get('title')!r} | wiki EN {w['title']!r} | FR {w['fr_title']!r}")
        n += len(diffs) - 1
        print("##", req, "\n   " + "\n   ".join(diffs))
    print("field changes:", n)
