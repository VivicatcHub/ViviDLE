"""Fame score and difficulty: who every reader knows (Easy) and who only the dedicated ones do (Hard).

Four signals, each turned into a percentile rank among the roster (0 = least known, 1 = best known):

- `favourites`: AniList fans who put the character in their favourites;
- `backlinks`: wiki articles that link to the character (chapters and episodes included, so it
  grows with every appearance);
- `length`: size of the character's wiki article;
- `langlinks`: how many other languages' wikis have a page on the character.

The score is the weighted mean of the ranks the character has (a character AniList does not list
is scored on the wiki signals alone). The `easy` best scores are Easy, the rest Hard.

The weights were chosen on the hand-made Easy lists of December 2026: they put 84 % of the 517
characters of the three universes at the level they had (89 % Naruto, 83 % One Piece, 80 % Tower of
God). Fans' favourites weigh most; no other weighting did better overall.
"""

WEIGHTS = {"favourites": 3.0, "backlinks": 1.0, "length": 1.0, "langlinks": 1.0}

# More Hard characters than this many times the Easy ones, and the run suggests a third level.
TOO_MANY_HARD = 2.0


def percentile_ranks(values):
    """{key: rank in [0, 1]} with ties sharing their mean rank."""
    items = sorted(values.items(), key=lambda kv: kv[1])
    n = len(items)
    out, i = {}, 0
    while i < n:
        j = i
        while j + 1 < n and items[j + 1][1] == items[i][1]:
            j += 1
        rank = ((i + j) / 2) / (n - 1) if n > 1 else 1.0
        for k in range(i, j + 1):
            out[items[k][0]] = rank
        i = j + 1
    return out


def scores(signals, weights=WEIGHTS):
    """`signals`: {key: {signal: number or None}} -> {key: score in [0, 1]}."""
    ranks = {}
    for name in weights:
        present = {k: s[name] for k, s in signals.items() if s.get(name) is not None}
        ranks[name] = percentile_ranks(present)
    out = {}
    for key in signals:
        total = sum(weights[n] for n in weights if key in ranks[n])
        out[key] = round(sum(weights[n] * ranks[n][key] for n in weights if key in ranks[n]) / total, 4) if total else 0.0
    return out


def levels(score_by_key, easy_count, tiebreak):
    """{key: 1 or 2}: the `easy_count` best scores are Easy (1). `tiebreak(key)` orders equal scores."""
    order = sorted(score_by_key, key=lambda k: (-score_by_key[k], tiebreak(k)))
    easy = set(order[:easy_count])
    return {k: 1 if k in easy else 2 for k in order}, order


def third_level_hint(order, easy_count):
    """None, or (hard count, suggested Very Hard keys) when Hard outweighs Easy too much."""
    hard = order[easy_count:]
    if easy_count and len(hard) > TOO_MANY_HARD * easy_count:
        return len(hard), hard[easy_count:]
    return None
