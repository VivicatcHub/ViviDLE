"""One universe's sync, start to finish.

1. find the wiki page of every character in the game (and, with --all, of every manga character
   that has an image);
2. read the English and French wikis, and AniList;
3. write the snapshot, `scripts/data/snapshots/<universe>.json`: everything that was found, with its
   source, independent of the game files. Two runs on the same sources write the same file;
4. review what differs from the game, in this order: arc lists, fields of existing characters,
   new characters, removals, French values, difficulty;
5. write the accepted changes to public/data/<universe>/, then run `npm test`.
"""
import argparse
import collections
import json
import os
import re
import subprocess
import sys
from urllib.parse import unquote

from . import anilist, score
from .gamefiles import ROOT, GameFiles
from .names import NameMatcher, search_key, slug
from .net import Http, Progress
from .review import Change, Decisions, Group, Review, bold, canonical, dim, green, red, show, yellow
from .wiki import Wiki

DATA_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SNAPSHOTS = os.path.join(DATA_DIR, "snapshots")
DICTIONARIES = os.path.join(DATA_DIR, "dictionaries")
CACHE = os.path.join(DATA_DIR, ".cache")

DAILY_WARNING = ("Ajouter ou retirer un perso, ou changer sa difficulté, change le perso du jour de chaque jour "
                 "de ce niveau, aujourd'hui compris (le tirage dépend du nombre de persos et de leur ordre).")

# Never written as a French value: identifiers and links.
NOT_TEXT = {"id", "difficulty", "aliases"}


class Context:
    def __init__(self, universe, args):
        self.universe = universe
        self.args = args
        self.http = Http(cache_dir=CACHE if args.cache else None)
        self.en = Wiki(self.http, universe.wiki, "en")
        self.fr = Wiki(self.http, universe.wiki_fr or universe.wiki, "fr")
        self.game = GameFiles(universe.id)
        self.by_title = {}

    def game_character(self, title):
        """The game's character whose wiki page is `title`, if any."""
        return self.by_title.get(title)

    @staticmethod
    def log(*parts):
        print(*parts, file=sys.stderr)


class Universe:
    """What a `sync_<universe>.py` script defines. See sync_towerofgod.py for a full example."""

    id = name = wiki = None
    wiki_fr = None  # the French wiki's root when it is not <wiki>/fr
    anilist = ()  # AniList media ids whose characters are matched
    synonyms = {}  # spelling folds for matching AniList names (word -> word)
    easy_count = 0  # how many characters are Easy
    key_order = ()  # field order of a new character in characters.json
    numeric_ids = False

    # -- to override ---------------------------------------------------------------------------
    def candidates(self, ctx):
        """--all: English titles of every manga character worth proposing."""
        raise NotImplementedError

    def build(self, ctx, titles):
        """{title: record} for these English titles; a record is
        {"title", "fr_title", "values": {field: value}, "sources": {field: str}, "conflicts": {field: str},
         "links": {value: EN page}, "fr_pairs": {value: FR value}, "fr_strings": {string: FR string},
         "guesses": [fields whose value is a guess: it fills a gap, never replaces the game's value],
         "options": {field: [every value the wiki gives]: the game's value stays when it is one of them},
         "length", "langlinks", "excluded": reason or None}."""
        raise NotImplementedError

    def orders(self, ctx):
        """{ordinal attribute key: entries in story order} read from the wiki."""
        return {}

    def translate(self, value):
        """French for a value no source has, from a rule (e.g. "28th Floor" -> "28e étage"); None otherwise."""
        return None

    def clean_fr_title(self, title):
        """A French page title as a French value (drop the disambiguation in parentheses)."""
        return re.sub(r"\s*\([^)]*\)\s*$", "", title).strip()

    def lookup_names(self, character):
        """Titles to try, in order, to find an existing character's page."""
        return [character["name"], *character.get("aliases", [])]

    # -- shared --------------------------------------------------------------------------------
    def locate(self, ctx, characters):
        """({character id: English title or None}, {ids whose game name itself leads to the page})."""
        tries = {c["id"]: self.lookup_names(c) for c in characters}
        resolved = ctx.en.resolve([t for ts in tries.values() for t in ts])
        out, by_name, taken = {}, set(), {}
        for c in characters:
            title = next((resolved.get(t) for t in tries[c["id"]] if resolved.get(t)), None)
            if title in taken:
                ctx.log(yellow(f"  {c['name']} et {taken[title]} mènent à la même page « {title} »"))
            if title:
                taken.setdefault(title, c["name"])
                if resolved.get(tries[c["id"]][0]) == title:
                    by_name.add(c["id"])
            out[c["id"]] = title
        return out, by_name


# ---- the run -------------------------------------------------------------------------------------


def parse_args(universe, argv=None):
    p = argparse.ArgumentParser(
        prog=f"sync_{universe.id}.py",
        description=f"Met à jour les données {universe.name} depuis les wikis anglais et français, puis propose "
                    "chaque changement un par un.",
    )
    scope = p.add_mutually_exclusive_group()
    scope.add_argument("--existing", action="store_true", help="seulement les persos déjà dans le jeu (par défaut)")
    scope.add_argument("--all", action="store_true", help="tous les persos du manga qui ont une image")
    p.add_argument("--limit", type=int, metavar="N", help="avec --all : ne proposer que les N nouveaux persos les plus connus")
    p.add_argument("--easy", type=int, metavar="N", default=universe.easy_count,
                   help="nombre de persos Faciles (par défaut %(default)s)")
    mode = p.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true", help="tout montrer, ne rien demander, ne rien écrire dans le jeu")
    mode.add_argument("--yes", action="store_true", help="appliquer tous les changements sans demander (sauf ceux déjà refusés)")
    mode.add_argument("--web", action="store_true", help="faire la revue dans le navigateur (couleurs, images, boutons)")
    p.add_argument("--reset-decisions", action="store_true", help="oublier tous les refus mémorisés")
    p.add_argument("--cache", action="store_true",
                   help="garder les réponses des wikis dans scripts/data/.cache/ (pour travailler sur le script)")
    return p.parse_args(argv)


def run(universe, argv=None):
    sys.stdout.reconfigure(line_buffering=True)
    args = parse_args(universe, argv)
    ui = None
    if args.web:
        from .webreview import WebUI
        ui = WebUI(f"{universe.name} — {'tous les persos' if args.all else 'persos du jeu'}")
        ui.start()
    ctx = Context(universe, args)
    game = ctx.game
    scope = "all" if args.all else "existing"
    ctx.log(bold(f"{universe.name} — {'tous les persos' if args.all else 'persos du jeu'}"))

    # 1. pages
    located, by_name = universe.locate(ctx, game.characters)
    ctx.by_title = {located[c["id"]]: c for c in game.characters if located[c["id"]]}
    lost = [c for c in game.characters if not located[c["id"]]]
    ctx.log(f"  {len(game.characters) - len(lost)}/{len(game.characters)} persos du jeu trouvés sur le wiki")
    titles = sorted({t for t in located.values() if t})
    if args.all:
        found = universe.candidates(ctx)
        ctx.log(f"  {len(found)} persos candidats sur le wiki")
        titles = sorted(set(titles) | set(found))

    # 2. read
    records = universe.build(ctx, titles)
    kept = {t: r for t, r in records.items() if not r.get("excluded")}
    excluded = {t: r["excluded"] for t, r in records.items() if r.get("excluded")}
    signals(ctx, kept)
    fame = score.scores({t: r["signals"] for t, r in kept.items()})
    for t, r in kept.items():
        r["score"] = fame[t]
    orders = universe.orders(ctx)
    translations = translation_table(ctx, kept, orders)

    # 3. snapshot
    write_snapshot(universe, scope, kept, excluded, orders, translations)

    # 4. review
    decisions = Decisions(universe.id, reset=args.reset_decisions)
    mode = "dry" if args.dry_run else "yes" if args.yes else "web" if args.web else "ask"
    if mode == "ask" and not sys.stdin.isatty():
        ctx.log(red("Pas de terminal pour poser les questions : relance avec --dry-run ou --yes."))
        sys.exit(2)
    review = Review(decisions, mode, ui)
    state = State(universe, game, located, kept, translations)
    state.by_name = by_name
    state.same_page = same_page_values(ctx, game.characters, located, kept)

    review.section("Listes d'arcs (config.json)", state.order_groups(orders))
    review.section("Persos du jeu", state.field_groups())
    if args.all:
        review.section("Nouveaux persos", state.addition_groups(excluded, args.limit), warning=DAILY_WARNING)
    review.section("Persos à retirer", state.removal_groups(lost, excluded), warning=DAILY_WARNING)
    review.section("Traductions françaises (i18n/fr.json)", state.translation_groups())
    review.section("Difficulté", state.difficulty_groups(args.easy), warning=DAILY_WARNING)
    state.report_new_levels()
    state.third_level(args.easy)
    decisions.save()

    # 5. write + test
    ctx.log()
    ctx.log(f"{review.accepted} accepté(s), {review.refused} refusé(s), {review.later} pour plus tard, "
            f"{review.skipped_memory} déjà refusé(s) avant.")
    result = {"accepted": review.accepted, "refused": review.refused, "later": review.later,
              "skipped": review.skipped_memory, "written": [], "tests_ok": None}
    if mode == "dry" or not state.touched:
        ctx.log(dim("Fichiers du jeu inchangés."))
        if ui:
            ui.finish(result)
        return
    state.write()
    ctx.log(green("Fichiers du jeu écrits : ") + ", ".join(sorted(state.touched)))
    ctx.log(bold("npm test…"))
    proc = subprocess.run(["npm", "test"], cwd=ROOT, capture_output=True, text=True)
    tail = "\n".join((proc.stdout + proc.stderr).strip().splitlines()[-12:])
    ctx.log(tail)
    ctx.log(green("Tests OK.") if proc.returncode == 0 else red("Des tests échouent : voir ci-dessus."))
    if ui:
        ui.finish({**result, "written": sorted(state.touched), "tests_ok": proc.returncode == 0})


def same_page_values(ctx, characters, located, records):
    """{(character id, field)} where the game's value is another name of the new value's page.

    "Kozuki Family" and "Kouzuki Family", "Drum Kingdom" and "Sakura Kingdom": the game's spelling
    stays (the wiki redirects one to the other).
    """
    pairs = []
    for c in characters:
        r = records.get(located.get(c["id"]))
        if not r:
            continue
        for field, new in r["values"].items():
            old = c.get(field)
            if isinstance(new, str) and isinstance(old, str) and old != new and r.get("links", {}).get(new):
                pairs.append((c["id"], field, old, r["links"][new]))
    if not pairs:
        return set()
    res = ctx.en.resolve(sorted({p[2] for p in pairs} | {p[3] for p in pairs}))
    return {(cid, f) for cid, f, old, page in pairs if res.get(old) and res.get(old) == res.get(page)}


# ---- signals -------------------------------------------------------------------------------------


def signals(ctx, records):
    u = ctx.universe
    titles = sorted(records)
    progress = Progress("liens vers chaque perso", len(titles))
    for t in titles:
        records[t].setdefault("signals", {})["backlinks"] = ctx.en.backlinks(t)
        progress.step(t)
    progress.end()
    fans = anilist.characters(ctx.http, list(u.anilist)) if u.anilist else []
    matcher = NameMatcher([(f, f["names"]) for f in fans], u.synonyms)
    claimed = collections.defaultdict(list)
    for t in titles:
        r = records[t]
        own = [n for n in (t, r["values"].get("name")) if n]
        hit = matcher.match(own) or matcher.match(r["values"].get("aliases") or [])
        if hit:
            claimed[hit["id"]].append(t)
        r["signals"].update({"length": r.get("length", 0), "langlinks": r.get("langlinks", 0),
                             "favourites": hit["favourites"] if hit else None,
                             "anilist": hit["names"][0] if hit else None})
    # One AniList entry for two wiki pages: it goes to the better-linked page.
    for fid, ts in claimed.items():
        if len(ts) > 1:
            ts.sort(key=lambda t: (-records[t]["signals"]["backlinks"], t))
            for t in ts[1:]:
                records[t]["signals"].update({"favourites": None, "anilist": None})
    ctx.log(f"  AniList : {sum(1 for r in records.values() if r['signals']['favourites'] is not None)}"
            f"/{len(records)} persos trouvés")


# ---- translations --------------------------------------------------------------------------------


def load_dictionary(universe):
    path = os.path.join(DICTIONARIES, f"{universe}.fr.json")
    if not os.path.exists(path):
        return {}
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def strings_of(values):
    for k, v in values.items():
        if k in NOT_TEXT or v is None:
            continue
        for item in v if isinstance(v, list) else [v]:
            if isinstance(item, str) and not item.startswith("http"):
                yield item


def translation_table(ctx, records, orders):
    """{English string: {"fr": French, "source": where it comes from}} for every string the records use.

    In order: the French wiki said it directly (the character's French name, a quote found in both
    languages); the French page of the value's own English page; what the French infoboxes give for
    that value most often; the dictionary (scripts/data/dictionaries/<universe>.fr.json); a rule of the
    universe's script ("28th Floor" -> "28e étage").
    """
    u = ctx.universe
    dictionary = load_dictionary(u.id)
    direct, pages, pairs = {}, {}, collections.defaultdict(collections.Counter)
    for t in sorted(records):
        r = records[t]
        for en, fr in sorted(r.get("fr_strings", {}).items()):
            direct.setdefault(en, fr)
        for en, page in sorted(r.get("links", {}).items()):
            pages.setdefault(en, page)
        for en, fr in r.get("fr_pairs", {}).items():
            if fr:
                pairs[en][fr] += 1
    link_fr = {}
    page_titles = sorted(set(pages.values()))
    if page_titles:
        infos = ctx.en.info(page_titles, label="pages des valeurs (EN→FR)")
        for en, page in pages.items():
            info = infos.get(page) or {}
            fr_page = info.get("langlinks", {}).get("fr")
            # Only for a value that is the page's own name ("Irregulars" is not the page "Irregular"),
            # and only when the French wiki did translate the title.
            names = {search_key(page), search_key(info.get("title", page))}
            if fr_page and search_key(en) in names and search_key(u.clean_fr_title(fr_page)) not in names:
                link_fr[en] = u.clean_fr_title(fr_page)
    used = set()
    for r in records.values():
        used.update(strings_of(r["values"]))
    for entries in orders.values():
        used.update(entries)
    for a in ctx.game.config["attributes"]:
        if a.get("unit"):
            used.add(a["unit"])
        used.update(a.get("order", []))
    table = {}
    for en in sorted(used):
        for source, fr in (("wiki FR", direct.get(en)), ("page FR", link_fr.get(en)),
                           ("infobox FR", pairs[en].most_common(1)[0][0] if pairs.get(en) else None),
                           ("dictionnaire", dictionary.get(en)), ("règle", u.translate(en))):
            if fr and fr != en:
                table[en] = {"fr": fr, "source": source}
                break
    return table


# ---- snapshot ------------------------------------------------------------------------------------


def write_snapshot(universe, scope, records, excluded, orders, translations):
    os.makedirs(SNAPSHOTS, exist_ok=True)
    data = {
        "universe": universe.id,
        "scope": scope,
        "orders": orders,
        "characters": [records[t] for t in sorted(records)],
        "excluded": dict(sorted(excluded.items())),
        "translations": translations,
    }
    path = os.path.join(SNAPSHOTS, f"{universe.id}.json")
    with open(path, "w", encoding="utf-8") as f:
        f.write(json.dumps(data, ensure_ascii=False, indent=1, sort_keys=True) + "\n")
    print(f"  instantané : {os.path.relpath(path, ROOT)} ({len(records)} persos)", file=sys.stderr)


# ---- review state ------------------------------------------------------------------------------


def same(a, b):
    return canonical(a) == canonical(b)


def file_name(url_or_name):
    """ "Rasengan.png" for a wiki image URL (whatever the thumbnail size) or a file name."""
    s = url_or_name or ""
    if s.startswith("http"):
        s = unquote(re.sub(r"/revision/.*$", "", s).rsplit("/", 1)[-1])
    return s.replace("_", " ").strip()


def same_image(a, b):
    """The same wiki file, whatever the thumbnail size asked for."""
    return bool(a and b) and file_name(a) == file_name(b)


def insert_key(d, key, value, order):
    """`d` with key set, a new key placed after the last present key that comes before it in `order`."""
    if key in d:
        d[key] = value
        return d
    rank = {k: i for i, k in enumerate(order)}
    items = list(d.items())
    pos = len(items)
    if key in rank:
        for i, (k, _) in enumerate(items):
            if k in rank and rank[k] > rank[key]:
                pos = i
                break
    items.insert(pos, (key, value))
    d.clear()
    d.update(items)
    return d


class State:
    """The working copy of the game files, changed as answers come in."""

    def __init__(self, universe, game, located, records, translations):
        self.u = universe
        self.game = game
        self.characters = [dict(c) for c in game.characters]
        self.values = dict(game.fr.get("values", {}))
        self.orders = {a["key"]: list(a["order"]) for a in game.config["attributes"] if a.get("order")}
        self.attributes = game.attributes
        self.located = located
        self.records = records
        self.translations = translations
        self.touched = set()
        self.added_ids = set()
        self.by_name = set()
        self.same_page = set()
        self.wiki_url = universe.wiki + "/wiki/"

    # -- helpers
    def record_of(self, c):
        t = self.located.get(c["id"])
        return self.records.get(t) if t else None

    def editing(self, field, edit):
        """What lets a field's change be accepted with another value: the setter, the check and, for an
        ordinal field, the values it may take."""
        order = self.orders.get(field) if (self.attributes.get(field) or {}).get("order") else None
        return {"edit": edit, "check": lambda value: self.blocked(field, value), "choices": order}

    @staticmethod
    def acceptable(old, rec, field):
        """The game's value is one of those the wiki gives for the field."""
        options = rec.get("options", {}).get(field) or []
        if not options:
            return False
        if isinstance(old, list):
            return bool(old) and all(State.acceptable(o, rec, field) for o in old)
        if isinstance(old, (int, float)) and not isinstance(old, bool):
            return old in options
        if not isinstance(old, str):
            return False
        if old.startswith("http"):
            return file_name(old) in {file_name(o) for o in options if isinstance(o, str)}
        return search_key(old) in {search_key(o) for o in options if isinstance(o, str)}

    def managed(self):
        return ["name", "aliases", *[k for k in self.attributes if k != "name"]]

    def fr_of(self, value):
        if value is None:
            return None
        if isinstance(value, list):
            return [self.values.get(v, v) if isinstance(v, str) else v for v in value]
        return self.values.get(value, value) if isinstance(value, str) else value

    def fr_new(self, value):
        if isinstance(value, list):
            return [(self.translations.get(v) or {}).get("fr", v) if isinstance(v, str) else v for v in value]
        if isinstance(value, str):
            return (self.translations.get(value) or {}).get("fr", value)
        return value

    def taken_names(self, but=None):
        return {search_key(c["name"]): c["id"] for c in self.characters if c["id"] != but}

    def blocked(self, field, value):
        attr = self.attributes.get(field) or {}
        if attr.get("order") and value is not None:
            order = self.orders.get(field, [])
            outside = [v for v in (value if isinstance(value, list) else [value]) if v not in order]
            if outside:
                return f"{', '.join(map(str, outside))} n'est pas dans la liste « order » de {field}"
        if field == self.game.config.get("imageKey", "image") and not value:
            return "un perso doit avoir une image"
        return None

    def wiki_links(self, rec):
        out = [self.wiki_url + rec["title"].replace(" ", "_")]
        if rec.get("fr_title"):
            out.append("FR : " + (self.u.wiki_fr or self.u.wiki) + "/fr/wiki/" + rec["fr_title"].replace(" ", "_"))
        return out

    # -- arcs
    def order_groups(self, orders):
        groups = []
        for key, entries in sorted(orders.items()):
            old = self.orders.get(key)
            if old is None or old == entries:
                continue

            def apply(key=key, entries=entries):
                self.orders[key] = list(entries)
                self.touched.add("config.json")

            added = [e for e in entries if e not in old]
            removed = [e for e in old if e not in entries]
            notes = []
            if added:
                notes.append("nouveau : " + ", ".join(added))
            if removed:
                notes.append("disparu du wiki : " + ", ".join(removed))
            groups.append(Group(f"{key} (ordinal)", [
                Change("orders", key, "order", old, entries, apply, label="order", source="wiki EN", notes=notes)
            ]))
        return groups

    # -- fields of existing characters
    def field_groups(self):
        groups = []
        managed = self.managed()
        for c in self.characters:
            rec = self.record_of(c)
            if not rec:
                continue
            changes = []
            image_key = self.game.config.get("imageKey", "image")
            new_values = dict(rec["values"])
            if c["id"] in self.by_name and search_key(c["name"]) != search_key(new_values.get("name", "")):
                # The game's name leads to the page ("Kaido" for "Kaidou"): it stays, the wiki's
                # title becomes an alias.
                new_values["aliases"] = [new_values["name"], *(new_values.get("aliases") or [])]
                new_values["name"] = c["name"]
            for field in managed:
                old, new = c.get(field), new_values.get(field)
                if field == "aliases":
                    changes += self.alias_changes(c, old or [], new or [])
                    continue
                # Nothing on the wiki is no reason to drop what the game has; a value that is
                # another name of the same page is no change.
                if new is None or (c["id"], field) in self.same_page:
                    continue
                # A guess (no source says it outright) fills a gap but never replaces the game's value;
                # nor does anything replace a value the wiki also gives (Kuma's crew may be the
                # Revolutionary Army though his first affiliation is Pacifista).
                if old not in (None, "", []) and (field in rec.get("guesses", ()) or self.acceptable(old, rec, field)):
                    continue
                if field == image_key and same_image(old, new):
                    continue
                if same(old, new) or (old in (None, [], "") and new in (None, [], "")):
                    continue
                changes.append(self.field_change(c, field, old, new, rec))
            for field in [k for k in c if k not in managed and k not in ("id", "difficulty")]:
                changes.append(Change("fields", c["id"], field, c[field], None,
                                      self._setter(c, field, None), label=field,
                                      source="champ lu par aucune colonne", notes=["supprimé du perso"]))
            if changes:
                groups.append(Group(f"{c['name']}  ({c['id']})", changes, header=self.wiki_links(rec)))
        return groups

    def _setter(self, c, field, value):
        def apply():
            if value is None:
                c.pop(field, None)
            else:
                insert_key(c, field, value, self.u.key_order)
            self.touched.add("characters.json")
        return apply

    def field_change(self, c, field, old, new, rec):
        notes = []
        if rec.get("conflicts", {}).get(field):
            notes.append(rec["conflicts"][field])
        blocked = self.blocked(field, new)
        apply = self._setter(c, field, new)
        edit = lambda value: self._setter(c, field, value)  # noqa: E731
        if field == "name":
            clash = self.taken_names(but=c["id"]).get(search_key(new or ""))
            if clash is not None:
                blocked = f"un autre perso ({clash}) porte déjà ce nom"
            notes.append("l'ancien nom passe en alias")

            def edit(new, c=c, old=old):
                def apply():
                    c["name"] = new
                    aliases = [a for a in c.get("aliases", []) if search_key(a) != search_key(new)]
                    if old and search_key(old) not in {search_key(a) for a in aliases}:
                        aliases.append(old)
                    if aliases:
                        insert_key(c, "aliases", aliases, self.u.key_order)
                    else:
                        c.pop("aliases", None)
                    self.touched.add("characters.json")
                return apply
            apply = edit(new)
        fr = (self.fr_of(old), self.fr_new(new))
        if (isinstance(new, str) and new.startswith("http")) or field in NOT_TEXT or fr == (old, new):
            fr = None
        return Change("fields", c["id"], field, old, new, apply, source=rec.get("sources", {}).get(field),
                      notes=notes, fr=fr, blocked=blocked, **self.editing(field, edit))

    def alias_changes(self, c, old, new):
        keys_old = {search_key(a) for a in old}
        name_key = search_key(c["name"])
        # Another character's name or alias would make a guess ambiguous; "Usopp's Father" describes,
        # it does not name.
        others = {search_key(x) for o in self.characters if o is not c for x in [o["name"], *o.get("aliases", [])]}
        added = [a for a in new if search_key(a) not in keys_old and search_key(a) != name_key
                 and search_key(a) not in others and not re.search(r"['’]s ", a)]
        seen, uniq = set(), []
        for a in added:
            if search_key(a) not in seen:
                seen.add(search_key(a))
                uniq.append(a)
        # An alias the wiki does not know is kept: the game's own aliases ("Straw Hat") are hand-made.
        out = []
        if uniq:
            def adder(items, c=c):
                def add():
                    cur = c.get("aliases", [])
                    keys = {search_key(x) for x in cur}
                    insert_key(c, "aliases", cur + [a for a in items if search_key(a) not in keys], self.u.key_order)
                    self.touched.add("characters.json")
                return add
            out.append(Change("fields", c["id"], "aliases+", old, uniq, adder(uniq), label="alias à ajouter",
                              source="redirections et titres du wiki", show_old=False,
                              notes=["déjà : " + ", ".join(old)] if old else [], edit=adder))
        return out

    # -- additions
    def addition_groups(self, excluded, limit):
        """Each new character: a yes/no on the character (name and image), then one question per field."""
        known = {t for t in self.located.values() if t}
        fresh = [t for t in self.records if t not in known]
        fresh.sort(key=lambda t: (-self.records[t]["score"], t))
        if limit is not None:
            fresh = fresh[:limit]
        image_key = self.game.config.get("imageKey", "image")
        groups = []
        for t in fresh:
            rec = self.records[t]
            values = {k: v for k, v in rec["values"].items() if v not in (None, "", []) and k in self.managed()}
            if not values.get("name") or not values.get(image_key):
                continue
            char = {}

            def do_add(char=char, rec=rec, values=values):
                clash = self.taken_names().get(search_key(values["name"]))
                if clash is not None:
                    print(red(f"  {values['name']} : un perso du jeu ({clash}) porte déjà ce nom, pas ajouté"))
                    return
                char.update({"id": self.new_id(values["name"]), "difficulty": 2, "name": values["name"],
                             image_key: values[image_key]})
                ordered = {k: char[k] for k in self.u.key_order if k in char}
                char.clear()
                char.update(ordered)
                self.characters.append(char)
                self.added_ids.add(char["id"])
                self.located[char["id"]] = rec["title"]
                self.touched.add("characters.json")

            sig = rec["signals"]
            fame = [f"score {rec['score']:.2f}", f"{sig['backlinks']} liens wiki"]
            if sig.get("favourites") is not None:
                fame.insert(1, f"{sig['favourites']} fans AniList")
            add = Change("additions", t, "ajout", None, values["name"], do_add, label="ajouter",
                         source=", ".join(fame))
            clash = self.taken_names().get(search_key(values["name"]))
            if clash is not None:
                add.blocked = f"un perso du jeu ({clash}) porte déjà ce nom"
            changes = [add]
            card = [f"{image_key:<22} {values[image_key]}"]
            for k in self.u.key_order:
                if k in ("id", "difficulty", "name", image_key) or k not in values:
                    continue
                v = values[k]

                def setter(value, char=char, k=k):
                    def set_field():
                        if char:
                            insert_key(char, k, value, self.u.key_order)
                    return set_field
                changes.append(Change("addition-fields", t, k, None, v, setter(v), label=k, **self.editing(k, setter),
                                      source=rec.get("sources", {}).get(k),
                                      notes=[rec["conflicts"][k]] if rec.get("conflicts", {}).get(k) else [],
                                      fr=None if k in NOT_TEXT or self.fr_new(v) == v else (None, self.fr_new(v)),
                                      blocked=self.blocked(k, v), requires=add))
            groups.append(Group(f"{values['name']}  (nouveau)", changes, header=self.wiki_links(rec), card=card))
        return groups

    def new_id(self, name):
        ids = {c["id"] for c in self.characters}
        if self.u.numeric_ids:
            return max([i for i in ids if isinstance(i, int)] + [-1]) + 1
        base = slug(name)
        cand, n = base, 2
        while cand in ids:
            cand, n = f"{base}-{n}", n + 1
        return cand

    # -- removals
    def removal_groups(self, lost, excluded):
        groups = []
        for c in list(self.characters):
            t = self.located.get(c["id"])
            reason = None
            if not t:
                reason = "aucune page wiki à ce nom ni à ses alias"
            elif t in excluded:
                reason = excluded[t]
            if not reason:
                continue

            def apply(c=c):
                self.characters = [x for x in self.characters if x is not c]
                self.touched.add("characters.json")
            groups.append(Group(f"{c['name']}  ({c['id']})", [
                Change("removals", c["id"], "retrait", c["name"], None, apply, label="retirer", source=reason)
            ]))
        return groups

    # -- French values
    def used_strings(self):
        used = set()
        for c in self.characters:
            used.update(strings_of(c))
        for a in self.game.config["attributes"]:
            if a.get("unit"):
                used.add(a["unit"])
        for entries in self.orders.values():
            used.update(entries)
        return used

    def translation_groups(self):
        used = self.used_strings()
        names = {c["name"] for c in self.characters}
        groups = []
        for en in sorted(used):
            t = self.translations.get(en)
            if not t:
                continue
            fr, source = t["fr"], t["source"]
            # The value map is shared by every column, names included: only a name's own French
            # name may translate it (the character called "White" must not become "Blanc").
            if en in names and source != "wiki FR":
                continue
            old = self.values.get(en)
            if old == fr:
                continue
            # fr.json was written by hand: a translation fills a gap; only a character's own French
            # name, read on its French page, replaces one.
            if old is not None and not (en in names and source == "wiki FR"):
                continue

            def translator(value, en=en):
                def apply():
                    self.values[en] = value
                    self.touched.add("i18n/fr.json")
                return apply
            count = sum(1 for c in self.characters if en in set(strings_of(c)))
            groups.append(Group(en, [Change("translations", en, "fr", old, fr, translator(fr), label="français",
                                            source=f"{source}, {count} perso{'s' if count > 1 else ''}",
                                            edit=translator, check=lambda v, en=en: "identique à l'anglais : répondre Non suffit, l'anglais reste affiché" if v == en else None)]))
        unused = sorted(k for k in self.values if k not in used)
        if unused:
            def prune(keys=unused):
                for k in keys:
                    self.values.pop(k, None)
                self.touched.add("i18n/fr.json")
            sample = ", ".join(unused[:8]) + (" …" if len(unused) > 8 else "")
            groups.append(Group("Traductions devenues inutiles", [
                Change("translations", "*unused*", "prune", f"{len(unused)} entrées", unused, prune, label="supprimer",
                       notes=[sample])
            ]))
        return groups

    # -- difficulty
    def difficulty_groups(self, easy_count):
        # An Easy-only universe (config.json "difficulty": {"levels": [1]}) rates everyone Easy.
        if (self.game.config.get("difficulty") or {}).get("levels") == [1]:
            easy_count = len(self.characters)
        ranked, fixed = {}, []
        for c in self.characters:
            rec = self.record_of(c)
            if rec:
                ranked[c["id"]] = rec["score"]
            else:
                fixed.append(c)
        slots = max(0, easy_count - sum(1 for c in fixed if c.get("difficulty") == 1))
        by_id = {c["id"]: c for c in self.characters}
        level, order = score.levels(ranked, slots, tiebreak=lambda i: search_key(by_id[i]["name"]))
        self.ranking = order
        self.level = level
        groups, self.new_levels = [], []
        for cid in order:
            c = by_id[cid]
            new = level[cid]
            if cid in self.added_ids:
                insert_key(c, "difficulty", new, self.u.key_order)
                self.new_levels.append((c["name"], new))
                continue
            if c.get("difficulty") == new:
                continue

            def apply(c=c, new=new):
                insert_key(c, "difficulty", new, self.u.key_order)
                self.touched.add("characters.json")
            rec = self.record_of(c)
            sig = rec["signals"]
            parts = [f"score {rec['score']:.2f}", f"rang {order.index(cid) + 1}/{len(order)}"]
            if sig.get("favourites") is not None:
                parts.append(f"{sig['favourites']} fans AniList")
            parts.append(f"{sig['backlinks']} liens wiki")
            label = {1: "Facile", 2: "Difficile"}
            groups.append(Group(f"{c['name']}  ({c['id']})", [
                Change("difficulty", c["id"], "difficulty", label.get(c.get("difficulty"), c.get("difficulty")),
                       label[new], apply, label="difficulté", source=", ".join(parts))
            ]))
        return groups

    def report_new_levels(self):
        if self.new_levels:
            easy = [n for n, lv in self.new_levels if lv == 1]
            print(f"\nNiveau des nouveaux persos : {len(easy)} Facile(s), {len(self.new_levels) - len(easy)} Difficile(s)"
                  + (f" — Faciles : {', '.join(easy)}" if easy else ""))

    def third_level(self, easy_count):
        hint = score.third_level_hint(self.ranking, easy_count)
        if not hint:
            return
        hard, very = hint
        by_id = {c["id"]: c["name"] for c in self.characters}
        names = [by_id[i] for i in very]
        print()
        print(yellow(f"⚠ {hard} Difficiles pour {easy_count} Faciles : un 3e niveau (« Très difficile ») équilibrerait le jeu."))
        print(f"  Proposition : {easy_count} Faciles, {easy_count} Difficiles, {len(names)} Très difficiles, "
              "les moins connus d'après le score :")
        print("  " + ", ".join(names[:40]) + (f" … (+{len(names) - 40})" if len(names) > 40 else ""))
        print(dim("  (le jeu ne connaît que 2 niveaux pour l'instant : rien n'est écrit)"))

    # -- write
    def write(self):
        if "characters.json" in self.touched:
            self.game.write_characters(self.characters)
        if "i18n/fr.json" in self.touched:
            self.game.write_fr(self.values)
        if "config.json" in self.touched:
            old = {a["key"]: a.get("order") for a in self.game.config["attributes"] if a.get("order")}
            self.game.write_orders({k: v for k, v in self.orders.items() if old.get(k) != v})
