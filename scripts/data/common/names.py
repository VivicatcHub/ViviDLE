"""Name handling: the app's search normalisation, slugs, and fuzzy name matching across sources."""
import re
import unicodedata


def search_key(s):
    """Same as `normalize()` in src/lib/search.ts: what the search box compares."""
    s = unicodedata.normalize("NFD", s)
    s = re.sub(r"[̀-ͯ]", "", s)
    s = re.sub(r"[^a-z0-9\s]", " ", s, flags=re.I)
    return re.sub(r"\s+", " ", s).strip().lower()


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", search_key(s)).strip("-")


def _fold(s):
    s = unicodedata.normalize("NFKD", s)
    s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    s = re.sub(r"\(.*?\)", " ", s)
    s = re.sub(r"[-'’.]", "", s)  # Jin-Sung = Jinsung, Bell-mère = Bellmère, D. = D
    # Long vowels are spelt every way: Ōtsutsuki, Ootsutsuki, Outsutsuki.
    s = s.replace("ou", "o").replace("oo", "o").replace("uu", "u")
    return s


def tokens(s, synonyms=None):
    toks = [t for t in re.split(r"[^a-z0-9]+", _fold(s)) if t]
    if synonyms:
        toks = [synonyms.get(t, t) for t in toks]
    return frozenset(toks)


def squash(s, synonyms=None):
    return "".join(sorted(tokens(s, synonyms)))


def _distance_at_most_one(a, b):
    if a == b:
        return True
    if abs(len(a) - len(b)) > 1:
        return False
    if len(a) > len(b):
        a, b = b, a
    i = 0
    while i < len(a) and a[i] == b[i]:
        i += 1
    return a[i:] == b[i + 1 :] or (len(a) == len(b) and a[i + 1 :] == b[i + 1 :])


class NameMatcher:
    """Finds which entry of a foreign list (AniList) is which wiki character.

    In order, the first that gives exactly one entry wins:
    1. same words, any order, after folding accents, hyphens and long vowels (Uzumaki Naruto = Naruto Uzumaki);
    2. one name holds all the words of the other (Tsunade = Tsunade Senju), the shorter one being at
       least 4 letters long;
    3. the same letters but one (Bell-mère = Bellemere), for names of 7 letters or more.
    """

    def __init__(self, entries, synonyms=None):
        """`entries`: [(entry, [names])]."""
        self.synonyms = synonyms or {}
        self.entries = entries
        self.exact = {}
        for i, (_, names) in enumerate(entries):
            for n in names:
                if n and n.strip():
                    self.exact.setdefault(tokens(n, self.synonyms), set()).add(i)

    def _one(self, hits):
        return self.entries[next(iter(hits))][0] if len(hits) == 1 else None

    def match(self, names):
        keys = [tokens(n, self.synonyms) for n in names if n and n.strip()]
        keys = [k for k in keys if k]
        hits = set()
        for k in keys:
            hits |= self.exact.get(k, set())
        if hits:
            return self._one(hits)
        for k in keys:
            if sum(len(t) for t in k) < 4:
                continue
            hits |= {i for other, ids in self.exact.items() if (k < other or other < k) and
                     sum(len(t) for t in (other if other < k else k)) >= 4 for i in ids}
        if hits:
            return self._one(hits)
        for k in keys:
            a = "".join(sorted(k))
            if len(a) < 7:
                continue
            hits |= {i for other, ids in self.exact.items() if _distance_at_most_one(a, "".join(sorted(other))) for i in ids}
        return self._one(hits) if hits else None
