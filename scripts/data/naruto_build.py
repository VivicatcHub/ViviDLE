"""Turn raw Narutopedia data into characters.json entries + a diff report."""
import collections
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from naruto_fetch import clean, split_items  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = json.load(open(os.path.join(HERE, ".cache/naruto_raw.json")))
CHAPTER_ARCS = json.load(open(os.path.join(HERE, ".cache/naruto_chapter_arcs.json")))
CURRENT = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/data/naruto/characters.json")))

DROP = {"Raiga Kurosuki", "Motoi"}

VILLAGES = {
    "Konohagakure": "Konoha", "Sunagakure": "Suna", "Kirigakure": "Kiri", "Kumogakure": "Kumo",
    "Iwagakure": "Iwa", "Amegakure": "Ame", "Otogakure": "Oto", "Takigakure": "Taki",
    "Kusagakure": "Kusa", "Yugakure": "Yu", "Uzushiogakure": "Uzushio", "Land of Iron": "Land of Iron",
    "Akatsuki": "Akatsuki", "Root": "Root", "Mount Myōboku": "Mount Myōboku",
    "Ryūchi Cave": "Ryūchi Cave", "Shikkotsu Forest": "Shikkotsu Forest",
    "Land of Waves": "Land of Waves",
}

BASIC = {"Fire Release": "Fire", "Wind Release": "Wind", "Lightning Release": "Lightning",
         "Earth Release": "Earth", "Water Release": "Water"}

KG_TYPE = {
    "Sharingan": "Dōjutsu", "Mangekyō Sharingan": "Dōjutsu", "Eternal Mangekyō Sharingan": "Dōjutsu",
    "Byakugan": "Dōjutsu", "Rinnegan": "Dōjutsu", "Tenseigan": "Dōjutsu", "Rinne Sharingan": "Dōjutsu",
    "Wood Release": "Nature Transformation", "Lava Release": "Nature Transformation",
    "Magnet Release": "Nature Transformation", "Boil Release": "Nature Transformation",
    "Storm Release": "Nature Transformation", "Explosion Release": "Nature Transformation",
    "Ice Release": "Nature Transformation", "Scorch Release": "Nature Transformation",
    "Dust Release": "Nature Transformation",
    "Shikotsumyaku": "Body Enhancement", "Jūgo's Clan's Kekkei Genkai": "Body Enhancement",
    "Sakon and Ukon's Kekkei Genkai": "Body Enhancement",
}

CLASSIFICATIONS = {"Sensor Type", "Jinchūriki", "Missing-nin", "Sage", "S-rank", "Summon",
                   "Tailed Beast", "Medical-nin", "Pseudo-Jinchūriki", "Sannin", "Mercenary Ninja",
                   "Hunter-nin", "Samurai"}

RANKS = ["Academy Student", "Genin", "Chūnin", "Tokubetsu Jōnin", "Jōnin", "Anbu", "Kage"]

NAME_OVERRIDE = {"Monkey King: Enma": "Enma"}

# Name every fan knows -> Easy (1); the rest -> Hard (2)
EASY = {
    "Naruto Uzumaki", "Sasuke Uchiha", "Sakura Haruno", "Kakashi Hatake", "Itachi Uchiha",
    "Minato Namikaze", "Madara Uchiha", "Obito Uchiha", "Hinata Hyūga", "Jiraiya",
    "Shikamaru Nara", "Neji Hyūga", "Tobirama Senju", "Hashirama Senju", "Deidara", "Gaara",
    "Sasori", "Might Guy", "Hidan", "Rock Lee", "Kushina Uzumaki", "Orochimaru", "Kurama",
    "Zabuza Momochi", "Nagato", "Kaguya Ōtsutsuki", "Iruka Umino", "Tsunade", "Haku", "Tenten",
    "Yamato", "Kisame Hoshigaki", "Konan", "Temari", "Sai", "Killer B", "Hiruzen Sarutobi",
    "Kiba Inuzuka", "Kakuzu", "Ino Yamanaka", "Kankurō", "Kabuto Yakushi", "Shino Aburame",
    "Suigetsu Hōzuki", "Asuma Sarutobi", "Konohamaru Sarutobi", "Akamaru", "Karin",
    "Danzō Shimura", "Black Zetsu", "Chōji Akimichi", "Jūgo", "Kimimaro", "Shisui Uchiha",
    "Kurenai Yūhi", "A (Fourth Raikage)", "Ōnoki", "Mei Terumi", "Pakkun", "Gamabunta",
    "Shizune", "Anko Mitarashi", "Rin Nohara", "Yahiko", "Hagoromo Ōtsutsuki", "Gyūki",
    "Shukaku", "Ten-Tails", "White Zetsu", "Hiashi Hyūga", "Teuchi", "Might Duy",
    "Fugaku Uchiha", "Izuna Uchiha", "Indra Ōtsutsuki", "Asura Ōtsutsuki", "Darui",
    "Hanabi Hyūga", "Ibiki Morino", "Tazuna", "Inari", "Mizuki", "Gamakichi", "Katsuyu",
    "Manda",
}

EXTRA_ALIASES = {
    "Nagato": ["Pain", "Pein"],
    "Obito Uchiha": ["Tobi", "Masked Man"],
    "Kurama": ["Nine-Tails", "Kyūbi"],
    "Shukaku": ["One-Tail", "Ichibi"],
    "Matatabi": ["Two-Tails", "Nibi"],
    "Isobu": ["Three-Tails", "Sanbi"],
    "Son Gokū": ["Four-Tails", "Yonbi"],
    "Kokuō": ["Five-Tails", "Gobi"],
    "Saiken": ["Six-Tails", "Rokubi"],
    "Chōmei": ["Seven-Tails", "Nanabi"],
    "Gyūki": ["Eight-Tails", "Hachibi"],
    "Ten-Tails": ["Jūbi"],
    "Might Guy": ["Gai", "Maito Gai", "Guy Sensei"],
    "Might Duy": ["Maito Dai"],
    "Killer B": ["Killer Bee", "Bee"],
    "A (Fourth Raikage)": ["A", "Ay", "Fourth Raikage"],
    "A (Third Raikage)": ["Third Raikage"],
    "Hiruzen Sarutobi": ["Third Hokage", "Sandaime", "Hokage"],
    "Hashirama Senju": ["First Hokage", "Shodaime"],
    "Tobirama Senju": ["Second Hokage", "Nidaime"],
    "Minato Namikaze": ["Fourth Hokage", "Yondaime", "Yellow Flash"],
    "Tsunade": ["Fifth Hokage", "Godaime"],
    "Kakashi Hatake": ["Sixth Hokage", "Copy Ninja"],
    "Naruto Uzumaki": ["Seventh Hokage"],
    "Yamato": ["Tenzō", "Kinoe"],
    "Jiraiya": ["Pervy Sage", "Ero-Sennin"],
    "Sasori": ["Sasori of the Red Sand", "Akasuna no Sasori"],
    "Rasa": ["Fourth Kazekage"],
    "Third Kazekage": ["Sandaime Kazekage"],
    "Gaara": ["Fifth Kazekage"],
    "Mu": ["Second Tsuchikage"],
    "Ōnoki": ["Third Tsuchikage"],
    "Kurotsuchi": ["Fourth Tsuchikage"],
    "Gengetsu Hōzuki": ["Second Mizukage"],
    "Yagura Karatachi": ["Fourth Mizukage"],
    "Mei Terumi": ["Fifth Mizukage"],
    "Chōjūrō": ["Sixth Mizukage"],
    "Darui": ["Fifth Raikage"],
    "Black Zetsu": ["Zetsu"],
    "White Zetsu": ["Zetsu"],
    "Hanzō": ["Hanzō of the Salamander"],
    "Sakon and Ukon": ["Sakon", "Ukon"],
    "Enma": ["Monkey King Enma"],
    "Kaguya Ōtsutsuki": ["Rabbit Goddess"],
    "Hagoromo Ōtsutsuki": ["Sage of the Six Paths", "Rikudō Sennin"],
    "Danzō Shimura": ["Danzo"],
}


def items(fields, key, drop_notes=()):
    out = []
    for it, note in split_items(fields.get(key, "")):
        if any(n.lower() in note.lower() for n in drop_notes):
            continue
        out.append(it)
    return out


def top_age(text):
    if not text:
        return None
    nums = [int(n) for n in re.findall(r"\d+", text.split("~")[0])]
    return max(nums) if nums else None


def arc_for(chapter):
    if chapter is None:
        return None
    arcs = CHAPTER_ARCS.get(str(chapter)) or []
    arc = arcs[0] if arcs else None
    if not arc:
        return "Epilogue" if chapter == 700 else None
    return arc.replace(" (Arc)", "")


ANIME_PART1_ARCS = [(1, 19, "Prologue — Land of Waves"), (20, 67, "Chūnin Exams"),
                    (68, 80, "Konoha Crush"), (81, 100, "Search for Tsunade"),
                    (107, 135, "Sasuke Recovery Mission")]


def jutsu_types(jutsu):
    c = collections.Counter()
    for info in jutsu.values():
        if "Cooperation Ninjutsu" in info["classification"]:
            continue
        for cl in info["classification"]:
            c[cl] += 1
    out = []
    if c["Ninjutsu"] >= 3:
        out.append("Ninjutsu")
    if c["Genjutsu"] >= 2:
        out.append("Genjutsu")
    if c["Taijutsu"] >= 2:
        out.append("Taijutsu")
    if not out:
        best = max(["Ninjutsu", "Genjutsu", "Taijutsu"], key=lambda k: c[k])
        if c[best]:
            out.append(best)
    return out


def build(req, raw, fr_title):
    f = raw["fields"]
    title = raw["title"]
    name = NAME_OVERRIDE.get(title, title)
    gender = f.get("gender", "").strip() or "Other"
    if gender not in ("Male", "Female"):
        gender = "Other"

    aff = []
    for a in items(f, "affiliations", drop_notes=("Anime only", "Novel only")):
        if a in VILLAGES and VILLAGES[a] not in aff:
            aff.append(VILLAGES[a])

    kgs = []
    for key in ("Kekkei Genkai", "Kekkei Tota", "Kekkei Mora"):
        for k in items(f, key, drop_notes=("Novel only",)):
            if k not in kgs:
                kgs.append(k)
    kg_types = []
    for k in kgs:
        t = KG_TYPE.get(k)
        if t and t not in kg_types:
            kg_types.append(t)

    natures = []
    for n in items(f, "nature type", drop_notes=("Novel only",)):
        if n in BASIC and BASIC[n] not in natures:
            natures.append(BASIC[n])

    classes = []
    for cl in items(f, "classification", drop_notes=("Novel only",)):
        cl = cl.split("<!--")[0].strip()
        if cl in CLASSIFICATIONS and cl not in classes:
            classes.append(cl)

    rank = None
    for key in ("rank-part2", "rank-part1", "rank-part3", "rank-last"):
        vals = [r for r in items(f, key) if r in RANKS]
        if vals:
            rank = max(vals, key=RANKS.index)
            break

    age = top_age(f.get("age-part2")) or top_age(f.get("age-part1"))

    debut = None
    if f.get("manga type", "").strip() == "Chapter":
        m = re.match(r"\d+", f.get("manga debut", "").strip())
        debut = int(m.group()) if m else None
    arc = arc_for(debut)
    if arc is None and f.get("shippuden", "No") == "No":
        ep = re.match(r"\d+", f.get("anime debut", "").strip())
        if ep:
            for a, b, label in ANIME_PART1_ARCS:
                if a <= int(ep.group()) <= b:
                    arc = label

    status = f.get("deceased state", "").strip() or None

    occs = [o for o in items(f, "occupations", drop_notes=("Former", "Anime only", "Novel only", "Retired"))]
    species = f.get("species", "").strip()
    species = None if species in ("", "Human") else clean(species)

    out = {
        "name": name,
        "gender": gender,
        "affiliations": aff,
        "kekkei-genkais": kgs,
        "kekkei-genkais-type": kg_types,
        "ninja-rank": rank,
        "age": age,
        "debut": debut,
        "classifications": classes,
        "nature-types": natures,
        "status": status,
        "occupations": occs,
        "jutsus-types": jutsu_types(raw["jutsu"]),
        "debut-arc": arc,
        "species": species,
        "fr_name": fr_title,
        "wiki_image": raw["image"],
        "wiki_title": title,
    }
    return out


def main():
    built = {}
    for req, raw in RAW["data"].items():
        if req in DROP:
            continue
        built[req] = build(req, raw, raw["fr_title"])
    json.dump(built, open(os.path.join(HERE, ".cache/naruto_built.json"), "w"), ensure_ascii=False, indent=1)
    print(len(built), "built")


if __name__ == "__main__":
    main()
