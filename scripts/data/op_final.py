"""Assemble the verified One Piece characters.json + i18n/fr.json."""
import json
import os
import re
import sys
import unicodedata

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "data", "onepiece")
BACKUP = os.path.join(HERE, "../../public/data/onepiece")
CUR = json.load(open(os.path.join(BACKUP, "characters.json")))
OLD_FR = json.load(open(os.path.join(BACKUP, "i18n/fr.json")))
BUILT = json.load(open(os.path.join(HERE, ".cache/op_built.json")))
PORTRAITS = json.load(open(os.path.join(HERE, ".cache/op_portraits.json")))

DROP = {"Inazuma"}  # gender-shifting, too minor to rate fairly in a "gender" column

GENDER_FIX = {"Emporio Ivankov": "Male", "Bentham": "Male"}
CREW_FIX = {"Inuarashi": "Mokomo Dukedom", "Nekomamushi": "Mokomo Dukedom", "Bell-mère": "Cocoyasi Village"}

# Official epithets (EN wiki / FR wiki), "…" standing in for the character's own name
TITLES = {
    "Monkey D. Luffy": ("Straw Hat …", "… au Chapeau de Paille"),
    "Roronoa Zoro": ("Pirate Hunter …", "Le Chasseur de Pirates"),
    "Nami": ("Cat Burglar", "La Chatte Voleuse"),
    "Usopp": ("King of Snipers", "Sniperking"),
    "Sanji": ("Black Leg", "La Jambe Noire"),
    "Tony Tony Chopper": ("Cotton Candy Lover", "Le Fana de Barbe à Papa"),
    "Nico Robin": ("Devil Child", "L'Enfant du Démon"),
    "Franky": ("Cyborg …", "… le Cyborg"),
    "Brook": ("Soul King", None),
    "Jinbe": ("Knight of the Sea", "Le Paladin des Mers"),
    "Shanks": ("Red-Haired …", "… le Roux"),
    "Yasopp": ("Chaser", "Le Chasseur"),
    "Trafalgar D. Water Law": ("Surgeon of Death", "Le Chirurgien de la Mort"),
    "Eustass Kid": ("Captain …", "Capitaine …"),
    "Killer": ("Massacre Soldier", "Le Massacreur"),
    "Marshall D. Teach": ("Blackbeard", "Barbe Noire"),
    "Kuzan": ("Aokiji", None),
    "Charlotte Linlin": ("Big Mom", None),
    "Charlotte Katakuri": ("The Sweet Commander", "Le Général Sucré"),
    "Kaido": ("… of the Beasts", "… aux Cent Bêtes"),
    "King": ("… the Conflagration", "… l'Incendie"),
    "Edward Newgate": ("Whitebeard", "Barbe Blanche"),
    "Portgas D. Ace": ("Fire Fist …", "… au Poing Ardent"),
    "Marco": ("… the Phoenix", "… le Phénix"),
    "Boa Hancock": ("Pirate Empress", "L'Impératrice Pirate"),
    "Donquixote Doflamingo": ("Heavenly Yaksha", "Le Démon Céleste"),
    "Dracule Mihawk": ("Hawk Eyes …", "… Œil de Faucon"),
    "Buggy": ("… the Clown", "… le Clown"),
    "Sir Crocodile": ("Desert King", "Le Roi du Désert"),
    "Monkey D. Garp": ("Hero of the Marines", "Le Héros de la Marine"),
    "Sakazuki": ("Akainu", None),
    "Borsalino": ("Kizaru", None),
    "Smoker": ("… the White Hunter", "… le Chasseur Blanc"),
    "Tashigi": ("The Sword Collector", "La Collectionneuse de Sabres"),
    "Koby": ("The Hero of Rocky Port", "Le Héros de Rocky Port"),
    "Sengoku": ("… the Buddha", "… le Bouddha"),
    "Rob Lucci": ("Massacre Weapon", "L'Arme de Massacre"),
    "Monkey D. Dragon": ("World's Worst Criminal", "L'Homme le Plus Dangereux du Monde"),
    "Sabo": ("Flame Emperor", "L'Empereur des Flammes"),
    "Bartholomew Kuma": ("Tyrant", "Le Tyran"),
    "Gol D. Roger": ("Pirate King", "Le Roi des Pirates"),
    "Silvers Rayleigh": ("Dark King", "Le Seigneur des Ténèbres"),
    "Kozuki Oden": ("Idiot Lord", "Le Seigneur Idiot"),
    "Gecko Moria": ("The Shadow Master", "Le Maître des Ombres"),
    "Perona": ("Ghost Princess", "La Princesse Fantôme"),
    "Arlong": ("… the Saw", "… la Scie"),
    "Enel": ("God …", "Dieu …"),
    "Nefertari Vivi": ("Miss Wednesday", None),
    "Shirahoshi": ("Mermaid Princess", "Princesse Sirène"),
    "Jewelry Bonney": ("Big Eater", "La Gloutonne"),
    "Jesus Burgess": ("Champion", None),
    "Shiryu": ("… of the Rain", "… de la Pluie"),
    "Van Augur": ("The Supersonic", "Le Supersonique"),
    "Laffitte": ("Demon Sheriff", "Le Shérif Démoniaque"),
    "Charlotte Cracker": ("Thousand Arms …", "… aux Mille Bras"),
    "Queen": ("… the Plague", None),
    "Jack": ("… the Drought", "… la Sécheresse"),
    "Yamato": ("Oni Princess", "Princesse Démone"),
    "Who's-Who": ("… of the Droplets", "… la Gouttelette"),
    "Jozu": ("Diamond …", "Diamant …"),
    "Vista": ("… of the Flower Swords", "L'Épée Fleurie"),
    "Basil Hawkins": ("Magician", "Le Magicien"),
    "X Drake": ("Red Flag", "Le Drapeau Rouge"),
    "Scratchmen Apoo": ("Roar of the Sea", "La Marée Rugissante"),
    "Capone Bege": ("Gang", None),
    "Urouge": ("Mad Monk", "Le Moine Fou"),
    "Issho": ("Fujitora", None),
    "Aramaki": ("Ryokugyu", "Ryokugyû"),
    "Tsuru": ("Great Staff Officer", "La Grande Conseillère"),
    "Hina": ("Black Cage …", "… la Cage Noire"),
    "Morgan": ("Axe-Hand …", "… le Hacheur"),
    "Kaku": ("Mountain Wind", "Le Vent de la Montagne"),
    "Vegapunk": ("The Man With the Best Brain in the World", None),
    "Jaygarcia Saturn": ("Warrior God of Science and Defense", "Dieu Guerrier de la Science et de la Défense"),
    "Emporio Ivankov": ("Miracle Person", "Le Faiseur de Miracles"),
    "Scopper Gaban": ("Left Hand of the Pirate King", "Le Bras Gauche du Roi des Pirates"),
    "Kuro": ("… of a Hundred Plans", "… aux Cent Plans"),
    "Don Krieg": ("Foul Play …", "… le Perfide"),
    "Alvida": ("Iron Mace …", "… à la Massue"),
    "Zeff": ("Red-Leg …", "… aux Pieds Rouges"),
    "Gin": ("Man-Demon", "Le Démon"),
    "Hatchan": ("Six Sword Style …", "… aux Six Lames"),
    "Bentham": ("… of the Wild", "… de la Lande"),
    "Daz Bonez": ("The Killer", "Le Tueur"),
    "Galdino": ("Loan Shark", "L'Usurier"),
    "Wapol": ("Tin-Plate …", "… la Quincaille"),
    "Kureha": ("Witch", "La Sorcière"),
    "Pell": ("… the Falcon", "… le Faucon"),
    "Gan Fall": ("Knight of the Sky", "Le Chevalier des Cieux"),
    "Wyper": ("Berserker", "Le Démon Furieux"),
    "Bellamy": ("… the Hyena", "… la Hyène"),
    "Montblanc Noland": ("Liar …", "… le Roi des Menteurs"),
    "Foxy": ("Silver Fox", "Le Renard Argenté"),
    "Absalom": ("… of the Graveyard", "… du Tombeau"),
    "Shakuyaku": ("Shakky", None),
    "Neptune": ("Sea God", "Dieu de la Mer"),
    "Fisher Tiger": ("The Adventurer", "L'Aventurier"),
    "Otohime": ("Incarnation of Love", "Incarnation de l'Amour"),
    "Caesar Clown": ("Master", None),
    "Donquixote Rosinante": ("Corazon", None),
    "Bartolomeo": ("… the Cannibal", "Le Cannibale"),
    "Cavendish": ("… of the White Horse", "… au Cheval Blanc"),
    "Rebecca": ("The Undefeated Woman", "La Femme Invaincue"),
    "Viola": ("Violet", "Violette"),
    "Inuarashi": ("Ruler of Day", "Le Roi de l'Aurore"),
    "Nekomamushi": ("Ruler of Night", "Le Roi du Crépuscule"),
    "Pedro": ("… of the Treetops", "… des Cimes"),
    "Vinsmoke Judge": ("Garuda", None),
    "Vinsmoke Reiju": ("Poison Pink", None),
    "Vinsmoke Ichiji": ("Sparking Red", None),
    "Vinsmoke Niji": ("Dengeki Blue", "Electric Blue"),
    "Vinsmoke Yonji": ("Winch Green", None),
    "Kozuki Hiyori": ("Komurasaki", None),
    "Kin'emon": ("Foxfire …", "… le Renard à la Flamme"),
    "Kikunojo": ("… of the Lingering Snow", "… des Neiges Printanières"),
    "Kawamatsu": ("… the Kappa", "… le Kappa"),
    "Denjiro": ("Dozing Kyoshiro", None),
    "Raizo": ("… of the Mist", "… de la Brume"),
    "Kurozumi Kanjuro": ("Evening Shower", "La Douche du Soir"),
    "Shinobu": ("Bewitching Kunoichi", "La Kunoichi Captivante"),
    "Dorry": ("… the Blue Ogre", "… le Démon Bleu"),
    "Brogy": ("… the Red Ogre", "… le Démon Rouge"),
}

# Verified against the EN / FR wikis (op_attacks_check.py); FR = the romanised name the FR wiki uses
ATTACKS = {
    "Monkey D. Luffy": ("Gum-Gum Red Roc", "Gomu Gomu no Red Roc"),
    "Roronoa Zoro": ("Three-Sword Style: Onigiri", "Santôryû : Oni Giri"),
    "Nami": ("Thunderbolt Tempo", None),
    "Usopp": ("Special Attack: Green Star", "Hissatsu : Green Star"),
    "Sanji": ("Diable Jambe: Premier Hachis", None),
    "Tony Tony Chopper": ("Kung Fu Point", None),
    "Nico Robin": ("Mil Fleurs: Gigantesco Mano", None),
    "Franky": ("Coup de Vent", None),
    "Brook": ("Three Verse Humming: Arrow Notch Slash", "Hanauta Sanchô : Yahazu Giri"),
    "Jinbe": ("Fish-Man Karate: Vagabond Drill", "Karaté Homme-Poisson : Buraiken"),
    "Shanks": ("Divine Departure", "Kamusari"),
    "Trafalgar D. Water Law": ("Gamma Knife", None),
    "Eustass Kid": ("Punk Gibson", None),
    "Marshall D. Teach": ("Black Vortex", "Kurouzu"),
    "Kuzan": ("Ice Age", None),
    "Charlotte Linlin": ("Ikoku Sovereignty", None),
    "Charlotte Katakuri": ("Buzz Cut Mochi", "Zan Giri Mochi"),
    "Kaido": ("Thunder Bagua", "Raimei Hakke"),
    "Edward Newgate": ("Shima Yurashi", None),
    "Portgas D. Ace": ("Fire Fist", "Hiken"),
    "Marco": ("Phoenix Brand", "Hôô In"),
    "Boa Hancock": ("Perfume Femur", None),
    "Donquixote Doflamingo": ("Overheat", None),
    "Buggy": ("Muggy Ball", "Baggy Ball"),
    "Sir Crocodile": ("Desert Spada", None),
    "Monkey D. Garp": ("Fist of Love", "Ai no Tekken"),
    "Sakazuki": ("Great Eruption", "Dai Funka"),
    "Borsalino": ("Yasakani Sacred Jewel", "Yasakani no Magatama"),
    "Smoker": ("White Blow", None),
    "Koby": ("Honesty Impact", None),
    "Rob Lucci": ("Six King Gun", "Rokuôgan"),
    "Sabo": ("Dragon Claw Fist", "Ryûsôken"),
    "Bartholomew Kuma": ("Ursus Shock", None),
    "Kozuki Oden": ("Two-Sword Style: Paradise Totsuka", "Nitôryû : Tôgen Totsuka"),
    "Gecko Moria": ("Shadow's Asgard", None),
    "Perona": ("Negative Hollow", None),
    "Arlong": ("Shark on Darts", None),
    "Enel": ("El Thor", None),
    "Nefertari Vivi": ("Peacock Slasher", None),
    "Jewelry Bonney": ("Distorted Future", None),
    "Queen": ("Black Coffee", None),
    "Jozu": ("Brilliant Punk", None),
    "Issho": ("Gravity Blade: Raging Tiger", "Jûryoku Tô : Môko"),
    "Emporio Ivankov": ("Death Wink", None),
    "Kuro": ("Shakushi", None),
    "Caesar Clown": ("Gastanet", None),
    "Bartolomeo": ("Barrier Crash", None),
    "Bellamy": ("Spring Hopper", None),
    "Galdino": ("Candle Champion", None),
    "Don Krieg": ("MH5", None),
    "Charlotte Cracker": ("Biscuit Soldier", None),
    "Kaku": ("Rankyaku", None),
    "Wapol": ("Baku Baku Factory", None),
    "Kin'emon": ("Foxfire Style", "Kitsunebi-Ryû"),
}

# Not in the wiki infobox: kept from the previous file, filled only where unmistakable
HAIR = {
    "Benn Beckman": "Black", "Jesus Burgess": "Black", "Shiryu": "Black", "Charlotte Cracker": "Purple",
    "Charlotte Pudding": "Brown", "Yamato": "White", "Ulti": "Blue", "Vista": "Black", "Thatch": "Brown",
    "Izo": "Black", "Basil Hawkins": "Blond", "Capone Bege": "Black", "Bepo": "White", "Issho": "Black",
    "Aramaki": "Green", "Helmeppo": "Blond", "Tsuru": "White", "Hina": "Pink", "Kalifa": "Blond",
    "Spandam": "Purple", "Emporio Ivankov": "Purple", "Koala": "Orange", "Kuro": "Black", "Alvida": "Black",
    "Zeff": "Blond", "Nojiko": "Blue", "Makino": "Green", "Curly Dadan": "Orange", "Nefertari Cobra": "Black",
    "Gan Fall": "White", "Bellamy": "Blond", "Iceburg": "Blue", "Paulie": "Blond", "Shakuyaku": "Black",
    "Camie": "Green", "Monet": "Green", "Donquixote Rosinante": "Blond", "Bartolomeo": "Green",
    "Cavendish": "Blond", "Rebecca": "Pink", "Viola": "Black", "Vinsmoke Reiju": "Pink",
    "Vinsmoke Ichiji": "Red", "Vinsmoke Niji": "Blue", "Vinsmoke Yonji": "Green",
    "Kozuki Momonosuke": "Black", "Tama": "Black",
}

EASY = {
    "Monkey D. Luffy", "Roronoa Zoro", "Nami", "Usopp", "Sanji", "Tony Tony Chopper", "Nico Robin", "Franky",
    "Brook", "Jinbe", "Shanks", "Benn Beckman", "Yasopp", "Trafalgar D. Water Law", "Eustass Kid", "Killer",
    "Marshall D. Teach", "Kuzan", "Charlotte Linlin", "Charlotte Katakuri", "Kaido", "King", "Queen", "Yamato",
    "Edward Newgate", "Portgas D. Ace", "Marco", "Boa Hancock", "Donquixote Doflamingo", "Dracule Mihawk",
    "Buggy", "Sir Crocodile", "Monkey D. Garp", "Sakazuki", "Borsalino", "Issho", "Smoker", "Tashigi", "Koby",
    "Helmeppo", "Sengoku", "Rob Lucci", "Monkey D. Dragon", "Sabo", "Emporio Ivankov", "Bartholomew Kuma",
    "Gol D. Roger", "Silvers Rayleigh", "Kozuki Oden", "Gecko Moria", "Perona", "Arlong", "Enel",
    "Nefertari Vivi", "Shirahoshi", "Jewelry Bonney", "Zeff", "Kuro", "Don Krieg", "Alvida", "Bentham",
    "Hiriluk", "Laboon", "Iceburg", "Caesar Clown", "Bartolomeo", "Kozuki Momonosuke", "Kin'emon",
    "Kurozumi Orochi", "Vegapunk", "Imu", "Nojiko", "Bell-mère", "Makino", "Kaya",
}

EXTRA_ALIASES = {
    "Kaido": ["Kaidou"], "Marco": ["Polo Marco"], "Kozuki Oden": ["Kouzuki Oden"], "Izo": ["Izou"],
    "Imu": ["Nerona Imu"], "Kozuki Momonosuke": ["Momonosuke", "Momo"], "Kozuki Hiyori": ["Hiyori", "Komurasaki"],
    "Kozuki Toki": ["Toki"], "Tama": ["Kurozumi Tama", "O-Tama"], "Issho": ["Fujitora"], "Aramaki": ["Ryokugyu"],
    "Donquixote Rosinante": ["Corazon", "Rosinante"], "Bentham": ["Mr. 2", "Bon Clay", "Bon Kurei"],
    "Daz Bonez": ["Mr. 1"], "Galdino": ["Mr. 3"], "Wyper": ["Wiper"], "Vegapunk": ["Dr. Vegapunk"],
    "Jaygarcia Saturn": ["Saturn", "Saint Saturn"], "Emporio Ivankov": ["Ivankov", "Iva"],
    "Kikunojo": ["Kiku", "O-Kiku"], "Denjiro": ["Kyoshiro"], "Kurozumi Kanjuro": ["Kanjuro"],
    "Kurozumi Orochi": ["Orochi"], "Kuina": ["Shimotsuki Kuina"], "Hatchan": ["Hachi"],
    "Shakuyaku": ["Shakky"], "Rocks D. Xebec": ["Xebec", "Rocks"], "Curly Dadan": ["Dadan"],
    "Nefertari Cobra": ["Cobra"], "Charlotte Katakuri": ["Dent-de-Chien"], "Viola": ["Violet"],
    "Scratchmen Apoo": ["Apoo"], "Capone Bege": ["Bege"], "Basil Hawkins": ["Hawkins"],
    "Montblanc Cricket": ["Cricket"], "Montblanc Noland": ["Noland"], "Monkey D. Garp": ["Garp"],
}

FR_NAME_SKIP = {"Charlotte Katakuri", "King"}  # FR wiki gives a joke name / the real name


def norm(s):
    s = unicodedata.normalize("NFD", s)
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    return " ".join("".join(ch if ch.isalnum() else " " for ch in s.lower()).split())


def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-zA-Z0-9]+", "-", s).strip("-").lower()


def main():
    cur_by_name = {c["name"]: c for c in CUR}
    out, fr_values, report = [], {}, []
    order = [c["name"] for c in CUR] + [k for k in BUILT if k not in cur_by_name]
    for req in order:
        if req in DROP:
            continue
        w = BUILT[req]
        old = cur_by_name.get(req, {})
        name = old.get("name") or {"Wyper": "Wyper", "Mont Blanc Cricket": "Montblanc Cricket",
                                   "Mont Blanc Noland": "Montblanc Noland"}.get(w["name"], w["name"])
        key = name if name in TITLES or name in ATTACKS or name in EASY or name in HAIR else req
        c = {"id": old.get("id") or slug(name), "name": name, "difficulty": 1 if key in EASY or req in EASY else 2}
        aliases = list(old.get("aliases", []))
        for a in EXTRA_ALIASES.get(name, []) + EXTRA_ALIASES.get(req, []):
            if a not in aliases and norm(a) != norm(name):
                aliases.append(a)
        frn = w["fr_name"]
        if frn and req not in FR_NAME_SKIP and frn != name:
            fr_values[name] = frn
            if norm(frn) != norm(name) and frn not in aliases:
                aliases.append(frn)
        if w["wiki_title"] != name and norm(w["wiki_title"]) != norm(name) and w["wiki_title"] not in aliases:
            aliases.append(w["wiki_title"])
        if aliases:
            c["aliases"] = aliases
        c["image"] = PORTRAITS[req]["thumb"]
        c["gender"] = GENDER_FIX.get(name, w["gender"])
        c["crew"] = CREW_FIX.get(name, w["crew"])
        c["origin"] = w["origin"]
        c["fruitType"] = w["fruitType"]
        c["haki"] = w["haki"]
        c["debutSaga"] = w["debutSaga"]
        if w["bounty"] is not None:
            c["bounty"] = w["bounty"]
        if w["age"] is not None:
            c["age"] = w["age"]
        hair = old.get("hairColor") or HAIR.get(name)
        if hair:
            c["hairColor"] = hair
        t = TITLES.get(name)
        if t:
            c["title"] = t[0]
            if t[1] and t[1] != t[0]:
                fr_values[t[0]] = t[1]
        a = ATTACKS.get(name)
        if a:
            c["signatureAttack"] = a[0]
            if a[1] and a[1] != a[0]:
                fr_values[a[0]] = a[1]
        for k in ("hairStyle", "eyeColor", "accent"):
            if k in old:
                c[k] = old[k]
        if old:
            for k in ("gender", "crew", "origin", "fruitType", "haki", "debutSaga", "bounty", "age", "title",
                      "signatureAttack", "difficulty"):
                a0, b0 = old.get(k), c.get(k)
                if isinstance(a0, list):
                    a0, b0 = sorted(a0), sorted(b0 or [])
                if a0 != b0:
                    report.append((name, k, old.get(k), c.get(k)))
        out.append(c)

    with open(os.path.join(ROOT, "characters.json"), "w") as f:
        f.write("[\n" + ",\n".join("  " + json.dumps(c, ensure_ascii=False) for c in out) + "\n]\n")
    json.dump(report, open(os.path.join(HERE, ".cache/op_report.json"), "w"), ensure_ascii=False, indent=1)
    json.dump(fr_values, open(os.path.join(HERE, ".cache/op_fr_values.json"), "w"), ensure_ascii=False, indent=1)
    print(len(out), "characters;", len(report), "changes on existing ones")


if __name__ == "__main__":
    main()
