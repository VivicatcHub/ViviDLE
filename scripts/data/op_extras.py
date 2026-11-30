"""Add devil fruit names, status and occupation to the One Piece dataset.

Reads the EN + FR infobox of every character already in
`public/data/onepiece/characters.json` and fills, in place:

- `devilFruit` — the romanised fruit name ("Gomu Gomu no Mi"), the Value
  game's One Piece clue. Only for characters whose `fruitType` is not "None".
- `status` — Alive / Deceased / Unknown, a hint field.
- `occupation` — the first current occupation, a hint field.

It also turns `bounty` from millions (with decimals) into whole berries, and
adds the French spelling of every new status/occupation to `i18n/fr.json`.
Idempotent: a second run gives the same files.
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import wiki  # noqa: E402
from op_fetch import infobox  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "../../public/data/onepiece")
CHARS = os.path.join(DATA, "characters.json")
FR = os.path.join(DATA, "i18n/fr.json")

# Game names whose wiki page title differs (reverse of op_build.NAME).
TITLE = {"Kaido": "Kaidou", "Marco": "Polo Marco", "Kozuki Oden": "Kouzuki Oden", "Izo": "Izou",
         "Imu": "Nerona Imu", "Don Krieg": "Krieg", "Kozuki Momonosuke": "Kouzuki Momonosuke",
         "Kozuki Hiyori": "Kouzuki Hiyori", "Kozuki Toki": "Kouzuki Toki", "Tama": "Kurozumi Tama",
         "Sir Crocodile": "Crocodile", "Kuina": "Shimotsuki Kuina"}

STATUS = {"Alive": "Vivant", "Deceased": "Décédé", "Unknown": "Inconnu"}
# The wiki's first current occupation, where it misses the point.
OCCUPATION_OVERRIDE = {"Shanks": "Emperor", "Marshall D. Teach": "Emperor", "Charlotte Linlin": "Emperor",
                       "Kaido": "Emperor", "Pirate Captain/Admiral": "Pirate Captain"}

# Hand-written French for every occupation the dataset uses: the FR wiki lists
# occupations in a different order, so pairing them by position mistranslates.
OCCUPATION_FR = {
    "2nd Division Commander": "Commandant de la 2e flotte", "4th Division Commander": "Commandant de la 4e flotte",
    "Admiral": "Amiral", "Adventurer": "Aventurier", "All-Star": "All-Star", "Archaeologist": "Archéologue",
    "Army Commander of the Revolutionary Army": "Commandant de l'Armée révolutionnaire",
    "Bar Owner": "Patronne de bar", "Bartender": "Gérante de bar", "Caesar's secretary": "Secrétaire de Caesar",
    "Captain": "Capitaine", "Captain of SWORD": "Capitaine de SWORD",
    "Captain of the First Ship of the Straw Hat Grand Fleet": "Capitaine du 1er navire de la Grande Flotte",
    "Captain of the Guardians": "Capitaine des Gardiens", "Captain of the Kuja Pirates": "Capitaine des Kuja",
    "Captain of the Second Ship of the Straw Hat Grand Fleet": "Capitaine du 2e navire de la Grande Flotte",
    "Chief of Staff of the Revolutionary Army": "Chef d'état-major de l'Armée révolutionnaire",
    "Cipher Pol Agent": "Agent du Cipher Pol", "Co-Head of the World Government": "Co-dirigeant du Gouvernement mondial",
    "Coating Mechanic": "Mécanicien de revêtement", "Combatant": "Combattant",
    "Commander of Royal Guards": "Commandant de la Garde royale", "Cook": "Cuisinier", "Daimyo": "Daimyo",
    "Daimyo of Ringo": "Daimyo de Ringo", "Doctor": "Médecin", "Dyer": "Teinturier",
    "East Army Commander of the Revolutionary Army": "Commandante de l'Armée de l'Est",
    "Emperor": "Empereur", "Explorer": "Explorateur", "Fashion designing apprentice": "Apprentie styliste",
    "Fleet Admiral": "Amiral en chef", "G Army Commander of the Revolutionary Army": "Commandant de l'Armée G",
    "God of Skypiea": "Dieu de Skypiea", "Governor-General": "Gouverneur général",
    "Head-Doctor of the Sakura Kingdom": "Médecin-chef du royaume de Sakura",
    "Inspector General": "Inspecteur général", "King of Arabasta": "Roi d'Alabasta",
    "King of the Evil Black Drum Kingdom": "Roi du royaume de Black Drum",
    "King of the Germa Kingdom": "Roi du royaume de Germa", "King of the Ryugu Kingdom": "Roi du royaume Ryugu",
    "King of the World": "Roi du monde", "Kunoichi": "Kunoichi", "Kunoichi in training": "Apprentie kunoichi",
    "Leader of SSG": "Chef du SSG", "Lieutenant Commander": "Capitaine de corvette",
    "Marine Captain": "Capitaine de la Marine", "Marine Commander": "Commandant de la Marine",
    "Master Swordsman": "Maître épéiste", "Medical student": "Étudiante en médecine",
    "Mikan Farmer": "Cultivatrice de mandarines", "Mountain Bandit Boss": "Cheffe des bandits des montagnes",
    "Musician": "Musicien", "Navigator": "Navigatrice", "Oiran": "Oiran", "Pirate": "Pirate",
    "Pirate Captain": "Capitaine pirate", "Pirate Executive Officer": "Officier exécutif pirate",
    "Pirate Officer": "Officier pirate", "Pirate Special Officer": "Officière spéciale pirate",
    "President of the Galley-La Company": "Président de la Galley-La Company", "Prince": "Prince",
    "Princess": "Princesse", "Princess of Arabasta": "Princesse d'Alabasta",
    "Princess of Dressrosa": "Princesse de Dressrosa", "Princess of the Ryugu Kingdom": "Princesse du royaume Ryugu",
    "Queen of Newkama Land": "Reine du Newkama Land", "Queen of the Ryugu Kingdom": "Reine du royaume Ryugu",
    "Rear Admiral": "Contre-amiral", "Reporter": "Reporter",
    "Revolutionary Army Officer": "Officière de l'Armée révolutionnaire",
    "Ruler of Mokomo Dukedom": "Souveraine du duché de Mokomo", "Samurai": "Samouraï",
    "Scientist": "Scientifique", "Shandia Warrior": "Guerrier shandia", "Shinuchi": "Shinuchi",
    "Shipwright": "Charpentier", "Shogun": "Shogun", "Sniper": "Tireur d'élite",
    "Spy of the Kurozumi Family": "Espion de la famille Kurozumi",
    "Supreme Commander of the Revolutionary Army": "Commandant suprême de l'Armée révolutionnaire",
    "Sweet Commander": "Commandant Sweet", "Takoyaki seller": "Vendeur de takoyaki",
    "Titanic Captain": "Capitaine titanesque", "Trainee Swordsman": "Apprentie épéiste",
    "Vice Admiral": "Vice-amiral", "Vice President of Galley-La": "Vice-président de Galley-La",
    "Vice Warden": "Directeur adjoint", "Yakuza Boss": "Chef yakuza",
}

FORMER = re.compile(r"former|temporar|disbanded|retired|resigned|defected|anciennement|temporairement", re.I)


def first_line(v):
    return (v or "").split("\n")[0].strip()


def fruit_name(ib):
    name = first_line(ib.get("dfname"))
    name = re.split(r"\s*[(;]", name)[0].strip(" ,")
    return name or None


def status(ib):
    s = first_line(ib.get("status"))
    for key in STATUS:
        if key.lower() in s.lower():
            return key
    return None


def current_entry(raw, sep):
    for entry in re.split(sep, raw or ""):
        entry = entry.strip()
        if not entry or FORMER.search(entry):
            continue
        entry = re.sub(r"\s*\(.*?\)", "", entry).strip(" ;,")
        if entry:
            return entry
    return None


def main():
    chars = json.load(open(CHARS))
    fr = json.load(open(FR))
    values = fr.setdefault("values", {})
    fr.setdefault("attributes", {}).update(
        {"devilFruit": "Nom du fruit", "status": "Statut", "occupation": "Profession"}
    )

    names = [TITLE.get(c["name"], c["name"]) for c in chars]
    pages = wiki.pages("onepiece-en", names, props="langlinks|info")
    missing = []
    for c, name in zip(chars, names):
        page = pages[name]
        if page.get("missing"):
            missing.append(c["name"])
            continue
        ib, _ = infobox("onepiece-en", page["title"])

        if c.get("fruitType") not in (None, "", "None"):
            c["devilFruit"] = fruit_name(ib)
        c["status"] = status(ib)
        occ = current_entry(ib.get("occupation"), r"[;\n]")
        occ = OCCUPATION_OVERRIDE.get(c["name"], OCCUPATION_OVERRIDE.get(occ, occ))
        c["occupation"] = occ
        if occ and occ not in OCCUPATION_FR:
            print("no French for occupation:", occ, file=sys.stderr)

    # Bounties used to be stored in millions; now whole berries. Only convert a
    # dataset still in millions, so a second run leaves berries alone.
    bounties = [c["bounty"] for c in chars if isinstance(c.get("bounty"), (int, float))]
    in_millions = bounties and max(bounties) < 1_000_000
    for c in chars:
        if in_millions and isinstance(c.get("bounty"), (int, float)):
            c["bounty"] = int(round(c["bounty"] * 1_000_000))
        for k in ("devilFruit", "status", "occupation"):
            if c.get(k) is None:
                c.pop(k, None)

    for en, fr_word in {**STATUS, **OCCUPATION_FR}.items():
        if en != fr_word:
            values.setdefault(en, fr_word)
    values.pop("M berries", None)
    values.setdefault("berries", "berrys")
    fr["values"] = dict(sorted(values.items()))

    with open(CHARS, "w") as f:  # one character per line, like op_final.py
        f.write("[\n" + ",\n".join("  " + json.dumps(c, ensure_ascii=False) for c in chars) + "\n]\n")
    json.dump(fr, open(FR, "w"), ensure_ascii=False, indent=2)
    open(FR, "a").write("\n")
    if missing:
        print("MISSING on wiki:", ", ".join(missing), file=sys.stderr)


if __name__ == "__main__":
    main()
