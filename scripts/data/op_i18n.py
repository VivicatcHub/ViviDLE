"""Write public/data/onepiece/i18n/fr.json (FR wiki terms) + add Final Saga to the config."""
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "data", "onepiece")
OLD = json.load(open(os.path.join(ROOT, "i18n", "fr.json")))
CHARS = json.load(open(os.path.join(ROOT, "characters.json")))
CREW_FR = json.load(open(os.path.join(HERE, ".cache/op_value_fr.json")))
NAMES_TITLES = json.load(open(os.path.join(HERE, ".cache/op_fr_values.json")))

CREW_OVERRIDE = {
    "Isshin Dojo": "Dojo Isshin", "Mermaid Cafe": None, "Thriller Bark Pirates": "Équipage de Thriller Bark",
    "Drum Kingdom": "Royaume de Drum", "Alabasta Kingdom": "Royaume d'Alabasta", "Wano Country": "Pays des Wa",
    "Skypiea": None, "Cipher Pol": None,
}

VOCAB = {
    "berries": "berrys",
    "Male": "Homme", "Female": "Femme", "Other": "Autre",
    "None": "Aucun",
    "Armament": "Armement", "Conqueror's": "des Rois",
    "Sky Islands": "Îles Célestes",
    # sagas (FR wiki titles)
    "Sky Island": "Skypiea", "Water 7": "Water Seven", "Summit War": "Guerre de Barbe Blanche",
    "Fish-Man Island": "Île des Hommes-Poissons", "Wano Country": "Pays des Wa", "Final Saga": "Saga Finale",
    # hair
    "Black": "Noir", "Green": "Vert", "Brown": "Brun", "Blue": "Bleu", "Red": "Roux", "Pink": "Rose",
    "White": "Blanc", "Silver": "Argenté", "Purple": "Violet", "Blond": "Blond",
    # no FR wiki version: plain translations
    "The Man With the Best Brain in the World": "L'Homme au Meilleur Cerveau du Monde",
    "Mermaid Cafe": "Café des Sirènes", "Dozing Kyoshiro": "Kyoshiro l'Endormi",
}


def main():
    used = set()
    for c in CHARS:
        for k, v in c.items():
            if k in ("id", "image", "aliases", "hairStyle", "eyeColor", "accent", "difficulty"):
                continue
            for item in v if isinstance(v, list) else [v]:
                if isinstance(item, str):
                    used.add(item)
    used.add("berries")
    values = {}
    for crew in {c["crew"] for c in CHARS}:
        fr = CREW_OVERRIDE.get(crew, CREW_FR.get(crew))
        if fr:
            fr = re.sub(r"^(L'|Le |La )", "", fr)
            fr = fr[0].upper() + fr[1:]
            if fr != crew:
                values[crew] = fr
    for k, v in {**VOCAB, **NAMES_TITLES}.items():
        if k in used and v and v != k:
            values[k] = v
    out = {"attributes": OLD["attributes"], "games": OLD.get("games", {}), "values": dict(sorted(values.items(), key=lambda kv: kv[0].lower()))}
    with open(os.path.join(ROOT, "i18n/fr.json"), "w") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
        f.write("\n")
    missing = sorted(u for u in used if u not in values and u not in {c["name"] for c in CHARS})
    print(len(values), "values; kept as-is in FR:", missing)

    # config: the sagas run to the Final Saga now
    p = os.path.join(ROOT, "config.json")
    s = open(p).read()
    if '"Final Saga"' not in s:
        s = s.replace('"Wano Country"\n      ]', '"Wano Country",\n        "Final Saga"\n      ]')
        open(p, "w").write(s)
    cfg = json.loads(s)
    order = next(a["order"] for a in cfg["attributes"] if a["key"] == "debutSaga")
    bad = {c["debutSaga"] for c in CHARS if c["debutSaga"] not in order}
    print("saga order:", order[-2:], "values outside order:", bad)


if __name__ == "__main__":
    main()
