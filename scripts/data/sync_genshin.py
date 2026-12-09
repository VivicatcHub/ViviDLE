"""Genshin Impact: rebuild the data from the Genshin Impact Wiki (English and French) and Project Amber.

    python sync_genshin.py            # the characters already in the game
    python sync_genshin.py --all      # every playable character released today
    python sync_genshin.py --help     # every option

Where each field comes from:

- the roster: the English wiki's "Playable Characters" category, less the characters not yet
  released (infobox `releaseDate` after today) and the Miliastra Wonderland Manekins (customisable
  avatars with no element, constellation or region). The Traveler is two characters, Aether and
  Lumine (the wiki's "Traveler" page, reached through their redirects);
- element, weapon, region, rarity: the English infobox (`element`, `weapon`, `region`, `quality`),
  checked against Project Amber (a disagreement is shown under the change). A character whose
  infobox names no region (Aloy, Skirk, Nicole, the Traveler) is "Unknown", drawn with the wiki's
  "Nation Unknown" emblem. The Traveler's element is every element of a released "Traveler
  (<Element>)" page, so its Element cell is never fully red nor fully green;
- version: the page's "Released in Version …" category, in the order of the wiki's versions
  (1.0 → 5.8, then Luna I → Luna VIII, then 7.0 …), up to the latest one a character came out in;
- body: the page's "<Short|Medium|Tall> <Female|Male> Characters" category (the in-game model),
  checked against Project Amber's body type;
- ascension, title, skill, burst: Project Amber (gi.yatta.moe), in English and French: the
  ascension stat, the in-game title, and the first Elemental Skill and Elemental Burst talents
  (icons `Skill_S_*` and `Skill_E_*`). The Traveler has none of the talents: theirs depend on the
  element, so they stay out of the Attack game;
- image: the wiki's "<Name> Icon.png"; splash: the infobox's "Wish" art (the Traveler's
  "In-Game" one, they have no wish art); constellation: the constellation page's star chart
  ("<Constellation>.png"); skillIcon, burstIcon: the wiki's "Talent <Name>.png" (Amber's icon
  when the wiki has none). All hot-linked from the wiki's CDN, like the other universes;
- aliases: Project Amber's French name and the French wiki's page name, when they differ.

French: element and region from the French wiki's infobox, weapon, ascension stat, title and
talent names from Project Amber's French data, the rest from `dictionaries/genshin.fr.json`.

The element, weapon and region icons (`public/data/genshin/assets/`) are the wiki's own files
("Element <X>.png", "Icon <Weapon>.png", "Emblem <Region>.png"); a run downloads any that is missing
(weapons and regions redrawn white with a dark outline, see `ink()`: needs Pillow).
"""
import datetime
import os
import re
import sys

import mwparserfromhell as mwp

from common.gamefiles import ROOT
from common.names import search_key
from common.net import Progress
from common.runner import Universe, run
from common.wiki import thumb

AMBER = "https://gi.yatta.moe/api/v2"
AMBER_ASSETS = "https://gi.yatta.moe/assets/UI/"

# The two Travelers: one page on the wiki ("Traveler"), two characters in the game.
TRAVELERS = {
    "Aether": {"amber": "10000005", "body": "Medium Male", "art": "In-Game (Aether)"},
    "Lumine": {"amber": "10000007", "body": "Medium Female", "art": "In-Game (Lumine)"},
}

# Project Amber's element codes.
ELEMENTS = {"Wind": "Anemo", "Rock": "Geo", "Electric": "Electro", "Grass": "Dendro", "Water": "Hydro",
            "Fire": "Pyro", "Ice": "Cryo"}

# Project Amber's body types, as the wiki's model categories name them.
BODIES = {"LOLI": "Short Female", "GIRL": "Medium Female", "LADY": "Tall Female", "BOY": "Medium Male",
          "MALE": "Tall Male"}
BODY_CATEGORY = re.compile(r"^((?:Short|Medium|Tall) (?:Female|Male)) Characters$")

UNKNOWN_REGION = "Unknown"

# Where each symbol's icon comes from on the wiki, by attribute.
ASSET_FILES = {
    "element": lambda v: f"Element {v}.png",
    "weapon": lambda v: f"Icon {v}.png",
    "region": lambda v: "Emblem Nation Unknown.png" if v == UNKNOWN_REGION else f"Emblem {v}.png",
}

ROMAN = {"I": 1, "II": 2, "III": 3, "IV": 4, "V": 5, "VI": 6, "VII": 7, "VIII": 8, "IX": 9, "X": 10}


def version_key(version):
    """(major, minor) for "4.2", and for the Luna versions, which stand where 6.x would."""
    m = re.fullmatch(r"(\d+)\.(\d+)", version)
    if m:
        return int(m.group(1)), int(m.group(2))
    m = re.fullmatch(r"Luna ([IVX]+)", version)
    if m and m.group(1) in ROMAN:
        return 6, ROMAN[m.group(1)] - 1
    return None


def plain(value):
    """Wikitext as plain text: links to their text, templates, refs, comments and tags dropped."""
    value = re.sub(r"<!--.*?-->", "", value or "", flags=re.S)
    value = re.sub(r"<ref[^>]*/>|<ref[^>]*>.*?</ref>", "", value, flags=re.S)
    code = mwp.parse(value)
    out = code.strip_code(normalize=True, collapse=True, keep_template_params=False)
    out = re.sub(r"<[^>]+>", " ", out)
    return re.sub(r"\s+", " ", out).strip()


def infobox(text, names):
    """{param: raw wikitext} of the first template called one of `names`."""
    for tpl in mwp.parse(text or "").filter_templates(recursive=False):
        if tpl.name.strip() in names:
            return {str(p.name).strip(): str(p.value).strip() for p in tpl.params}
    return {}


def gallery(raw):
    """{caption: file name} of an infobox `<gallery>`."""
    out = {}
    for line in (raw or "").splitlines():
        m = re.match(r"^\s*([^|<>]+\.(?:png|jpg|jpeg|gif|webp))\s*\|\s*(.+?)\s*$", line, re.I)
        if m:
            out.setdefault(m.group(2), m.group(1).strip())
    return out


def release_date(raw):
    m = re.match(r"\s*(\d{4})-(\d{2})-(\d{2})", plain(raw))
    return datetime.date(int(m.group(1)), int(m.group(2)), int(m.group(3))) if m else None


def first_word(raw):
    """The first entry of an infobox value ("Hydro", "[[Fontaine]]"), or None."""
    v = plain(raw).split(";")[0].strip()
    return v or None


def ink(path):
    """A weapon or region icon redrawn white with a dark outline, so it reads on the Classic grid's
    green, yellow and red cells as well as on a light card (the wiki's are grey and gold). A weapon
    icon is one grey at two opacities, the weapon solid over a see-through frame: the weapon turns
    white, the frame dark. The elements keep their own colours."""
    from PIL import Image, ImageFilter

    navy = (17, 19, 48)
    icon = Image.open(path).convert("RGBA")
    pad = max(4, icon.width // 24)
    canvas = Image.new("RGBA", (icon.width + 2 * pad, icon.height + 2 * pad), (0, 0, 0, 0))
    canvas.alpha_composite(icon, (pad, pad))
    alpha = canvas.getchannel("A")
    if os.path.basename(path).startswith("weapon-"):
        # 0 for the frame (about half opaque), 1 for the weapon (almost opaque).
        tone = alpha.point(lambda a: max(0, min(255, (a - 150) * 255 // 60)))
        glyph = Image.composite(Image.new("RGBA", canvas.size, (255, 255, 255, 255)),
                                Image.new("RGBA", canvas.size, navy + (255,)), tone)
        alpha = alpha.point(lambda a: 0 if a < 40 else min(255, a * 2))
    else:
        glyph = Image.new("RGBA", canvas.size, (255, 255, 255, 255))
    glyph.putalpha(alpha)
    edge = alpha.filter(ImageFilter.MaxFilter(2 * (pad // 2) + 1)).filter(ImageFilter.GaussianBlur(pad / 4))
    out = Image.new("RGBA", canvas.size, navy + (255,))
    out.putalpha(edge.point(lambda a: a * 230 // 255))
    out.alpha_composite(glyph)
    out.save(path)


class Genshin(Universe):
    id = "genshin"
    name = "Genshin Impact"
    wiki = "https://genshin-impact.fandom.com"
    anilist = ()  # a game: AniList has no page for its cast
    easy_count = 0  # Easy-only (config.json "difficulty": {"levels": [1]}): the runner rates everyone Easy
    key_order = ("id", "name", "difficulty", "aliases", "image", "splash", "constellation", "element", "weapon",
                 "region", "rarity", "body", "version", "ascension", "title", "skill", "skillIcon", "burst",
                 "burstIcon")

    def __init__(self):
        self.versions = []
        self.today = datetime.date.today()

    # -- pages
    def locate(self, ctx, characters):
        """Aether and Lumine are their own records, though the wiki sends both to "Traveler"."""
        others = [c for c in characters if c["name"] not in TRAVELERS]
        out, by_name = super().locate(ctx, others)
        for c in characters:
            if c["name"] in TRAVELERS:
                out[c["id"]] = c["name"]
                by_name.add(c["id"])
        return out, by_name

    def candidates(self, ctx):
        members = ctx.en.category_members("Playable Characters")
        # The category also holds redirects (Aether, Lumine, Manekin…) and the Traveler's pages.
        resolved = ctx.en.resolve(members)
        own = [t for t in members if resolved.get(t) == t and not t.startswith("Traveler")]
        return sorted(set(own) | set(TRAVELERS))

    def orders(self, ctx):
        return {"version": list(self.versions)}

    # -- sources
    def amber(self, ctx, lang, avatar=None):
        url = f"{AMBER}/{lang}/avatar" + (f"/{avatar}" if avatar else "")
        data = ctx.http.get_json(url, {})
        return data.get("data") or {}

    @staticmethod
    def talents(detail):
        """[(icon, name)] of the Elemental Skill and the Elemental Burst, in that order."""
        rows = [t for _, t in sorted((detail.get("talent") or {}).items(), key=lambda kv: int(kv[0]))]
        skill = next((t for t in rows if str(t.get("icon", "")).startswith("Skill_S")), None)
        burst = next((t for t in rows if str(t.get("icon", "")).startswith("Skill_E")), None)
        return skill, burst

    def wiki_versions(self, ctx):
        data = ctx.en.call(action="query", list="allcategories", acprefix="Released in Version ", aclimit="max")
        names = [c["category"][len("Released in Version "):] for c in data["query"]["allcategories"]]
        return sorted((v for v in names if version_key(v) and version_key(v) >= (1, 0)), key=version_key)

    # -- build
    def build(self, ctx, titles):
        pages = [t for t in titles if t not in TRAVELERS]
        if any(t in TRAVELERS for t in titles):
            pages.append("Traveler")
        info = ctx.en.info(pages, label="pages EN")
        info = {i["title"]: i for i in info.values()}
        pages = sorted(info)
        traveler_pages = [t for t in ctx.en.category_members("Playable Characters")
                          if re.fullmatch(r"Traveler \((?!Unaligned)[^)]+\)", t)] if "Traveler" in info else []
        text = ctx.en.wikitext(pages + traveler_pages, label="infobox EN")
        boxes = {t: infobox(text.get(t), {"Character Infobox", "Traveler Infobox"}) for t in pages + traveler_pages}
        redirects = ctx.en.redirects([t for t in pages if t != "Traveler"], label="redirections EN")

        # French wiki: element and region names, and the page's French name.
        fr_of = {t: info[t]["langlinks"].get("fr") for t in pages}
        fr_text = ctx.fr.wikitext(sorted({f for f in fr_of.values() if f}), label="infobox FR")
        fr_boxes = {t: infobox(fr_text.get(fr_of[t]), {"Infobox personnage"}) if fr_of[t] else {} for t in pages}

        # Constellations: the overview page's star chart.
        const_names = {t: plain(boxes[t].get("constellation")) for t in pages if t != "Traveler"}
        const_pages = sorted({n for n in const_names.values() if n})
        const_text = ctx.en.wikitext(const_pages, label="constellations EN")
        chart = {}
        for n in const_pages:
            box = infobox(const_text.get(n), {"Constellation Overview Infobox"})
            chart[n] = (plain(box.get("image")) or n) + ".png"

        # Project Amber, English and French.
        amber_en, amber_fr = self.amber(ctx, "en"), self.amber(ctx, "fr")
        items = amber_en.get("items") or {}
        by_name = {search_key(v["name"]): k for k, v in items.items() if not str(k).startswith(("10000005", "10000007"))}
        amber_id = {t: by_name.get(search_key(t)) for t in pages if t != "Traveler"}
        for name, spec in TRAVELERS.items():
            amber_id[name] = next((k for k in sorted(items) if str(k).startswith(spec["amber"])), None)
        details = {}
        wanted = sorted({i for t, i in amber_id.items() if i and t not in TRAVELERS})
        progress = Progress("Project Amber EN + FR", len(wanted))
        for i in wanted:
            details[i] = (self.amber(ctx, "en", i), self.amber(ctx, "fr", i))
            progress.step(items[i]["name"])
        progress.end()

        # Pictures: every file name, resolved in one go.
        files = set(chart.values())
        art, icon_file = {}, {}
        for t in pages:
            if t == "Traveler":
                continue
            icon_file[t] = f"{t} Icon.png"
            g = gallery(boxes[t].get("image"))
            art[t] = g.get("Wish") or g.get("In-Game")
        travel_gallery = gallery(boxes.get("Traveler", {}).get("image"))
        for name, spec in TRAVELERS.items():
            icon_file[name] = f"{name} Icon.png"
            art[name] = travel_gallery.get(spec["art"])
        talent_files = {}
        for t, i in amber_id.items():
            if i in details:
                for tal in self.talents(details[i][0]):
                    if tal:
                        talent_files[tal["name"]] = f"Talent {tal['name']}.png"
        files |= set(icon_file.values()) | {f for f in art.values() if f} | set(talent_files.values())
        urls = ctx.en.file_urls(sorted(files), label="images EN")

        # Versions, oldest first; the list ends at the latest one a released character came out in.
        all_versions = self.wiki_versions(ctx)

        out = {}
        for t in titles:
            page = "Traveler" if t in TRAVELERS else t
            if page not in info:
                continue
            out[t] = self.character(ctx, t, page, info[page], boxes[page], fr_boxes.get(page, {}), redirects.get(page, []),
                                    amber_en, amber_fr, amber_id.get(t), details, urls, icon_file.get(t), art.get(t),
                                    chart.get(const_names.get(t)), talent_files,
                                    {p: boxes[p] for p in traveler_pages}, fr_of.get(page))
        latest = max((version_key(r["values"]["version"]) for r in out.values()
                      if not r["excluded"] and r["values"].get("version") and version_key(r["values"]["version"])),
                     default=None)
        self.versions = [v for v in all_versions if latest and version_key(v) <= latest]
        if not ctx.args.dry_run:
            self.ensure_assets(ctx, out)
        return out

    def character(self, ctx, title, page, info, box, fr_box, redirects, amber_en, amber_fr, amber_id, details, urls,
                  icon_file, art_file, chart_file, talent_files, traveler_boxes, fr_title):
        traveler = TRAVELERS.get(title)
        rec = {"title": title, "fr_title": fr_title, "length": info["length"], "langlinks": len(info["langlinks"]),
               "values": {}, "sources": {}, "conflicts": {}, "links": {}, "fr_strings": {}, "fr_pairs": {},
               "guesses": [], "options": {}, "excluded": None}
        v, src, cats = rec["values"], rec["sources"], set(info["categories"])
        item = (amber_en.get("items") or {}).get(amber_id) if amber_id else None
        item_fr = (amber_fr.get("items") or {}).get(amber_id) if amber_id else None
        en_detail, fr_detail = details.get(amber_id, ({}, {}))

        def put(field, value, source, amber=None):
            if value in (None, "", []):
                return
            v[field] = value
            src[field] = source
            if amber not in (None, "", []) and amber != value:
                rec["conflicts"][field] = f"Project Amber dit : {amber}"

        # Who is in.
        element = first_word(box.get("element"))
        released = release_date(box.get("releaseDate"))
        if plain(box.get("type")) not in ("", "Playable"):
            rec["excluded"] = f"pas jouable ({plain(box.get('type'))})"
        elif element == "Adaptive" and not traveler:
            rec["excluded"] = "avatar personnalisable (Miliastra Wonderland) : ni élément, ni constellation, ni région"
        elif not released:
            rec["excluded"] = "pas de date de sortie sur le wiki"
        elif released > self.today:
            rec["excluded"] = f"pas encore sorti (le {released.isoformat()})"
        elif not urls.get(icon_file):
            rec["excluded"] = f"pas d'image sur le wiki ({icon_file})"

        put("name", title, "wiki EN")
        put("image", thumb(urls.get(icon_file), 256), f"wiki EN ({icon_file})")
        put("splash", thumb(urls.get(art_file), 600), f"wiki EN ({art_file})")
        if not traveler:
            put("constellation", thumb(urls.get(chart_file), 512), f"wiki EN ({chart_file})")

        # Element.
        if traveler:
            elements = {}
            for p, b in traveler_boxes.items():
                e, day = first_word(b.get("element")), release_date(b.get("releaseDate"))
                if e and day and day <= self.today:
                    order = plain(b.get("order"))
                    elements[e] = int(order) if order.isdigit() else 99
            # In the order the Traveler acquires them (the pages' `order`).
            elements = sorted(elements, key=lambda e: (elements[e], e))
            put("element", elements, "wiki EN (pages « Traveler (<élément>) » sorties)")
        else:
            amber_el = ELEMENTS.get(item.get("element")) if item else None
            put("element", [element] if element else None, "wiki EN", [amber_el] if amber_el else None)
            fr_el = first_word(fr_box.get("élément"))
            if element and fr_el:
                rec["fr_pairs"][element] = fr_el

        # Weapon: English from the infobox, French from Amber's weapon names.
        weapon = first_word(box.get("weapon"))
        amber_weapon = (amber_en.get("types") or {}).get(item.get("weaponType")) if item else None
        put("weapon", [weapon] if weapon else None, "wiki EN", [amber_weapon] if amber_weapon else None)
        if item and weapon and weapon == amber_weapon:
            fr_weapon = (amber_fr.get("types") or {}).get(item.get("weaponType"))
            if fr_weapon:
                rec["fr_strings"][weapon] = fr_weapon

        # Region: the infobox, else Unknown.
        region = None if traveler else first_word(box.get("region"))
        put("region", [region or UNKNOWN_REGION], "wiki EN" if region else "wiki EN (aucune région)")
        fr_region = first_word(fr_box.get("région"))
        if region and fr_region and not traveler:
            rec["fr_pairs"][region] = fr_region

        # Rarity.
        quality = plain(box.get("quality")) or next((m.group(1) for c in cats
                                                     for m in [re.fullmatch(r"(\d)-Star Characters", c)] if m), "")
        amber_rank = f"{item['rank']}★" if item and item.get("rank") in (4, 5) else None
        put("rarity", f"{quality}★" if quality in ("4", "5") else None, "wiki EN", amber_rank)

        # Body type: the model category.
        bodies = sorted(m.group(1) for c in cats for m in [BODY_CATEGORY.match(c)] if m)
        amber_body = BODIES.get(item.get("bodyType")) if item else None
        if traveler:
            body = traveler["body"] if traveler["body"] in bodies else None
        else:
            body = bodies[0] if len(bodies) == 1 else None
        put("body", body, "wiki EN (catégorie de modèle)", amber_body)

        # Version.
        versions = sorted((c[len("Released in Version "):] for c in cats if c.startswith("Released in Version ")),
                          key=lambda x: version_key(x) or (99, 0))
        put("version", versions[0] if versions else None, "wiki EN (catégorie « Released in Version »)")

        # Amber: ascension stat, title, talents.
        if item:
            prop = item.get("specialProp")
            stat = (amber_en.get("props") or {}).get(prop)
            put("ascension", stat, "Project Amber")
            fr_stat = (amber_fr.get("props") or {}).get(prop)
            if stat and fr_stat:
                rec["fr_strings"][stat] = fr_stat
        if en_detail:
            title_en = ((en_detail.get("fetter") or {}).get("title") or "").strip()
            title_fr = ((fr_detail.get("fetter") or {}).get("title") or "").strip()
            put("title", title_en, "Project Amber")
            if title_en and title_fr:
                rec["fr_strings"][title_en] = title_fr
            for (field, icon_field), en_tal, fr_tal in zip((("skill", "skillIcon"), ("burst", "burstIcon")),
                                                            self.talents(en_detail), self.talents(fr_detail)):
                if not en_tal:
                    continue
                put(field, en_tal["name"], "Project Amber")
                if fr_tal and fr_tal.get("icon") == en_tal.get("icon"):
                    rec["fr_strings"][en_tal["name"]] = fr_tal["name"]
                wiki_icon = urls.get(talent_files.get(en_tal["name"]))
                put(icon_field, thumb(wiki_icon, 128) if wiki_icon else AMBER_ASSETS + en_tal["icon"] + ".png",
                    f"wiki EN ({talent_files.get(en_tal['name'])})" if wiki_icon else "Project Amber (icône)")

        # Aliases: the French names.
        aliases, seen = [], {search_key(title)}
        fr_names = [item_fr.get("name") if item_fr else None]
        if fr_title and not traveler:
            fr_names.append(re.sub(r"\s*\([^)]*\)\s*$", "", fr_title))
        for a in fr_names:
            if a and search_key(a) not in seen:
                seen.add(search_key(a))
                aliases.append(a)
        if aliases:
            put("aliases", aliases, "Project Amber FR + wiki FR")
        return rec

    # -- icons
    def ensure_assets(self, ctx, records):
        """Download the wiki's icon of every element, weapon and region value that has none yet."""
        config = ctx.game.config
        assets = os.path.join(ROOT, "public", "data", self.id, "assets")
        os.makedirs(assets, exist_ok=True)
        attributes = {a["key"]: a for a in config["attributes"]}
        wanted = {}
        for field, file_of in ASSET_FILES.items():
            values = {x for r in records.values() if not r["excluded"] for x in r["values"].get(field) or []}
            for value in sorted(values):
                local = f"{field}-{search_key(value).replace(' ', '-')}.png"
                path = os.path.join(assets, local)
                symbol = (attributes.get(field) or {}).get("symbols", {}).get(value)
                if symbol != f"/data/{self.id}/assets/{local}":
                    ctx.log(f"  config.json : ajouter \"{value}\": \"/data/{self.id}/assets/{local}\" aux symbols de {field}")
                if not os.path.exists(path):
                    wanted[file_of(value)] = path
        if not wanted:
            return
        urls = ctx.en.file_urls(sorted(wanted), label="icônes EN")
        for name, path in sorted(wanted.items()):
            if name not in urls:
                ctx.log(f"  icône introuvable sur le wiki : {name}")
                continue
            # The wiki's own PNG (not the WebP it serves browsers), at most 256 px wide.
            url = thumb(urls[name], 256) + ("&" if "?" in urls[name] else "?") + "format=original"
            r = ctx.http.session.get(url, headers={"Referer": self.wiki + "/"}, timeout=60)
            r.raise_for_status()
            with open(path, "wb") as f:
                f.write(r.content)
            if not os.path.basename(path).startswith("element-"):
                try:
                    ink(path)
                except ImportError:
                    ctx.log(f"  Pillow manquant : {os.path.basename(path)} gardée telle quelle (pip install pillow)")
            ctx.log(f"  icône : {os.path.relpath(path, ROOT)}")


if __name__ == "__main__":
    try:
        run(Genshin())
    except KeyboardInterrupt:
        print("\nInterrompu : fichiers du jeu inchangés (les refus déjà donnés sont gardés).", file=sys.stderr)
        sys.exit(130)
