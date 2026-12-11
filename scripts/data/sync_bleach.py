"""Bleach: rebuild the data from the Bleach Wiki (English and French) and AniList.

    python sync_bleach.py            # the characters already in the game
    python sync_bleach.py --all      # every manga character that has a picture
    python sync_bleach.py --help     # every option

Who is in: the pages of the English wiki's Characters category whose infobox gives a manga debut
in a chapter and a picture. The anime's, the films', the novels' and the games' own characters
(their "… Original Characters" categories and Anime Only), BURN THE WITCH's, and pages about a group
(Karakura High School Students), Zanpakutō spirits and Ichigo's two Zangetsu (their infobox repeats
their wielder's) are left out.

Where each field comes from (English wiki):

- image: the infobox's "2001" picture when it has year tabs (the look of most of the story), else
  its first one;
- gender: infobox;
- race: the categories Human, Shinigami, Hollow, Arrancar, Quincy, Fullbringer, Modified Soul,
  and Soul for a soul that is none of the others; an Arrancar is not listed as a
  Hollow too; "Unknown" when none applies (the Soul King);
- affiliation: the categories Gotei 13, Royal Guard, Onmitsukidō, Kidō Corps, Visored and
  Wandenreich, "Arrancar Army" for an Arrancar, Espada, Fracción or Número, "Xcution" for a
  Fullbringer, plus "Ichigo's Group" and "Urahara Shop" when the infobox's affiliation or team names
  them; "None" when empty;
- division: the infobox's Gotei 13 division, else its previous one, else the one division category;
  "None" outside the Gotei 13 or without a known division;
- rank, the highest held (former ranks included), on three ladders (see docs/datasets.md):
  - the Gotei 13: Captain-Commander (position), Captain, Lieutenant, Seated Officer (their
    categories, former included), Unseated for any other Gotei 13 member;
  - the Arrancar: Espada, Privaron Espada (categories), Número for a Número or a Fracción;
  - the Wandenreich: Emperor (Yhwach's occupation), Schutzstaffel (team), Sternritter (category),
    Soldat for any other member;
  - outside the ladders: Royal Guard (category, before any former Gotei rank), None;
- status: "Deceased" for the Deceased category, else "Alive";
- debutArc: the chapter of the infobox's manga debut, in the eight manga arcs of ARCS (chapter
  ranges of the wiki's "Arcs" page; the negative chapters of Turn Back the Pendulum are their own
  arc, published between chapters 315 and 316);
- height (cm), weight (kg): infobox, the current one;
- shikai, bankai, resurreccion, fullbring: infobox; schrift: the infobox's epithet when it reads
  "<letter>: The …". Each value names one character: when two pages give it (a Zanpakutō spirit's
  repeats its wielder's), the longer page keeps it; "Unknown", "None", "Not Yet Achieved" and the like
  are no value;
- aliases: the English wiki's redirects to the page, plus the French page's title.

French: the character's French page (its language link, else the same title on the French wiki),
then dictionaries/bleach.fr.json (races, ranks, divisions, arcs, groups). Releases, Schrifts and
Fullbrings keep their names, as in the French edition.
"""
import difflib
import re
import sys

from common.names import search_key
from common.runner import Universe, run
from common.wiki import html_items, thumb

# The manga's arcs, in publication order, by chapter range (the wiki's "Arcs" page, its manga arcs
# merged into the eight sagas readers know).
ARCS = [
    ("Agent of the Shinigami Arc", 1, 70),
    ("Soul Society Arc", 71, 182),
    ("Arrancar Arc", 183, 228),
    ("Hueco Mundo Arc", 229, 315),
    ("Turn Back the Pendulum Arc", -108, -97),
    ("Fake Karakura Town Arc", 316, 423),
    ("Lost Agent Arc", 424, 479),
    ("Thousand-Year Blood War Arc", 480, 686),
]

LEFT_OUT = ("Anime Original Characters", "Movie Original Characters", "Novel Original Characters",
            "Video Game Original Characters", "BURN THE WITCH characters", "Anime Only")

RACES = ["Human", "Shinigami", "Hollow", "Arrancar", "Quincy", "Fullbringer", "Modified Soul"]
GROUPS = ["Gotei 13", "Royal Guard", "Onmitsukidō", "Kidō Corps", "Visored", "Wandenreich"]
NO_VALUE = re.compile(r"^(unknown|none|not\b|unnamed|n/a|-)", re.I)
DIVISION = re.compile(r"^(\d+)(?:st|nd|rd|th) Division$")


def chapter_of(raw):
    for text in html_items(raw):
        m = re.search(r"\bChapter\s+(-?\d+)", text)
        if m:
            return int(m.group(1))
    return None


def arc_of(chapter):
    for arc, start, end in ARCS:
        if start <= chapter <= end:
            return arc
    return None


def first_value(raw):
    """The first real entry of an infobox value, its notes dropped; None for "Unknown" and the like."""
    for text in html_items(raw):
        text = re.sub(r"\s*\((?:former|formerly|anime|manga)[^)]*\)\s*$", "", text, flags=re.I).strip()
        if text and not NO_VALUE.search(text):
            return text
    return None


class Bleach(Universe):
    id = "bleach"
    name = "Bleach"
    wiki = "https://bleach.fandom.com"
    anilist = (30012, 269, 116674)  # the manga, the anime, Thousand-Year Blood War
    easy_count = 80
    key_order = ("id", "name", "difficulty", "aliases", "image", "gender", "race", "affiliation", "division",
                 "rank", "status", "debutArc", "height", "weight", "shikai", "bankai", "resurreccion", "schrift",
                 "fullbring")
    releases = ("shikai", "bankai", "resurreccion", "schrift", "fullbring")

    def orders(self, ctx):
        return {"debutArc": [arc for arc, _, _ in ARCS]}

    # -- candidates
    def candidates(self, ctx):
        out = set(ctx.en.category_members("Characters"))
        for cat in LEFT_OUT:
            out -= set(ctx.en.category_members(cat))
        return sorted(out)

    # -- build
    def build(self, ctx, titles):
        left_out = set()
        for cat in LEFT_OUT:
            left_out |= set(ctx.en.category_members(cat))
        en_info = ctx.en.info(titles, label="pages EN")
        titles = sorted({i["title"] for i in en_info.values()})
        en_info = {i["title"]: i for i in en_info.values()}
        boxes = ctx.en.infoboxes(titles, label="infobox EN")
        redirects = ctx.en.redirects(titles, label="redirections EN")
        # French pages: the language link, else the same title on the French wiki.
        unlinked = [t for t in titles if not en_info[t]["langlinks"].get("fr")]
        same = ctx.fr.resolve(unlinked) if unlinked else {}
        fr_of = {t: en_info[t]["langlinks"].get("fr") or same.get(t) for t in titles}
        out = {t: self.character(t, en_info[t], boxes[t], redirects.get(t, []), fr_of[t], t in left_out)
               for t in titles}
        self.unique_releases(out)
        return out

    def character(self, title, info, box, redirects, fr_title, left_out):
        ib, images = box
        name = title.strip()
        cats = set(info["categories"])
        rec = {"title": title, "fr_title": fr_title, "length": info["length"], "langlinks": len(info["langlinks"]),
               "values": {}, "sources": {}, "conflicts": {}, "links": {}, "fr_strings": {}, "fr_pairs": {},
               "guesses": [], "options": {}, "excluded": None}
        v = rec["values"]

        def put(field, value, source="wiki EN"):
            if value is not None and value != []:
                v[field] = value
                rec["sources"][field] = source

        # Who is in.
        pictures = [(i.get("caption") or "", i.get("url")) for i in images if i.get("url")]
        image = next((u for c, u in pictures if c.strip() == "2001"), None) or (pictures[0][1] if pictures else None)
        chapter = chapter_of(ib.get("manga debut"))
        if left_out:
            rec["excluded"] = "perso de l'anime, d'un film, d'un roman, d'un jeu ou de BURN THE WITCH"
        elif re.search(r"(Students|Residents|Members)$", title):
            rec["excluded"] = "un groupe, pas un perso"
        elif title.endswith("(Zanpakutō spirit)") or title.startswith("Zangetsu ("):
            rec["excluded"] = "esprit de Zanpakutō : son infobox reprend celle de son porteur"
        elif not image:
            rec["excluded"] = "pas d'image sur le wiki"
        elif chapter is None or not arc_of(chapter):
            rec["excluded"] = "pas d'apparition dans un chapitre du manga"

        put("name", name)
        put("image", thumb(image, 400))

        g = (html_items(ib.get("gender")) or [""])[0].lower()
        put("gender", "Male" if g.startswith("male") else "Female" if g.startswith("female") else "Unknown")

        # Race.
        races = [r for r in RACES if r in cats]
        if "Arrancar" in races and "Hollow" in races:
            races.remove("Hollow")
        if not races and ("Soul" in cats or "Shinigami" in (html_items(ib.get("profession")) or [""])[0]):
            races = ["Shinigami"] if "Shinigami" in (html_items(ib.get("profession")) or [""])[0] else ["Soul"]
        put("race", races or ["Unknown"], "wiki EN (catégories)")

        # Affiliation.
        named = " ".join(html_items(ib.get("affiliation")) + html_items(ib.get("previous affiliation"))
                         + html_items(ib.get("team")) + html_items(ib.get("previous team")))
        groups = [grp for grp in GROUPS if grp in cats]
        if cats & {"Arrancar", "Espada", "Fraccions", "Números", "Numeros", "Privaron Espada"} or "Arrancar Army" in named:
            groups.append("Arrancar Army")
        if "Fullbringer" in cats or "Xcution" in named:
            groups.append("Xcution")
        for grp in ("Ichigo's Group", "Urahara Shop"):
            if grp in named:
                groups.append(grp)
        put("affiliation", groups or ["None"], "wiki EN (catégories et infobox)")

        # Division.
        division = None
        for field in ("division", "previous division"):
            for text in html_items(ib.get(field)):
                m = re.match(r"^(\d+(?:st|nd|rd|th) Division)", text)
                if m and not division:
                    division = m.group(1)
        if not division:
            mine = sorted(c for c in cats if DIVISION.match(c))
            division = mine[0] if len(mine) == 1 else None
        put("division", division or "None")

        # Rank.
        positions = " ".join(html_items(ib.get("position")) + html_items(ib.get("previous position")))
        occupations = " ".join(html_items(ib.get("occupation")) + html_items(ib.get("previous occupation")))
        teams = " ".join(html_items(ib.get("team")) + html_items(ib.get("previous team")))
        if re.search(r"Captain-Commander|Captain of the 1st Division", positions):
            rank = "Captain-Commander"
        elif "Royal Guard" in cats:
            rank = "Royal Guard"
        elif cats & {"Shinigami captains", "Former Shinigami Captains"}:
            rank = "Captain"
        elif cats & {"Shinigami Lieutenants", "Former Shinigami Lieutenants"}:
            rank = "Lieutenant"
        elif cats & {"Seated Officers", "Former Seated Officers"}:
            rank = "Seated Officer"
        elif "Gotei 13" in cats:
            rank = "Unseated"
        elif "Espada" in cats:
            rank = "Espada"
        elif "Privaron Espada" in cats:
            rank = "Privaron Espada"
        elif cats & {"Números", "Numeros", "Fraccions"}:
            rank = "Número"
        elif re.search(r"(?<!Substitute )Emperor of the Wandenreich", occupations):
            rank = "Emperor"
        elif "Schutzstaffel" in teams:
            rank = "Schutzstaffel"
        elif "Sternritter" in cats:
            rank = "Sternritter"
        elif "Wandenreich" in cats:
            rank = "Soldat"
        else:
            rank = "None"
        put("rank", rank, "wiki EN (catégories, position)")

        put("status", "Deceased" if "Deceased" in cats else "Alive", "wiki EN (catégorie Deceased)")
        if chapter is not None:
            put("debutArc", arc_of(chapter), "wiki EN (chapitre de la première apparition)")

        heights = [int(m.group(1)) for t in html_items(ib.get("height")) if (m := re.search(r"(\d{2,3})\s*cm", t))
                   and not re.search(r"former", t, re.I)]
        put("height", heights[0] if heights else None)
        weights = [int(m.group(1)) for t in html_items(ib.get("weight")) if (m := re.search(r"(\d{2,3})\s*kg", t))
                   and not re.search(r"former", t, re.I)]
        put("weight", weights[0] if weights else None)

        # Releases and powers.
        put("shikai", first_value(ib.get("shikai")))
        put("bankai", first_value(ib.get("bankai")))
        put("resurreccion", first_value(ib.get("resurrección")))
        put("fullbring", first_value(ib.get("fullbring")))
        epithet = next((t for t in html_items(ib.get("epithet")) if re.match(r"^\S: (The )?\S", t)
                        and not re.search(r"former", t, re.I)), None)
        put("schrift", epithet)
        for field in self.releases:
            if field in v:
                rec["options"][field] = [v[field]]

        put("aliases", self.aliases(name, redirects, fr_title), "wiki EN + FR")
        if fr_title:
            fr_name = self.clean_fr_title(fr_title)
            if fr_name and difflib.SequenceMatcher(None, search_key(fr_name), search_key(name)).ratio() < 0.9:
                rec["fr_strings"][name] = fr_name
        return rec

    def unique_releases(self, records):
        """A release two characters' pages give (a Zanpakutō spirit's and its wielder's) stays with the
        longer page: each value names one character."""
        for field in self.releases:
            holders = {}
            for title, rec in records.items():
                if rec.get("excluded") or field not in rec["values"]:
                    continue
                holders.setdefault(search_key(rec["values"][field]), []).append(title)
            for titles in holders.values():
                if len(titles) < 2:
                    continue
                titles.sort(key=lambda t: -records[t]["length"])
                for t in titles[1:]:
                    records[t]["values"].pop(field, None)
                    records[t]["sources"].pop(field, None)

    @staticmethod
    def aliases(name, redirects, fr_title):
        out, seen = [], {search_key(name)}
        candidates = list(redirects)
        if fr_title:
            candidates.append(re.sub(r"\s*\(.*?\)", "", fr_title).strip())
        for a in candidates:
            if not a or re.search(r"[:/\[\]#]|\d", a) or len(a) > 40:
                continue
            key = search_key(a)
            if not key or key in seen:
                continue
            seen.add(key)
            out.append(a)
        return out


if __name__ == "__main__":
    try:
        run(Bleach())
    except KeyboardInterrupt:
        print("\nInterrompu : fichiers du jeu inchangés (les refus déjà donnés sont gardés).", file=sys.stderr)
        sys.exit(130)
