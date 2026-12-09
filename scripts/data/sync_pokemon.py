"""Pokémon: rebuild the data from PokéAPI (https://pokeapi.co), then review every change.

    python sync_pokemon.py              # every species PokéAPI lists, reviewed in the terminal
    python sync_pokemon.py --web        # … reviewed in the browser
    python sync_pokemon.py --yes        # apply everything (bar remembered refusals), no question
    python sync_pokemon.py --dry-run    # show every change, write nothing
    python sync_pokemon.py --cache      # keep PokéAPI's answers in scripts/data/.cache/
    python sync_pokemon.py --help       # every option

Unlike the wiki universes, the roster is not a choice: it is every species of the National Pokédex
(1025 in Scarlet & Violet), base form only (no regional form, Mega Evolution or Gigantamax), with
the Pokédex number as its id. Where each field comes from:

- name, nameFr: `pokemon-species/<n>` names, English and French. `nameFr` is only written when it
  differs from the English name (Pikachu, Mewtwo… have none): the game reads a missing one as the
  English name;
- image: the species' default `pokemon/<n>`, `sprites.other["official-artwork"].front_default`
  (hot-linked from the PokeAPI/sprites repository on GitHub);
- type1, type2: the default form's types, in slot order; "None" for a single-type Pokémon;
- generation: the species' generation ("Generation I" … "Generation IX"), in PokéAPI's English;
- stage: the species' depth in its `evolution-chain`: "Base", "Stage 1", "Stage 2", or "Doesn't
  evolve" for a chain of one. Babies count as a stage of their own, as the chain has them: Pichu is
  the Base, so Pikachu is Stage 1 and Raichu Stage 2. A branch (Eevee) keeps its depth;
- color: the Pokédex colour (`pokemon-color`);
- height, weight: the default form's, converted from decimetres and hectograms to m and kg;
- category: the species' flags: "Legendary", "Mythical", "Baby", else "Regular";
- captureRate: the species' capture rate (3 to 255, higher is easier to catch);
- difficulty: Generation I is Easy (1), every later generation Hard (2) — the config's
  `hardIncludesEasy` lets Hard draw from Generation I as well.

French values come from PokéAPI's own names (types, colours, generations); the four evolution
stages and "None" follow the French trading card game's words, the categories the French games'
("Pokémon légendaire", "Pokémon fabuleux"): rules of this script. The type
icons in public/data/pokemon/assets/types/ are PokéAPI's Scarlet & Violet `symbol_icon`s.
"""
import argparse
import json
import os
import re
import subprocess
import sys

from common.gamefiles import ROOT, GameFiles
from common.names import search_key
from common.net import Http, Progress
from common.review import Change, Decisions, Group, Review, bold, dim, green, red, show
from common.runner import CACHE, DAILY_WARNING, State, insert_key, write_snapshot

API = "https://pokeapi.co/api/v2/"
SPECIES_COUNT = 1025  # the National Pokédex as of Scarlet & Violet: later species need a decision first
ICON_GAME = ("generation-ix", "scarlet-violet")  # the type icons' source game
ICON_DIR = os.path.join(ROOT, "public", "data", "pokemon", "assets", "types")
INDEX = os.path.join(ROOT, "public", "data", "index.json")

STAGES = {0: "Base", 1: "Stage 1", 2: "Stage 2"}
ALONE = "Doesn't evolve"
NO_TYPE = "None"
# French words for what PokéAPI does not name: the trading card game's, the French games'.
RULES_FR = {"Base": "De base", "Stage 1": "Niveau 1", "Stage 2": "Niveau 2", ALONE: "N'évolue pas",
            NO_TYPE: "Aucun", "Legendary": "Légendaire", "Mythical": "Fabuleux", "Baby": "Bébé",
            "Regular": "Ordinaire"}


def tenth(value):
    """Decimetres or hectograms to metres or kilograms: 7 -> 0.7, 100 -> 10."""
    out = round(value / 10, 1)
    return int(out) if out == int(out) else out


def category(species):
    if species["is_legendary"]:
        return "Legendary"
    if species["is_mythical"]:
        return "Mythical"
    return "Baby" if species["is_baby"] else "Regular"


def name_in(resource, lang):
    return next((n["name"] for n in resource.get("names", []) if n["language"]["name"] == lang), None)


def last_id(url):
    return int(url.rstrip("/").rsplit("/", 1)[-1])


class Pokemon:
    id = "pokemon"
    name = "Pokémon"
    wiki = "https://pokeapi.co"  # what the shared review state calls the source's root
    wiki_fr = None
    key_order = ("id", "difficulty", "name", "nameFr", "image", "type1", "type2", "generation", "stage",
                 "color", "height", "weight", "category", "captureRate")
    numeric_ids = True


class Context:
    def __init__(self, args):
        self.args = args
        self.http = Http(cache_dir=CACHE if args.cache else None, delay=args.delay)
        self.game = GameFiles(Pokemon.id)

    def get(self, path):
        url = path if path.startswith("http") else API + path
        return self.http.get_json(url, None)

    @staticmethod
    def log(*parts):
        print(*parts, file=sys.stderr)


# ---- reading PokéAPI ---------------------------------------------------------------------------------


def stages(chain):
    """{species name: stage} for one evolution chain."""
    out, count = {}, 0

    def walk(node, depth):
        nonlocal count
        count += 1
        out[node["species"]["name"]] = depth
        for child in node.get("evolves_to", []):
            walk(child, depth + 1)

    walk(chain["chain"], 0)
    if count == 1:
        return {name: ALONE for name in out}
    return {name: STAGES.get(depth, f"Stage {depth}") for name, depth in out.items()}


def read(ctx, limit):
    """({species name: record}, {"types": …, "colors": …, "generations": …}, generation order)."""
    listing = ctx.get(f"pokemon-species?limit={SPECIES_COUNT + 500}")
    entries = sorted(listing["results"], key=lambda e: last_id(e["url"]))
    later = [e["name"] for e in entries if last_id(e["url"]) > SPECIES_COUNT]
    if later:
        ctx.log(red(f"  {len(later)} espèce(s) après n°{SPECIES_COUNT} ignorée(s) : {', '.join(later[:8])}"
                    " — à décider avant de relever SPECIES_COUNT"))
    entries = [e for e in entries if last_id(e["url"]) <= SPECIES_COUNT][: limit or None]

    words = {"types": {}, "colors": {}, "generations": {}}
    generations = ctx.get("generation?limit=50")["results"]
    order = []
    for g in sorted(generations, key=lambda e: last_id(e["url"])):
        res = ctx.get(g["url"])
        en, fr = name_in(res, "en"), name_in(res, "fr")
        words["generations"][res["name"]] = (en, fr)
        order.append(en)
    for c in ctx.get("pokemon-color?limit=50")["results"]:
        res = ctx.get(c["url"])
        words["colors"][res["name"]] = (name_in(res, "en"), name_in(res, "fr"))

    species, chains, records = {}, {}, {}
    progress = Progress("espèces", len(entries))
    for e in entries:
        species[e["name"]] = ctx.get(e["url"])
        progress.step(e["name"])
    progress.end()

    chain_urls = sorted({s["evolution_chain"]["url"] for s in species.values() if s.get("evolution_chain")},
                        key=last_id)
    progress = Progress("lignées d'évolution", len(chain_urls))
    for url in chain_urls:
        chains.update(stages(ctx.get(url)))
        progress.step(str(last_id(url)))
    progress.end()

    type_names = set()
    progress = Progress("formes par défaut", len(species))
    for name, s in species.items():
        default = next(v["pokemon"] for v in s["varieties"] if v["is_default"])
        p = ctx.get(default["url"])
        progress.step(name)
        en, fr = name_in(s, "en"), name_in(s, "fr")
        types = [t["type"]["name"] for t in sorted(p["types"], key=lambda t: t["slot"])]
        type_names.update(types)
        source = f"PokéAPI pokemon-species/{s['id']}, pokemon/{p['id']}"
        values = {
            "name": en,
            "image": p["sprites"]["other"]["official-artwork"]["front_default"],
            "type1": types[0],
            "type2": types[1] if len(types) > 1 else None,
            "generation": s["generation"]["name"],
            "stage": chains.get(name),
            "color": s["color"]["name"],
            "height": tenth(p["height"]),
            "weight": tenth(p["weight"]),
            "category": category(s),
            "captureRate": s["capture_rate"],
        }
        if fr and fr != en:
            values["nameFr"] = fr
        records[name] = {"title": name, "dex": s["id"], "values": values, "sources": {k: source for k in values},
                         "fr_name": fr, "excluded": None}
    progress.end()

    for t in sorted(type_names):
        res = ctx.get(f"type/{t}")
        icon = (res.get("sprites", {}).get(ICON_GAME[0], {}).get(ICON_GAME[1]) or {}).get("symbol_icon")
        words["types"][t] = (name_in(res, "en"), name_in(res, "fr"), icon)

    # PokéAPI's slugs become the English words the game stores.
    for r in records.values():
        v = r["values"]
        v["type1"] = words["types"][v["type1"]][0]
        v["type2"] = words["types"][v["type2"]][0] if v["type2"] else NO_TYPE
        v["generation"] = words["generations"][v["generation"]][0]
        v["color"] = words["colors"][v["color"]][0]
    return records, words, order


def translation_table(words):
    """{English value: {"fr", "source"}}: PokéAPI's French names, then this script's rules."""
    table = {}
    for kind, entries in words.items():
        for slug, (en, fr, *_rest) in sorted(entries.items()):
            if en and fr and fr != en:
                table[en] = {"fr": fr, "source": f"PokéAPI {kind[:-1]}/{slug}"}
    for en, fr in RULES_FR.items():
        table.setdefault(en, {"fr": fr, "source": "règle (mots du JCC)"})
    return table


# ---- review ------------------------------------------------------------------------------------------


class PokemonState(State):
    """The shared review state, with PokéAPI's roster: ids are Pokédex numbers, levels follow the
    generation, and every species is a character."""

    def managed(self):
        return [k for k in Pokemon.key_order if k not in ("id", "difficulty")]

    def wiki_links(self, rec):
        return [f"{API}pokemon-species/{rec['dex']}"]

    def addition_groups(self, excluded, limit):
        known = {t for t in self.located.values() if t}
        fresh = sorted((t for t in self.records if t not in known), key=lambda t: self.records[t]["dex"])
        if limit is not None:
            fresh = fresh[:limit]
        groups = []
        for t in fresh:
            rec = self.records[t]
            values = {k: v for k, v in rec["values"].items() if v not in (None, "", [])}

            def add(rec=rec, values=values):
                char = {"id": rec["dex"], "difficulty": level_of(values), **values}
                self.characters.append({k: char[k] for k in Pokemon.key_order if k in char})
                self.added_ids.add(rec["dex"])
                self.located[rec["dex"]] = rec["title"]
                self.touched.add("characters.json")

            card = [f"{k:<12} {show(values[k])}" for k in Pokemon.key_order if k in values and k != "name"]
            change = Change("additions", t, "ajout", None, values["name"], add, label="ajouter",
                            source=f"n°{rec['dex']}", fr=(None, rec["fr_name"]))
            clash = self.taken_names().get(search_key(values["name"]))
            if clash is not None:
                change.blocked = f"un perso du jeu ({clash}) porte déjà ce nom"
            groups.append(Group(f"#{rec['dex']} {values['name']}", [change], header=self.wiki_links(rec), card=card))
        return groups

    def difficulty_groups(self, _easy_count=None):
        groups = []
        for c in self.characters:
            new = level_of(c)
            if c.get("difficulty") == new:
                continue

            def apply(c=c, new=new):
                insert_key(c, "difficulty", new, Pokemon.key_order)
                self.touched.add("characters.json")
            label = {1: "Facile", 2: "Difficile"}
            groups.append(Group(f"#{c['id']} {c['name']}", [
                Change("difficulty", c["id"], "difficulty", label.get(c.get("difficulty")), label[new], apply,
                       label="difficulté", source=c.get("generation"))
            ]))
        return groups

    def write(self):
        self.characters.sort(key=lambda c: c["id"])
        super().write()


def level_of(values):
    return 1 if values.get("generation") == "Generation I" else 2


def icon_groups(ctx, words):
    """A missing type icon: download it from PokéAPI's sprites."""
    groups = []
    for slug, (en, _fr, url) in sorted(words["types"].items()):
        path = os.path.join(ICON_DIR, f"{slug}.png")
        if os.path.exists(path) or not url:
            continue

        def fetch(url=url, path=path):
            os.makedirs(ICON_DIR, exist_ok=True)
            data = ctx.http.session.get(url, timeout=60)
            data.raise_for_status()
            with open(path, "wb") as f:
                f.write(data.content)
        groups.append(Group(f"Icône {en}", [Change("icons", slug, "icon", None, url, fetch, label="icône",
                                                   source=f"PokéAPI type/{slug}, {ICON_GAME[1]}")]))
    return groups


def write_counts(characters):
    """Keep `counts` of the universe in index.json in step with the roster."""
    with open(INDEX, encoding="utf-8") as f:
        text = f.read()
    easy = sum(1 for c in characters if c.get("difficulty", 1) == 1)
    counts = f'"counts": {{ "easy": {easy}, "hard": {len(characters) - easy} }}'
    block = re.search(r'\{[^{}]*"id": "pokemon"[^{}]*\{[^{}]*\}[^{}]*\}', text)
    if not block:
        return False
    new = re.sub(r'"counts": \{[^}]*\}', counts, block.group(0))
    if new != block.group(0):
        with open(INDEX, "w", encoding="utf-8") as f:
            f.write(text.replace(block.group(0), new))
        return True
    return False


# ---- the run -------------------------------------------------------------------------------------------


def parse_args(argv=None):
    p = argparse.ArgumentParser(prog="sync_pokemon.py",
                                description="Met à jour les données Pokémon depuis PokéAPI, puis propose chaque "
                                            "changement un par un.")
    p.add_argument("--limit", type=int, metavar="N", help="ne lire que les N premières espèces (pour essayer)")
    mode = p.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true", help="tout montrer, ne rien demander, ne rien écrire dans le jeu")
    mode.add_argument("--yes", action="store_true", help="appliquer tous les changements sans demander (sauf ceux déjà refusés)")
    mode.add_argument("--web", action="store_true", help="faire la revue dans le navigateur (couleurs, images, boutons)")
    p.add_argument("--reset-decisions", action="store_true", help="oublier tous les refus mémorisés")
    p.add_argument("--cache", action="store_true",
                   help="garder les réponses de PokéAPI dans scripts/data/.cache/ (conseillé : ~2 600 requêtes)")
    p.add_argument("--delay", type=float, default=0.2, metavar="S",
                   help="pause entre deux requêtes, en secondes (par défaut %(default)s : PokéAPI est gratuit)")
    return p.parse_args(argv)


def run(argv=None):
    sys.stdout.reconfigure(line_buffering=True)
    args = parse_args(argv)
    ui = None
    if args.web:
        from common.webreview import WebUI
        ui = WebUI("Pokémon — PokéAPI")
        ui.start()
    ctx = Context(args)
    game = ctx.game
    ctx.log(bold("Pokémon — PokéAPI"))

    records, words, order = read(ctx, args.limit)
    translations = translation_table(words)
    by_dex = {r["dex"]: t for t, r in records.items()}
    located = {c["id"]: by_dex.get(c["id"]) for c in game.characters}
    lost = [c for c in game.characters if not located[c["id"]]]
    write_snapshot(Pokemon, "all", records, {}, {"generation": order}, translations)

    decisions = Decisions(Pokemon.id, reset=args.reset_decisions)
    mode = "dry" if args.dry_run else "yes" if args.yes else "web" if args.web else "ask"
    if mode == "ask" and not sys.stdin.isatty():
        ctx.log(red("Pas de terminal pour poser les questions : relance avec --dry-run ou --yes."))
        sys.exit(2)
    review = Review(decisions, mode, ui)
    state = PokemonState(Pokemon, game, located, records, translations)

    review.section("Générations (config.json)", state.order_groups({"generation": order}))
    review.section("Icônes des types (assets/types/)", icon_groups(ctx, words))
    review.section("Pokémon du jeu", state.field_groups())
    review.section("Nouveaux Pokémon", state.addition_groups({}, None), warning=DAILY_WARNING)
    if not args.limit:  # a partial read says nothing about the species it did not read
        review.section("Pokémon à retirer", state.removal_groups(lost, {}), warning=DAILY_WARNING)
    review.section("Traductions françaises (i18n/fr.json)", state.translation_groups())
    review.section("Difficulté (Génération I : Facile)", state.difficulty_groups(), warning=DAILY_WARNING)
    decisions.save()

    ctx.log()
    ctx.log(f"{review.accepted} accepté(s), {review.refused} refusé(s), {review.later} pour plus tard, "
            f"{review.skipped_memory} déjà refusé(s) avant. {ctx.http.requests} requête(s) à PokéAPI.")
    result = {"accepted": review.accepted, "refused": review.refused, "later": review.later,
              "skipped": review.skipped_memory, "written": [], "tests_ok": None}
    if mode == "dry" or not state.touched:
        ctx.log(dim("Fichiers du jeu inchangés."))
        if ui:
            ui.finish(result)
        return
    state.write()
    if "characters.json" in state.touched and write_counts(state.characters):
        state.touched.add("../index.json (counts)")
    ctx.log(green("Fichiers du jeu écrits : ") + ", ".join(sorted(state.touched)))
    ctx.log(bold("npm test…"))
    try:
        proc = subprocess.run(["npm", "test"], cwd=ROOT, capture_output=True, text=True)
    except FileNotFoundError:
        ctx.log(red("npm introuvable : lance « npm test » à la main."))
        if ui:
            ui.finish({**result, "written": sorted(state.touched)})
        return
    ctx.log("\n".join((proc.stdout + proc.stderr).strip().splitlines()[-12:]))
    ctx.log(green("Tests OK.") if proc.returncode == 0 else red("Des tests échouent : voir ci-dessus."))
    if ui:
        ui.finish({**result, "written": sorted(state.touched), "tests_ok": proc.returncode == 0})


if __name__ == "__main__":
    try:
        run()
    except KeyboardInterrupt:
        print("\nInterrompu : fichiers du jeu inchangés (les refus déjà donnés sont gardés).", file=sys.stderr)
        sys.exit(130)
