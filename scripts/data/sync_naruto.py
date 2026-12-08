"""Naruto: rebuild the data from Narutopedia (English and French) and AniList.

    python sync_naruto.py            # the characters already in the game
    python sync_naruto.py --all      # every character of the Naruto manga (chapters 1-699)
    python sync_naruto.py --help     # every option

The game covers the Naruto manga, chapter 1 to 699: anime-only (filler), novel, movie and Boruto
characters are left out, and so are the values the wiki marks "Anime only" or "Novel only".

Where each field comes from (the "Infobox:<name>" page, unless said otherwise):

- gender: Male / Female, anything else is "Other";
- affiliations: the villages and groups of the game's list, folded to their short name
  (Konohagakure -> Konoha);
- kekkei-genkais: Kekkei Genkai, Tōta and Mōra; kekkei-genkais-type: what each one is
  (a "… Release" is a Nature Transformation, a "…gan" a Dōjutsu);
- ninja-rank: the highest rank of Part II, else of Part I (not the Boruto era);
- age: the oldest age of Part II, else of Part I;
- debut, debut-arc: the manga debut chapter, and its arc (the wiki's chapter pages);
- classifications, nature-types: the ones the game knows (nature-types: the five basic natures);
- status: "Incapacitated" (sealed in the Boruto era) is "Alive" for the game; a death the wiki may
  date from the Boruto era does not replace the game's value;
- occupation: the first current Kage title, else the first current occupation;
- jutsus-types: Ninjutsu (3 jutsu or more), Genjutsu, Taijutsu (2 or more) among the character's
  jutsu (Semantic MediaWiki "User tech");
- image: the Part II portrait (else Part I, else the first one);
- signature-jutsu: the picture of the manga jutsu the character's page names most; it only fills a
  gap (or replaces an image hosted outside the wiki): the game's choice stays when it is one of
  the character's jutsu;
- quote: an English quote the French page also has, at the same chapter and page (the French
  is the French wiki's own); it only fills a gap;
- aliases: the English wiki's redirects to the page, plus the French page's name.
"""
import collections
import re
import sys

import mwparserfromhell as mwp

from common.names import search_key
from common.runner import Universe, run
from common.wiki import thumb

LAST_CHAPTER = 699  # chapter 700 and on: the epilogue and Boruto

VILLAGES = {
    "Konohagakure": "Konoha", "Sunagakure": "Suna", "Kirigakure": "Kiri", "Kumogakure": "Kumo",
    "Iwagakure": "Iwa", "Amegakure": "Ame", "Otogakure": "Oto", "Takigakure": "Taki",
    "Kusagakure": "Kusa", "Yugakure": "Yu", "Uzushiogakure": "Uzushio", "Land of Iron": "Land of Iron",
    "Akatsuki": "Akatsuki", "Root": "Root", "Mount Myōboku": "Mount Myōboku",
    "Ryūchi Cave": "Ryūchi Cave", "Shikkotsu Forest": "Shikkotsu Forest", "Land of Waves": "Land of Waves",
}

BASIC = {"Fire Release": "Fire", "Wind Release": "Wind", "Lightning Release": "Lightning",
         "Earth Release": "Earth", "Water Release": "Water"}

KG_TYPE = {
    "Shikotsumyaku": "Body Enhancement", "Jūgo's Clan's Kekkei Genkai": "Body Enhancement",
    "Sakon and Ukon's Kekkei Genkai": "Body Enhancement",
}

CLASSIFICATIONS = {"Sensor Type", "Jinchūriki", "Missing-nin", "Sage", "S-rank", "Summon", "Tailed Beast",
                   "Medical-nin", "Pseudo-Jinchūriki", "Sannin", "Mercenary Ninja", "Hunter-nin", "Samurai"}

KAGE = ("Hokage", "Kazekage", "Mizukage", "Raikage", "Tsuchikage")

# Notes that leave a value out. Anime-only natures, kekkei genkai and classifications stay (the game
# always had them); anime-only affiliations and occupations do not.
NOVEL = ("novel only", "movie only", "game only")
NOT_MANGA = ("anime only",) + NOVEL


# ---- infobox wikitext ------------------------------------------------------------------------------


def clean(text):
    """An infobox value without refs, comments, templates (but {{translation|X}} -> X) and links."""
    text = re.sub(r"<ref[^>/]*/>|<ref[^>]*>.*?</ref>|<!--.*?-->", "", text or "", flags=re.S)
    code = mwp.parse(text)
    for t in code.filter_templates(recursive=False):
        if str(t.name).strip().lower() == "translation" and t.has(1):
            code.replace(t, str(t.get(1).value))
        else:
            try:
                code.remove(t)
            except ValueError:
                pass
    return code.strip_code(normalize=True, collapse=True).strip()


def items(value, drop=()):
    """'A~~note, B, C~x~y' -> ["A", "B", "C"], an item left out when its note has one of `drop`."""
    out = []
    for raw in re.split(r",\s*(?![^\[]*\])", re.sub(r"<!--.*?-->", "", value or "", flags=re.S)):
        raw = raw.strip()
        if not raw:
            continue
        note = ""
        if "~~" in raw:
            raw, note = raw.split("~~", 1)
        if any(d in note.lower() for d in drop):
            continue
        raw = raw.split("~")[0].strip()
        item = clean(re.sub(r"^\[\[(?:[^|\]]*\|)?([^\]]*)\]\]$", r"\1", raw))
        if item and item not in out:
            out.append(item)
    return out


def infobox(text):
    for t in mwp.parse(text or "").filter_templates():
        if str(t.name).strip().startswith("Infobox/Naruto/Character"):
            return {str(p.name).strip(): str(p.value).strip() for p in t.params}
    return {}


def oldest(text):
    nums = [int(n) for n in re.findall(r"\d+", clean((text or "").split("~")[0]))]
    return max(nums) if nums else None


def kg_type(kg):
    if kg in KG_TYPE:
        return KG_TYPE[kg]
    if kg.endswith(" Release"):
        return "Nature Transformation"
    if re.search(r"gan$", kg):
        return "Dōjutsu"
    return None


def portrait(value):
    """The first picture of the "image name" list ("File.png;Label" per line) that covers Part II
    ("Part II", "Part I-II"), else Part I, else the first one."""
    pics = []
    for line in (value or "").split("\n"):
        name, _, label = line.partition(";")
        if name.strip():
            pics.append((name.strip(), label.strip()))
    for want in (r"\bII\b", r"\bI\b"):
        for name, label in pics:
            if re.search(r"Part\b.*" + want, label):
                return name
    return pics[0][0] if pics else None


# ---- quotes ------------------------------------------------------------------------------------------


def section(text, names):
    for name in names:
        m = re.search(r"^==\s*" + name + r"\s*==\s*$", text or "", flags=re.M)
        if m:
            rest = text[m.end():]
            n = re.search(r"^==[^=]", rest, flags=re.M)
            return rest[: n.start()] if n else rest
    return ""


def named_refs(text):
    return {m.group(1): m.group(2) for m in re.finditer(r'<ref name="?([^">/]+)"?\s*>(.*?)</ref>', text or "", re.S)}


def page_refs(text, word, named):
    """{(chapter, page)} the refs of `text` cite (a named ref is looked up in `named`)."""
    for m in re.finditer(r'<ref name="?([^">/]+?)"?\s*/>', text):
        text += " " + named.get(m.group(1), "")
    out = set()
    for m in re.finditer(word + r"\s+(\d+),\s*pages?\s+([\d\s,~\-–]+)", text):
        ch = int(m.group(1))
        for part in re.split(r",", m.group(2)):
            nums = [int(n) for n in re.findall(r"\d+", part)]
            if len(nums) == 2 and re.search(r"[~\-–]", part):
                out.update((ch, p) for p in range(nums[0], nums[1] + 1))
            else:
                out.update((ch, p) for p in nums)
    return out


def plain_quote(text):
    text = re.sub(r"<ref[^>/]*/>|<ref[^>]*>.*?</ref>", "", text, flags=re.S)
    code = mwp.parse(text)
    for t in code.filter_templates(recursive=False):
        if str(t.name).strip().lower() == "translation" and t.has(1):
            code.replace(t, str(t.get(1).value))
    s = code.strip_code().replace("&nbsp;", " ")
    return re.sub(r"\s+", " ", s).strip().strip('"“”« »').strip()


def en_quotes(text):
    named = named_refs(text)
    out = []
    for line in section(text, ["Quotes"]).splitlines():
        if not line.startswith("*"):
            continue
        body = re.sub(r"^\*+\s*(\([^)]*\)\s*)?", "", line)
        q = plain_quote(body)
        if q:
            out.append({"text": q, "refs": page_refs(body, "chapter", named)})
    return out


def fr_quotes(text):
    named = named_refs(text)
    out = []
    for t in mwp.parse(section(text, ["Citations"])).filter_templates():
        if str(t.name).strip().lower() != "citation" or not t.has("Paroles"):
            continue
        ref = str(t.get("Référence").value) if t.has("Référence") else ""
        q = plain_quote(str(t.get("Paroles").value))
        if q:
            out.append({"text": q, "refs": page_refs(ref, "chapitre", named)})
    return out


def quote_pairs(en, fr):
    """[(English, French)] said at the same chapter and page (or the only quote of a chapter on both sides)."""
    pairs, used = [], set()
    for qe in en:
        for i, qf in enumerate(fr):
            if i not in used and qe["refs"] & qf["refs"]:
                used.add(i)
                pairs.append((qe["text"], qf["text"]))
                break

    def chapters(q):
        return {c for c, _ in q["refs"]}
    for qe in en:
        if any(p[0] == qe["text"] for p in pairs):
            continue
        for ch in sorted(chapters(qe)):
            en_same = [x for x in en if ch in chapters(x)]
            fr_same = [i for i, x in enumerate(fr) if ch in chapters(x) and i not in used]
            if len(en_same) == 1 and len(fr_same) == 1:
                used.add(fr_same[0])
                pairs.append((qe["text"], fr[fr_same[0]]["text"]))
                break
    return pairs


def quote_cost(en, tokens):
    """Lower is better: a quote that says the speaker's name gives the answer away."""
    low = en.lower()
    if any(re.search(r"\b" + re.escape(t) + r"\b", low) for t in tokens):
        return None
    n, cost = len(en), 0
    if n < 15:
        cost += 30
    elif n > 220:
        cost += 40 + (n - 220) / 10
    elif n > 140:
        cost += 10
    if "(" in en or "[" in en:
        cost += 20
    return cost


# ---- the universe ------------------------------------------------------------------------------------


class Naruto(Universe):
    id = "naruto"
    name = "Naruto"
    wiki = "https://naruto.fandom.com"
    anilist = (30011, 20, 1735)  # the manga, Naruto, Naruto Shippūden
    synonyms = {}
    easy_count = 84
    numeric_ids = True
    key_order = ("id", "difficulty", "name", "aliases", "gender", "affiliations", "kekkei-genkais",
                 "kekkei-genkais-type", "ninja-rank", "age", "debut", "classifications", "nature-types", "status",
                 "occupation", "jutsus-types", "debut-arc", "species", "image", "signature-jutsu", "quote")

    def __init__(self):
        self.arcs = None

    # -- arcs
    def arc_table(self, ctx):
        """{chapter: arc}, from the wiki's chapter pages."""
        if self.arcs is None:
            self.arcs = {}
            for _, p in sorted(ctx.en.ask("[[Category:Chapters]][[Manga::Naruto]]|?Arc|?Chapter number|limit=500").items()):
                for n in p.get("Chapter number", []):
                    for a in p.get("Arc", []):
                        self.arcs[int(n)] = re.sub(r"\s*\(Arc\)$", "", a["fulltext"] if isinstance(a, dict) else a)
        return self.arcs

    def orders(self, ctx):
        first = {}
        for ch, arc in sorted(self.arc_table(ctx).items()):
            if ch <= LAST_CHAPTER:
                first.setdefault(arc, ch)
        return {"debut-arc": sorted(first, key=first.get)}

    # -- candidates
    def candidates(self, ctx):
        found = ctx.en.ask(f"[[Category:Characters]][[Manga::Naruto]][[Debut manga type::Chapter]]"
                           f"[[Debut manga::<{LAST_CHAPTER}]]|limit=500")
        return sorted(found)

    # -- build
    def build(self, ctx, titles):
        info = ctx.en.info(titles, label="pages EN")
        info = {i["title"]: i for i in info.values()}
        titles = sorted(info)
        boxes = ctx.en.wikitext(["Infobox:" + t for t in titles], label="infobox EN")
        texts = ctx.en.wikitext(titles, label="texte EN")
        redirects = ctx.en.redirects(titles, label="redirections EN")
        fr_titles = sorted({info[t]["langlinks"]["fr"] for t in titles if info[t]["langlinks"].get("fr")})
        fr_texts = ctx.fr.wikitext(fr_titles, label="texte FR (citations)")
        jutsu = self.jutsu(ctx, titles)
        fields = {t: infobox(boxes.get("Infobox:" + t)) for t in titles}
        self.arc_table(ctx)
        # One request for every picture: the portraits and the signature jutsu.
        picks = {t: self.signature(ctx, t, jutsu[t], texts.get(t, "")) for t in titles}
        files = ctx.en.file_urls([portrait(fields[t].get("image name")) for t in titles]
                                 + [p[1] for p in picks.values() if p], label="images")
        out = {}
        for t in titles:
            fr_title = info[t]["langlinks"].get("fr")
            out[t] = self.character(ctx, t, info[t], fields[t], texts.get(t, ""), fr_texts.get(fr_title, ""),
                                    redirects.get(t, []), jutsu[t], picks[t], files)
        return out

    def jutsu(self, ctx, titles):
        """{title: {jutsu: {"classes", "pictures", "media", "users": [(user, note)]}}} (Semantic MediaWiki)."""
        out = {}
        from common.net import Progress
        progress = Progress("jutsu de chaque perso", len(titles))
        for t in titles:
            rows = ctx.en.ask(f"[[User tech::{t}]]|?Jutsu classification|?Picture|?Appears in|?User tech|limit=500")
            mine = {}
            for name, p in sorted(rows.items()):
                users = []
                for rec in p.get("User tech", []):
                    page, text = rec.get("Page", {}).get("item") or [], rec.get("Text", {}).get("item") or []
                    users.append((page[0]["fulltext"] if page else None, text[0] if text else "null"))
                mine[name] = {
                    "classes": [c["fulltext"] if isinstance(c, dict) else c for c in p.get("Jutsu classification", [])],
                    "pictures": [(c["fulltext"] if isinstance(c, dict) else c).split(":", 1)[-1]
                                 for c in p.get("Picture", [])],
                    "media": p.get("Appears in", []),
                    "users": users,
                }
            out[t] = mine
            progress.step(t)
        progress.end()
        return out

    @staticmethod
    def jutsu_types(jutsu):
        c = collections.Counter()
        for j in jutsu.values():
            if "Cooperation Ninjutsu" in j["classes"]:
                continue
            c.update(j["classes"])
        out = [k for k, need in (("Ninjutsu", 3), ("Genjutsu", 2), ("Taijutsu", 2)) if c[k] >= need]
        if not out:
            best = max(["Ninjutsu", "Genjutsu", "Taijutsu"], key=lambda k: c[k])
            if c[best]:
                out.append(best)
        return out

    @staticmethod
    def manga_jutsu(title, jutsu):
        """The character's manga jutsu that have a picture: {jutsu: picture file}."""
        out = {}
        for name, j in jutsu.items():
            if "Manga" not in j["media"] or not j["pictures"]:
                continue
            mine = [note for who, note in j["users"] if who == title]
            if mine and all(note != "null" for note in mine):  # the character uses it in the anime only
                continue
            out[name] = j["pictures"][0]
        return out

    def signature(self, ctx, title, jutsu, text):
        """(jutsu, picture, why it is more than a guess, or None) or None: the manga jutsu the
        character's page names most, or the one the address of the game's current image names when it
        is hosted outside the wiki ("…/minato-namikaze-rasengan.gif")."""
        cands = self.manga_jutsu(title, jutsu)
        if not cands:
            return None
        game = ctx.game_character(title) or {}
        old = game.get("signature-jutsu") or ""
        outside = old.startswith("http") and "nocookie.net" not in old
        if outside:
            slug = re.sub(r"[^a-z]+", "-", old.lower())
            named = [j for j in cands if re.sub(r"[^a-z]+", "-", j.lower()).strip("-") in slug]
            if named:
                best = max(named, key=len)
                return best, cands[best], "nommé par l'image actuelle"

        def mentions(j):
            return len(re.findall(re.escape(j), text))
        best = max(sorted(cands), key=mentions)
        if not mentions(best):
            return None
        # An image hosted outside the wiki may vanish: replacing it is not a mere guess.
        return best, cands[best], "remplace une image hors du wiki" if outside else None

    # -- one character
    def character(self, ctx, title, info, f, text, fr_text, redirects, jutsu, pick, files):
        fr_title = info["langlinks"].get("fr")
        rec = {"title": title, "fr_title": fr_title, "length": info["length"], "langlinks": len(info["langlinks"]),
               "values": {}, "sources": {}, "conflicts": {}, "links": {}, "fr_strings": {}, "fr_pairs": {},
               "guesses": [], "options": {}, "excluded": None}
        v = rec["values"]
        pic = portrait(f.get("image name"))
        image = files.get(pic) or info.get("image")
        debut = None
        if f.get("manga type", "").strip() == "Chapter":
            m = re.match(r"\d+", f.get("manga debut", "").strip())
            debut = int(m.group()) if m else None
        if not image:
            rec["excluded"] = "pas d'image sur le wiki"
        elif "Manga" not in items(f.get("media")):
            rec["excluded"] = "pas dans le manga (perso de l'anime, d'un roman ou d'un film)"
        elif debut is not None and debut > LAST_CHAPTER:
            rec["excluded"] = f"apparaît au chapitre {debut} : épilogue ou Boruto"

        def put(field, value, source="wiki EN"):
            if value not in (None, ""):
                v[field] = value
                rec["sources"][field] = source

        put("name", title)
        put("image", thumb(image, 600), "wiki EN (portrait Part II)" if files.get(pic) else "wiki EN")
        gender = f.get("gender", "").strip()
        put("gender", gender if gender in ("Male", "Female") else "Other")
        affs = []
        for a in items(f.get("affiliations"), NOT_MANGA):
            if a in VILLAGES and VILLAGES[a] not in affs:
                affs.append(VILLAGES[a])
        put("affiliations", affs)
        kgs = []
        for key in ("Kekkei Genkai", "Kekkei Tota", "Kekkei Mora"):
            kgs += [k for k in items(f.get(key), NOVEL) if k not in kgs]
        put("kekkei-genkais", kgs)
        put("kekkei-genkais-type", list(dict.fromkeys(t for t in map(kg_type, kgs) if t)))
        ranks = next((a["order"] for a in ctx.game.config["attributes"] if a["key"] == "ninja-rank"), [])
        for key in ("rank-part2", "rank-part1", "rank-part3", "rank-last"):
            found = [r for r in items(f.get(key)) if r in ranks]
            if found:
                put("ninja-rank", max(found, key=ranks.index))
                break
        put("age", oldest(f.get("age-part2")) or oldest(f.get("age-part1")))
        put("debut", debut)
        put("classifications", [c for c in items(f.get("classification"), NOVEL) if c in CLASSIFICATIONS])
        put("nature-types", list(dict.fromkeys(BASIC[n] for n in items(f.get("nature type"), NOVEL) if n in BASIC)))
        status = clean(f.get("deceased state", "")) or None
        if status == "Incapacitated":  # sealed away in the Boruto era
            rec["options"]["status"] = ["Incapacitated", "Alive"]
            status = "Alive"
        elif status == "Deceased" and any(re.search(r"-(part3|last)$", k) for k in f):
            # The wiki follows the character into the Boruto era: the death may be from there.
            rec["options"]["status"] = ["Deceased", "Alive"]
        put("status", status)
        occs = items(f.get("occupations"), NOT_MANGA + ("former", "retired"))
        if occs:
            put("occupation", next((o for o in occs if o.startswith(KAGE)), occs[0]))
            rec["options"]["occupation"] = occs
        put("jutsus-types", self.jutsu_types(jutsu), "wiki EN (jutsu du perso)")
        put("debut-arc", self.arcs.get(debut) if debut else None, "wiki EN (chapitre de la 1re apparition)")
        species = clean(f.get("species", ""))
        if species and species != "Human":
            put("species", species)
        if pick and files.get(pick[1]):
            put("signature-jutsu", thumb(files[pick[1]], 600),
                f"wiki EN ({pick[0]}, " + (pick[2] or "le jutsu que sa page cite le plus") + ")")
            if not pick[2]:
                rec["guesses"].append("signature-jutsu")
        rec["options"]["signature-jutsu"] = list(self.manga_jutsu(title, jutsu).values())
        # Quotes: in both languages, at the same place in the manga.
        tokens = {w.lower() for w in re.findall(r"[^\W\d_]+", title) if len(w) > 2}
        pairs = quote_pairs(en_quotes(text), fr_quotes(fr_text))
        costed = sorted((c, en, fr) for en, fr in pairs if (c := quote_cost(en, tokens)) is not None)
        if costed:
            _, en, fr = costed[0]
            put("quote", [en], "wiki EN + FR (même chapitre, même page)")
            rec["fr_strings"][en] = fr
            rec["guesses"].append("quote")
        rec["options"]["quote"] = [q["text"] for q in en_quotes(text)]
        v["aliases"] = self.aliases(title, redirects, fr_title)
        rec["sources"]["aliases"] = "wiki EN + FR"
        if fr_title:
            # "A (Fourth Raikage)" keeps its parentheses: they are part of the name.
            fr_name = fr_title if "(" in title else self.clean_fr_title(fr_title)
            if fr_name and search_key(fr_name) != search_key(title):
                rec["fr_strings"][title] = fr_name
        return rec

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
            if key and key not in seen:
                seen.add(key)
                out.append(a)
        return out


if __name__ == "__main__":
    try:
        run(Naruto())
    except KeyboardInterrupt:
        print("\nInterrompu : fichiers du jeu inchangés (les refus déjà donnés sont gardés).", file=sys.stderr)
        sys.exit(130)
