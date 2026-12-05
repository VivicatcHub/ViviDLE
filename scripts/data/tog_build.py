"""Turn `.cache/tog_raw.json` into the Tower of God dataset.

Writes `public/data/towerofgod/characters.json` and `i18n/fr.json`, and a
report of what was dropped to `.cache/tog_report.json`. Run `tog_fetch.py`
first; every wiki response it needs is then cached.
"""
import html
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import wiki  # noqa: E402

wiki.WIKIS["tog-en"] = "https://towerofgod.fandom.com/api.php"
wiki.WIKIS["tog-fr"] = "https://towerofgod.fandom.com/fr/api.php"

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "../../public/data/towerofgod")
RAW = json.load(open(os.path.join(HERE, ".cache/tog_raw.json")))

MAX_CHARACTERS = 180

# The cast every reader knows — the Easy roster. The rest is Hard.
EASY = {
    "Twenty-Fifth Baam", "Khun Aguero Agnis", "Rak Wraithraiser", "Rachel", "Androssi Zahard", "Anak Zahard",
    "Shibisu", "Hatsu", "Ha Yuri Zahard", "Hwa Ryun", "Ja Wangnan", "Yeon Yihwa", "Urek Mazino", "Evankhell",
    "Lero-Ro", "Headon", "Yu Han Sung", "Khun Eduan", "Khun Maschenny Zahard", "Zahard", "Phonsekal Laure",
    "Khun Ran", "Karaka", "Kallavan", "Ha Jinsung", "White/Hoaqin", "Prince", "Novick", "Boro", "Yeo Miseng",
    "Yeo Goseng", "Ha Cheonhee", "Garam Zahard", "Kang Horyang", "Sachi Faker", "Daniel Hatchid", "Beta",
    "Arie Hon", "Phantaminum", "Enryu", "Lo Po Bia Ren", "Po Bidau Gustang", "Arlen Grace", "Mule Love",
    "Serena Rinnen", "Hell Joe", "Quant Blitz", "Yeon Yirang", "Aka Williams", "Varagarv",
    "Khun Hynd Luch", "Ha Yurin", "Lo Po Bia Traumerei", "Po Bidau Tiara", "Ship Leesoo", "Michael", "Ho",
    "Baek Ryun", "Lo Po Bia Elaine",
}

# Wiki titles that are not how the character is called.
NAME = {"White/Hoaqin": "Hoaqin"}

# Part 3's long articles would otherwise fill the Hard roster with Lo Po Bias.
MAX_MINOR_LO_PO_BIA = 12

# How players actually type them.
ALIASES = {
    "Twenty-Fifth Baam": ["Bam", "Baam", "Jyu Viole Grace", "Viole"],
    "Khun Aguero Agnis": ["Khun", "Aguero"],
    "Rak Wraithraiser": ["Rak"],
    "Androssi Zahard": ["Endorsi", "Androssi"],
    "Anak Zahard": ["Anaak", "Anak"],
    "Ha Yuri Zahard": ["Yuri", "Ha Yuri"],
    "Ja Wangnan": ["Wangnan"],
    "Hatsu": ["Hatz"],
    "Yeon Yihwa": ["Yihwa"],
    "Urek Mazino": ["Urek"],
    "Khun Ran": ["Ran"],
    "Khun Maschenny Zahard": ["Maschenny"],
    "Phonsekal Laure": ["Laure"],
    "Kang Horyang": ["Horyang"],
    "Yeo Miseng": ["Miseng"],
    "Yeo Goseng": ["Goseng"],
    "Hwa Ryun": ["Hwaryun"],
    "Ha Jinsung": ["Jinsung"],
    "Lero-Ro": ["Lero Ro", "Leroro"],
    "Ship Leesoo": ["Shibisu", "Leesoo"],
    "Lo Po Bia Elaine": ["Kaiser", "Elaine"],
    "White/Hoaqin": ["Hoaqin"],
}

# Volume → (last chapter, arc) buckets, in reading order (wiki "List of Arcs").
ARCS = [
    (1, 999, "Part 1"),
    (2, 37, "The Prince of Zahard"),
    (2, 110, "The Workshop Battle"),
    (2, 315, "The Hell Train"),
    (2, 999, "The Last Station"),
    (3, 59, "Wolhaiksong"),
    (3, 137, "The Nest"),
    (3, 9999, "The Lo Po Bia War"),
]
ARC_ORDER = [name for _, _, name in ARCS]

RANKS = ["Regular", "Ranker", "High Ranker"]

GREAT_FAMILIES = ["Lo Po Bia", "Po Bidau", "Eurasia", "Arie", "Hendo", "Khun", "Yeon", "Ha", "Yu"]

POSITIONS = {"Fisherman", "Spear Bearer", "Light Bearer", "Scout", "Wave Controller", "Anima", "Guide"}

FR = {
    # gender / status
    "Male": "Homme", "Female": "Femme", "Alive": "Vivant", "Deceased": "Décédé", "Unknown": "Inconnu",
    "Inactive": "Inactif", "None": "Aucune",
    # rank
    "Regular": "Régulier", "Ranker": "Ranker", "High Ranker": "Haut Ranker",
    # positions
    "Fisherman": "Pêcheur", "Spear Bearer": "Lanceur", "Light Bearer": "Porteur de Lumière",
    "Scout": "Éclaireur", "Wave Controller": "Manieur de vagues", "Guide": "Guide",
    # arcs
    "Part 1": "Partie 1", "The Prince of Zahard": "Le Prince de Zahard",
    "The Workshop Battle": "La Bataille de l'Atelier", "The Hell Train": "Le Hell Train",
    "The Last Station": "La Dernière Station", "The Nest": "Le Nid",
    "The Lo Po Bia War": "La guerre des Lo Po Bia",
    # species
    "Human": "Humain", "Canines": "Canins", "Beastkin": "Homme-bête", "Artificial Being": "Être artificiel",
    "Data Human": "Humain de données", "Guardian": "Gardien", "Wraithraiser": "Wraithraiser",
    "Dragon": "Dragon", "Fish": "Poisson", "Goblin": "Gobelin", "Ignition Weapon": "Arme à ignition",
    "Hybrid": "Hybride", "Tower Native": "Natif de la Tour", "Outsider": "Extérieur",
    "Felines": "Félins", "Insect": "Insecte", "Spider": "Araignée", "Modified Human": "Humain modifié",
    "Red Witches": "Sorcières rouges", "Silver Dwarves": "Nains d'argent", "Shining Ones": "Êtres lumineux",
    "Hatchling": "Bébé", "Hatchlings": "Bébés", "Administrators": "Administrateurs",
    # colours
    "Black": "Noir", "White": "Blanc", "Blonde": "Blond", "Blond": "Blond", "Yellow": "Jaune", "Silver": "Argenté",
    "Brown": "Brun", "Red": "Rouge", "Blue": "Bleu", "Light Blue": "Bleu clair", "Green": "Vert",
    "Pink": "Rose", "Purple": "Violet", "Orange": "Orange", "Grey": "Gris", "Gray": "Gris",
    "Golden": "Doré", "Gold": "Doré", "Dark Blue": "Bleu foncé", "Navy Blue": "Bleu marine",
    "Lightsteelblue": "Bleu acier", "Cyan": "Cyan", "Violet": "Violet", "Magenta": "Magenta",
    "No Hair": "Chauve", "Bald": "Chauve", "Dark Brown": "Brun foncé", "Light Brown": "Châtain",
    "Crimson": "Cramoisi", "Gray-Blue": "Gris-bleu", "Teal": "Turquoise", "Amber": "Ambre",
    # places and groups that come up a lot
    "Zahard Empire": "Empire de Zahard", "Wolhaiksong": "Wolhaiksong", "FUG": "FUG",
    "The Sprout": "Le Bourgeon", "The Nest": "Le Nid", "Outside": "Extérieur",
    "Workshop": "L'Atelier", "The Workshop": "L'Atelier", "Hell Train": "Hell Train",
    "Zahard's Army": "Armée de Zahard", "Zahard's Princesses": "Princesses de Zahard",
    "Branch Family Head": "Chef de branche", "Great Family Head": "Chef de grande famille",
    "Ten Great Families": "Dix Grandes Familles", "Irregulars": "Irréguliers", "Team Baam": "Équipe Baam",
    "Great Warriors": "Grands Guerriers", "Administrator": "Administrateur",
    "Great Family Heads": "Chefs des grandes familles", "Branch Family Heads": "Chefs de branche",
    "Regulars": "Réguliers", "The Tower": "La Tour", "Hidden Floor": "Étage caché",
    "Last Station": "Dernière Station", "Name Hunt Station": "Station Name Hunt",
    "Wall of Peaceful Coexistence": "Mur de la Coexistence pacifique", "Train City": "Ville-Train",
    "FUG Slayer": "Slayer du FUG", "FUG Slayer Candidate": "Candidat Slayer du FUG", "FUG Elder": "Ancien du FUG",
    "FUG Martial Arts Teacher": "Maître d'arts martiaux du FUG", "King of The Tower": "Roi de la Tour",
    "Head Librarian": "Bibliothécaire en chef", "Chief Librarian": "Bibliothécaire en chef",
    "1st Class Librarian": "Bibliothécaire de 1re classe", "Prison Guard": "Gardien de prison",
    "Quack Doctor": "Charlatan", "Stewardess": "Hôtesse", "Workshop Researcher": "Chercheur de l'Atelier",
    "Shinsu Martial Arts Teacher": "Maître d'arts martiaux du shinsu", "Seolhyangwon Student": "Élève de Seolhyangwon",
    "Wolhaiksong Members": "Membres de Wolhaiksong", "Native One": "Natif", "Unique Being": "Être unique",
    "Humanoid Insect": "Insecte humanoïde", "Thread Snake": "Serpent-fil", "Big-Footed Owl": "Hibou aux grands pieds",
    "Great White Shark": "Grand Requin blanc", "Mako Shark": "Requin Mako", "Gray Catfish": "Poisson-chat gris",
    "Black Snakehead": "Tête-de-serpent noir", "Tamers": "Dompteurs", "Three Mad Dogs": "Trois Chiens enragés",
    "Rabbit Ear": "Oreilles de lapin", "Red Tower": "Tour rouge", "Ghost Ship": "Vaisseau fantôme",
    "Fast Boat": "Navire rapide", "Mysterious Labyrinth": "Labyrinthe mystérieux",
    "Land of the Peach Blossom": "Terre des fleurs de pêcher", "Ark of Knowledge": "Arche du Savoir",
    "Big Breeders": "Grands Éleveurs", "Prisoner": "Prisonnier", "Princess": "Princesse",
    "20th Floor Test Director": "Directeur du test du 20e étage", "20th Floor Test Admin": "Administrateur du test du 20e étage",
    "Leader of Resistance Forces": "Chef de la résistance", "Partner of Wang Wang": "Partenaire de Wang Wang",
    "Hell Joe Underlings": "Sbires de Hell Joe",
}


def raw_ib(title, wiki_id):
    d = wiki.parse(wiki_id, title, prop="properties")
    raw = (d.get("parse") or {}).get("properties", {}).get("infoboxes")
    if not raw:
        return {}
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


def items(raw):
    """A raw infobox value split into its entries, as plain text."""
    raw = re.sub(r"<sup[^>]*>.*?</sup>", "", raw or "", flags=re.S)
    raw = re.sub(r"<s>.*?</s>", "", raw, flags=re.S)
    raw = re.sub(r"<(?:br\s*/?|/li|li[^>]*|/p|p|/div|div[^>]*|/ul|ul[^>]*)>", "\n", raw)
    raw = re.sub(r"<[^>]+>", "", raw)
    out = []
    for part in re.split(r"[\n;]", html.unescape(raw).replace("\xa0", " ")):
        part = part.replace("✎", "").strip(" ,")
        if not part or re.match(r"^Add \w+ ＋$", part) or part in ("N/A", "To Be Added", "?"):
            continue
        out.append(part)
    return out


FORMER = re.compile(r"\((?:[^)]*)(former|defected|deceased|disbanded|temporar|previously)", re.I)


def current(raw):
    for entry in items(raw):
        if FORMER.search(entry):
            continue
        entry = re.sub(r"\s*\(.*?\)\s*", " ", entry).split(":")[0].strip(" ,")
        if entry and entry.lower() not in ("unknown", "none") and not set(entry) <= set("?"):
            return entry
    return None


def first(raw):
    for entry in items(raw):
        entry = re.sub(r"\s*\(.*?\)\s*", " ", entry).strip()
        if entry and entry.lower() not in ("unknown", "none") and not set(entry) <= set("?"):
            return entry
    return None


def gender(raw, cats):
    g = (first(raw) or "").lower()
    if g.startswith("male"):
        return "Male"
    if g.startswith("female"):
        return "Female"
    if "Males" in cats:
        return "Male"
    if "Females" in cats:
        return "Female"
    return "Unknown" if g else None


def status(raw):
    s = (first(raw) or "").lower()
    if s.startswith("active") or s.startswith("alive"):
        return "Alive"
    if s.startswith("deceased") or s.startswith("dead"):
        return "Deceased"
    if s.startswith("inactive"):
        return "Inactive"
    return "Unknown" if s else None


def species(raw):
    s = first(raw)
    if not s:
        return None
    s = s.split(",")[0].strip()
    if re.search(r"canine", s, re.I):
        return "Canines"
    if re.search(r"data", s, re.I):
        return "Data Human"
    return s[:1].upper() + s[1:]


def rank(raw):
    entries = items(raw)
    pick = next((e for e in entries if "current" in e.lower()), " ".join(entries))
    if "High Ranker" in pick:
        return "High Ranker"
    if "Ranker" in pick:
        return "Ranker"
    if "Regular" in pick:
        return "Regular"
    return None


def position(raw):
    for entry in items(raw):
        for p in POSITIONS:
            if p.lower() in entry.lower():
                return p
    return None


def family(name, raw):
    for entry in items(raw):
        m = re.match(r"^(.+?) Family\b", entry)
        if m and not FORMER.search(entry):
            fam = m.group(1).strip()
            return "Zahard" if fam.startswith("Zahard") else fam
    for fam in GREAT_FAMILIES:
        if name.startswith(fam + " "):
            return fam
    if name.endswith(" Zahard"):
        return "Zahard"
    return "None"


def debut_arc(raw):
    m = re.search(r"Vol\.?\s*(\d)\D+?(\d+)", " ".join(items(raw)))
    if not m:
        return None
    vol, ch = int(m.group(1)), int(m.group(2))
    for v, last, name in ARCS:
        if v == vol and ch <= last:
            return name
    return None


def age(raw):
    m = re.match(r"^(\d{1,5})", first(raw) or "")
    return int(m.group(1)) if m else None


# Base colours, most specific first: the first one a value mentions wins.
COLOURS = [
    ("blond", "Blonde"), ("beige", "Blonde"), ("gold", "Gold"), ("yellow", "Yellow"), ("orange", "Orange"),
    ("silver", "Silver"), ("white", "White"), ("grey", "Grey"), ("gray", "Grey"), ("black", "Black"),
    ("brown", "Brown"), ("brunette", "Brown"), ("pink", "Pink"), ("magenta", "Pink"), ("puce", "Purple"),
    ("purple", "Purple"), ("violet", "Purple"), ("red", "Red"), ("crimson", "Red"), ("navy", "Blue"),
    ("blue", "Blue"), ("cyan", "Blue"), ("aqua", "Blue"), ("teal", "Blue"), ("green", "Green"),
    ("lime", "Green"), ("mint", "Green"), ("no hair", "Bald"), ("bald", "Bald"),
]


def colour(raw):
    c = (first(raw) or "").lower()
    if not c:
        return None
    hits = [(c.find(word), name) for word, name in COLOURS if word in c]
    return min(hits)[1] if hits else None


def place(raw):
    p = current(raw)
    if not p:
        return None
    p = p.split("/")[0].strip()
    return p or None


def french(value):
    """French for the recurring shapes: families, teams, floors, servants."""
    if value in FR:
        return FR[value]
    m = re.match(r"^(\d+)(?:(?:st|nd|rd|th) Floor|F)$", value)
    if m:
        return f"{m.group(1)}{'er' if m.group(1) == '1' else 'e'} étage"
    m = re.match(r"^(.+) Family Head$", value)
    if m:
        return f"Chef de la famille {m.group(1)}"
    m = re.match(r"^(.+) Family Mothership$", value)
    if m:
        return f"Vaisseau-mère de la famille {m.group(1)}"
    m = re.match(r"^(.+)'s (Bodyguard|Gang|Pack|Warship|Private Teacher|student)$", value)
    if m:
        word = {"Bodyguard": "Garde du corps", "Gang": "Bande", "Pack": "Meute", "Warship": "Navire de guerre",
                "Private Teacher": "Professeur particulier", "student": "Élève"}[m.group(2)]
        return f"{word} de {m.group(1)}"
    m = re.match(r"^(.+) Family$", value)
    if m:
        return f"Famille {m.group(1)}"
    m = re.match(r"^Team (.+)$", value)
    if m:
        return f"Équipe {m.group(1)}"
    m = re.match(r"^(.+)'s Servants$", value)
    if m:
        return f"Serviteurs de {m.group(1)}"
    return None


REF = re.compile(r"(?:Vol\.?\s*(\d)\s*)?Ch\.?\s*0*(\d+)", re.I)


def quotes(text, section):
    """{(volume, chapter): [quote, …]} from a page's quote section."""
    m = re.search(r"^==\s*" + section + r"\s*==(.*?)(?=^==[^=]|\Z)", text, re.S | re.M)
    if not m:
        return {}
    out = {}
    for line in m.group(1).split("\n"):
        if not line.startswith("*"):
            continue
        cit = re.search(r"\{\{Cit\|([^|}]+)\|[^|}]*\|([^}]*)\}\}", line)
        if cit:
            body, ref = cit.group(1), cit.group(2)
        else:
            q = re.search(r"''+\"?(.+?)\"?''+", line)
            if not q:
                continue
            body, ref = q.group(1), line[q.end():]
        r = REF.search(ref)
        if not r:
            continue
        body = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", body)
        body = re.sub(r"<[^>]+>|''+", "", body).strip(' "“”«»')
        body = re.sub(r"\s+", " ", body)
        if 12 <= len(body) <= 170:
            out.setdefault((int(r.group(1) or 1), int(r.group(2))), []).append(body)
    return out


# French for the quotes the French wiki does not carry (translated for the game).
QUOTES_FR = json.load(open(os.path.join(HERE, "tog_quotes_fr.json")))


def quote_pair(en_text, fr_text, names):
    """
    One quote for the Value game, and its French. A quote the French wiki also
    has (same chapter, the only one on each side) wins; otherwise the shortest
    English one, translated in tog_quotes_fr.json. Quotes that say the
    speaker's own name are skipped — they would give the answer away.
    """
    tokens = {t.lower() for n in names for t in re.split(r"[\s'-]+", n) if len(t) > 2}

    def fair(q):
        # A quote cut short by nested italics ends mid-sentence: skip it.
        return 20 <= len(q) <= 140 and q[-1] in ".!?…" and not any(re.search(rf"\b{re.escape(t)}\b", q.lower()) for t in tokens)

    en, fr = quotes(en_text, "Quotes"), quotes(fr_text, "Citations")
    pairs = [
        (en[k][0], fr[k][0])
        for k in en
        if k in fr and len(en[k]) == 1 and len(fr[k]) == 1 and fair(en[k][0])
    ]
    if pairs:
        return min(pairs, key=lambda p: len(p[0]))
    alone = sorted((q for qs in en.values() for q in qs if fair(q)), key=len)
    return (alone[0], QUOTES_FR.get(alone[0])) if alone else (None, None)


def portrait(entry):
    url = entry.get("pageimage") or next((i["url"] for i in entry["imgs"] if i.get("url")), None)
    if not url:
        return None
    return re.sub(r"/revision/latest(?=\?|$)", "/revision/latest/scale-to-width-down/400", url)


def slug(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def main():
    report = {"dropped": {}}
    chars, fr_values = [], {}
    ranked = sorted(RAW.values(), key=lambda e: (e["title"] not in EASY, -e["length"]))
    titles = [e["title"] for e in ranked]
    en_text = {t: wiki.wikitext(p) for t, p in wiki.pages("tog-en", titles, props="revisions").items()}
    fr_titles = [e["fr_title"] for e in ranked if e.get("fr_title")]
    fr_text = {t: wiki.wikitext(p) for t, p in wiki.pages("tog-fr", fr_titles, props="revisions").items()}
    minor_lpb = 0
    for entry in ranked:
        title = entry["title"]
        name = NAME.get(title, title)
        ib = raw_ib(title, "tog-en")
        fr_ib = raw_ib(entry["fr_title"], "tog-fr") if entry.get("fr_title") else {}
        image = portrait(entry)
        g = gender(ib.get("gender"), entry["cats"])
        arc = debut_arc(ib.get("first_appearance")) or debut_arc(fr_ib.get("première"))
        missing = [k for k, v in (("image", image), ("gender", g), ("debut", arc)) if not v]
        if missing:
            report["dropped"][name] = missing
            continue
        easy = title in EASY
        if not easy and name.startswith("Lo Po Bia "):
            minor_lpb += 1
            if minor_lpb > MAX_MINOR_LO_PO_BIA:
                report["dropped"][name] = ["minor Lo Po Bia"]
                continue
        quote, fr_quote = quote_pair(
            en_text.get(title, ""),
            fr_text.get(entry.get("fr_title"), ""),
            [name, title, *ALIASES.get(title, [])],
        )
        c = {
            "id": slug(name),
            "name": name,
            "difficulty": 1 if easy else 2,
            "aliases": list(ALIASES.get(title, [])),
            "image": image,
            "gender": g,
            "species": species(ib.get("species")),
            "affiliation": current(ib.get("affiliations")),
            "family": family(name, ib.get("family")),
            "rank": rank(ib.get("ranking")),
            "position": position(ib.get("position")),
            "debutArc": arc,
            "status": status(ib.get("status")),
            "age": age(ib.get("age")),
            "hairColor": colour(ib.get("hair_color")),
            "eyeColor": colour(ib.get("eye_color")),
            "location": place(ib.get("location")),
            "occupation": current(ib.get("occupation")),
            "sobriquet": first(ib.get("sobriquet")),
            "quote": quote,
        }
        if quote and fr_quote:
            fr_values[quote] = fr_quote
        # French: the page title, and the nickname the FR wiki gives.
        if entry.get("fr_title"):
            fr_name = re.sub(r"\s*\(.*?\)", "", entry["fr_title"].split("/")[-1]).strip()
            if fr_name and fr_name != name and fr_name != title:
                fr_values.setdefault(name, fr_name)
                if fr_name not in c["aliases"]:
                    c["aliases"].append(fr_name)
            fr_nick = first(fr_ib.get("surnom"))
            if c["sobriquet"] and fr_nick and fr_nick != c["sobriquet"]:
                fr_values.setdefault(c["sobriquet"], fr_nick.strip('"«» '))
        c["aliases"] = [a for a in dict.fromkeys(c["aliases"]) if a != name]
        chars.append({k: v for k, v in c.items() if v not in (None, [], "")})
        if len(chars) >= MAX_CHARACTERS:
            break

    os.makedirs(os.path.join(OUT, "i18n"), exist_ok=True)
    with open(os.path.join(OUT, "characters.json"), "w") as f:
        f.write("[\n" + ",\n".join("  " + json.dumps(c, ensure_ascii=False) for c in chars) + "\n]\n")

    used = {v for c in chars for k, v in c.items() if isinstance(v, str) and k not in ("id", "image")}
    values = {}
    for v in used:
        fr_word = french(v)
        if fr_word and fr_word != v:
            values[v] = fr_word
    values.update(fr_values)
    # The value map is shared by every column, names included: a colour must
    # not turn the character called "White" into "Blanc".
    names = {c["name"] for c in chars}
    for clash in names & values.keys() - fr_values.keys():
        del values[clash]
    fr = {
        "attributes": {
            "image": "Photo", "name": "Nom", "gender": "Genre", "species": "Espèce", "affiliation": "Affiliation",
            "family": "Famille", "rank": "Rang", "position": "Position", "debutArc": "Arc d'apparition",
            "status": "Statut", "age": "Âge", "hairColor": "Cheveux", "eyeColor": "Yeux", "location": "Lieu",
            "occupation": "Occupation", "sobriquet": "Surnom", "quote": "Citation",
        },
        "values": dict(sorted(values.items())),
    }
    # `games` (what the universe calls its mini games) is hand-written: carry it over.
    fr_path = os.path.join(OUT, "i18n/fr.json")
    if os.path.exists(fr_path):
        fr = {"attributes": fr["attributes"], "games": json.load(open(fr_path)).get("games", {}), "values": fr["values"]}
    json.dump(fr, open(fr_path, "w"), ensure_ascii=False, indent=2)
    open(os.path.join(OUT, "i18n/fr.json"), "a").write("\n")

    report["quotes_to_translate"] = [c["quote"] for c in chars if c.get("quote") and c["quote"] not in values]
    report["untranslated"] = sorted(v for v in used if v not in values and v not in {c["name"] for c in chars})
    json.dump(report, open(os.path.join(HERE, ".cache/tog_report.json"), "w"), ensure_ascii=False, indent=1)
    easy = sum(c["difficulty"] == 1 for c in chars)
    print(f"{len(chars)} characters ({easy} easy), {len(report['dropped'])} dropped", file=sys.stderr)


if __name__ == "__main__":
    main()
