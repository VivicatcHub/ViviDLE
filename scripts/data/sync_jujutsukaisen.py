"""Jujutsu Kaisen: rebuild the data from the Jujutsu Kaisen Wiki (English and French) and AniList.

    python sync_jujutsukaisen.py            # the characters already in the game
    python sync_jujutsukaisen.py --all      # every named character of the manga that has a picture
    python sync_jujutsukaisen.py --help     # every option

Who is in: the pages of the English wiki's Characters category whose infobox gives a first
appearance in a chapter of the main manga (Jujutsu Kaisen 0 included) and a picture. Characters
who only appear in Jujutsu Kaisen Modulo, the sequel, are left out.

Where each field comes from (English infobox unless said otherwise):

- image: the infobox's "Anime" picture, else its first one;
- gender: infobox, its first entry;
- race: the current entries ("Formerly" ones skipped), folded: "Vengeful Cursed Spirit" and
  "Cursed Spirit-like human" are Cursed Spirits, "Cursed Womb: Death Painting" is a Death Painting;
- affiliation: the current entries, folded by AFFILIATIONS (so "Tokyo Metropolitan Curse Technical
  College" is "Tokyo Jujutsu High", "Pseudo-Geto's Group" is "Kenjaku's Group"); a link to a person
  is dropped; when every entry is former, the first one; "None" when empty;
- grade: the infobox's class, its last entry (the latest), on one ladder from Grade 4 to Special
  Grade; "None" without a class;
- status: infobox (Alive, Deceased, Unknown);
- debutArc: the first chapter of the manga debut ("Chapter 0-1" is Jujutsu Kaisen 0) placed in the
  Story Arcs category's chapter ranges; "Epilogue" is the last arc;
- height (cm), hairColor, eyeColor: infobox, colours folded to a base palette, the anime's colour
  when the infobox gives one for the anime and one for the manga;
- technique, domainExpansion, techniqueImage: from the technique pages (every page of a category
  named "… Techniques" and of Domain Expansions), whose infobox lists their users. A technique
  counts for a character listed as its user without a note ("Temporarily", "Copied", "Formerly",
  "via …"), for every such user: two characters may share one (Eso and Kechizu's Rot Technique),
  and the Technique game then accepts either:
  - technique: an Innate or Inherited Technique (the character's cursed technique), the one whose
    page lists the character first, else the earliest;
  - domainExpansion: a Domain Expansion; domain is "Yes" or "No" from it;
  - techniqueImage: the picture of one of those techniques that no other character of the roster
    uses, so the Jujutsu game has one answer (a domain first, then the cursed
    technique, then an extension technique), its anime still, else its manga panel; animated GIFs
    are skipped;
- aliases: the English wiki's redirects to the page, plus the French page's title.

French: through the French page of the value's own English page (arcs, affiliations, techniques,
domains), the French infoboxes (genre, espèce, statut), then dictionaries/jujutsukaisen.fr.json.
"""
import collections
import difflib
import html
import re
import sys

from common.names import search_key
from common.runner import Universe, run
from common.wiki import html_items, html_links, thumb
from sync_demonslayer import COLOURS

GRADES = ["Grade 4", "Grade 3", "Semi-Grade 2", "Grade 2", "Semi-Grade 1", "Grade 1", "Special Grade 1",
          "Special Grade"]

# Notes that make an infobox entry not count.
FORMER = re.compile(r"\b(formerly|former|temporarily|graduate|via|contracted|post-timeskip)\b", re.I)
# Notes that make a technique's user not its owner.
BORROWED = re.compile(r"temporarily|formerly|former|copied|copy|via|through|rika|vessel|body|incarnat|modulo"
                      r"|anime|movie|game|novel", re.I)

COLOURS = [("ginger", "Orange"), ("platinum", "Blonde"), ("amber", "Gold"), ("hazel", "Brown"),
           ("lilac", "Purple"), ("petrol", "Blue"), *COLOURS]

RACES = {
    "Vengeful Cursed Spirit": "Cursed Spirit",
    "Cursed Spirit-like human": "Cursed Spirit",
    "Cursed Womb: Death Painting": "Death Painting",
    "Cursed Womb": "Death Painting",
    "Transfigured Human": "Human",
}


AFFILIATIONS = {
    "Tokyo Metropolitan Curse Technical College": "Tokyo Jujutsu High",
    "Tokyo Jujutsu High School": "Tokyo Jujutsu High",
    "Kyoto Metropolitan Curse Technical College": "Kyoto Jujutsu High",
    "Kyoto Prefectural Curse Technical College": "Kyoto Jujutsu High",
    "The Hei": "Hei",
    'Geto\'s "Family"': "Suguru Geto's Group",
    "Pseudo-Geto's Group": "Kenjaku's Group",
    "His Brothers": None,  # Choso's: his brothers are characters, not a group
}


def segments(raw):
    """[(text, note, linked page)] of an infobox value, one per line or list item: notes are the
    <small> parts, references dropped."""
    raw = re.sub(r"<sup[^>]*>.*?</sup>", "", raw or "", flags=re.S)
    out = []
    for part in re.split(r"<br\s*/?>|</?(?:li|ul|ol|p|div)[^>]*>|\n", raw):
        notes = " ".join(re.findall(r"<small>(.*?)</small>", part, re.S))
        body = re.sub(r"<small>.*?</small>", "", part, flags=re.S)
        items = html_items(body)
        if not items:
            continue
        text = items[0].strip()
        note = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html.unescape(notes))).strip(" ()")
        m = re.match(r"^(.*?)\s*\((.*)\)\s*$", text)
        if m and not note:
            text, note = m.group(1), m.group(2)
        links = html_links(body)
        out.append((text, note, links[0][0] if links else None))
    return out


def pairs(raw):
    return [(text, note) for text, note, _ in segments(raw)]


def chapter_of(text):
    """("0", n) for Jujutsu Kaisen 0's chapter 0-n, ("main", n) for a main-manga chapter, ("epilogue",),
    ("modulo",) or None."""
    if re.match(r"^Modulo", text, re.I):
        return ("modulo",)
    m = re.match(r"^Chapter\s+0-(\d+)", text)
    if m:
        return ("0", int(m.group(1)))
    m = re.match(r"^Chapter\s+(\d+)", text)
    if m:
        return ("main", int(m.group(1)))
    if re.match(r"^Epilogue", text, re.I):
        return ("epilogue",)
    return None


def colour(raw):
    items = pairs(raw)
    if not items:
        return None
    pick = next(((v, n) for v, n in items if re.search(r"\banime\b", n, re.I)), items[0])
    low = pick[0].lower() + " "
    hits = [(low.find(word), name) for word, name in COLOURS if word in low]
    return min(hits)[1] if hits else None


def height(raw):
    for v, _ in pairs(raw):
        m = re.search(r"(\d{2,3})\s*cm", v)
        if m:
            return int(m.group(1))
    return None


class JujutsuKaisen(Universe):
    id = "jujutsukaisen"
    name = "Jujutsu Kaisen"
    wiki = "https://jujutsu-kaisen.fandom.com"
    anilist = (101517, 113415)  # the manga, the anime
    easy_count = 50
    key_order = ("id", "name", "difficulty", "aliases", "image", "gender", "race", "affiliation", "grade",
                 "domain", "status", "debutArc", "height", "hairColor", "eyeColor", "technique",
                 "domainExpansion", "techniqueImage")

    def __init__(self):
        self.ref = None

    # -- reference tables, read once
    def tables(self, ctx):
        if self.ref is not None:
            return self.ref
        ref = {}
        arcs = []
        arc_pages = [t for t in ctx.en.category_members("Story Arcs") if t != "Story Arcs"]
        for title, (box, _) in sorted(ctx.en.infoboxes(arc_pages, label="arcs").items()):
            text = " ".join(html_items(box.get("chapters")))
            m = re.match(r"^Chapter\s+0-(\d+)\s*-\s*0-(\d+)", text)
            if m:
                arcs.append((("0", int(m.group(1))), ("0", int(m.group(2))), title))
                continue
            m = re.match(r"^Chapter\s+(\d+)\s*-\s*(\d+)", text)
            if m:
                arcs.append((("main", int(m.group(1))), ("main", int(m.group(2))), title))
        arcs.sort()
        ref["arcs"] = arcs
        # Technique pages: every "… Techniques" category, and the domains.
        cats, cont = [], {}
        while True:
            data = ctx.en.call(action="query", list="allcategories", aclimit="max", **cont)
            cats += [c["category"] for c in data["query"]["allcategories"]]
            if "continue" not in data:
                break
            cont = data["continue"]
        pages = set()
        for cat in sorted(c for c in cats if re.search(r"Techn\w*ques$", c) or c == "Domain Expansions"):
            pages.update(t for t in ctx.en.category_members(cat) if t != "Domain Expansion")
        pages = sorted(pages)
        boxes = ctx.en.infoboxes(pages, label="techniques")
        info = ctx.en.info(pages, label="techniques (pages)")
        # Users link to the character's page, maybe through a redirect ("Ryomen Sukuna").
        targets = sorted({p for _, (b, _) in boxes.items() for _, _, p in segments(b.get("user")) if p})
        resolved = ctx.en.resolve(targets) if targets else {}
        techniques = []
        for page in pages:
            box, images = boxes[page]
            if not box:
                continue
            kind = (html_items(box.get("type")) or [""])[0]
            users = []
            for text, note, link in segments(box.get("user")):
                title = resolved.get(link) if link and "#" not in link else None
                users.append((title or text, note))
            debut = chapter_of((html_items(box.get("debut")) or [""])[0]) or ("main", 9999)
            techniques.append({"page": (info.get(page) or {}).get("title", page), "type": kind, "users": users,
                               "debut": debut, "image": self.picture(images)})
        ref["techniques"] = techniques
        ref["characters"] = set(ctx.en.category_members("Characters"))
        self.ref = ref
        return ref

    @staticmethod
    def picture(images):
        """A still of the technique: the anime's, else the manga's; never an animated GIF."""
        stills = [(i.get("caption") or "", i["url"]) for i in images
                  if i.get("url") and not re.search(r"\.gif(/|\?|$)", i["url"], re.I)]
        anime = next((u for c, u in stills if c.strip().lower() == "anime"), None)
        return anime or (stills[0][1] if stills else None)

    def arc_of(self, chapter):
        if chapter[0] == "epilogue":
            return self.ref["arcs"][-1][2]
        for start, end, arc in self.ref["arcs"]:
            if start <= chapter <= end:
                return arc
        return None

    def orders(self, ctx):
        return {"debutArc": [arc for _, _, arc in self.tables(ctx)["arcs"]]}

    # -- candidates
    def candidates(self, ctx):
        return [t for t in ctx.en.category_members("Characters") if not t.startswith("List of")]

    # -- build
    def build(self, ctx, titles):
        self.tables(ctx)
        en_info = ctx.en.info(titles, label="pages EN")
        titles = sorted({i["title"] for i in en_info.values()})
        en_info = {i["title"]: i for i in en_info.values()}
        boxes = ctx.en.infoboxes(titles, label="infobox EN")
        redirects = ctx.en.redirects(titles, label="redirections EN")
        # Affiliations: the page each one links to, through its redirects.
        aff_links = sorted({p for t in titles for p, _ in html_links(boxes[t][0].get("affiliation"))})
        self.aff_pages = ctx.en.resolve(aff_links) if aff_links else {}
        fr_titles = sorted({i["langlinks"]["fr"] for i in en_info.values() if i["langlinks"].get("fr")})
        fr_boxes = ctx.fr.infoboxes(fr_titles, label="infobox FR") if fr_titles else {}
        out = {t: self.character(t, en_info[t], boxes[t], redirects.get(t, []), fr_boxes) for t in titles}
        self.pick_techniques(out)
        return out

    def character(self, title, info, box, redirects, fr_boxes):
        ib, images = box
        name = title.strip()
        fr_title = info["langlinks"].get("fr")
        fr_box = (fr_boxes.get(fr_title) or ({}, []))[0] if fr_title else {}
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
        image = next((u for c, u in pictures if c.strip().lower() == "anime"), None) or \
            next((u for c, u in pictures if c.strip().lower() != "modulo"), None)
        debuts = [chapter_of(t) for t in html_items(ib.get("debut"))]
        debut = next((d for d in debuts if d and d[0] != "modulo"), None)
        if not image:
            rec["excluded"] = "pas d'image sur le wiki"
        elif not debut:
            rec["excluded"] = ("seulement dans Jujutsu Kaisen Modulo" if any(d and d[0] == "modulo" for d in debuts)
                               else "pas d'apparition dans le manga")

        put("name", name)
        put("image", thumb(image, 400))

        g = ((segments(ib.get("gender")) or [("", "", None)])[0][0]).lower()
        put("gender", "Male" if g.startswith("male") else "Female" if g.startswith("female") else
            "Unknown")

        races = [RACES.get(r, r) for r, n in pairs(ib.get("race")) if not FORMER.search(n)]
        races = list(dict.fromkeys(r for r in races if r in ("Human", "Cursed Spirit", "Incarnation",
                                                             "Death Painting", "Cursed Corpse")))
        put("race", races or None)

        aff_all = segments(ib.get("affiliation"))
        aff = []
        for text, note, link in aff_all:
            page = self.aff_pages.get(link) if link else None
            if FORMER.search(note) or text in self.ref["characters"] or page in self.ref["characters"]:
                continue  # a former group, or a person
            value = AFFILIATIONS.get(text, re.sub(r"(?i)\bgroup$", "Group", text))
            if not value:
                continue
            if value not in aff:
                aff.append(value)
                if page and search_key(page) == search_key(value):
                    rec["links"][value] = page
        first = next((t for t, _, link in aff_all if t not in self.ref["characters"]
                      and self.aff_pages.get(link) not in self.ref["characters"]), None)
        if not aff and first and AFFILIATIONS.get(first, first):
            aff = [AFFILIATIONS.get(first, first)]
        put("affiliation", aff or ["None"])

        grade = None
        for text, _ in pairs(ib.get("class")):
            m = re.match(r"^(Special Grade 1|Special Grade|Semi-Grade [12]|Grade [1-4])\b", text)
            if m:
                grade = m.group(1)
        put("grade", grade or "None")

        s = ((pairs(ib.get("status")) or [("", "")])[0][0]).lower()
        put("status", "Alive" if s.startswith("alive") else "Deceased" if s.startswith(("deceased", "dead"))
            else "Unknown" if s else None)

        if debut:
            arc = self.arc_of(debut)
            put("debutArc", arc)
            if arc:
                rec["links"][arc] = arc

        put("height", height(ib.get("height")))
        put("hairColor", colour(ib.get("hair")))
        put("eyeColor", colour(ib.get("eye")))

        put("aliases", self.aliases(name, redirects, fr_title), "wiki EN + FR")
        if fr_title:
            fr_name = self.clean_fr_title(fr_title)
            if fr_name and difflib.SequenceMatcher(None, search_key(fr_name), search_key(name)).ratio() < 0.9:
                rec["fr_strings"][name] = fr_name
        # French for the closed values, from a man's French infobox (the plain masculine form).
        for field, fr_key in (("gender", "genre"), ("status", "statut")):
            word = (html_items(fr_box.get(fr_key)) or [""])[0]
            if field in v and re.fullmatch(r"[^\W\d_]+", word) and (field == "gender" or v.get("gender") == "Male"):
                rec["fr_pairs"][v[field]] = word
        return rec

    def pick_techniques(self, records):
        """The cursed technique, the domain and a technique picture of each character, from the
        technique pages' users (a borrowed use does not count)."""
        roster = {t for t, r in records.items() if not r.get("excluded")}
        owned = collections.defaultdict(list)  # title -> [(technique, rank among its roster owners, sole owner)]
        for tech in self.ref["techniques"]:
            owners = list(dict.fromkeys(u for u, note in tech["users"] if u in roster and not BORROWED.search(note)))
            users = {u for u, _ in tech["users"] if u in roster}
            for rank, owner in enumerate(owners):
                owned[owner].append((tech, rank, users == {owner}))
        for title, rec in records.items():
            mine = owned.get(title, [])
            rec["options"]["technique"] = [t["page"] for t, _, _ in mine]
            order = lambda t: (t[1], t[0]["debut"], t[0]["page"])  # noqa: E731
            cursed = sorted((t for t in mine if t[0]["type"] in ("Innate Technique", "Inherited Technique")), key=order)
            domains = sorted((t for t in mine if t[0]["type"] == "Domain Expansion"), key=order)
            others = sorted((t for t in mine if t not in cursed and t not in domains), key=order)
            v, src = rec["values"], rec["sources"]
            if cursed:
                v["technique"] = cursed[0][0]["page"]
                src["technique"] = "wiki EN (utilisateurs de la page de la technique)"
                rec["links"][v["technique"]] = v["technique"]
            if domains:
                v["domainExpansion"] = domains[0][0]["page"]
                src["domainExpansion"] = "wiki EN (utilisateurs de la page de l'extension du territoire)"
                rec["links"][v["domainExpansion"]] = v["domainExpansion"]
            v["domain"] = "Yes" if domains else "No"
            src["domain"] = "wiki EN (pages des extensions du territoire)"
            # The picture: a technique no other character of the roster uses, so it names one person.
            picture = next((t["image"] for t, _, sole in domains + cursed + others if sole and t["image"]), None)
            if picture:
                v["techniqueImage"] = thumb(picture, 600)
                src["techniqueImage"] = "wiki EN (image de la page de la technique)"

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
        run(JujutsuKaisen())
    except KeyboardInterrupt:
        print("\nInterrompu : fichiers du jeu inchangés (les refus déjà donnés sont gardés).", file=sys.stderr)
        sys.exit(130)
