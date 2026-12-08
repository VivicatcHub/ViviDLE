"""Tower of God: rebuild the data from the Tower of God Wiki (English and French) and AniList.

    python sync_towerofgod.py            # the characters already in the game
    python sync_towerofgod.py --all      # every webtoon character that has an image
    python sync_towerofgod.py --help     # every option

Where each field comes from:

- gender: infobox, else the Males / Females categories; status: infobox (Active -> Alive);
- species, affiliation, location, occupation: the first current entry of the infobox
  ("former", "deceased", "disbanded"… entries skipped);
- family: the "<X> Family" entry of the infobox, else the Great Family the name starts with,
  else "None";
- rank: the current one, folded to Regular -> Ranker -> High Ranker;
- position: one of the seven positions the infobox names;
- debutArc: the first-appearance chapter (volume + chapter) placed in the wiki's main arcs
  (Template:List of Arcs);
- hairColor, eyeColor: folded to a base palette;
- quote: the shortest English quote that ends a sentence and does not say the speaker's name,
  found at the same chapter in the French wiki (or already translated in the dictionary);
- aliases: the English wiki's redirects to the page, plus the French page's title.

A field the English wiki lacks is taken from the French one when it has it.
"""
import collections
import re
import sys

from common.names import search_key
from common.runner import Universe, load_dictionary, run
from common.wiki import html_items, html_links, thumb

RANKS = ["Regular", "Ranker", "High Ranker"]
POSITIONS = ["Fisherman", "Spear Bearer", "Light Bearer", "Scout", "Wave Controller", "Anima", "Guide"]
GREAT_FAMILIES = ["Lo Po Bia", "Po Bidau", "Eurasia", "Arie", "Hendo", "Khun", "Yeon", "Ha", "Yu"]

# Pages of the Characters category that are not a character of their own.
NOT_A_CHARACTER = re.compile(r"\(Data\)|\(Original\)|^Unnamed|^List of|Twin$|/Gallery|/History|/Relationships|/Abilities")

FORMER = re.compile(r"\((?:[^)]*)(former|defected|deceased|disbanded|temporar|previously|anciennement|ancien)", re.I)

# Base colours, most specific first: the first one a value mentions wins.
COLOURS = [
    ("blond", "Blonde"), ("beige", "Blonde"), ("gold", "Gold"), ("yellow", "Yellow"), ("orange", "Orange"),
    ("silver", "Silver"), ("white", "White"), ("grey", "Grey"), ("gray", "Grey"), ("black", "Black"),
    ("brown", "Brown"), ("brunette", "Brown"), ("pink", "Pink"), ("magenta", "Pink"), ("puce", "Purple"),
    ("purple", "Purple"), ("violet", "Purple"), ("red", "Red"), ("crimson", "Red"), ("navy", "Blue"),
    ("blue", "Blue"), ("cyan", "Blue"), ("aqua", "Blue"), ("teal", "Blue"), ("green", "Green"),
    ("lime", "Green"), ("mint", "Green"), ("no hair", "Bald"), ("bald", "Bald"),
]
COLOURS_FR = [
    ("blond", "Blonde"), ("doré", "Gold"), ("or ", "Gold"), ("jaune", "Yellow"), ("orange", "Orange"),
    ("argent", "Silver"), ("blanc", "White"), ("gris", "Grey"), ("noir", "Black"), ("brun", "Brown"),
    ("châtain", "Brown"), ("marron", "Brown"), ("rose", "Pink"), ("magenta", "Pink"), ("violet", "Purple"),
    ("pourpre", "Purple"), ("mauve", "Purple"), ("roux", "Red"), ("rouge", "Red"), ("bleu", "Blue"),
    ("cyan", "Blue"), ("turquoise", "Blue"), ("vert", "Green"), ("chauve", "Bald"),
]

# French infobox words for the closed lists (the open ones go through the French page's English twin).
FR_WORDS = {
    "gender": {"masculin": "Male", "homme": "Male", "féminin": "Female", "femme": "Female"},
    "status": {"actif": "Alive", "active": "Alive", "vivant": "Alive", "vivante": "Alive", "décédé": "Deceased",
               "décédée": "Deceased", "mort": "Deceased", "morte": "Deceased", "inactif": "Inactive",
               "inactive": "Inactive"},
    "rank": {"régulier": "Regular", "regular": "Regular", "ranker": "Ranker", "high ranker": "High Ranker",
             "haut ranker": "High Ranker"},
    "position": {"pêcheur": "Fisherman", "porte-lance": "Spear Bearer", "lanceur": "Spear Bearer",
                 "porteur de lance": "Spear Bearer", "porteur de lumière": "Light Bearer", "éclaireur": "Scout",
                 "manieur de vagues": "Wave Controller", "contrôleur de vagues": "Wave Controller",
                 "anima": "Anima", "guide": "Guide"},
}

# English infobox field -> French infobox field.
FR_FIELD = {
    "gender": "genre", "status": "statut", "ranking": "rang", "position": "position", "species": "espèce",
    "eye_color": "yeux", "hair_color": "cheveux", "first_appearance": "première", "affiliations": "affiliation",
    "family": "famille", "occupation": "occupation", "age": "âge", "location": "localisation",
    "sobriquet": "surnom",
}

REF = re.compile(r"(?:Vol\.?\s*(\d+)\s*)?Ch(?:apter|apitre|\.)?\s*0*(\d+)", re.I)


def clean(entry):
    return re.sub(r"\s*\(.*?\)\s*", " ", entry).split(":")[0].strip(" ,")


def known(entry):
    return entry and entry.lower() not in ("unknown", "none", "inconnu", "inconnue", "aucun", "aucune") \
        and not set(entry) <= set("?")


def current(raw):
    """The first entry that is not marked former (as plain text), or None."""
    for entry in html_items(raw):
        if FORMER.search(entry):
            continue
        entry = clean(entry)
        if known(entry):
            return entry
    return None


def current_link(raw):
    """(text, page) of the first current entry that is a link, for translating it through its page."""
    items = [e for e in html_items(raw) if not FORMER.search(e)]
    first = clean(items[0]) if items else None
    for page, text in html_links(raw):
        if first and text and clean(text) == first:
            return first, page
    return first, None


def first(raw):
    for entry in html_items(raw):
        entry = re.sub(r"\s*\(.*?\)\s*", " ", entry).strip()
        if known(entry):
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
    if s.startswith(("active", "alive")):
        return "Alive"
    if s.startswith(("deceased", "dead")):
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
    entries = html_items(raw)
    pick = next((e for e in entries if "current" in e.lower() or "actuel" in e.lower()), " ".join(entries))
    for r in ("High Ranker", "Haut Ranker"):
        if r.lower() in pick.lower():
            return "High Ranker"
    if "ranker" in pick.lower():
        return "Ranker"
    if "regular" in pick.lower() or "régulier" in pick.lower():
        return "Regular"
    return None


def position(raw, words=None):
    """The first position the infobox names (it lists the main one first)."""
    words = words or {p.lower(): p for p in POSITIONS}
    for entry in html_items(raw):
        low = entry.lower()
        hits = [(low.find(w), p) for w, p in words.items() if w in low]
        if hits:
            return min(hits)[1]
    return None


def family(name, raw):
    for entry in html_items(raw):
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


def chapter(raw):
    """(volume, chapter) of a first-appearance value; a chapter with no volume is in volume 1."""
    m = REF.search(" ".join(html_items(raw)))
    return (int(m.group(1) or 1), int(m.group(2))) if m else None


def age(raw):
    m = re.match(r"^(\d{1,5})\b", first(raw) or "")
    return int(m.group(1)) if m else None


def colour(raw, table=COLOURS):
    c = (first(raw) or "").lower() + " "
    if not c.strip():
        return None
    hits = [(c.find(word), name) for word, name in table if word in c]
    return min(hits)[1] if hits else None


def place(raw):
    p = current(raw)
    return (p.split("/")[0].strip() or None) if p else None


def quotes(text, section):
    """{(volume, chapter): [quote, …]} from a page's quote section."""
    m = re.search(r"^==\s*" + section + r"\s*==(.*?)(?=^==[^=]|\Z)", text or "", re.S | re.M)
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


def ordinal_fr(n):
    return f"{n}{'er' if n == 1 else 'e'}"


class TowerOfGod(Universe):
    id = "towerofgod"
    name = "Tower of God"
    wiki = "https://towerofgod.fandom.com"
    wiki_fr = "https://towerofgod-univers.fandom.com"
    anilist = (85143, 115230, 153406)  # the webtoon, anime seasons 1 and 2
    # The official English (Webtoon) spellings AniList uses, folded to the wiki's.
    synonyms = {"jahad": "zahard", "koon": "khun", "endorsi": "androssi", "eduahn": "eduan", "anaak": "anak",
                "agero": "aguero"}
    easy_count = 57
    key_order = ("id", "name", "difficulty", "aliases", "image", "gender", "species", "affiliation", "family", "rank",
                 "position", "debutArc", "status", "age", "hairColor", "eyeColor", "location", "occupation",
                 "sobriquet", "quote")

    def __init__(self):
        self.arcs = None

    # -- names
    @staticmethod
    def display_name(title):
        return title.split("/")[-1].strip()

    def lookup_names(self, character):
        return [character["name"], *character.get("aliases", [])]

    # -- arcs
    def arc_table(self, ctx):
        """[(volume, first chapter, arc)] from Template:List of Arcs, main arcs only."""
        if self.arcs is not None:
            return self.arcs
        text = ctx.en.wikitext(["Template:List of Arcs"])["Template:List of Arcs"]
        table = []
        for row in text.split("|-")[1:]:
            cells = row.split("||")
            if len(cells) < 3:
                continue
            main = re.search(r"'''<u>\[\[Tower of God: (Part \d+)(?: - ([^\]|]+))?(?:\|[^\]]*)?\]\]</u>'''", cells[2])
            if not main:
                continue
            vol = re.search(r"\d+", re.sub(r"\[\[[^|\]]*\|", "", cells[1]))
            starts = [int(n) for n in re.findall(r"(?<![\d])(\d+)(?:\s*-\s*\d+)?", cells[0])]
            if not vol or not starts:
                continue
            arc = main.group(2).strip() if main.group(2) else main.group(1)
            if arc == "The Return of the Prince":
                continue
            table.append((int(vol.group()), min(starts), arc))
        table.sort()
        self.arcs = table
        return table

    def orders(self, ctx):
        return {"debutArc": [arc for _, _, arc in self.arc_table(ctx)]}

    def debut_arc(self, ctx, ref):
        if not ref:
            return None
        vol, ch = ref
        table = self.arc_table(ctx)
        same_volume = [(start, arc) for v, start, arc in table if v == vol]
        if not same_volume:
            earlier = [arc for v, _, arc in table if v < vol]
            return earlier[-1] if earlier else None
        found = [arc for start, arc in same_volume if start <= ch]
        # Chapters before a volume's first main arc (prologue, chapter 0) belong to that arc.
        return found[-1] if found else same_volume[0][1]

    # -- French
    def translate(self, value):
        m = re.match(r"^(\d+)(?:(?:st|nd|rd|th) Floor|F)$", value)
        if m:
            return f"{ordinal_fr(int(m.group(1)))} étage"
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

    @staticmethod
    def fr_name_of(fr_title):
        return re.sub(r"\s*\([^)]*\)\s*$", "", fr_title.split("/")[-1]).strip()

    # -- candidates
    def candidates(self, ctx):
        members = ctx.en.category_members("Characters")
        return [t for t in members if not NOT_A_CHARACTER.search(t)]

    # -- build
    def build(self, ctx, titles):
        en_info = ctx.en.info(titles, label="pages EN")
        titles = sorted({i["title"] for i in en_info.values()})
        en_info = {i["title"]: i for i in en_info.values()}
        boxes = ctx.en.infoboxes(titles, label="infobox EN")
        fr_of = {t: en_info[t]["langlinks"].get("fr") for t in titles}
        fr_all = ctx.fr.infoboxes([f for f in fr_of.values() if f], label="infobox FR")
        fr_boxes = {t: fr_all.get(fr_of[t], ({}, [])) if fr_of[t] else ({}, []) for t in titles}
        redirects = ctx.en.redirects(titles, label="redirections EN")
        en_text = ctx.en.wikitext(titles, label="citations EN")
        fr_titles = sorted({en_info[t]["langlinks"]["fr"] for t in titles if en_info[t]["langlinks"].get("fr")})
        fr_text = ctx.fr.wikitext(fr_titles, label="citations FR")
        # French links -> their English page, to read a value the English infobox lacks.
        fr_pages = sorted({p for t in titles for k in ("espèce", "affiliation", "famille", "occupation", "localisation")
                           for p, _ in html_links(fr_boxes[t][0].get(k))})
        fr_to_en = {}
        if fr_pages:
            for page, info in ctx.fr.info(fr_pages, label="pages FR des valeurs").items():
                if info["langlinks"].get("en"):
                    fr_to_en[page] = info["langlinks"]["en"]
                    fr_to_en[info["title"]] = info["langlinks"]["en"]
            # A language link may point at an English redirect (Jahad Empire -> Zahard Empire).
            canonical = ctx.en.resolve(sorted(set(fr_to_en.values())))
            fr_to_en = {k: canonical.get(v) or v for k, v in fr_to_en.items()}
        dictionary = load_dictionary(self.id)
        out = {}
        for t in titles:
            out[t] = self.character(ctx, t, en_info[t], boxes[t], fr_boxes[t], redirects.get(t, []),
                                    en_text.get(t, ""), fr_text.get(en_info[t]["langlinks"].get("fr"), ""),
                                    fr_to_en, dictionary)
        return out

    def character(self, ctx, title, info, box, fr_box, redirects, en_text, fr_text, fr_to_en, dictionary):
        ib, images = box
        fr_ib, _ = fr_box
        name = self.display_name(title)
        fr_title = info["langlinks"].get("fr")
        image = info.get("image") or next((i["url"] for i in images if i.get("url")), None)
        rec = {"title": title, "fr_title": fr_title, "length": info["length"], "langlinks": len(info["langlinks"]),
               "values": {}, "sources": {}, "conflicts": {}, "links": {}, "fr_strings": {}, "fr_pairs": {},
               "excluded": None}
        v = rec["values"]
        ref = chapter(ib.get("first_appearance"))
        fr_ref = chapter(fr_ib.get("première"))
        if not image:
            rec["excluded"] = "pas d'image sur le wiki"
        elif not (ref or fr_ref):
            rec["excluded"] = "aucune apparition dans le webtoon (perso de l'anime ou d'un autre média)"

        def put(field, en_value, fr_value=None, link=None):
            """English value first; the French one fills a gap or is reported when it disagrees."""
            if en_value is not None:
                v[field] = en_value
                rec["sources"][field] = "wiki EN"
                if fr_value is not None and fr_value != en_value:
                    rec["conflicts"][field] = f"le wiki FR dit : {fr_value}"
            elif fr_value is not None:
                v[field] = fr_value
                rec["sources"][field] = "wiki FR"
            if link and field in v:
                rec["links"][v[field]] = link

        def fr_word(field, raw):
            e = (first(raw) or "").lower()
            words = FR_WORDS[field]
            for w in sorted(words, key=len, reverse=True):
                if e.startswith(w):
                    return words[w]
            return None

        def fr_page(raw):
            """The English page of a French infobox's first current entry, or None."""
            items = [e for e in html_items(raw) if not FORMER.search(e)]
            if not items:
                return None
            first_text = clean(items[0])
            for page, text in html_links(raw):
                if clean(text) == first_text and fr_to_en.get(page):
                    return fr_to_en[page]
            return None

        def put_open(field, en_value, en_page, fr_raw, fold=lambda page: page):
            """An open-list field: the two wikis agree when they link to the same English page."""
            other = fr_page(fr_raw)
            if en_value is not None:
                v[field] = en_value
                rec["sources"][field] = "wiki EN"
                if en_page:
                    rec["links"][en_value] = en_page
                if other and en_page and other != en_page and fold(other) and fold(other) != en_value:
                    rec["conflicts"][field] = f"le wiki FR dit : {fold(other)}"
            elif other and fold(other):
                v[field] = fold(other)
                rec["sources"][field] = "wiki FR"
                rec["links"][v[field]] = other

        v["name"] = name
        rec["sources"]["name"] = "wiki EN"
        v["image"] = thumb(image, 400)
        rec["sources"]["image"] = "wiki EN"
        put("gender", gender(ib.get("gender"), info["categories"]), fr_word("gender", fr_ib.get("genre")))
        _, sp_link = current_link(ib.get("species"))
        put_open("species", species(ib.get("species")), sp_link, fr_ib.get("espèce"), species)
        _, aff_link = current_link(ib.get("affiliations"))
        put_open("affiliation", current(ib.get("affiliations")), aff_link, fr_ib.get("affiliation"))
        fam = family(name, ib.get("family"))
        great = re.compile(r"^(.+?) Family$")
        fam_fr = fr_page(fr_ib.get("famille"))
        if fam == "None" and fam_fr and great.match(fam_fr):
            put("family", None, great.match(fam_fr).group(1))
        else:
            put("family", fam)
        put("rank", rank(ib.get("ranking")), rank(fr_ib.get("rang")))
        put("position", position(ib.get("position")), position(fr_ib.get("position"), FR_WORDS["position"]))
        put("debutArc", self.debut_arc(ctx, ref), self.debut_arc(ctx, fr_ref))
        put("status", status(ib.get("status")), fr_word("status", fr_ib.get("statut")))
        put("age", age(ib.get("age")), age(fr_ib.get("âge")))
        put("hairColor", colour(ib.get("hair_color")), colour(fr_ib.get("cheveux"), COLOURS_FR))
        put("eyeColor", colour(ib.get("eye_color")), colour(fr_ib.get("yeux"), COLOURS_FR))
        _, loc_link = current_link(ib.get("location"))
        put_open("location", place(ib.get("location")), loc_link, fr_ib.get("localisation"))
        _, occ_link = current_link(ib.get("occupation"))
        put("occupation", current(ib.get("occupation")), None, occ_link)
        nick = first(ib.get("sobriquet"))
        if nick:
            put("sobriquet", nick)
            # The French nickname translates the English one only when each wiki gives just one.
            fr_nicks = [n for n in html_items(fr_ib.get("surnom")) if known(n)]
            if len(html_items(ib.get("sobriquet"))) == 1 and len(fr_nicks) == 1:
                fr_nick = re.sub(r"\s*\(.*?\)", "", fr_nicks[0]).strip()
                if fr_nick.strip('"«» ') != nick.strip('"«» '):
                    rec["fr_strings"][nick] = fr_nick

        # Quote: in both languages, or already translated.
        aliases = self.aliases(name, title, redirects, fr_title)
        quote = self.quote(en_text, fr_text, [name, title, *aliases], dictionary)
        if quote:
            v["quote"] = quote[0]
            rec["sources"]["quote"] = quote[2]
            if quote[1]:
                rec["fr_strings"][quote[0]] = quote[1]
        v["aliases"] = aliases
        rec["sources"]["aliases"] = "wiki EN + FR"
        if fr_title:
            fr_name = self.fr_name_of(fr_title)
            if fr_name and search_key(fr_name) != search_key(name):
                rec["fr_strings"][name] = fr_name
        for field in [k for k, x in v.items() if x is None]:
            del v[field]
        return rec

    @staticmethod
    def aliases(name, title, redirects, fr_title):
        out, seen = [], {search_key(name)}
        candidates = [title] + list(redirects)
        if fr_title:
            candidates.append(re.sub(r"\s*\(.*?\)", "", fr_title.split("/")[-1]).strip())
        for a in candidates:
            if not a or re.search(r"[:/()\[\]#]|\d", a) or len(a) > 40:
                continue
            key = search_key(a)
            if not key or key in seen:
                continue
            seen.add(key)
            out.append(a)
        return out

    @staticmethod
    def quote(en_text, fr_text, names, dictionary):
        """(English, French or None, source) or None."""
        name_tokens = {t.lower() for n in names for t in re.split(r"[\s'-]+", n) if len(t) > 2}

        def fair(q):
            # A quote cut short by nested italics ends mid-sentence: skip it.
            return 20 <= len(q) <= 140 and q[-1] in ".!?…" and not any(
                re.search(rf"\b{re.escape(t)}\b", q.lower()) for t in name_tokens)

        en, fr = quotes(en_text, "Quotes"), quotes(fr_text, "Citations")
        pairs = [(en[k][0], fr[k][0]) for k in en if k in fr and len(en[k]) == 1 and len(fr[k]) == 1 and fair(en[k][0])]
        if pairs:
            q = min(pairs, key=lambda p: (len(p[0]), p[0]))
            return q[0], q[1], "wiki EN + FR (même chapitre)"
        known_fr = sorted((q for qs in en.values() for q in qs if fair(q) and q in dictionary), key=lambda q: (len(q), q))
        if known_fr:
            return known_fr[0], dictionary[known_fr[0]], "wiki EN, traduction du dictionnaire"
        return None


if __name__ == "__main__":
    try:
        run(TowerOfGod())
    except KeyboardInterrupt:
        print("\nInterrompu : fichiers du jeu inchangés (les refus déjà donnés sont gardés).", file=sys.stderr)
        sys.exit(130)
