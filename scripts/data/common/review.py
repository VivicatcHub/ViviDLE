"""Interactive review: every proposed change, one field at a time, with refusals remembered.

A refusal is written to `scripts/data/decisions/<universe>.json` at once. The same change (same
character, same field, same proposed value) is never proposed again; when the wiki's value moves
on, the new value is proposed as usual. `--reset-decisions` forgets them all.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DECISIONS_DIR = os.path.join(HERE, "..", "decisions")

_TTY = sys.stdout.isatty() and not os.environ.get("NO_COLOR")


def _c(code, text):
    return f"\033[{code}m{text}\033[0m" if _TTY else str(text)


def bold(t):
    return _c("1", t)


def dim(t):
    return _c("2", t)


def red(t):
    return _c("31", t)


def green(t):
    return _c("32", t)


def yellow(t):
    return _c("33", t)


def cyan(t):
    return _c("36", t)


def show(value):
    if value is None:
        return dim("(vide)")
    if isinstance(value, list):
        return "[" + ", ".join(str(v) for v in value) + "]" if value else dim("[]")
    return str(value)


def canonical(value, keep_order=False):
    """A value as a stable string, lists compared as sets (unless their order is the point)."""
    if isinstance(value, list) and not keep_order:
        value = sorted(value, key=lambda v: json.dumps(v, ensure_ascii=False, sort_keys=True))
    return json.dumps(value, ensure_ascii=False, sort_keys=True)


class Decisions:
    """Refused changes: {scope: {subject: {field: [refused value, ...]}}}.

    The file can be edited by hand: delete an entry and its change is proposed again.
    """

    def __init__(self, universe, reset=False):
        os.makedirs(DECISIONS_DIR, exist_ok=True)
        self.path = os.path.join(DECISIONS_DIR, f"{universe}.json")
        self.data = {}
        if os.path.exists(self.path) and not reset:
            with open(self.path, encoding="utf-8") as f:
                self.data = json.load(f)
        self.dirty = reset and os.path.exists(self.path)

    def refused(self, scope, subject, field, value):
        keep = scope == "orders"
        want = canonical(value, keep)
        return any(canonical(v, keep) == want for v in self.data.get(scope, {}).get(str(subject), {}).get(field, []))

    def refuse(self, scope, subject, field, value):
        if self.refused(scope, subject, field, value):
            return
        slot = self.data.setdefault(scope, {}).setdefault(str(subject), {}).setdefault(field, [])
        slot.append(value)
        slot.sort(key=lambda v: canonical(v, scope == "orders"))
        self.dirty = True
        self.save()

    def save(self):
        if not self.dirty:
            return
        data = {s: {k: dict(sorted(v.items())) for k, v in sorted(subj.items())} for s, subj in sorted(self.data.items())}
        with open(self.path, "w", encoding="utf-8") as f:
            f.write(json.dumps(data, ensure_ascii=False, indent=1) + "\n")
        self.dirty = False


class Change:
    """One proposed change. `apply()` performs it on the working copy when accepted.

    `scope`/`subject`/`field`/`new` identify it in the decisions file.
    """

    def __init__(self, scope, subject, field, old, new, apply, label=None, source=None, notes=(), fr=None,
                 blocked=None, requires=None, show_old=True, edit=None, check=None, choices=None):
        self.scope, self.subject, self.field = scope, subject, field
        self.old, self.new = old, new
        self.apply = apply
        self.label = label or field
        self.source = source
        self.notes = list(notes)
        self.fr = fr  # (old FR, new FR) shown beside the values, or None
        self.blocked = blocked  # why it cannot be applied (shown, never asked)
        self.requires = requires  # another Change that must be accepted first (a new character's fields)
        self.done = False
        self.show_old = show_old  # False: show only the proposed value (a list of additions, say)
        self.edit = edit  # edit(value) -> an apply() that writes `value` instead of `new` (None: not editable)
        self.check = check  # check(value) -> why `value` cannot be written, or None
        self.choices = choices  # the values an ordinal field may take

    def accept_other(self, value):
        """Apply `value` instead of the proposed one. Returns why it cannot be, or None."""
        why = self.check(value) if self.check else None
        if why:
            return why
        self.edit(value)()
        self.done = True
        return None


def parse_value(text, like):
    """What the user typed, as a value of the same kind as `like` (lists: one item per line or ";")."""
    if isinstance(like, list):
        parts = text.split("\n") if "\n" in text else text.split(";")
        return [p.strip() for p in parts if p.strip()]
    if isinstance(like, bool):
        return text.strip().lower() in ("1", "true", "oui", "o", "yes")
    if isinstance(like, int):
        digits = text.replace(" ", "").replace("\u202f", "").replace(",", "").replace(".", "")
        if digits.lstrip("-").isdigit():
            return int(digits)
        raise ValueError("un nombre entier est attendu")
    return text.strip()


class Group:
    """The changes of one subject (a character, a translation…), shown under one heading."""

    def __init__(self, title, changes, header=(), card=None):
        self.title = title
        self.changes = changes
        self.header = list(header)
        self.card = card  # lines shown before the first question (a new character's full sheet)


HELP = (
    "  o  oui : appliquer ce changement\n"
    "  n  non : le refuser (mémorisé, plus jamais reproposé tant que le wiki ne change pas)\n"
    "  p  plus tard : ne rien faire cette fois, le reproposer au prochain lancement\n"
    "  m  modifier : écrire une autre valeur à la place (la proposition est mémorisée comme refusée)\n"
    "  O  oui à tous les changements restants de ce bloc\n"
    "  N  non à tous les changements restants de ce bloc (refus mémorisés)\n"
    "  q  arrêter la revue : ce qui est accepté est appliqué, le reste sera reproposé\n"
    "  ?  cette aide"
)


class Review:
    def __init__(self, decisions, mode, ui=None):
        """`mode`: "ask" (interactive), "web" (interactive, in the browser: `ui`), "yes" (accept
        everything) or "dry" (show, accept nothing)."""
        self.decisions = decisions
        self.mode = mode
        self.ui = ui
        self.stopped = False
        self.accepted = 0
        self.refused = 0
        self.later = 0
        self.skipped_memory = 0

    def _ask(self, prompt):
        while True:
            try:
                answer = input(prompt).strip()
            except EOFError:
                answer = "q"
            if answer in ("o", "n", "p", "m", "O", "N", "q"):
                return answer
            if answer in ("?", "h", "aide"):
                print(HELP)
            elif answer:
                print("  o / n / p / m / O / N / q, ou ? pour l'aide")

    def _ask_other(self, ch):
        """Ask for another value; "done" once written, else the next answer to the change."""
        like = ch.new if ch.new is not None else ch.old
        if ch.choices:
            print("  " + dim("valeurs possibles : " + ", ".join(map(str, ch.choices))))
        if isinstance(like, list):
            print("  " + dim("une liste : les valeurs séparées par « ; »"))
        while True:
            try:
                text = input("  Valeur à écrire (vide : revenir) : ")
            except EOFError:
                text = ""
            if not text.strip():
                return self._ask("  " + bold("Appliquer ?") + " [o/n/p/m/O/N/q/?] ")
            try:
                value = parse_value(text, like)
            except ValueError as e:
                print("  " + red(str(e)))
                continue
            if self.other(ch, value):
                return "done"

    def other(self, ch, value, where=""):
        """Write `value` instead of the proposal (refused and remembered). False when it cannot be."""
        why = ch.accept_other(value)
        if why:
            print("  " + red(f"✗ {where}{why}") + (" — reproposé la prochaine fois" if where else ""))
            return False
        if canonical(value) != canonical(ch.new):  # the same value typed again is a plain yes
            self.decisions.refuse(ch.scope, ch.subject, ch.field, ch.new)
        self.accepted += 1
        print("  " + green(f"✓ écrit : {show(value)}"))
        return True

    def _print_change(self, ch):
        width = 22
        if ch.show_old:
            line = f"  {ch.label:<{width}} {show(ch.old)}  {cyan('→')}  {bold(show(ch.new))}"
        else:
            line = f"  {ch.label:<{width}} {bold(show(ch.new))}"
        if ch.source:
            line += "  " + dim(f"({ch.source})")
        print(line)
        if ch.fr and ch.fr != (None, None) and ch.fr[0] != ch.fr[1]:
            print(f"  {'':<{width}} {dim('FR :')} {show(ch.fr[0])}  {cyan('→')}  {show(ch.fr[1])}")
        elif ch.fr and ch.fr[1]:
            print(f"  {'':<{width}} {dim('FR :')} {show(ch.fr[1])}")
        for note in ch.notes:
            print(f"  {'':<{width}} {yellow('⚠ ' + note)}")
        if ch.blocked:
            print(f"  {'':<{width}} {red('✗ non applicable : ' + ch.blocked)}")

    def section(self, title, groups, warning=None):
        """Review every group of a section. Returns the accepted changes."""
        pending = []
        for g in groups:
            todo = []
            for ch in g.changes:
                if self.decisions.refused(ch.scope, ch.subject, ch.field, ch.new):
                    self.skipped_memory += 1
                else:
                    todo.append(ch)
            if todo:
                pending.append(Group(g.title, todo, g.header, g.card))
        if not pending:
            return []
        total = sum(len(g.changes) for g in pending)
        if self.stopped:
            self.later += total
            return []
        if self.mode == "web":
            return self._web_section(title, pending, warning)
        print()
        print(bold(f"══ {title} — {total} changement{'s' if total > 1 else ''} ({len(pending)} bloc{'s' if len(pending) > 1 else ''})"))
        if warning:
            print(yellow("⚠ " + warning))
        accepted = []
        for i, g in enumerate(pending, 1):
            if self.stopped:
                self.later += sum(len(x.changes) for x in pending[i - 1 :])
                break
            print()
            print(bold(f"── {g.title} ") + dim(f"[{i}/{len(pending)}]"))
            for h in g.header:
                print("  " + dim(h))
            if g.card:
                for line in g.card:
                    print("  " + line)
            bulk = None
            for ch in g.changes:
                if ch.requires is not None and not ch.requires.done and self.mode != "dry":
                    continue
                self._print_change(ch)
                if ch.blocked and (not ch.edit or self.mode in ("dry", "yes") or bulk):
                    self.later += 1
                    continue
                if self.mode == "dry":
                    continue
                if ch.blocked:  # the proposal cannot be written, another value can
                    answer = self._ask("  " + bold("Autre valeur ?") + " [m/p/q] ")
                    if answer == "m":
                        answer = self._ask_other(ch)
                    if answer == "q":
                        self.stopped = True
                    if answer != "done":
                        self.later += 1
                    if self.stopped:
                        break
                    continue
                if self.mode == "yes" or bulk == "O":
                    answer = "o"
                elif bulk == "N":
                    answer = "n"
                else:
                    keys = "o/n/p/m" if ch.edit else "o/n/p"
                    answer = self._ask("  " + bold("Appliquer ?") + f" [{keys}/O/N/q/?] ")
                    while answer == "m" and not ch.edit:
                        print("  " + dim("ce changement ne se modifie pas"))
                        answer = self._ask("  " + bold("Appliquer ?") + f" [{keys}/O/N/q/?] ")
                    if answer == "m":
                        answer = self._ask_other(ch)
                    if answer in ("O", "N"):
                        bulk = answer
                        answer = answer.lower()
                if answer == "q":
                    self.stopped = True
                    self.later += 1
                    break
                if answer == "done":
                    continue
                if answer == "o":
                    accepted.append(ch)
                    self.accepted += 1
                    ch.apply()
                    ch.done = True
                elif answer == "n":
                    self.decisions.refuse(ch.scope, ch.subject, ch.field, ch.new)
                    self.refused += 1
                else:
                    self.later += 1
        return accepted

    # ---- in the browser ----------------------------------------------------------------------

    def _web_section(self, title, pending, warning):
        ids, groups = {}, []
        for gi, g in enumerate(pending):
            changes = []
            for ci, ch in enumerate(g.changes):
                cid = f"{gi}.{ci}"
                ids[id(ch)] = cid
                changes.append({
                    "id": cid, "label": ch.label, "old": ch.old, "new": ch.new, "show_old": ch.show_old,
                    "source": ch.source, "notes": ch.notes, "fr": list(ch.fr) if ch.fr else None,
                    "blocked": ch.blocked, "requires": ids.get(id(ch.requires)) if ch.requires is not None else None,
                    "editable": ch.edit is not None, "choices": ch.choices,
                })
            groups.append({"title": g.title, "header": list(g.header), "card": list(g.card or []), "changes": changes})
        total = sum(len(g.changes) for g in pending)
        print(f"\n══ {title} — {total} changement{'s' if total > 1 else ''} (dans le navigateur)")
        answers, stop = self.ui.ask({"title": title, "warning": warning, "groups": groups})
        accepted = []
        for g in pending:
            for ch in g.changes:
                answer = answers.get(ids[id(ch)], "p")
                if isinstance(answer, dict):  # {"a": "e", "value": text}: another value
                    if ch.edit is None or (ch.requires is not None and not ch.requires.done):
                        self.later += 1
                        continue
                    like = ch.new if ch.new is not None else ch.old
                    try:
                        value = answer["value"] if isinstance(answer["value"], (list, int)) else parse_value(str(answer["value"]), like)
                    except ValueError as e:
                        print(f"  {g.title} / {ch.label} : {e} — reproposé la prochaine fois")
                        self.later += 1
                        continue
                    if self.other(ch, value, f"{g.title} / {ch.label} : "):
                        accepted.append(ch)
                    else:
                        self.later += 1
                    continue
                if ch.blocked or (ch.requires is not None and not ch.requires.done):
                    if not ch.blocked and ch.requires is not None and not ch.requires.done:
                        continue  # a field of a new character that was not added
                    self.later += 1
                    continue
                if answer == "o":
                    accepted.append(ch)
                    self.accepted += 1
                    ch.apply()
                    ch.done = True
                elif answer == "n":
                    self.decisions.refuse(ch.scope, ch.subject, ch.field, ch.new)
                    self.refused += 1
                else:
                    self.later += 1
        print(f"  {len(accepted)} accepté(s)")
        if stop:
            self.stopped = True
        return accepted
