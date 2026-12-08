"""The game's own files for one universe: characters.json, i18n/fr.json and config.json.

Written back in the exact layout the repository uses (one character per line, two-space French
file, config edited in place), so `git diff` shows only what changed.
"""
import json
import os
import re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))


class GameFiles:
    def __init__(self, universe):
        self.dir = os.path.join(ROOT, "public", "data", universe)
        self.characters_path = os.path.join(self.dir, "characters.json")
        self.fr_path = os.path.join(self.dir, "i18n", "fr.json")
        self.config_path = os.path.join(self.dir, "config.json")
        with open(self.characters_path, encoding="utf-8") as f:
            self.characters = json.load(f)
        with open(self.config_path, encoding="utf-8") as f:
            self.config_text = f.read()
        self.config = json.loads(self.config_text)
        if os.path.exists(self.fr_path):
            with open(self.fr_path, encoding="utf-8") as f:
                self.fr = json.load(f)
        else:
            self.fr = {"attributes": {}, "games": {}, "values": {}}

    @property
    def attributes(self):
        return {a["key"]: a for a in self.config["attributes"]}

    def write_characters(self, characters):
        with open(self.characters_path, "w", encoding="utf-8") as f:
            f.write("[\n" + ",\n".join("  " + json.dumps(c, ensure_ascii=False) for c in characters) + "\n]\n")

    def write_fr(self, values):
        old = self.fr.get("values", {})
        keys = list(old)
        if keys == sorted(keys):
            ordered = dict(sorted(values.items()))
        else:
            # Keep the file's own order; new entries go at the end, alphabetically.
            ordered = {k: values[k] for k in keys if k in values}
            ordered.update({k: values[k] for k in sorted(values) if k not in ordered})
        fr = {**self.fr, "values": ordered}
        os.makedirs(os.path.dirname(self.fr_path), exist_ok=True)
        with open(self.fr_path, "w", encoding="utf-8") as f:
            f.write(json.dumps(fr, ensure_ascii=False, indent=2) + "\n")

    def write_orders(self, orders):
        """Replace the `order` array of each ordinal attribute named in `orders` ({key: [entries]})."""
        text = self.config_text
        for key, entries in orders.items():
            m = re.search(r'"key":\s*"' + re.escape(key) + r'"', text)
            if not m:
                raise ValueError(f"config.json: no attribute {key}")
            start = text.index('"order"', m.end())
            open_at = text.index("[", start)
            close_at = text.index("]", open_at)
            old = text[open_at : close_at + 1]
            line_start = text.rfind("\n", 0, start) + 1
            indent = text[line_start:start]
            if "\n" in old:
                body = ",\n".join(indent + "  " + json.dumps(e, ensure_ascii=False) for e in entries)
                new = "[\n" + body + "\n" + indent + "]"
            else:
                new = "[" + ", ".join(json.dumps(e, ensure_ascii=False) for e in entries) + "]"
            text = text[:open_at] + new + text[close_at + 1 :]
        with open(self.config_path, "w", encoding="utf-8") as f:
            f.write(text)
        self.config_text = text
        self.config = json.loads(text)
