"""Fetch Tower of God wiki (EN + FR) data for the characters worth a puzzle.

Candidates are the wiki's "Characters" category, ranked by article length (a
fair stand-in for how much of the story a character carries), plus a few fan
favourites with short articles. Writes `.cache/tog_raw.json`.
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import wiki  # noqa: E402
from op_fetch import infobox  # noqa: E402

wiki.WIKIS["tog-en"] = "https://towerofgod.fandom.com/api.php"
wiki.WIKIS["tog-fr"] = "https://towerofgod.fandom.com/fr/api.php"

HERE = os.path.dirname(os.path.abspath(__file__))
TOP = 260

# Variants and stand-ins that are not a character of their own.
SKIP = re.compile(r"\(Data\)|\(Original\)|/|^Unnamed|^List of|Twin$")

# Short articles, big roles.
ALWAYS = [
    "Twenty-Fifth Baam", "Khun Aguero Agnis", "Rak Wraithraiser", "Rachel", "Androssi Zahard", "Anak Zahard",
    "Shibisu", "Hatsu", "Ha Yuri Zahard", "Hwa Ryun", "Ja Wangnan", "Yeon Yihwa", "Yeon Yirang", "Urek Mazino",
    "Evankhell", "Lero-Ro", "Headon", "Yu Han Sung", "Khun Eduan", "Khun Maschenny Zahard", "Zahard",
    "Phonsekal Laure", "Khun Ran", "Karaka", "Kallavan", "Ha Jinsung", "Hoaqin", "Prince", "Novick", "Boro",
    "Hell Joe", "Yeo Miseng", "Yeo Goseng", "Ha Cheonhee", "Garam Zahard", "Kang Horyang", "Sachi Faker",
    "Daniel Hatchid", "Beta", "Arie Hon", "Phantaminum", "Enryu", "Ho", "Quant Blitz", "Serena Rinnen",
    "Lo Po Bia Ren", "Po Bidau Gustang", "Arlen Grace", "Mule Love", "Blarode Chang", "Michael", "Ship Leesoo",
    "Hockney", "Aka Williams", "Varagarv", "Rachel's Mother",
]


def main():
    members = wiki.category_members("tog-en", "Characters")
    info = wiki.pages("tog-en", members, props="info")
    ranked = sorted((t for t in members if not SKIP.search(t)), key=lambda t: -info[t].get("length", 0))
    titles = list(dict.fromkeys(ALWAYS + ranked[:TOP]))

    pages = wiki.pages("tog-en", titles, props="categories|langlinks|info|pageimages")
    out = {}
    for t in titles:
        p = pages[t]
        if p.get("missing"):
            print("MISSING", t, file=sys.stderr)
            continue
        title = p["title"]
        if title in out:
            continue
        ib, imgs = infobox("tog-en", title)
        fr_title = wiki.langlink(p)
        fr_ib = infobox("tog-fr", fr_title)[0] if fr_title else {}
        out[title] = {
            "title": title,
            "length": p.get("length", 0),
            "cats": wiki.categories(p),
            "ib": ib,
            "imgs": imgs,
            "pageimage": (p.get("original") or {}).get("source"),
            "fr_title": fr_title,
            "fr_ib": fr_ib,
        }
        print(f"{title:<32} {len(ib):>2} fields  FR {fr_title}", file=sys.stderr)
    json.dump(out, open(os.path.join(HERE, ".cache/tog_raw.json"), "w"), ensure_ascii=False, indent=1)
    print(len(out), "characters", file=sys.stderr)


if __name__ == "__main__":
    main()
