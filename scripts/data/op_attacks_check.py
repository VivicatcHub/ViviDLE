"""Check every signature attack (EN name + FR romaji) against the character's wiki pages."""
import json
import os
import re
import sys
import unicodedata

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import wiki  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = json.load(open(os.path.join(HERE, ".cache/op_raw.json")))

# name: (EN as stored, EN search key, FR value, FR search key)
ATTACKS = {
    "Monkey D. Luffy": ("Gum-Gum Red Roc", "Red Roc", "Gomu Gomu no Red Roc", "Red Roc"),
    "Roronoa Zoro": ("Three-Sword Style: Onigiri", "Onigiri", "Santôryû : Oni Giri", "Oni Giri"),
    "Nami": ("Thunderbolt Tempo", "Thunderbolt Tempo", "Thunderbolt Tempo", "Thunderbolt Tempo"),
    "Usopp": ("Special Attack: Green Star", "Green Star", "Hissatsu : Green Star", "Green Star"),
    "Sanji": ("Diable Jambe: Premier Hachis", "Premier Hachis", "Diable Jambe : Premier Hachis", "Premier Hachis"),
    "Tony Tony Chopper": ("Kung Fu Point", "Kung Fu Point", "Kung Fu Point", "Kung Fu Point"),
    "Nico Robin": ("Mil Fleurs: Gigantesco Mano", "Gigantesco Mano", "Mil Fleurs : Gigantesco Mano", "Gigantesco Mano"),
    "Franky": ("Coup de Vent", "Coup de Vent", "Coup de Vent", "Coup de Vent"),
    "Brook": ("Three Verse Humming: Arrow Notch Slash", "Arrow Notch", "Hanauta Sancho : Yahazu Giri", "Yahazu"),
    "Jinbe": ("Fish-Man Karate: Vagabond Drill", "Vagabond Drill", "Gyojin Karate : Buraiken", "Buraiken"),
    "Shanks": ("Divine Departure", "Divine Departure", "Kamusari", "Kamusari"),
    "Yasopp": ("Long-Range Shot", "Long-Range Shot", None, None),
    "Trafalgar D. Water Law": ("Gamma Knife", "Gamma Knife", "Gamma Knife", "Gamma Knife"),
    "Eustass Kid": ("Punk Gibson", "Punk Gibson", "Punk Gibson", "Punk Gibson"),
    "Killer": ("Hawk Rampage", "Hawk Rampage", None, None),
    "Marshall D. Teach": ("Black Vortex", "Black Vortex", "Kurouzu", "Kurouzu"),
    "Kuzan": ("Ice Age", "Ice Age", "Ice Age", "Ice Age"),
    "Charlotte Linlin": ("Ikoku Sovereignty", "Ikoku Sovereignty", "Ikoku Sovereignty", "Ikoku"),
    "Charlotte Katakuri": ("Buzz Cut Mochi", "Buzz Cut Mochi", "Zan Giri Mochi", "Zan Giri Mochi"),
    "Kaido": ("Thunder Bagua", "Thunder Bagua", "Raimei Hakke", "Raimei Hakke"),
    "King": ("Bunbu Rankyaku", "Bunbu Rankyaku", None, None),
    "Edward Newgate": ("Shima Yurashi", "Island Shaker", "Shima Yurashi", "Shima Yurashi"),
    "Portgas D. Ace": ("Fire Fist", "Fire Fist", "Hiken", "Hiken"),
    "Marco": ("Phoenix Brand", "Phoenix Brand", "Hôô In", "Hoo In"),
    "Boa Hancock": ("Perfume Femur", "Perfume Femur", "Perfume Femur", "Perfume Femur"),
    "Donquixote Doflamingo": ("Overheat", "Overheat", "Overheat", "Overheat"),
    "Dracule Mihawk": ("Black Blade: Kokuto Slash", "Kokuto Slash", None, None),
    "Buggy": ("Muggy Ball", "Muggy Ball", "Baggy Ball", "Baggy Ball"),
    "Sir Crocodile": ("Desert Spada", "Desert Spada", "Desert Spada", "Desert Spada"),
    "Monkey D. Garp": ("Fist of Love", "Fist of Love", "Ai no Tekken", "Ai no Tekken"),
    "Sakazuki": ("Great Eruption", "Great Eruption", "Dai Funka", "Dai Funka"),
    "Borsalino": ("Yasakani Sacred Jewel", "Yasakani", "Yasakani no Magatama", "Yasakani"),
    "Smoker": ("White Blow", "White Blow", "White Blow", "White Blow"),
    "Tashigi": ("Iai: Shishi Sonson", "Shishi Sonson", None, None),
    "Koby": ("Honesty Impact", "Honesty Impact", "Honesty Impact", "Honesty Impact"),
    "Sengoku": ("Golden Shockwave", "Golden Shockwave", None, None),
    "Rob Lucci": ("Six King Gun", "Six King Gun", "Rokuôgan", "Rokuogan"),
    "Monkey D. Dragon": ("Storm Summoning", "Storm Summoning", None, None),
    "Sabo": ("Dragon Claw Fist", "Dragon Claw Fist", "Ryûsôken", "Ryusoken"),
    "Bartholomew Kuma": ("Ursus Shock", "Ursus Shock", "Ursus Shock", "Ursus Shock"),
    "Gol D. Roger": ("Sword of the Pirate King", "Sword of the Pirate King", None, None),
    "Silvers Rayleigh": ("Dark King Slash", "Dark King Slash", None, None),
    "Kozuki Oden": ("Two-Sword Style: Paradise Totsuka", "Paradise Totsuka", "Nitôryû : Tôgen Totsuka", "Togen Totsuka"),
    "Gecko Moria": ("Shadow's Asgard", "Shadow's Asgard", "Shadow's Asgard", "Asgard"),
    "Perona": ("Negative Hollow", "Negative Hollow", "Negative Hollow", "Negative Hollow"),
    "Arlong": ("Shark on Darts", "Shark on Darts", "Shark on Darts", "Shark on Darts"),
    "Enel": ("El Thor", "El Thor", "El Thor", "El Thor"),
    "Nefertari Vivi": ("Peacock Slasher", "Peacock Slasher", "Peacock Slasher", "Peacock"),
    "Shirahoshi": ("Mermaid Princess's Call", "Mermaid Princess's Call", None, None),
    "Jewelry Bonney": ("Distorted Future", "Distorted Future", "Distorted Future", "Distorted Future"),
    # new characters
    "Queen": ("Black Coffee", "Black Coffee", "Black Coffee", "Black Coffee"),
    "Jozu": ("Brilliant Punk", "Brilliant Punk", "Brilliant Punk", "Brilliant Punk"),
    "Issho": ("Gravity Blade: Raging Tiger", "Raging Tiger", "Jûryoku Tô : Môko", "Moko"),
    "Emporio Ivankov": ("Death Wink", "Death Wink", "Death Wink", "Death Wink"),
    "Kuro": ("Out of the Bag", "Out of the Bag", "Shakushi", "Shakushi"),
    "Caesar Clown": ("Gastanet", "Gastanet", "Gastanet", "Gastanet"),
    "Bartolomeo": ("Barrier Crash", "Barrier Crash", "Barrier Crash", "Barrier Crash"),
    "Bentham": ("Swan Arabesque", "Swan Arabesque", "Swan Arabesque", "Swan Arabesque"),
    "Bellamy": ("Spring Hopper", "Spring Hopper", "Spring Hopper", "Spring Hopper"),
    "Galdino": ("Candle Champion", "Candle Champion", "Candle Champion", "Candle Champion"),
    "Don Krieg": ("MH5", "MH5", "MH5", "MH5"),
    "Zeff": ("Party Table Kick Course", "Party Table", None, None),
    "Charlotte Cracker": ("Biscuit Soldier", "Biscuit Soldier", None, None),
    "Kalifa": ("Bubbly Coral", "Bubbly Coral", None, None),
    "Kaku": ("Rankyaku", "Rankyaku", "Rankyaku", "Rankyaku"),
    "Jabra": ("Tekkai Kenpo", "Tekkai Kenpo", None, None),
    "Hody Jones": ("Fish-Man Karate", "Shark Brick Fist", None, None),
    "Wapol": ("Baku Baku Factory", "Baku Baku Factory", None, None),
    "Jesus Burgess": ("Champion Elbow", "Champion Elbow", None, None),
    "Vista": ("Flower Sword", "Flower Sword", None, None),
    "Kin'emon": ("Foxfire Style", "Foxfire Style", "Kitsunebi-Ryû", "Kitsunebi"),
    "Yamato": ("Narikabura Arrow", "Narikabura", "Narikabura Ya", "Narikabura"),
    "Emporio Ivankov_": None,
}


def norm(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def corpus(wid, title):
    sub = {"onepiece-en": ["", "/Abilities and Powers", "/History", "/History/During and After the Timeskip",
                           "/History/The Final Sea: The New World Saga"],
           "onepiece-fr": ["", "/Aptitudes et Compétences", "/Histoire"]}[wid]
    pages = wiki.pages(wid, [title + s for s in sub], props="revisions")
    return norm(" ".join(wiki.wikitext(p) for p in pages.values()))


def main():
    out = {}
    for name, row in ATTACKS.items():
        if not row or name not in RAW:
            continue
        en, en_key, fr, fr_key = row
        v = RAW[name]
        en_ok = norm(en_key) in corpus("onepiece-en", v["title"])
        fr_ok = bool(fr_key) and v["fr_title"] and norm(fr_key) in corpus("onepiece-fr", v["fr_title"])
        out[name] = {"en": en, "fr": fr, "en_ok": en_ok, "fr_ok": bool(fr_ok)}
        print(f"{name[:22]:22} EN {'OK ' if en_ok else '-- '} {en[:36]:36} FR {'OK ' if fr_ok else '-- '} {fr}")
    json.dump(out, open(os.path.join(HERE, ".cache/op_attacks_checked.json"), "w"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
