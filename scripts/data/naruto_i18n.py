"""Write public/data/naruto/i18n/fr.json from the verified data + FR wiki terms."""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "data", "naruto")
OLD = json.load(open(os.path.join(ROOT, "i18n", "fr.json")))
CHARS = json.load(open(os.path.join(ROOT, "characters.json")))
CONFIG = json.load(open(os.path.join(ROOT, "config.json")))
NAMES_QUOTES = json.load(open(os.path.join(HERE, ".cache/naruto_fr_values.json")))

ATTRIBUTES = {
    **OLD["attributes"],
    "occupation": "Profession",
    "signature-jutsu": "Jutsu signature",
    "species": "Espèce",
}

VOCAB = {
    # gender / status
    "Male": "Homme", "Female": "Femme", "Other": "Autre",
    "Alive": "Vivant", "Deceased": "Mort", "Incapacitated": "Neutralisé",
    # natures
    "Fire": "Feu", "Wind": "Vent", "Lightning": "Foudre", "Water": "Eau", "Earth": "Terre",
    # affiliations
    "Land of Iron": "Pays du Fer", "Root": "Racine", "Mount Myōboku": "Mont Myôboku",
    "Ryūchi Cave": "Grotte Ryûchi", "Shikkotsu Forest": "Forêt de Shikkotsu", "Land of Waves": "Pays des Vagues",
    # kekkei genkai
    "Mangekyō Sharingan": "Mangekyô Sharingan", "Eternal Mangekyō Sharingan": "Mangekyô Sharingan Éternel",
    "Wood Release": "Mokuton", "Lava Release": "Yôton", "Magnet Release": "Jiton", "Boil Release": "Futton",
    "Storm Release": "Ranton", "Explosion Release": "Bakuton", "Ice Release": "Hyôton",
    "Scorch Release": "Shakuton", "Dust Release": "Jinton",
    "Jūgo's Clan's Kekkei Genkai": "Kekkei Genkai du Clan de Jûgo",
    "Sakon and Ukon's Kekkei Genkai": "Kekkei Genkai de Sakon et Ukon",
    "Dōjutsu": "Dôjutsu", "Nature Transformation": "Nature de Chakra", "Body Enhancement": "Amélioration Corporelle",
    # classifications (the two hand-written ones are kept from the previous file)
    "Sensor Type": OLD["values"].get("Sensor Type", "Type Sensoriel"),
    "Missing-nin": OLD["values"].get("Missing-nin", "Nukenin"),
    "Jinchūriki": "Jinchûriki", "Sage": "Ermite", "S-rank": "Rang S", "Summon": "Invocation",
    "Tailed Beast": "Bijû", "Medical-nin": "Ninja Médecin", "Pseudo-Jinchūriki": "Pseudo-Jinchûriki",
    "Mercenary Ninja": "Ninja Mercenaire", "Hunter-nin": "Chasseur de Déserteurs", "Samurai": "Samouraï",
    # ranks
    "Academy Student": "Étudiant à l'Académie", "Chūnin": "Chûnin", "Tokubetsu Jōnin": "Tokubetsu Jônin",
    "Jōnin": "Jônin",
    # arcs (FR Narutopedia titles)
    "Prologue — Land of Waves": "Prologue — Pays des Vagues",
    "Chūnin Exams": "Examen Chûnin",
    "Konoha Crush": "Invasion de Konoha",
    "Search for Tsunade": "Recherche de Tsunade",
    "Sasuke Recovery Mission": "Mission de Récupération de Sasuke",
    "Kazekage Rescue Mission": "Mission de Sauvetage du Kazekage",
    "Tenchi Bridge Reconnaissance Mission": "Sasuke et Saï",
    "Akatsuki Suppression Mission": "Hidan et Kakuzu",
    "Itachi Pursuit Mission": "Poursuite d'Itachi",
    "Tale of Jiraiya the Gallant": "Histoire de l'héroïque Jiraya",
    "Fated Battle Between Brothers": "Combat fatidique entre frères",
    "Pain's Assault": "Invasion de Pain",
    "Five Kage Summit": "Sommet des Cinq Kage",
    "Fourth Shinobi World War: Countdown": "Quatrième Grande Guerre Ninja : Prémices",
    "Fourth Shinobi World War: Confrontation": "Quatrième Grande Guerre Ninja : Affrontement",
    "Fourth Shinobi World War: Climax": "Quatrième Grande Guerre Ninja : Paroxysme",
    "Birth of the Ten-Tails' Jinchūriki": "Naissance du Jinchûriki de Jûbi",
    "Kaguya Ōtsutsuki Strikes": "Kaguya Ôtsutsuki Attaque",
    # species
    "Toad": "Crapaud", "Slug": "Limace", "Snake": "Serpent", "Monkey": "Singe", "Pig": "Cochon",
    "Turtle": "Tortue", "Celestial Being": "Être Céleste", "Celestial Being-Human hybrid": "Hybride Être Céleste-Humain",
    "Artificial Human": "Humain Artificiel", "Mutated Human": "Humain Muté",
    "Mixed horse and dolphin": "Hybride cheval-dauphin",
    # occupations
    "Academy Headmaster": "Directeur de l'Académie", "Academy Teacher": "Professeur à l'Académie",
    "Akatsuki Leader": "Chef de l'Akatsuki", "Akatsuki Spy": "Espion de l'Akatsuki",
    "Akatsuki Treasurer": "Trésorier de l'Akatsuki", "Ambassador": "Ambassadrice",
    "Anbu Captain": "Capitaine de l'Anbu", "Businessman": "Homme d'affaires",
    "Caretaker at the Konoha Orphanage": "Responsable de l'orphelinat de Konoha", "Carpenter": "Charpentier",
    "Chūnin Exams Assistant": "Assistant de l'Examen Chûnin", "Chūnin Exams Proctor": "Examinateur de l'Examen Chûnin",
    "Co-founder of Konohagakure": "Cofondateur de Konoha", "Councillor": "Membre du Conseil",
    "Counsellor": "Membre du Conseil",
    "Director of Konoha Children Mental Health Clinic": "Directrice de la clinique de santé mentale infantile de Konoha",
    "Fifth Kazekage's Bodyguard": "Garde du corps du Cinquième Kazekage",
    "Fifth Mizukage's Bodyguard": "Garde du corps de la Cinquième Mizukage",
    "Fifth Raikage's Bodyguard": "Garde du corps du Cinquième Raikage",
    "First Division Commander of the Allied Shinobi Forces": "Général de la Première Division de l'Alliance Shinobi",
    "Second Division Commander of the Allied Shinobi Forces": "Général de la Deuxième Division de l'Alliance Shinobi",
    "Florist": "Fleuriste", "Founder and Leader of Otogakure": "Fondateur et chef d'Oto",
    "Founder and leader of Akatsuki": "Fondateur et chef de l'Akatsuki",
    "Fourth Raikage's Bodyguard": "Garde du corps du Quatrième Raikage", "General": "Général",
    "Guardian of Kumogakure": "Gardien de Kumo",
    "Head of the Aburame Clan": "Chef du clan Aburame", "Head of the Akimichi Clan": "Chef du clan Akimichi",
    "Head of the Hyūga Clan": "Chef du clan Hyûga", "Head of the Nara Clan": "Chef du clan Nara",
    "Head of the Senju clan": "Chef du clan Senju", "Head of the Uchiha Clan": "Chef du clan Uchiwa",
    "Head of the Yamanaka Clan": "Chef du clan Yamanaka", "Head of the Ōtsutsuki Clan": "Chef du clan Ôtsutsuki",
    "Heiress of the Hyūga Clan": "Héritière du clan Hyûga", "Hokage's Assistant": "Assistante du Hokage",
    "Hokage's Chief Aide": "Bras droit du Hokage", "Housewife": "Femme au foyer",
    "Leader of Akatsuki": "Chef de l'Akatsuki", "Leader of Root": "Chef de la Racine",
    "Leader of Sound Four": "Chef des Quatre d'Oto", "Personal Trainer": "Entraîneur personnel",
    "Police Officer": "Policier", "Priest": "Prêtre", "Princess": "Princesse", "Ramen chef": "Chef de ramen",
    "Senior": "Ancien", "Terrorist Bomber": "Poseur de bombes", "Toad Elder": "Ancien des Crapauds",
    "Tsuchikage's Bodyguard": "Garde du corps du Tsuchikage", "Village Head": "Chef du village",
    "Waitress": "Serveuse", "Weapon Seller": "Vendeuse d'armes", "Writer": "Écrivain",
}


def main():
    used = set()
    for c in CHARS:
        for k, v in c.items():
            if k in ("id", "difficulty", "image", "signature-jutsu", "aliases"):
                continue
            for item in (v if isinstance(v, list) else [v]):
                if isinstance(item, str):
                    used.add(item)
    values = {}
    for k, v in {**VOCAB, **NAMES_QUOTES}.items():
        if k in used and k != v:
            values[k] = v
    # keep any hand-written entry that still points at a value in use
    for k, v in OLD["values"].items():
        if k in used and k not in values and k != v:
            values[k] = v
    missing = sorted(u for u in used if u not in values and any(ch.isalpha() for ch in u)
                     and u not in NAMES_QUOTES)
    # `games` (what the universe calls its mini games) is hand-written: carry it over.
    out = {"attributes": ATTRIBUTES, "games": OLD.get("games", {}), "values": values}
    with open(os.path.join(ROOT, "i18n/fr.json"), "w") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(len(values), "values;", "untranslated (same in FR or proper nouns):")
    print([m for m in missing if not any(c["name"] == m for c in CHARS)])


if __name__ == "__main__":
    main()
