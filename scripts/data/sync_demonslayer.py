"""Demon Slayer: rebuild the data from the Kimetsu no Yaiba Wiki (English and French) and AniList.

    python sync_demonslayer.py            # the characters already in the game
    python sync_demonslayer.py --all      # every named manga character that has a picture
    python sync_demonslayer.py --help     # every option

Who is in: the pages of the English wiki's Characters category whose infobox gives a first
appearance in a chapter (or a volume's extras) of the main manga and a picture. Anime-only
characters (Anime Original Characters), the one-shots and spin-offs (Giyu's and Kyojuro's
stories, the light novels) and "No Image Available" placeholders are left out.

Where each field comes from (English infobox unless said otherwise):

- image: the infobox's "Anime" picture, else its only one (the manga art);
- gender: infobox; Kimetsu Academy (the parody spin-off) entries are skipped everywhere;
- race: "Demon" when the character is a demon at any point of the story other than "temporarily"
  (Nezuko, every Twelve Kizuki), else the first race (Human, Sparrow, Snake…);
- affiliation: the current entries (not "Formerly" nor "Temporarily"); when every entry is former,
  the first one (the Corps disbanded at the end, so Tanjiro's is "Formerly"); "None" when empty;
- rank, read on two ladders (see docs/datasets.md):
  - demons: the character's rank on Template:Twelve Kizuki Manga (the highest held, former
    included), "Demon King" for the Twelve Kizuki's leader, "Demon" for any other demon;
  - the Demon Slayer Corps: "Oyakata" (occupation "Leader of the Demon Slayer Corps"), "Hashira"
    (an occupation "<Breath> Hashira", former included), "Tsuguko" (current occupation), "Demon
    Slayer" (occupation, or the Demon Slayers category for a human);
  - outside both ladders: "Kakushi" and "Swordsmith" (categories), "None";
- combatStyle: the breathing styles the infobox links (as it names them: Tanjiro's and Yoriichi's
  "Sun Breathing", Tanjuro's "Hinokami Kagura"), plus "Blood Demon Art" for any other linked art of
  a demon; "Formerly" and "Temporarily" entries skipped, unlinked ones (weapons, hand-to-hand)
  dropped; "None" when nothing is left;
- status: at the end of the main story ("Pre-Timeskip"), Active and Retired read as Alive;
- debutArc: the first chapter of the infobox's manga debut (a volume's extras: the volume's first
  chapter) placed in the arcs of the Story Arcs category, by their chapter ranges (an arc that
  spans others, the Final Battle Arc, is left out);
- height (cm), hairColor, eyeColor: infobox, colours folded to a base palette, the demon form's
  first for a demon;
- technique: one Breathing form or Blood Demon Art technique listed with a manga chapter reference
  (game-exclusive and anime-only ones skipped), that no other character lists and whose French
  name the French wiki gives (matched on the rōmaji or the kanji); the first in page order;
- quote: an English quote (page quote or Quotes section) that does not say the speaker's own name,
  with the French wiki's quote at the same chapter or episode, else a French translation from
  dictionaries/demonslayer.fr.json;
- aliases: the English wiki's redirects to the page, plus the French page's title.

French: values through the French page of the value's own page (matched on its kanji, the two
wikis barely link to each other; a French page two values lead to is dropped), the French
infoboxes (genre, and race and statut from men's pages, the plain masculine form), the French arc
page sharing most of an arc's chapters, then the dictionary (ranks, colours, and the quotes the
French wiki does not have, translated for the game). A character's French name is the French
page's title unless it is only a spelling of the English one (Hashibara), kept as an alias.
"""
import collections
import difflib
import html
import re
import sys
import unicodedata

import mwparserfromhell as mwp

from common.names import search_key
from common.runner import Universe, load_dictionary, run
from common.wiki import html_items, html_links, thumb

# Story order of the two rank ladders and the stand-alone ranks (config.json `order`/`ladders`).
CORPS = ["Demon Slayer", "Tsuguko", "Hashira", "Oyakata"]
NUMBERS = ["One", "Two", "Three", "Four", "Five", "Six"]
DEMONS = (["Demon"] + [f"Lower Rank {n}" for n in reversed(NUMBERS)]
          + [f"Upper Rank {n}" for n in reversed(NUMBERS)] + ["Demon King"])
FR_ORDINALS = ["Première", "Deuxième", "Troisième", "Quatrième", "Cinquième", "Sixième"]

# Notes that make an infobox entry not count.
FORMER = re.compile(r"\b(formerly|former|temporarily|post-timeskip|kimetsu academy)\b", re.I)
ACADEMY = re.compile(r"kimetsu academy", re.I)

# Sections whose techniques are not from the manga.
NOT_MANGA = re.compile(r"game|anime|movie|novel|stage|exclusive", re.I)

# Base colours, most specific first: the first one a value mentions wins.
COLOURS = [
    ("blond", "Blonde"), ("gold", "Gold"), ("yellow", "Yellow"), ("orange", "Orange"), ("silver", "Silver"),
    ("white", "White"), ("grey", "Grey"), ("gray", "Grey"), ("black", "Black"), ("raven", "Black"),
    ("brown", "Brown"), ("pink", "Pink"), ("magenta", "Pink"), ("lavender", "Purple"), ("plum", "Purple"),
    ("purple", "Purple"), ("violet", "Purple"), ("maroon", "Red"), ("burgundy", "Red"), ("crimson", "Red"),
    ("scarlet", "Red"), ("red", "Red"), ("navy", "Blue"), ("blue", "Blue"), ("cyan", "Blue"), ("teal", "Blue"),
    ("turquoise", "Blue"), ("mint", "Green"), ("green", "Green"), ("bald", "Bald"), ("hairless", "Bald"),
]

REF_CHAP = re.compile(r"chap(?:ter)?\s*=\s*(\d+)", re.I)
REF_EP = re.compile(r"\bep\s*=\s*(\d+)", re.I)


# ---- text helpers --------------------------------------------------------------------------------


def entries(raw):
    """[(value, note)] of an infobox value: the <small> notes split from the text, references dropped."""
    raw = re.sub(r"<sup[^>]*>.*?</sup>", "", raw or "", flags=re.S)
    out = []
    for part in re.split(r"<br\s*/?>|\n", raw):
        notes = " ".join(re.findall(r"<small>(.*?)</small>", part, re.S))
        text = re.sub(r"<small>.*?</small>", "", part, flags=re.S)
        items = html_items(text)
        if not items:
            continue
        note = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", html.unescape(notes))).strip(" ()")
        # A note written without <small>: "Demon (Formerly)".
        m = re.match(r"^(.*?)\s*\((.*)\)\s*$", items[0])
        if m and not note:
            items[0], note = m.group(1), m.group(2)
        out.append((items[0].strip(), note))
    return out


def link_of(raw, text):
    """The page a value's text links to, if any."""
    for page, label in html_links(raw):
        if label.strip() == text:
            return page
    return None


def kanji_key(s):
    """Kanji written with or without furigana, spaces and middle dots, as one comparable string."""
    s = re.sub(r"\{\{\s*[Rr]uby\s*\|([^|}]*)\|[^}]*\}\}", r"\1", s or "")
    s = re.sub(r"\{\{[^}]*\}\}|<[^>]+>|'''?|\(.*?\)", "", s)
    s = unicodedata.normalize("NFKC", s)
    return re.sub(r"[\s・･:：、,.\-–—!！?？]", "", s)


def romaji_key(s):
    s = unicodedata.normalize("NFKD", (s or "").lower())
    s = "".join(c for c in s if not unicodedata.combining(c))
    s = s.replace("ou", "o").replace("oo", "o").replace("uu", "u")
    return re.sub(r"[^a-z]", "", s)


def plain(text):
    """Wikitext as plain text."""
    text = re.sub(r"<ref[^>/]*/>|<ref[^>]*>.*?</ref>", "", text or "", flags=re.S)
    text = re.sub(r"\{\{[Rr]ef\|[^{}]*\}\}", "", text)
    code = mwp.parse(text)
    for t in code.filter_templates(recursive=False):
        name = str(t.name).strip().lower()
        if name in ("ruby", "furigana") and t.has(1):
            code.replace(t, str(t.get(1).value))
        elif name == "nihongo" and t.has(1):
            code.replace(t, str(t.get(1).value))
        elif t.has(1) and name in ("small", "translation", "nowrap"):
            code.replace(t, str(t.get(1).value))
    s = code.strip_code().replace("&nbsp;", " ").replace(" ", " ")
    return re.sub(r"\s+", " ", s).strip()


def first_chapter(raw):
    """(chapter, volume) of the first main-manga appearance in a manga debut value, else None."""
    for text in html_items(raw):
        m = re.match(r"^Chapter\s+(\d+)\b", text)
        if m:
            return int(m.group(1)), None
        m = re.match(r"^Volume\s+(\d+)\b", text)
        if m:
            return None, int(m.group(1))
    return None


def colour(raw, race):
    items = [(v, n) for v, n in entries(raw) if not ACADEMY.search(n)]
    if not items:
        return None
    # The form the character is known by: a demon's demon colours first.
    pick = items[0]
    for v, n in items:
        if re.search(r"\bdemon\b", n, re.I) and race == "Demon":
            pick = (v, n)
            break
        if re.search(r"\bhuman\b", n, re.I) and race != "Demon":
            pick = (v, n)
            break
    low = pick[0].lower() + " "
    hits = [(low.find(word), name) for word, name in COLOURS if word in low]
    return min(hits)[1] if hits else None


def height(raw):
    for v, n in entries(raw):
        if ACADEMY.search(n):
            continue
        m = re.search(r"(\d{2,3})\s*cm", v)
        if m:
            return int(m.group(1))
    return None


# ---- quotes --------------------------------------------------------------------------------------


def ref_keys(text, fr_titles=None):
    """{("ch", n), ("ep", n)} a quote's reference names."""
    keys = {("ch", int(n)) for n in REF_CHAP.findall(text)} | {("ep", int(n)) for n in REF_EP.findall(text)}
    for m in re.finditer(r"\b(Chapter|Chapitre|Episode|Épisode)\s+(\d+)", text):
        keys.add(("ch" if m.group(1).startswith("Chap") else "ep", int(m.group(2))))
    # A link to a French chapter or episode page by its title.
    for m in re.finditer(r"\[\[([^|\]]+)(?:\|[^\]]*)?\]\]", text):
        key = (fr_titles or {}).get(m.group(1).strip())
        if key:
            keys.add(key)
    return keys


def en_quotes(text):
    """[{"text", "refs", "head"}] from the page quote and the Quotes section."""
    out = []
    for t in mwp.parse(text or "").filter_templates(recursive=False):
        if str(t.name).strip().lower() == "quotebox" and t.has("quote"):
            ref = str(t.get("personquoted").value) if t.has("personquoted") else ""
            out.append({"text": clean_quote(str(t.get("quote").value)), "refs": ref_keys(ref), "head": True})
    m = re.search(r"^==\s*Quotes\s*==(.*?)(?=^==[^=]|\Z)", text or "", re.S | re.M)
    for line in (m.group(1) if m else "").split("\n"):
        if not line.startswith("*"):
            continue
        body = re.sub(r"^\*+\s*(\([^)]*\)\s*)?", "", line)
        out.append({"text": clean_quote(body), "refs": ref_keys(body), "head": False})
    return [q for q in out if q["text"]]


def fr_quotes(text, fr_titles):
    out = []
    for t in mwp.parse(text or "").filter_templates(recursive=False):
        if str(t.name).strip().lower() == "citation en tête" and t.has(1):
            ref = str(t.get(2).value) if t.has(2) else ""
            out.append({"text": clean_quote(str(t.get(1).value)), "refs": ref_keys(ref, fr_titles), "head": True})
    m = re.search(r"^==\s*Citations\s*==(.*?)(?=^==[^=]|\Z)", text or "", re.S | re.M)
    for line in (m.group(1) if m else "").split("\n"):
        if not line.startswith("*"):
            continue
        body = re.sub(r"^\*+\s*(\([^)]*\)\s*)?", "", line)
        refs = ref_keys(body, fr_titles)
        out.append({"text": clean_quote(body), "refs": refs, "head": False})
    return [q for q in out if q["text"]]


def clean_quote(text):
    s = plain(text)
    s = re.sub(r"''+", "", s)
    s = re.sub(r"\s*\[(?:\.\.\.|…)\]\s*", " … ", s)
    return re.sub(r"\s+", " ", s).strip().strip('"“”«» ').strip()


def quote_pairs(en, fr):
    """[(English, French)]: the same quote in both languages, told by its reference (same chapter or
    episode) and a length a translation can have."""
    pairs, used = [], set()

    def close(a, b):
        return 0.8 <= len(b) / max(1, len(a)) <= 1.45

    for qe in en:
        for i, qf in enumerate(fr):
            if i in used:
                continue
            if qe["refs"] & qf["refs"] and close(qe["text"], qf["text"]):
                used.add(i)
                pairs.append((qe["text"], qf["text"]))
                break
    return pairs


def quote_cost(text, tokens):
    """Lower is better; None for a quote that gives the answer away or cannot be read alone."""
    low = text.lower()
    if any(re.search(r"\b" + re.escape(t) + r"\b", low) for t in tokens):
        return None
    n = len(text)
    if n < 15 or n > 220 or text[-1] not in ".!?…":
        return None
    cost = 0
    if n > 140:
        cost += 10 + (n - 140) / 10
    if "(" in text or "[" in text:
        cost += 20
    return cost


# ---- techniques ----------------------------------------------------------------------------------


def en_techniques(text):
    """[(name, kanji key, rōmaji key, kanji tail, rōmaji tail)] the page lists with a manga chapter
    reference, in page order."""
    out, path = [], {}
    for line in (text or "").split("\n"):
        h = re.match(r"^(=+)\s*(.*?)\s*\1\s*$", line)
        if h:
            level = len(h.group(1))
            path = {k: v for k, v in path.items() if k < level}
            path[level] = plain(h.group(2))
            continue
        if not line.startswith("*") or "{{Nihongo" not in line:
            continue
        if any(NOT_MANGA.search(v) for v in path.values()):
            continue
        # The heading right above: a list of techniques, not of abilities or of martial arts.
        if not path or not re.search(r"techniques|blood demon art|breathing", path[max(path)], re.I):
            continue
        code = mwp.parse(line)
        tpl = next((t for t in code.filter_templates() if str(t.name).strip().lower() == "nihongo"), None)
        if tpl is None or not tpl.has(1):
            continue
        rest = line[line.find(str(tpl)) + len(str(tpl)):]
        if not REF_CHAP.search(rest.split(" - ")[0] if " - " in rest else rest):
            continue
        name = plain(str(tpl.get(1).value)).strip("* ").strip()
        raw_kanji = str(tpl.get(2).value) if tpl.has(2) else ""
        raw_romaji = plain(str(tpl.get(3).value)) if tpl.has(3) else ""
        # The French wiki often names a Blood Demon Art technique without its art's name
        # ("Compas" for Destructive Death: Compass Needle): the part after the last separator.
        kanji_tail = kanji_key(re.split(r"[・･]", raw_kanji)[-1]) if re.search(r"[・･]", raw_kanji) else ""
        romaji_tail = romaji_key(re.split(r":| - ", raw_romaji)[-1]) if re.search(r":| - ", raw_romaji) else ""
        if name and len(name) <= 70:
            out.append((name, kanji_key(raw_kanji), romaji_key(raw_romaji), kanji_tail, romaji_tail))
    return out


FR_TECHNIQUE = re.compile(r"'''([^'\n]{3,90}?)'''(?:\s|&nbsp;|:|''')*\(([^()\n]{0,300}?)''([^'\n]{2,80})''")


def fr_techniques(text):
    """[(French name, kanji key, rōmaji key)]: '''Name''' ({{Ruby|…}} ''Rōmaji'') in a French page."""
    out = []
    for m in FR_TECHNIQUE.finditer(text or ""):
        name = plain(m.group(1)).strip(" :")
        name = re.sub(r"\s+:", " :", name)
        if not name or "[[" in m.group(1):
            continue
        out.append((name, kanji_key(m.group(2)), romaji_key(m.group(3))))
    return out



# ---- the universe --------------------------------------------------------------------------------


class DemonSlayer(Universe):
    id = "demonslayer"
    name = "Demon Slayer"
    wiki = "https://kimetsu-no-yaiba.fandom.com"
    anilist = (87216, 101922)  # the manga, the first anime season
    easy_count = 55
    key_order = ("id", "name", "difficulty", "aliases", "image", "gender", "race", "affiliation", "rank",
                 "combatStyle", "status", "debutArc", "height", "hairColor", "eyeColor", "technique", "quote")

    def __init__(self):
        self.ref = None

    @staticmethod
    def display_name(title):
        return title.strip()

    # -- reference tables, read once
    def tables(self, ctx):
        if self.ref is not None:
            return self.ref
        ref = {}
        # Arcs: their chapter ranges.
        arcs = []
        arc_pages = [t for t in ctx.en.category_members("Story Arcs") if t != "Story Arcs"]
        for title, (box, _) in sorted(ctx.en.infoboxes(arc_pages, label="arcs").items()):
            m = re.match(r"^(\d+)\s*-\s*(\d+)", " ".join(html_items(box.get("chapters"))))
            if m:
                arcs.append((int(m.group(1)), int(m.group(2)), title))
        # An arc that spans others (Final Battle Arc = Infinity Castle + Sunrise Countdown) is left out.
        arcs = [a for a in arcs if not any(b != a and a[0] <= b[0] and b[1] <= a[1] for b in arcs)]
        arcs.sort()
        ref["arcs"] = arcs
        self.ref = ref
        last = max(end for _, end, _ in arcs)
        # Volumes: their first chapter, for a debut in a volume's extras.
        chapters = ctx.en.infoboxes([f"Chapter {n}" for n in range(1, last + 1)], label="chapitres EN")
        first_of = {}
        for n in range(1, last + 1):
            vol = re.match(r"^\d+", " ".join(html_items((chapters.get(f"Chapter {n}") or ({}, []))[0].get("volume"))))
            if vol:
                first_of.setdefault(int(vol.group()), n)
        ref["volumes"] = first_of
        # French arc names: the French arc page that shares most of the arc's chapters (the two wikis
        # cut a few arcs one or two chapters apart).
        fr_arc_pages = [t for t in ctx.fr.category_members("Arcs") if t.startswith("Arc ")]
        fr_ranges = []
        for title, (box, _) in sorted(ctx.fr.infoboxes(fr_arc_pages, label="arcs FR").items()):
            m = re.match(r"^(\d+)\s*-\s*(\d+)", " ".join(html_items(box.get("chapitres"))))
            if m:
                fr_ranges.append((int(m.group(1)), int(m.group(2)), title))
        ref["fr_arcs"] = {}
        for start, end, arc in arcs:
            shared = [(min(end, e) - max(start, s) + 1, -(e - s), t) for s, e, t in fr_ranges]
            best = max(shared, default=None)
            if best and best[0] * 2 > end - start + 1:
                ref["fr_arcs"][arc] = best[2]
        # Twelve Kizuki ranks.
        kizuki = {}
        text = ctx.en.wikitext(["Template:Twelve Kizuki Manga"])["Template:Twelve Kizuki Manga"]
        for m in re.finditer(r"<small>(.*?)</small>", text, re.S):
            cell = m.group(1)
            rank = re.search(r"(Upper|Lower) Rank (One|Two|Three|Four|Five|Six)", cell)
            page = re.search(r"\[\[([^|\]]+)", cell)
            if rank and page:
                kizuki[page.group(1).strip()] = rank.group(0)
        ref["kizuki"] = kizuki
        ref["breathing"] = set(ctx.en.category_members("Breathing Styles"))
        ref["kakushi"] = set(ctx.en.category_members("Kakushi"))
        ref["swordsmiths"] = set(ctx.en.category_members("Swordsmiths"))
        ref["anime_only"] = set(ctx.en.category_members("Anime Original Characters"))
        # French pages, by their kanji: the two wikis barely link to each other.
        fr_pages = set()
        for cat in ("Personnages", "Styles de Souffle", "Groupes", "Terminologie", "Douze Lunes Démoniaques",
                    "Démons", "Aptitudes et Pouvoirs", "Lieux", "Piliers", "Pourfendeurs de démons"):
            fr_pages.update(ctx.fr.category_members(cat))
        fr_text = ctx.fr.wikitext(sorted(fr_pages), label="pages FR")
        by_kanji = {}
        for title, text in sorted(fr_text.items()):
            key = self.fr_kanji(text)
            if key:
                by_kanji.setdefault(key, title)
        ref["fr_text"] = fr_text
        ref["fr_by_kanji"] = by_kanji
        # French techniques: the pages above and the templates they include (tables of forms).
        used = ctx.fr.pages(sorted(fr_pages), "templates", tlnamespace="10", tllimit="max")
        templates = sorted({t["title"] for p in used.values() for t in p.get("templates", [])
                            if not re.search(r"Navbox|Infobox|Ruby|Ref|Onglets|Citation|Apparitions", t["title"])})
        tpl_text = ctx.fr.wikitext(templates, label="modèles FR") if templates else {}
        fr_tech = collections.defaultdict(collections.Counter)
        for text in list(fr_text.values()) + list(tpl_text.values()):
            for name, kanji, romaji in fr_techniques(text):
                for key in (("k", kanji), ("r", romaji)):
                    if len(key[1]) >= 2:
                        fr_tech[key][name] += 1
        ref["fr_tech"] = {k: c.most_common(1)[0][0] for k, c in fr_tech.items()}
        # French chapter and episode pages by title, for quotes that cite one by its title.
        fr_titles = {}
        episodes = ctx.fr.category_members("Épisodes")
        for title, (box, _) in ctx.fr.infoboxes(episodes, label="épisodes FR").items():
            m = re.search(r"(\d+)", " ".join(html_items(box.get("numéro"))))
            if m:
                fr_titles[title] = ("ep", int(m.group(1)))
        for title in ctx.fr.category_members("Chapitres"):
            m = re.match(r"^Chapitre (\d+)$", title)
            if m:
                fr_titles[title] = ("ch", int(m.group(1)))
        ref["fr_titles"] = fr_titles
        self.ref = ref
        return ref

    @staticmethod
    def fr_kanji(text):
        m = re.search(r"^\s*\|\s*(?:kanji|japonais)\s*=\s*(.+)$", text or "", re.M)
        if m and kanji_key(m.group(1)):
            return kanji_key(m.group(1).split("<br")[0])
        m = re.search(r"'''[^'\n]+'''\s*\(((?:\{\{[Rr]uby\|[^}]*\}\}|[^\x00-\x7f\s(){}'|])+)", text or "")
        return kanji_key(m.group(1)) if m else None

    def arc_of(self, chapter):
        for start, end, arc in self.ref["arcs"]:
            if start <= chapter <= end:
                return arc
        return None

    def orders(self, ctx):
        return {"debutArc": [arc for _, _, arc in self.tables(ctx)["arcs"]]}

    # -- French
    def translate(self, value):
        m = re.match(r"^(Upper|Lower) Rank (One|Two|Three|Four|Five|Six)$", value)
        if m:
            nth = FR_ORDINALS[NUMBERS.index(m.group(2))]
            return f"{nth} Lune {'Supérieure' if m.group(1) == 'Upper' else 'Inférieure'}"
        return None

    # -- candidates
    def candidates(self, ctx):
        members = ctx.en.category_members("Characters")
        return [t for t in members if not t.startswith("Characters")]

    # -- build
    def build(self, ctx, titles):
        ref = self.tables(ctx)
        en_info = ctx.en.info(titles, label="pages EN")
        titles = sorted({i["title"] for i in en_info.values()})
        en_info = {i["title"]: i for i in en_info.values()}
        boxes = ctx.en.infoboxes(titles, label="infobox EN")
        redirects = ctx.en.redirects(titles, label="redirections EN")
        en_text = ctx.en.wikitext(titles, label="pages EN (texte)")
        # The English pages of the values, for their kanji (French bridge).
        value_pages = sorted({p for t in titles for f in ("affiliation", "combat_style")
                              for p, _ in html_links(boxes[t][0].get(f))} | ref["breathing"])
        value_text = ctx.en.wikitext(value_pages, label="pages des valeurs EN") if value_pages else {}
        self.value_kanji = {}
        for page, text in value_text.items():
            m = re.search(r"^\s*\|\s*(?:japanese|kanji)\s*=\s*(.+)$", text, re.M)
            if m and kanji_key(m.group(1)):
                self.value_kanji[page] = kanji_key(m.group(1).split("<br")[0])
        dictionary = load_dictionary(self.id)
        out = {t: self.character(ctx, t, en_info[t], boxes[t], redirects.get(t, []), en_text.get(t, ""),
                                 dictionary) for t in titles}
        self.pick_techniques(out)
        # A French page reached from two different values (Hinokami Kagura's page carries Sun Breathing's
        # kanji) says nothing sure about either: those values go through the dictionary.
        reached = collections.defaultdict(set)
        for rec in out.values():
            for value, fr in rec["fr_pairs"].items():
                reached[fr].add(value)
        for rec in out.values():
            rec["fr_pairs"] = {value: fr for value, fr in rec["fr_pairs"].items() if len(reached[fr]) == 1}
        return out

    def fr_page_of(self, title, info, kanji):
        """The French page of an English one: its language link, else the French page with its kanji."""
        fr = info["langlinks"].get("fr")
        if fr:
            return fr
        return self.ref["fr_by_kanji"].get(kanji) if kanji else None

    def character(self, ctx, title, info, box, redirects, en_text, dictionary):
        ib, images = box
        ref = self.ref
        name = self.display_name(title)
        kanji = kanji_key((html_items(ib.get("kanji")) or [""])[0])
        fr_title = self.fr_page_of(title, info, kanji)
        fr_text = ref["fr_text"].get(fr_title, "") if fr_title else ""
        rec = {"title": title, "fr_title": fr_title, "length": info["length"], "langlinks": len(info["langlinks"]),
               "values": {}, "sources": {}, "conflicts": {}, "links": {}, "fr_strings": {}, "fr_pairs": {},
               "guesses": [], "options": {}, "excluded": None}
        v = rec["values"]

        # Who is in.
        pictures = [(i.get("caption") or "", i.get("url")) for i in images if i.get("url")]
        pictures = [(c, u) for c, u in pictures if "No_Image_Available" not in u]
        image = next((u for c, u in pictures if c.strip().lower() == "anime"), None)
        if not image and len(pictures) == 1:
            image = pictures[0][1]
        if not image:
            image = next((u for c, u in pictures if c.strip().lower() == "manga"), None)
        debut = first_chapter(ib.get("manga_debut"))
        if title in ref["anime_only"]:
            rec["excluded"] = "perso propre à l'anime"
        elif not image:
            rec["excluded"] = "pas d'image sur le wiki"
        elif not debut:
            rec["excluded"] = "pas dans le manga principal (anime, film, one-shot ou spin-off)"

        def put(field, value, source="wiki EN"):
            if value is not None and value != []:
                v[field] = value
                rec["sources"][field] = source

        put("name", name)
        put("image", thumb(image, 400))
        cats = set(info["categories"])

        # Gender.
        genders = [g for g, n in entries(ib.get("gender")) if not ACADEMY.search(n)]
        g = (genders[0] if genders else "").lower()
        put("gender", "Male" if g.startswith("male") else "Female" if g.startswith("female") else
            "Unknown")  # no gender in the infobox (Chachamaru): Unknown

        # Race.
        races = [(r, n) for r, n in entries(ib.get("race")) if not re.search(r"temporarily|kimetsu academy", n, re.I)]
        race = None
        if any(r.lower().startswith("demon") for r, _ in races):
            race = "Demon"
        elif races:
            race = races[0][0].split(",")[0].strip()
            race = race[:1].upper() + race[1:]
        put("race", race)

        # Affiliation.
        aff_all = [(a, n) for a, n in entries(ib.get("affiliation")) if not ACADEMY.search(n)]
        aff = [a for a, n in aff_all if not FORMER.search(n)]
        if not aff and aff_all:
            aff = [aff_all[0][0]]
        put("affiliation", aff or ["None"])
        for a in aff:
            page = link_of(ib.get("affiliation"), a)
            if page:
                rec["links"][a] = page

        # Rank.
        occupations = entries(ib.get("occupation"))
        occ_now = [o for o, n in occupations if not FORMER.search(n)]
        occ_all = [o for o, _ in occupations]
        leader = any(re.search(r"leader", n, re.I) for a, n in aff_all if a == "Twelve Kizuki")
        if title in ref["kizuki"]:
            rank, src = ref["kizuki"][title], "wiki EN (Template:Twelve Kizuki Manga)"
        elif leader:
            rank, src = "Demon King", "wiki EN (chef des Twelve Kizuki)"
        elif any(re.search(r"leader of (the )?demon slayer corps", o, re.I) for o in occ_all):
            rank, src = "Oyakata", "wiki EN (occupation)"
        elif any(re.search(r"\bHashira$", o) for o in occ_all):
            rank, src = "Hashira", "wiki EN (occupation)"
        elif "Tsuguko" in occ_now:
            rank, src = "Tsuguko", "wiki EN (occupation)"
        elif "Demon Slayer" in occ_all or ("Demon Slayers" in cats and race == "Human"):
            rank, src = "Demon Slayer", "wiki EN (occupation / catégorie)"
        elif title in ref["kakushi"]:
            rank, src = "Kakushi", "wiki EN (catégorie)"
        elif title in ref["swordsmiths"] or "Swordsmith" in occ_all:
            rank, src = "Swordsmith", "wiki EN (catégorie)"
        elif race == "Demon":
            rank, src = "Demon", "wiki EN (race)"
        else:
            rank, src = "None", "wiki EN"
        put("rank", rank, src)

        # Combat style.
        styles = []
        for text, note in entries(ib.get("combat_style")):
            if FORMER.search(note):
                continue
            page = link_of(ib.get("combat_style"), text)
            if not page:
                continue
            if page in ref["breathing"] or text.endswith("Breathing"):
                value = text
                rec["links"].setdefault(text, page)
            elif race == "Demon":
                value = "Blood Demon Art"
                rec["links"].setdefault(value, "Blood Demon Art")
            else:
                continue
            if value not in styles:
                styles.append(value)
        put("combatStyle", styles or ["None"])

        # Status, at the end of the main story.
        statuses = [(s, n) for s, n in entries(ib.get("status")) if not ACADEMY.search(n)]
        pre = [s for s, n in statuses if re.search(r"pre-timeskip", n, re.I)] or [s for s, n in statuses
                                                                                  if not re.search(r"post", n, re.I)]
        s = (pre[0] if pre else "").lower()
        put("status", "Alive" if s.startswith(("active", "alive", "retired")) else "Deceased"
            if s.startswith(("deceased", "dead")) else "Unknown" if s else None)

        # Debut arc.
        if debut:
            chapter, volume = debut
            if chapter is None:
                chapter = ref["volumes"].get(volume)
            put("debutArc", self.arc_of(chapter) if chapter else None)
            if v.get("debutArc") in ref["fr_arcs"]:
                rec["fr_strings"][v["debutArc"]] = ref["fr_arcs"][v["debutArc"]]

        put("height", height(ib.get("height")))
        put("hairColor", colour(ib.get("hair_color"), race))
        put("eyeColor", colour(ib.get("eye_color"), race))

        # Techniques (one is picked once every character is read).
        rec["techniques"] = en_techniques(en_text)

        # Quote: in both languages, or already translated.
        aliases = self.aliases(name, redirects, fr_title)
        tokens = {w.lower() for n in [name, *aliases] for w in re.findall(r"[^\W\d_]+", n) if len(w) > 2}
        tokens -= {"demon", "the", "and", "son", "father", "mother", "daughter", "spider", "démon"}
        quotes = en_quotes(en_text)
        pairs = quote_pairs(quotes, fr_quotes(fr_text, ref["fr_titles"]))
        costed = sorted((c, en, fr) for en, fr in pairs if (c := quote_cost(en, tokens)) is not None)
        if costed:
            _, en, fr = costed[0]
            put("quote", en, "wiki EN + FR (même chapitre ou épisode)")
            rec["fr_strings"][en] = fr
        else:
            known = sorted((c, q["text"]) for q in quotes if q["text"] in dictionary
                           and (c := quote_cost(q["text"], tokens)) is not None)
            if known:
                put("quote", known[0][1], "wiki EN, traduction du dictionnaire")
        if "quote" in v:
            rec["guesses"].append("quote")
        rec["options"]["quote"] = [q["text"] for q in quotes]
        # The best English quote with no French yet: what the dictionary would need.
        fair = sorted((quote_cost(q["text"], tokens), q["text"]) for q in quotes
                      if quote_cost(q["text"], tokens) is not None)
        rec["quote_wanted"] = fair[0][1] if fair else None

        put("aliases", aliases, "wiki EN + FR")
        if fr_title:
            fr_name = self.clean_fr_title(fr_title)
            # A French title one letter off the English one (Hashibara) is a spelling, not a French
            # name: it stays an alias.
            if fr_name and difflib.SequenceMatcher(None, search_key(fr_name), search_key(name)).ratio() < 0.9:
                rec["fr_strings"][name] = fr_name

        # French for the closed values: what the French infobox says ("genre = Masculin").
        for field, fr_key in (("gender", "genre"), ("race", "race"), ("status", "statut")):
            m = re.search(r"\|\s*" + fr_key + r"\s*=\s*([^|\n<{\[]+)", fr_text)
            word = m.group(1).strip() if m else ""
            # French agrees race and status with the gender: only a man's infobox gives the plain form.
            if field in v and re.fullmatch(r"[^\W\d_]+", word) and (field == "gender" or v.get("gender") == "Male"):
                rec["fr_pairs"][v[field]] = word
        # French for the linked values: their French page, found by kanji.
        for value, page in list(rec["links"].items()):
            fr_page = self.ref["fr_by_kanji"].get(self.value_kanji.get(page))
            if fr_page:
                rec["fr_pairs"][value] = self.clean_fr_title(fr_page)
        return rec

    def pick_techniques(self, records):
        """One technique per character: listed by no one else, with a French name, first in page order."""
        def keys(t):
            return {("k", t[1]), ("r", t[2])} - {("k", ""), ("r", "")}

        owners = collections.defaultdict(set)
        for title, rec in records.items():
            if rec.get("excluded"):
                continue
            for t in rec["techniques"]:
                for k in keys(t):
                    owners[k].add(title)
                owners[("n", search_key(t[0]))].add(title)
        fr = self.ref["fr_tech"]
        for title, rec in records.items():
            techniques = rec.pop("techniques")
            rec["options"]["technique"] = [t[0] for t in techniques]
            for name, kanji, romaji, kanji_tail, romaji_tail in techniques:
                shared = any(owners[k] - {title} for k in keys((name, kanji, romaji)) | {("n", search_key(name))})
                if shared:
                    continue
                french = (fr.get(("k", kanji)) or fr.get(("r", romaji))
                          or (fr.get(("k", kanji_tail)) if len(kanji_tail) >= 2 else None)
                          or (fr.get(("r", romaji_tail)) if len(romaji_tail) >= 5 else None))
                if not french:
                    continue
                rec["values"]["technique"] = name
                rec["sources"]["technique"] = "wiki EN (techniques), nom français du wiki FR"
                rec["fr_strings"][name] = french
                rec["guesses"].append("technique")
                break

    @staticmethod
    def aliases(name, redirects, fr_title):
        out, seen = [], {search_key(name)}
        candidates = list(redirects)
        if fr_title:
            candidates.append(re.sub(r"\s*\(.*?\)", "", fr_title.split("/")[-1]).strip())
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
        run(DemonSlayer())
    except KeyboardInterrupt:
        print("\nInterrompu : fichiers du jeu inchangés (les refus déjà donnés sont gardés).", file=sys.stderr)
        sys.exit(130)
