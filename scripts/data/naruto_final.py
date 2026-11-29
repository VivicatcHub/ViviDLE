"""Assemble the verified Naruto characters.json (+ images)."""
import json
import os
import sys
import unicodedata

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import images  # noqa: E402
from naruto_build import EASY, EXTRA_ALIASES  # noqa: E402
from naruto_fetch import TITLE_FIX  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(os.path.dirname(__file__), "..", "..", "public", "data", "naruto", "characters.json")
CUR = json.load(open(os.path.join(HERE, "../../public/data/naruto/characters.json")))
BUILT = json.load(open(os.path.join(HERE, ".cache/naruto_built.json")))
QUOTES = json.load(open(os.path.join(HERE, ".cache/naruto_quotes_picked.json")))
SIG = json.load(open(os.path.join(HERE, ".cache/naruto_sigjutsu.json")))
PORTRAITS = json.load(open(os.path.join(HERE, ".cache/naruto_portraits.json")))
THUMBS = json.load(open(os.path.join(HERE, ".cache/naruto_thumbs.json")))

# Era rule: the Naruto manga up to chapter 700, nothing from Boruto.
STATUS_FIX = {"Naruto Uzumaki": "Alive", "Sasuke Uchiha": "Alive", "Hinata Hyūga": "Alive", "Ōnoki": "Alive"}
GENDER_FIX = {"Orochimaru": "Male"}
AFF_DROP = {"Temari": {"Konoha"}, "Karui": {"Konoha"}}
KG_DROP = {"Moegi Kazamatsuri": {"Wood Release"}}

QUOTE_FIX = {
    "Sasuke Uchiha": None,  # filled from the chapter 229 pair below
    "Rasa": "drop",
    "Black Zetsu": ("That's not true either! My will is… Kaguya's!",
                    "Ce n'est pas si vrai que ça… Ma volonté vient de… Kaguya."),
}

KAGE = ("Hokage", "Kazekage", "Mizukage", "Raikage", "Tsuchikage")


def norm(s):
    s = unicodedata.normalize("NFD", s)
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    return " ".join("".join(ch if ch.isalnum() else " " for ch in s.lower()).split())


def pick_occupation(current, occs):
    if not occs:
        return current
    if current and any(norm(current) == norm(o) for o in occs):
        return current
    for o in occs:
        if any(o == k or o.startswith(k) for k in KAGE):
            return o
    return occs[0]


def quote_for(req):
    fix = QUOTE_FIX.get(req, "none")
    if fix == "drop":
        return None
    if isinstance(fix, tuple):
        return {"en": fix[0], "fr": fix[1]}
    if req == "Sasuke Uchiha":
        q = json.load(open(os.path.join(HERE, ".cache/naruto_quotes.json")))[req]["pairs"]
        for p in q:
            if list(p["ref"]) == [229, 9]:
                return {"en": p["en"], "fr": p["fr"]}
    q = QUOTES.get(req)
    if not q:
        return None
    en = q["en"].rstrip('".').rstrip() if q["en"].endswith('".') else q["en"]
    if en.endswith('!"'):
        en = en[:-1]
    return {"en": en, "fr": q["fr"]}


def main():
    fr_values = {}
    out = []
    by_req = {}
    for c in CUR:
        by_req[TITLE_FIX.get(c["name"], c["name"])] = c
    order = list(by_req.keys()) + [k for k in BUILT if k not in by_req]
    next_id = max(c["id"] for c in CUR) + 1
    report = []
    for req in order:
        w = BUILT[req]
        old = by_req.get(req)
        name = w["name"]
        c = {"id": old["id"] if old else next_id}
        if not old:
            next_id += 1
        c["difficulty"] = 1 if req in EASY else 2
        c["name"] = name
        aliases = []
        if w["fr_name"] and norm(w["fr_name"]) != norm(name):
            aliases.append(w["fr_name"])
        for a in EXTRA_ALIASES.get(req, []):
            if a not in aliases and norm(a) != norm(name):
                aliases.append(a)
        if old and old["name"] != name and norm(old["name"]) != norm(name):
            aliases.append(old["name"])
        if aliases:
            c["aliases"] = aliases
        if w["fr_name"] and w["fr_name"] != name:
            fr_values[name] = w["fr_name"]

        c["gender"] = GENDER_FIX.get(req, w["gender"])
        c["affiliations"] = [a for a in w["affiliations"] if a not in AFF_DROP.get(req, set())]
        kgs = [k for k in w["kekkei-genkais"] if k not in KG_DROP.get(req, set())]
        c["kekkei-genkais"] = kgs
        from naruto_build import KG_TYPE
        types = []
        for k in kgs:
            t = KG_TYPE.get(k)
            if t and t not in types:
                types.append(t)
        c["kekkei-genkais-type"] = types
        if w["ninja-rank"]:
            c["ninja-rank"] = w["ninja-rank"]
        if w["age"] is not None:
            c["age"] = w["age"]
        if w["debut"] is not None:
            c["debut"] = w["debut"]
        c["classifications"] = w["classifications"]
        c["nature-types"] = w["nature-types"]
        if old and "nature-types-hard" in old:
            c["nature-types-hard"] = old["nature-types-hard"]
        c["status"] = STATUS_FIX.get(req, w["status"])
        occ = pick_occupation(old.get("occupation") if old else None, w["occupations"])
        if occ:
            c["occupation"] = {"Akatsuki spy": "Akatsuki Spy"}.get(occ, occ)
        if old and "alias" in old:
            c["alias"] = old["alias"]
        c["jutsus-types"] = w["jutsus-types"]
        if old and "jutsus-types-hard" in old:
            c["jutsus-types-hard"] = old["jutsus-types-hard"]
        c["debut-arc"] = w["debut-arc"]
        if w["species"]:
            c["species"] = w["species"]

        # Official MediaWiki thumbnails, hot-linked like the hand-picked ones were
        # (the Fandom CDN refuses scripted downloads).
        c["image"] = PORTRAITS[req]["thumb"]

        sig_src = old.get("signature-jutsu") if old and old.get("signature-jutsu") else None
        if sig_src:
            c["signature-jutsu"] = sig_src
        elif req in SIG:
            c["signature-jutsu"] = THUMBS[SIG[req]["jutsu"]]

        if old and old.get("quote"):
            q = old["quote"]
            c["quote"] = q if isinstance(q, list) else [q]
        else:
            q = quote_for(req)
            if q:
                c["quote"] = [q["en"]]
                fr_values[q["en"]] = q["fr"]

        # report what changed against the previous file
        if old:
            for k in ("gender", "affiliations", "kekkei-genkais", "kekkei-genkais-type", "ninja-rank", "age",
                      "debut", "classifications", "nature-types", "status", "jutsus-types", "debut-arc",
                      "species", "occupation", "name", "difficulty"):
                a, b = old.get(k), c.get(k)
                if k == "kekkei-genkais-type" and a:
                    a = [x.replace("Dôjutsu", "Dōjutsu") for x in a]
                if isinstance(a, list):
                    a = sorted(x if isinstance(x, str) else x.get("name", "") for x in a)
                if isinstance(b, list):
                    b = sorted(b)
                if (a or None) != (b or None):
                    report.append((old["name"], k, old.get(k), c.get(k)))
        out.append(c)
        print(c["id"], name, "img" if c.get("image") else "", "jutsu" if c.get("signature-jutsu") else "",
              "quote" if c.get("quote") else "", file=sys.stderr)

    with open(DATA, "w") as f:
        f.write("[\n")
        f.write(",\n".join("  " + json.dumps(c, ensure_ascii=False) for c in out))
        f.write("\n]\n")
    json.dump(fr_values, open(os.path.join(HERE, ".cache/naruto_fr_values.json"), "w"), ensure_ascii=False, indent=1)
    json.dump(report, open(os.path.join(HERE, ".cache/naruto_report.json"), "w"), ensure_ascii=False, indent=1)
    print(len(out), "characters written;", len(report), "field changes on existing ones")


if __name__ == "__main__":
    main()
