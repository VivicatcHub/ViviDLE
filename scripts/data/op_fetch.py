"""Fetch One Piece wiki (EN + FR) data for every character we track."""
import html
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import wiki  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
CURRENT = json.load(open(os.path.join(HERE, "../../public/data/onepiece/characters.json")))

NEW = [
    # Red Hair / Blackbeard / Big Mom / Beasts / Whitebeard
    "Benn Beckman", "Lucky Roux",
    "Jesus Burgess", "Shiryu", "Van Augur", "Laffitte",
    "Charlotte Smoothie", "Charlotte Cracker", "Charlotte Perospero", "Charlotte Pudding",
    "Queen", "Jack", "Yamato", "Ulti", "Page One", "Black Maria", "Who's-Who",
    "Jozu", "Vista", "Thatch", "Izo",
    # Worst Generation / Heart Pirates
    "Basil Hawkins", "X Drake", "Scratchmen Apoo", "Capone Bege", "Urouge", "Bepo",
    # Marines / Cipher Pol / Government
    "Issho", "Aramaki", "Helmeppo", "Tsuru", "Hina", "Morgan",
    "Kaku", "Kalifa", "Spandam", "Jabra",
    "Vegapunk", "Jaygarcia Saturn", "Imu",
    # Revolutionaries / Roger Pirates
    "Emporio Ivankov", "Koala", "Inazuma", "Belo Betty",
    "Scopper Gaban", "Crocus",
    # East Blue
    "Kuro", "Don Krieg", "Alvida", "Zeff", "Gin", "Hatchan", "Nojiko", "Bell-mère", "Kaya",
    "Makino", "Curly Dadan", "Shimotsuki Kuina",
    # Alabasta / Drum
    "Nefertari Cobra", "Bentham", "Daz Bonez", "Galdino", "Wapol", "Kureha", "Hiriluk", "Laboon", "Pell",
    # Sky Island
    "Gan Fall", "Wiper", "Bellamy", "Montblanc Cricket", "Montblanc Noland",
    # Water 7 / Thriller Bark / Summit War
    "Iceburg", "Paulie", "Foxy", "Absalom", "Magellan", "Shakuyaku",
    # Fish-Man Island
    "Neptune", "Hody Jones", "Fisher Tiger", "Otohime", "Camie",
    # Punk Hazard / Dressrosa
    "Caesar Clown", "Monet", "Donquixote Rosinante", "Trebol", "Sugar", "Bartolomeo", "Cavendish",
    "Rebecca", "Kyros", "Viola",
    # Zou / Whole Cake Island
    "Inuarashi", "Nekomamushi", "Pedro", "Carrot",
    "Pekoms", "Vinsmoke Judge", "Vinsmoke Reiju", "Vinsmoke Ichiji", "Vinsmoke Niji", "Vinsmoke Yonji",
    # Wano
    "Kozuki Momonosuke", "Kozuki Hiyori", "Kin'emon", "Kikunojo", "Kawamatsu", "Denjiro", "Raizo",
    "Kurozumi Kanjuro", "Kurozumi Orochi", "Kozuki Toki", "Shinobu", "Tama",
    # Final saga / history
    "Dorry", "Brogy", "Rocks D. Xebec",
]


def text(v):
    v = re.sub(r"<sup[^>]*>.*?</sup>", "", v or "", flags=re.S)
    v = re.sub(r"<br\s*/?>", "\n", v)
    v = re.sub(r"<s>.*?</s>", "", v, flags=re.S)  # struck-through = old values
    v = re.sub(r"<[^>]+>", "", v)
    return html.unescape(v).replace("\xa0", " ").strip()


def infobox(wiki_id, title):
    d = wiki.parse(wiki_id, title, prop="properties")
    if "parse" not in d:
        return {}, []
    raw = d["parse"].get("properties", {}).get("infoboxes")
    if not raw:
        return {}, []
    data, imgs = {}, []

    def walk(n):
        if isinstance(n, dict):
            if n.get("type") == "data" and isinstance(n.get("data"), dict):
                src = n["data"].get("source")
                if src and src not in data:
                    data[src] = text(n["data"].get("value"))
            if n.get("type") == "image" and isinstance(n.get("data"), list):
                for im in n["data"]:
                    imgs.append({"name": im.get("name"), "caption": im.get("caption"), "url": im.get("url")})
            for x in n.values():
                walk(x)
        elif isinstance(n, list):
            for x in n:
                walk(x)

    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError:
        parsed = json.loads(re.sub(r'\\(?!["\\/bfnrtu])', r'\\\\', raw))
    walk(parsed)
    return data, imgs


def main():
    titles = [c["name"] for c in CURRENT] + NEW
    titles = list(dict.fromkeys(titles))
    pages = wiki.pages("onepiece-en", titles, props="categories|langlinks|info")
    out = {}
    for t in titles:
        p = pages[t]
        if p.get("missing"):
            print("MISSING", t, file=sys.stderr)
            continue
        title = p["title"]
        ib, imgs = infobox("onepiece-en", title)
        fr_title = wiki.langlink(p)
        fr_ib, fr_imgs = infobox("onepiece-fr", fr_title) if fr_title else ({}, [])
        fr_cats = []
        if fr_title:
            fp = wiki.pages("onepiece-fr", [fr_title], props="categories")[fr_title]
            fr_cats = wiki.categories(fp)
        out[t] = {"title": title, "cats": wiki.categories(p), "ib": ib, "imgs": imgs,
                  "fr_title": fr_title, "fr_ib": fr_ib, "fr_cats": fr_cats}
        print(t, "->", title, len(ib), "fields; FR", fr_title, len(fr_ib), file=sys.stderr)
    json.dump(out, open(os.path.join(HERE, ".cache/op_raw.json"), "w"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
