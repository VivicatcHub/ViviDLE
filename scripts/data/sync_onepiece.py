"""One Piece: rebuild the data from the One Piece Wiki (English and French) and AniList.

    python sync_onepiece.py            # the characters already in the game
    python sync_onepiece.py --all      # every manga character that has an image
    python sync_onepiece.py --help     # every option

Where each field comes from:

- gender, haki: the page's categories (Male / Female Characters, <Kind> Haki Users);
- crew: the first current affiliation that is a group of its own (not "Four Emperors", "Clan of D."…),
  Cipher Pol units folded to "Cipher Pol";
- origin: the sea (East Blue, Grand Line…); fruitType, devilFruit: the Devil Fruit's type and name;
- debutSaga: the first manga chapter placed in the sagas of the wiki's "Story Arcs" page (a
  silhouette-only first appearance is skipped when a real one follows);
- bounty: the live bounty in berries (else the last struck-through one); age: the latest age;
- title: the official epithet, "…" standing in for the character's own name; French from the
  French wiki's epithet;
- hairColor: the first hair colour the "Appearance" section names;
- signatureAttack: on the character's Devil Fruit or fighting-style technique page, the technique
  the wiki calls their "signature" (else the first one listed); its French is the same romanised name;
- status, occupation: the infobox (first current occupation);
- aliases: the English wiki's redirects to the page, plus the French page's name.

A field the English wiki lacks is taken from the French one when it has it.
"""
import collections
import html
import re
import sys

import mwparserfromhell as mwp

from common.names import search_key
from common.runner import Universe, run
from common.wiki import html_items, html_links, thumb

# Affiliations that are not "the" group a character is known by.
GENERIC = {"Four Emperors", "Clan of D.", "Straw Hat Grand Fleet", "Seven Warlords of the Sea", "Worst Generation",
           "Super Rookies", "Ninja-Pirate-Mink-Samurai Alliance", "Charlotte Family", "World Nobles", "Five Elders",
           "Underworld", "Revolutionary Army Commanders", "Grand Fleet", "Pirate Alliance",
           "Seven Warlords", "Former Warlords", "Yonko", "Emperors"}

FORMER = re.compile(r"\((?:[^)]*)(former|disbanded|defected|resigned|retired|temporar|deceased|anciennement)", re.I)

HAKI = {"Observation Haki Users": "Observation", "Armament Haki Users": "Armament",
        "Supreme King Haki Users": "Conqueror's", "Conqueror's Haki Users": "Conqueror's"}

ORIGIN = {"Sky Island": "Sky Islands", "New World": "Grand Line", "Paradise": "Grand Line"}

# Base colours, most specific first. "dark hair" is black.
HAIR = [("blond", "Blond"), ("golden", "Blond"), ("platinum", "Blond"), ("silver", "White"), ("white", "White"),
        ("grey", "Grey"), ("gray", "Grey"), ("black", "Black"), ("dark", "Black"), ("brown", "Brown"),
        ("orange", "Orange"), ("ginger", "Orange"), ("pink", "Pink"), ("magenta", "Pink"), ("purple", "Purple"),
        ("lavender", "Purple"), ("violet", "Purple"), ("crimson", "Red"), ("red", "Red"), ("navy", "Blue"),
        ("blue", "Blue"), ("teal", "Blue"), ("cyan", "Blue"), ("green", "Green"), ("yellow", "Yellow"),
        ("bald", "Bald")]
HAIR_WORDS = "|".join(w for w, _ in HAIR)


def plain(v):
    v = re.sub(r"<sup[^>]*>.*?</sup>", "", v or "", flags=re.S)
    v = re.sub(r"<br\s*/?>", "\n", v)
    v = re.sub(r"<[^>]+>", "", v)
    return html.unescape(v).replace("\xa0", " ").strip()


def first_line(v):
    return plain(v).split("\n")[0].strip()


def bounty(raw):
    if not raw:
        return None
    # Images first: their data: URLs hold ";", which would split an entry.
    raw = re.sub(r"<img[^>]*>|<sup[^>]*>.*?</sup>", "", raw, flags=re.S)
    live, struck = [], []
    for seg in re.split(r"<br\s*/?>|</p>|<p>|;", raw):
        txt = plain(seg)
        if not txt or "★" in txt or "At least" in txt or txt.startswith("("):
            continue
        m = re.search(r"\d{1,3}(?:[,. \u202f]\d{3})+|\d+", txt)  # "3,000,000,000", "3 000 000 000"
        if not m:
            continue
        n = int(re.sub(r"[,. \u202f]", "", m.group()))
        (struck if "<s>" in seg else live).append(n)
    return live[0] if live else (struck[0] if struck else None)


def first_chapter(raw, word="Chapter"):
    text = plain(raw)
    entries = [e for e in re.split(r"[\n/]|;\s*(?=" + word + ")", text) if word in e]
    if not entries:
        return None
    pick = entries[0]
    if re.search(r"silhouette|shadowed|silhouette", pick, re.I) and len(entries) > 1:
        pick = entries[1]
    m = re.search(word + r"\s*(\d+)", pick)
    return int(m.group(1)) if m else None


def age(raw):
    txt = plain(raw)
    if not txt or "Over" in txt:
        return None
    best = None
    for part in re.split(r"[\n/;]", txt):
        if re.search(r"estimated|appearance|first death|apparent", part):
            continue
        nums = re.findall(r"\d+", part)
        if nums:
            best = int(nums[0])  # "36 (born around 830 years ago)" is 36
    return best


def origin(raw):
    o = respell(plain(raw).split("(")[0].strip())
    return ORIGIN.get(o, o) or None


def fruit_type(raw):
    t = plain(raw)
    if not t:
        return "None"
    head = t.split("\n")[0]
    if "Zoan" in t:
        return "Zoan"
    for k in ("Logia", "Paramecia"):
        if k in head:
            return k
    return head.split("[")[0].strip() or "None"


def fruit_name(raw):
    name = first_line(raw)
    return re.split(r"\s*[(;\[]", name)[0].strip(" ,") or None


# The game's spelling of a few names the wiki writes otherwise.
SPELLING = {"Arabasta": "Alabasta"}


def respell(value):
    for wiki, game in SPELLING.items():
        value = re.sub(rf"\b{wiki}\b", game, value)
    return value


def split_top(text, seps=";\n"):
    """`text` cut at the separators that are not inside parentheses or brackets."""
    out, depth, cur = [], 0, ""
    for ch in text:
        if ch in "([":
            depth += 1
        elif ch in ")]":
            depth = max(0, depth - 1)
        if ch in seps and depth == 0:
            out.append(cur)
            cur = ""
        else:
            cur += ch
    out.append(cur)
    return [x.strip(" ,") for x in out if x.strip(" ,")]


def entries(raw):
    return split_top(plain(raw))


def crew(raw, characters):
    """(group, its page, every group): the first current affiliation that is a group of its own.

    Generic groups ("Four Emperors") and links to a character ("Yamato" for Ulti) are skipped; when
    every group is a former one, the first former one.
    """
    pages = {txt: page for page, txt in html_links(raw)}
    clean = []
    for e in split_top(plain(raw), ";\n,"):
        base = re.sub(r"\s*\(.*?\)|\[\d+\]", "", e)
        base = re.sub(r"\s*\(.*$", "", base).strip()
        page = pages.get(base)
        if re.match(r"^(CP\d|CP-|Cipher Pol)", base):
            base = "Cipher Pol"
        base = respell(base)
        if base and base not in GENERIC and page not in characters:
            clean.append((base, page, bool(FORMER.search(e))))
    current = [c for c in clean if not c[2]]
    pick = (current or clean or [(None, None, False)])[0]
    return pick[0], pick[1], [c[0] for c in clean]


VIZ_BEFORE = re.compile(r"'''((?:(?!''').)+?)'''\s*(?:\([^)]*\)\s*)?in the (?:\[\[[^\]|]*\|)?viz", re.I)
VIZ_AFTER = re.compile(r"viz(?:\]\])? manga,? (?:this |it )?(?:is )?(?:simply )?(?:called|named) '''((?:(?!''').)+?)'''", re.I)


def viz_name(text):
    """The official English name a technique entry gives ("… is called '''X''' in the VIZ manga")."""
    for pattern in (VIZ_BEFORE, VIZ_AFTER):
        m = pattern.search(text)
        if m:
            return m.group(1).strip()
    return None


def current_entry(raw):
    for e in entries(raw):
        if FORMER.search(e):
            continue
        e = re.sub(r"\s*\(.*?\)|\[\d+\]", "", e).strip(" ;,")
        if e:
            return e
    return None


def epithets(raw, tokens):
    """Every epithet the infobox gives, in order, the character's own name written "…"
    ('"Iron Man" Franky' is "Iron Man …", '"Who of the Droplets"' for Who's-Who is "… of the Droplets")."""
    out = []
    for e in split_top(plain(raw)):
        m = re.match(r'\s*["“]([^"”]+)["”]\s*([^(]*)', e)
        text = f"{m.group(1)} {m.group(2)}" if m else re.split(r"\s*\(", e)[0]
        words = []
        for w in text.split():
            key = search_key(re.sub(r"['’]s$", "", w.strip(',."“”')))
            if key in tokens:
                if not words or words[-1] != "…":
                    words.append("…")
            else:
                words.append(w.strip('"“”'))
        title = " ".join(words).strip(" ,")
        if title and title != "…" and title not in out:
            out.append(title)
    return out


def name_tokens(*names):
    """The words of a name, for spotting it in an epithet ("Who's-Who" gives "who's" and "who")."""
    out = set()
    for name in names:
        for w in re.split(r"[\s.\-]+", re.sub(r"\s*\(.*?\)", "", name or "")):
            for k in (w, re.sub(r"['’]s$", "", w)):
                if len(search_key(k)) > 1:
                    out.add(search_key(k))
    return out

def status(raw):
    s = first_line(raw)
    for key in ("Alive", "Deceased", "Unknown"):
        if key.lower() in s.lower():
            return key
    return None


def hair_colours(text):
    """Every hair colour the "Appearance" section names ("… has green hair …"), in order."""
    m = re.search(r"^==\s*Appearance\s*==(.*?)(?=^==[^=])", text or "", re.S | re.M)
    if not m:
        return []
    section = re.sub(r"<ref[^>]*>.*?</ref>|<ref[^>]*/>", "", m.group(1), flags=re.S)
    section = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", section)
    section = re.sub(r"\{\{[^{}]*\}\}", "", section)
    out = []
    for m in re.finditer(r"\b((?:(?:" + HAIR_WORDS + r")[-, ]+(?:and |or |colou?red )?)+)(?:\w+[- ])?hair", section, re.I):
        words = re.findall(HAIR_WORDS, m.group(1).lower())
        # "dark blue" is blue; a lone "dark" is black.
        words = [w for w in words if w != "dark"] or words
        colour = next((name for w, name in HAIR if words and words[-1] == w), None)
        if colour and colour not in out:
            out.append(colour)
    return out

class OnePiece(Universe):
    id = "onepiece"
    name = "One Piece"
    wiki = "https://onepiece.fandom.com"
    anilist = (30013, 21)  # the manga and the TV series
    synonyms = {}
    easy_count = 75
    key_order = ("id", "name", "difficulty", "aliases", "image", "gender", "crew", "origin", "fruitType", "haki",
                 "debutSaga", "bounty", "age", "hairColor", "title", "signatureAttack", "devilFruit", "status",
                 "occupation")

    def __init__(self):
        self.sagas = None
        self.styles = None

    # -- sagas
    def saga_table(self, ctx):
        """[(first chapter, saga)] from the wiki's "Story Arcs" page."""
        if self.sagas is not None:
            return self.sagas
        text = ctx.en.wikitext(["Story Arcs"])["Story Arcs"]
        starts, saga = {}, None
        for m in re.finditer(r"^(===+)\s*\[\[([^\]|]+)(?:\|[^\]]*)?\]\]\s*===+\s*$", text, re.M):
            level, title = len(m.group(1)), m.group(2).strip()
            if level == 3:
                saga = title
                continue
            if level != 4 or not saga:
                continue
            seg = text[m.end(): m.end() + 1500]
            ch = re.search(r"Chapters\]\][^(\n]*\((\d+)", seg)
            if ch:
                starts[saga] = min(starts.get(saga, 10 ** 6), int(ch.group(1)))
        # A saga the wiki renamed keeps the game's spelling ("Alabasta" for "Arabasta Saga").
        game = next((a.get("order", []) for a in ctx.game.config["attributes"] if a["key"] == "debutSaga"), [])
        landing = ctx.en.resolve([g + " Saga" for g in game] + game)
        names = {}
        for g in game:
            page = landing.get(g + " Saga") or landing.get(g)
            if page:
                names.setdefault(page, g)
        self.sagas = sorted((start, names.get(s, self.saga_name(s))) for s, start in starts.items())
        return self.sagas

    @staticmethod
    def saga_name(title):
        return title if title == "Final Saga" else re.sub(r" Saga$", "", title)

    def orders(self, ctx):
        return {"debutSaga": [s for _, s in self.saga_table(ctx)]}

    def saga(self, ctx, chapter):
        if chapter is None:
            return None
        found = None
        for start, s in self.saga_table(ctx):
            if start <= chapter:
                found = s
        return found

    # -- signature attacks
    def style_pages(self, ctx):
        """{character title: [technique page titles]} from the fighting-style pages' "user" field."""
        if self.styles is not None:
            return self.styles
        pages, cont = [], {}
        while True:
            d = ctx.en.call(action="query", list="embeddedin", eititle="Template:Fighting Style Box",
                            eilimit="max", einamespace="0", **cont)
            pages += [p["title"] for p in d["query"]["embeddedin"]]
            if "continue" not in d:
                break
            cont = d["continue"]
        texts = ctx.en.wikitext(sorted(pages), label="pages de styles de combat")
        users = collections.defaultdict(list)
        for page, text in sorted(texts.items()):
            for tpl in mwp.parse(text).filter_templates():
                if str(tpl.name).strip() == "Fighting Style Box" and tpl.has("user"):
                    for link in mwp.parse(str(tpl.get("user").value)).filter_wikilinks():
                        users[str(link.title).strip()].append(page)
        self.styles = dict(users)
        self.style_texts = texts
        return self.styles

    @staticmethod
    def techniques(text, tokens):
        """[(name, English name, says signature, names the character)] listed on a technique page.

        The wiki names techniques in rōmaji ("Gomu Gomu no Pistol"); the official English name comes
        from the entry's "… in the VIZ manga" remark, when it has one.
        """
        out = []
        for line in (text or "").split("\n"):
            if not re.match(r"^\*+\s*\{\{Nihongo\|'''", line):
                continue
            code = mwp.parse(line)
            tpl = next((t for t in code.filter_templates(recursive=False)
                        if str(t.name).strip().lower() == "nihongo"), None)
            if tpl is None:
                continue
            params = [p for p in tpl.params if not p.showkey]
            if not params:
                continue
            name = mwp.parse(str(params[0].value)).strip_code().strip()
            rest = line[line.find(str(tpl)) + len(str(tpl)):]
            low = rest.lower()
            mentions = any(re.search(rf"\b{re.escape(t)}\b", low[:300]) for t in tokens)
            if name:
                # "Kaidou's signature attack", "one of Sanji's signature and strongest attacks" (not
                # "Ace's signature move" on Sabo's fruit page, nor "his signature hairstyle").
                says = any(re.search(rf"\b{re.escape(t)}'s (?:own |most )?signature(?: and \w+)? (?:attack|technique|move)",
                                     low) for t in tokens)
                out.append((name, viz_name(rest) or name, says, mentions))
        return out

    def signature(self, ctx, title, fruit, tokens, fruit_texts):
        """(English name, rōmaji name, sure): the technique the wiki calls the character's signature
        (sure), else the first one listed whose text names the character (a guess), else None."""
        sources = []
        if fruit:
            sources += [fruit_texts.get(fruit + "/Techniques", ""), fruit_texts.get(fruit, "")]
        sources += [self.style_texts.get(p, "") for p in self.style_pages(ctx).get(title, [])]
        found = [t for text in sources for t in self.techniques(text, tokens)]
        self.last_techniques = [n for t in found for n in (t[0], t[1])]
        if not found:
            return None
        sure = next((t for t in found if t[2]), None)
        if sure:
            return sure[1], sure[0], True
        mine = [t for t in found if t[3]]
        return (mine[0][1], mine[0][0], False) if mine else None

    # -- candidates
    def candidates(self, ctx):
        out = set()
        for cat in ("Male Characters", "Female Characters", "Transgender Characters"):
            out.update(ctx.en.category_members(cat))
        return sorted(out)

    # -- build
    def build(self, ctx, titles):
        info = ctx.en.info(titles, label="pages EN")
        info = {i["title"]: i for i in info.values()}
        titles = sorted(info)
        boxes = ctx.en.infoboxes(titles, label="infobox EN")
        fr_of = {t: info[t]["langlinks"].get("fr") for t in titles}
        fr_info = ctx.fr.info([f for f in fr_of.values() if f], label="pages FR")
        fr_all = ctx.fr.infoboxes([f for f in fr_of.values() if f], label="infobox FR")
        texts = ctx.en.wikitext(titles, label="texte EN (apparence)")
        redirects = ctx.en.redirects(titles, label="redirections EN")
        fruits = sorted({fruit_name(boxes[t][0].get("dfname")) for t in titles if fruit_name(boxes[t][0].get("dfname"))})
        fruit_texts = ctx.en.wikitext(fruits + [f + "/Techniques" for f in fruits], label="pages des fruits")
        self.style_pages(ctx)
        # Affiliations that are characters ("Yamato" for Ulti) are not crews.
        groups = sorted({p for t in titles for p, _ in html_links(boxes[t][0].get("affiliation"))})
        self.character_pages = {
            g for g, i in ctx.en.info(groups, label="pages des affiliations").items()
            if {"Male Characters", "Female Characters"} & set(i["categories"])
        }
        out = {}
        for t in titles:
            fr_title = fr_of[t]
            out[t] = self.character(ctx, t, info[t], boxes[t], fr_all.get(fr_title, ({}, [])) if fr_title else ({}, []),
                                    (fr_info.get(fr_title) or {}).get("categories", []) if fr_title else [],
                                    texts.get(t, ""), redirects.get(t, []), fruit_texts)
        return out

    def character(self, ctx, title, info, box, fr_box, fr_cats, text, redirects, fruit_texts):
        ib, images = box
        fr_ib, _ = fr_box
        fr_title = info["langlinks"].get("fr")
        cats = set(info["categories"])
        rec = {"title": title, "fr_title": fr_title, "length": info["length"], "langlinks": len(info["langlinks"]),
               "values": {}, "sources": {}, "conflicts": {}, "links": {}, "fr_strings": {}, "fr_pairs": {},
               "guesses": [], "options": {}, "excluded": None}
        v = rec["values"]
        image = info.get("image") or next((i["url"] for i in images if i.get("url")), None)
        chapter = first_chapter(ib.get("first"))
        fr_chapter = first_chapter(fr_ib.get("première"), "Chapitre")
        if not image:
            rec["excluded"] = "pas d'image sur le wiki"
        elif not (chapter or fr_chapter):
            rec["excluded"] = "aucune apparition dans le manga (perso de l'anime, d'un film ou d'un jeu)"

        def put(field, en_value, fr_value=None):
            if en_value not in (None, "", []):
                v[field] = en_value
                rec["sources"][field] = "wiki EN"
                if fr_value not in (None, "", []) and fr_value != en_value:
                    rec["conflicts"][field] = f"le wiki FR dit : {fr_value}"
            elif fr_value not in (None, "", []):
                v[field] = fr_value
                rec["sources"][field] = "wiki FR"

        tokens = name_tokens(title)
        v["name"] = self.display_name(title, redirects)
        rec["sources"]["name"] = "wiki EN"
        v["image"] = thumb(image, 400)
        rec["sources"]["image"] = "wiki EN"
        g = "Male" if "Male Characters" in cats else "Female" if "Female Characters" in cats else None
        fr_g = None
        if any("Homme" in c or "Masculin" in c for c in fr_cats):
            fr_g = "Male"
        elif any("Femme" in c or "Féminin" in c for c in fr_cats):
            fr_g = "Female"
        put("gender", g, fr_g)
        c, page, groups = crew(ib.get("affiliation"), self.character_pages)
        put("crew", c)
        rec["options"]["crew"] = groups
        if c and page:
            rec["links"][c] = page
        put("origin", origin(ib.get("origin")))
        put("fruitType", fruit_type(ib.get("dftype")))
        v["haki"] = list(dict.fromkeys(h for k, h in HAKI.items() if k in cats))
        rec["sources"]["haki"] = "catégories EN"
        put("debutSaga", self.saga(ctx, chapter), self.saga(ctx, fr_chapter))
        put("bounty", bounty(ib.get("bounty")), bounty(fr_ib.get("prime")))
        put("age", age(ib.get("age")) or age(ib.get("age2")))  # age2: age at death
        # "22 (born 42 years ago)": the game may hold either number.
        rec["options"]["age"] = [int(n) for k in ("age", "age2") for n in re.findall(r"\d+", plain(ib.get(k)))]
        hairs = hair_colours(text)
        if hairs:
            put("hairColor", hairs[0])
            rec["options"]["hairColor"] = hairs
            rec["guesses"].append("hairColor")
            rec["sources"]["hairColor"] = "wiki EN (1re couleur de cheveux de la section Appearance)"
        tokens = name_tokens(title, v["name"], fr_title)
        eps = epithets(ib.get("epithet"), tokens)
        if eps:
            put("title", eps[0])
            rec["options"]["title"] = eps
            fr_eps = epithets(fr_ib.get("épithète"), tokens)
            if fr_eps and len(fr_eps) == len(eps) and fr_eps[0] != eps[0]:
                rec["fr_strings"][eps[0]] = fr_eps[0]
        fruit = fruit_name(ib.get("dfname"))
        if v.get("fruitType") not in (None, "None"):
            put("devilFruit", fruit, fruit_name(fr_ib.get("dfnom")))
        sig = self.signature(ctx, title, fruit, tokens, fruit_texts)
        rec["options"]["signatureAttack"] = self.last_techniques
        if sig:
            put("signatureAttack", sig[0])
            if sig[1] != sig[0]:
                rec["fr_strings"][sig[0]] = sig[1]  # the French wiki keeps the rōmaji names
            if sig[2]:
                rec["sources"]["signatureAttack"] = "wiki EN (« signature »)"
            else:
                rec["guesses"].append("signatureAttack")
                rec["sources"]["signatureAttack"] = "wiki EN (1re technique listée : le wiki ne dit pas « signature »)"
        put("status", status(ib.get("status")))
        occ = current_entry(ib.get("occupation"))
        put("occupation", occ)
        rec["options"]["occupation"] = [re.sub(r"\s*\(.*?\)|\[\d+\]", "", e).strip() for e in entries(ib.get("occupation"))]
        fr_occ = [e for e in entries(fr_ib.get("occupation")) if not FORMER.search(e)]
        if occ and fr_occ and len([e for e in entries(ib.get("occupation")) if not FORMER.search(e)]) == len(fr_occ):
            rec["fr_pairs"][occ] = re.sub(r"\s*\(.*?\)|\[\d+\]", "", fr_occ[0]).strip()
        v["aliases"] = self.aliases(v["name"], redirects + ([title] if v["name"] != title else []), fr_title)
        rec["sources"]["aliases"] = "wiki EN + FR"
        if fr_title:
            fr_name = re.sub(r"\s*\(.*?\)", "", fr_title).strip()
            if fr_name and search_key(fr_name) != search_key(v["name"]):
                rec["fr_strings"][v["name"]] = fr_name
        for field in [k for k, x in v.items() if x is None]:
            del v[field]
        return rec

    @staticmethod
    def display_name(title, redirects):
        """The title, or its spelling without long vowels when the wiki redirects it ("Kaidou" -> "Kaido",
        "Kouzuki Oden" -> "Kozuki Oden"): the game writes names that way."""
        short = re.sub(r"(?<=[a-z])ou\b|(?<=[A-Za-z])ou(?=[a-z])", "o", title).replace("uu", "u")
        if short != title and short in redirects:
            return short
        return title

    @staticmethod
    def aliases(name, redirects, fr_title):
        out, seen = [], {search_key(name)}
        candidates = list(redirects)
        if fr_title:
            candidates.append(re.sub(r"\s*\(.*?\)", "", fr_title).strip())
        for a in candidates:
            if not a or re.search(r"[:/()\[\]#]|\d", a) or len(a) > 40:
                continue
            key = search_key(a)
            if not key or key in seen:
                continue
            seen.add(key)
            out.append(a)
        return out


if __name__ == "__main__":
    try:
        run(OnePiece())
    except KeyboardInterrupt:
        print("\nInterrompu : fichiers du jeu inchangés (les refus déjà donnés sont gardés).", file=sys.stderr)
        sys.exit(130)
